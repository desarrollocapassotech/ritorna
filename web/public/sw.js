// Service worker del panel: solo muestra los avisos push de pedidos nuevos (no cachea nada).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {}
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(d.titulo || 'Ritorna', {
        body: d.cuerpo || 'Tenés un pedido nuevo',
        icon: '/marca/icono-512.png',
        badge: '/marca/favicon-64.png',
        tag: 'pedido',
        renotify: true,
        data: { url: d.url || '/admin' },
      }),
      // Si el panel está abierto, que actualice la lista ya.
      self.clients.matchAll({ type: 'window' }).then((cs) => cs.forEach((c) => c.postMessage({ tipo: 'novedad' }))),
    ]),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/admin', self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const panel = cs.find((c) => new URL(c.url).pathname.startsWith('/admin'));
      if (panel) return panel.focus().then((c) => c.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
