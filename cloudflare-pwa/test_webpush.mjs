// 端到端 RFC 8291 (aes128gcm) + RFC 8292 (VAPID ES256) 加密与反向解密验签单测
import assert from 'node:assert/strict'
import { buildVapidAuthHeader, encryptWebPushPayload, base64UrlEncode, base64UrlDecode } from './src/webpush.ts'

async function hmac(keyBytes, data) {
  const k = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data))
}
function concat(...arrs) {
  const out = new Uint8Array(arrs.reduce((s, a) => s + a.length, 0))
  let o = 0
  for (const a of arrs) { out.set(a, o); o += a.length }
  return out
}

// 1. 生成一对 VAPID 密钥，验证 ES256 JWT 签发与公钥验签
const vapidKP = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const vapidPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', vapidKP.publicKey))
const vapidPubB64 = base64UrlEncode(vapidPubRaw)
const vapidPrivJwk = await crypto.subtle.exportKey('jwk', vapidKP.privateKey)

const authHeader = await buildVapidAuthHeader('https://web.push.apple.com/QBSomeToken123', {
  publicKey: vapidPubB64,
  privateKeyJwk: vapidPrivJwk,
  subject: 'mailto:movefit@example.com',
})
assert(authHeader.startsWith('vapid t='), 'VAPID header format mismatch')
const jwt = authHeader.match(/t=([^,]+),/)[1]
const [hB64, pB64, sB64] = jwt.split('.')
const verified = await crypto.subtle.verify(
  { name: 'ECDSA', hash: 'SHA-256' },
  vapidKP.publicKey,
  base64UrlDecode(sB64),
  new TextEncoder().encode(`${hB64}.${pB64}`)
)
assert.equal(verified, true, 'VAPID ES256 signature verification failed')
const jwtPayload = JSON.parse(new TextDecoder().decode(base64UrlDecode(pB64)))
assert.equal(jwtPayload.aud, 'https://web.push.apple.com', 'VAPID aud mismatch')

// 2. 模拟 iPhone Safari 生成订阅密钥，加密 payload 后在接收端完整按 RFC 8291 反向解密还原
const uaKP = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
const uaPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', uaKP.publicKey))
const authSecret = crypto.getRandomValues(new Uint8Array(16))

const originalPayload = {
  title: 'MoveFit · 组间休息结束',
  body: '「杠铃卧推」休息时间到了，该继续下一组了！',
  url: '/#/pages/workout/active',
  tag: 'movefit-rest-timer',
}

const encrypted = await encryptWebPushPayload(
  {
    endpoint: 'https://web.push.apple.com/QBSomeToken123',
    keys: {
      p256dh: base64UrlEncode(uaPubRaw),
      auth: base64UrlEncode(authSecret),
    },
  },
  originalPayload
)

// 接收端解包 RFC 8188 头
const salt = encrypted.slice(0, 16)
const rs = new DataView(encrypted.buffer, encrypted.byteOffset + 16, 4).getUint32(0, false)
const idLen = encrypted[20]
assert.equal(rs, 4096)
assert.equal(idLen, 65)
const asPubRaw = encrypted.slice(21, 21 + idLen)
const ciphertext = encrypted.slice(21 + idLen)

const asPubKey = await crypto.subtle.importKey('raw', asPubRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asPubKey }, uaKP.privateKey, 256))
const te = new TextEncoder()
const prkKey = await hmac(authSecret, shared)
const ikm = await hmac(prkKey, concat(te.encode('WebPush: info\0'), uaPubRaw, asPubRaw, new Uint8Array([1])))
const prk = await hmac(salt, ikm)
const cek = (await hmac(prk, concat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16)
const nonce = (await hmac(prk, concat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12)

const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['decrypt'])
const plainWithDelim = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, ciphertext))
assert.equal(plainWithDelim[plainWithDelim.length - 1], 0x02, 'Missing RFC 8188 final delimiter 0x02')
const decoded = JSON.parse(new TextDecoder().decode(plainWithDelim.slice(0, -1)))
assert.deepEqual(decoded, originalPayload, 'Decrypted Web Push payload mismatch')

console.log('WEB PUSH RFC 8291 + RFC 8292 E2E CRYPTO TEST PASS!', decoded.title, '|', decoded.body)
