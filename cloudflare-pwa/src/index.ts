import { DurableObject } from 'cloudflare:workers'
import { sendWebPush, type PushSubscriptionJSON } from './webpush'

export interface Env {
  ASSETS: Fetcher
  REST_TIMERS: DurableObjectNamespace<RestTimerDO>
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_JWK: string
  VAPID_SUBJECT: string
}

interface PendingTimerRow {
  subscription: string
  title: string
  body: string
  url: string
  fire_at: number
}

export class RestTimerDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS pending_timer (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          subscription TEXT NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          url TEXT NOT NULL,
          fire_at INTEGER NOT NULL
        )
      `)
    })
  }

  async schedule(
    subscription: PushSubscriptionJSON,
    seconds: number,
    title: string,
    body: string,
    url: string
  ): Promise<{ ok: boolean; fireAt: number }> {
    const safeSec = Math.max(1, Math.min(3600, Math.round(seconds)))
    const fireAt = Date.now() + safeSec * 1000
    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO pending_timer (id, subscription, title, body, url, fire_at)
       VALUES (1, ?, ?, ?, ?, ?)`,
      JSON.stringify(subscription),
      title,
      body,
      url,
      fireAt
    )
    await this.ctx.storage.setAlarm(fireAt)
    return { ok: true, fireAt }
  }

  async cancel(): Promise<{ ok: boolean }> {
    this.ctx.storage.sql.exec('DELETE FROM pending_timer WHERE id = 1')
    await this.ctx.storage.deleteAlarm()
    return { ok: true }
  }

  async alarm(): Promise<void> {
    const rows = this.ctx.storage.sql
      .exec<PendingTimerRow>('SELECT subscription, title, body, url, fire_at FROM pending_timer WHERE id = 1')
      .toArray()
    // 先清理状态，绝不制造重复或无限 alarm 循环
    this.ctx.storage.sql.exec('DELETE FROM pending_timer WHERE id = 1')
    if (rows.length === 0) return

    const row = rows[0]
    if (!this.env.VAPID_PUBLIC_KEY || !this.env.VAPID_PRIVATE_JWK) {
      console.error(JSON.stringify({ event: 'alarm_missing_vapid' }))
      return
    }

    try {
      const subscription = JSON.parse(row.subscription) as PushSubscriptionJSON
      const privateKeyJwk = JSON.parse(this.env.VAPID_PRIVATE_JWK) as JsonWebKey
      const res = await sendWebPush(
        subscription,
        {
          title: row.title,
          body: row.body,
          url: row.url,
          tag: 'movefit-rest-timer',
        },
        {
          publicKey: this.env.VAPID_PUBLIC_KEY,
          privateKeyJwk,
          subject: this.env.VAPID_SUBJECT || 'mailto:movefit@example.com',
        }
      )
      console.log(
        JSON.stringify({
          event: 'webpush_sent',
          ok: res.ok,
          status: res.status,
          endpointHost: new URL(subscription.endpoint).host,
        })
      )
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'webpush_error',
          message: err instanceof Error ? err.message : String(err),
        })
      )
    }
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        app: 'MoveFit',
        pushConfigured: Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_JWK),
      })
    }

    if (url.pathname === '/api/push/public-key' && request.method === 'GET') {
      if (!env.VAPID_PUBLIC_KEY) {
        return jsonResponse({ error: 'VAPID public key not configured' }, 503)
      }
      return jsonResponse({ publicKey: env.VAPID_PUBLIC_KEY })
    }

    if (url.pathname === '/api/push/schedule' && request.method === 'POST') {
      try {
        const body = (await request.json()) as {
          clientId?: string
          subscription?: PushSubscriptionJSON
          seconds?: number
          title?: string
          body?: string
          url?: string
        }
        const clientId = String(body.clientId || '').trim()
        const sub = body.subscription
        const seconds = Number(body.seconds)
        if (
          !clientId ||
          clientId.length > 80 ||
          !sub ||
          typeof sub.endpoint !== 'string' ||
          !sub.endpoint.startsWith('https://') ||
          !sub.keys?.p256dh ||
          !sub.keys?.auth ||
          !Number.isFinite(seconds) ||
          seconds < 1 ||
          seconds > 3600
        ) {
          return jsonResponse({ error: 'Invalid schedule payload' }, 400)
        }

        const stub = env.REST_TIMERS.getByName(clientId)
        const result = await stub.schedule(
          sub,
          seconds,
          String(body.title || 'MoveFit · 组间休息结束').slice(0, 80),
          String(body.body || '时间到了，该继续下一组训练了！').slice(0, 160),
          String(body.url || '/#/pages/workout/active').slice(0, 120)
        )
        return jsonResponse(result)
      } catch (err) {
        return jsonResponse({ error: err instanceof Error ? err.message : 'Schedule failed' }, 400)
      }
    }

    if (url.pathname === '/api/push/cancel' && request.method === 'POST') {
      try {
        const body = (await request.json()) as { clientId?: string }
        const clientId = String(body.clientId || '').trim()
        if (!clientId || clientId.length > 80) {
          return jsonResponse({ error: 'Invalid clientId' }, 400)
        }
        const stub = env.REST_TIMERS.getByName(clientId)
        const result = await stub.cancel()
        return jsonResponse(result)
      } catch (err) {
        return jsonResponse({ error: err instanceof Error ? err.message : 'Cancel failed' }, 400)
      }
    }

    // 其余所有静态页面、JS/CSS、manifest.webmanifest、sw.js 与 510 份 3D 动态 WebP 全部走 Workers Static Assets
    return env.ASSETS.fetch(request)
  },
}
