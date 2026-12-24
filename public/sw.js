/* wacrm service worker — shows Web Push alerts for new customer
 * messages (sent by src/lib/push/notify-inbound.ts) and opens the
 * conversation when one is tapped. Works with the CRM closed and on
 * iPhone home-screen apps (iOS 16.4+). */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'New message'
  // iOS revokes push permission from a site that receives a push and
  // shows nothing, so always show a notification.
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      icon: '/icon',
      badge: '/icon',
      data: { url: data.url || '/inbox' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/inbox', self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          await client.focus()
          if ('navigate' in client) {
            try {
              await client.navigate(target)
            } catch {
              /* navigate can reject for uncontrolled clients */
            }
          }
          return
        }
      }
      await self.clients.openWindow(target)
    })(),
  )
})
