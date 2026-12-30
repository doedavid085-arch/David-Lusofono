/* Service Worker — Notifications push pour les cours en direct DAVID LUSÓFONO */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'DAVID LUSÓFONO — Cours en direct',
    body: 'Un cours en direct de portugais arrive bientôt.',
    url: '/?view=live',
    tag: 'david-lusofono-live',
    sessionId: '',
    requireInteraction: true,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' ? parsed.url : payload.url,
          tag: typeof parsed.tag === 'string' ? parsed.tag : payload.tag,
          sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : '',
          requireInteraction: parsed.requireInteraction !== false,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  // Only allow same-origin relative URLs or matching origin URLs
  let safeUrl = '/?view=live';
  try {
    const candidate = new URL(payload.url, self.location.origin);
    if (candidate.origin === self.location.origin) {
      safeUrl = candidate.pathname + candidate.search + candidate.hash;
    }
  } catch {
    safeUrl = '/?view=live';
  }

  const notificationOptions = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag,
    renotify: true,
    requireInteraction: payload.requireInteraction,
    data: {
      url: safeUrl,
      sessionId: payload.sessionId,
    },
    actions: [
      {
        action: 'open',
        title: 'Ouvrir le cours',
      },
    ],
  };

  event.waitUntil(self.registration.showNotification(payload.title, notificationOptions));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl =
    (event.notification && event.notification.data && event.notification.data.url) || '/?view=live';
  let targetUrl = new URL('/?view=live', self.location.origin).href;
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.href;
    }
  } catch {
    targetUrl = new URL('/?view=live', self.location.origin).href;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          if ('navigate' in client) {
            return client.navigate(targetUrl).then((navigated) => (navigated || client).focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
