// MoveFit PWA Service Worker
// 1) 接收 Cloudflare Durable Object Alarm 准点发来的苹果 APNs / FCM Web Push，亮屏弹窗 + 震动
// 2) 点击系统通知直接回到 MoveFit 训练中页面
// 3) 智能按需缓存静态资源与 510 份 3D 动态 WebP，打开过一次后断网也能秒开

const MEDIA_CACHE = 'movefit-media-v4'
const SHELL_CACHE = 'movefit-shell-v4'

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.addAll([
        '/manifest.webmanifest',
        '/static/logo.png',
        '/static/icons/icon_192.png',
      ]).catch(() => {})
    )
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== MEDIA_CACHE && k !== SHELL_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // 推送与后端 API 永远直连网络
  if (url.pathname.startsWith('/api/')) return

  // 3D 动图、缩略图、3D 肌肉网格、图标：优先读本地缓存，未命中则下载并写入缓存
  if (
    url.pathname.startsWith('/static/anims/') ||
    url.pathname.startsWith('/static/thumbs/') ||
    url.pathname.startsWith('/static/muscle3d/') ||
    url.pathname.startsWith('/static/icons/') ||
    url.pathname.startsWith('/static/tabbar/') ||
    url.pathname === '/static/logo.png'
  ) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const hit = await cache.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res && res.ok) {
          cache.put(req, res.clone()).catch(() => {})
        }
        return res
      })
    )
    return
  }

  // 页面与 JS/CSS：网络优先，离线时回退缓存
  if (url.pathname.startsWith('/assets/') || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone()
            caches.open(SHELL_CACHE).then((cache) => cache.put(req, copy)).catch(() => {})
          }
          return res
        })
        .catch(() => caches.match(req))
    )
  }
})

// 接收 Cloudflare 准点推送的后台组间休息提醒（iOS 16.4+ PWA / Android / 桌面浏览器全支持）
self.addEventListener('push', (event) => {
  let payload = {
    title: 'MoveFit · 组间休息结束',
    body: '时间到了，该继续下一组训练了！',
    url: '/#/pages/workout/active',
    tag: 'movefit-rest-timer',
  }
  try {
    if (event.data) {
      const parsed = event.data.json()
      payload = { ...payload, ...parsed }
    }
  } catch (_e) {
    try {
      const txt = event.data && event.data.text()
      if (txt) payload.body = txt
    } catch (_e2) {}
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/static/icons/icon_192.png',
      badge: '/static/icons/icon_192.png',
      tag: payload.tag || 'movefit-rest-timer',
      renotify: true,
      requireInteraction: true,
      vibrate: [420, 180, 420, 180, 560],
      data: { url: payload.url || '/#/pages/workout/active' },
    })
  )
})

// 点击系统横幅或锁屏通知，立即切回 MoveFit 训练中页面
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || '/#/pages/workout/active'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client && targetUrl) {
            client.navigate(targetUrl).catch(() => {})
          }
          return
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
    })
  )
})
