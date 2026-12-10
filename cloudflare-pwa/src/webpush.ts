// 纯 Web Crypto API 实现的 RFC 8291 (aes128gcm) + RFC 8292 (VAPID ES256) Web Push 发送器
// 100% 原生运行于 Cloudflare Workers 与 Node.js 24+，零第三方加密库依赖，兼容 Apple APNs (iOS 16.4+ PWA) 与 Google FCM

export interface PushSubscriptionJSON {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

export interface VapidConfig {
  publicKey: string
  privateKeyJwk: JsonWebKey
  subject: string
}

const textEncoder = new TextEncoder()

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function base64UrlDecode(str: string): Uint8Array {
  const pad = '='.repeat((4 - (str.length % 4)) % 4)
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const a of arrays) {
    out.set(a, offset)
    offset += a.length
  }
  return out
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, data)
  return new Uint8Array(sig)
}

export async function buildVapidAuthHeader(endpoint: string, vapid: VapidConfig): Promise<string> {
  const origin = new URL(endpoint).origin
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600

  const headerB64 = base64UrlEncode(textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const payloadB64 = base64UrlEncode(
    textEncoder.encode(JSON.stringify({ aud: origin, exp, sub: vapid.subject }))
  )
  const signingInput = `${headerB64}.${payloadB64}`

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    vapid.privateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  )
  // Web Crypto ECDSA 输出标准 64 字节 IEEE P1363 (r || s)，正好是 JWT ES256 签名格式
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    textEncoder.encode(signingInput)
  )
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(sigBuf))}`
  return `vapid t=${jwt}, k=${vapid.publicKey}`
}

export async function encryptWebPushPayload(
  subscription: PushSubscriptionJSON,
  payloadJson: Record<string, unknown>
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlDecode(subscription.keys.p256dh)
  const authSecret = base64UrlDecode(subscription.keys.auth)
  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error('Invalid p256dh public key length')
  }
  if (authSecret.length !== 16) {
    throw new Error('Invalid auth secret length')
  }

  // 1. 生成本地临时 ECDH P-256 密钥对与 16 字节盐值
  const asKeyPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair
  const asPublicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey))
  const salt = crypto.getRandomValues(new Uint8Array(16))

  // 2. ECDH 共享密钥 (32B)
  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  )
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPublicKey }, asKeyPair.privateKey, 256)
  )

  // 3. RFC 8291 Section 3.3: 派生 IKM
  const prkKey = await hmacSha256(authSecret, ecdhSecret)
  const keyInfo = concatBytes(
    textEncoder.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicRaw,
    new Uint8Array([0x01])
  )
  const ikm = await hmacSha256(prkKey, keyInfo)

  // 4. RFC 8188 Section 2.2 & 2.3: 派生 CEK (16B) 与 NONCE (12B)
  const prk = await hmacSha256(salt, ikm)
  const cek = (
    await hmacSha256(prk, concatBytes(textEncoder.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01])))
  ).slice(0, 16)
  const nonce = (
    await hmacSha256(prk, concatBytes(textEncoder.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01])))
  ).slice(0, 12)

  // 5. 明文追加终止分隔符 0x02 并 AES-128-GCM 加密
  const plaintext = concatBytes(textEncoder.encode(JSON.stringify(payloadJson)), new Uint8Array([0x02]))
  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt'])
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, plaintext)
  )

  // 6. 拼装 RFC 8188 二进制头: salt(16B) || rs(4B BE=4096) || idlen(1B=65) || asPublic(65B)
  const rsBytes = new Uint8Array(4)
  new DataView(rsBytes.buffer).setUint32(0, 4096, false)
  const header = concatBytes(salt, rsBytes, new Uint8Array([asPublicRaw.length]), asPublicRaw)

  return concatBytes(header, ciphertext)
}

export async function sendWebPush(
  subscription: PushSubscriptionJSON,
  payloadJson: Record<string, unknown>,
  vapid: VapidConfig
): Promise<{ ok: boolean; status: number; text: string }> {
  const [authHeader, encryptedBody] = await Promise.all([
    buildVapidAuthHeader(subscription.endpoint, vapid),
    encryptWebPushPayload(subscription, payloadJson),
  ])

  const resp = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: '120',
      Urgency: 'high',
    },
    body: encryptedBody,
  })

  const text = await resp.text().catch(() => '')
  return { ok: resp.ok, status: resp.status, text }
}
