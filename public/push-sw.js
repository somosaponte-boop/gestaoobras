// Notificações no celular (carregado pelo service worker do app)
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { texto: e.data && e.data.text() } }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Obras · A Ponte', {
    body: d.texto || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag,
    data: { link: d.link || '/' },
  }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const destino = new URL(String(e.notification.data?.link || '/').replace(/^\//, ''), self.registration.scope).href
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of abertas) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
        await c.focus()
        if ('navigate' in c) return c.navigate(destino)
        return
      }
    }
    return self.clients.openWindow(destino)
  })())
})
