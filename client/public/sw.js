self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'FoodBridge Alert';
  const options = {
    body: data.body || 'New campus surplus food update.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    data: { url: data.url || '/listings' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/listings';
  event.waitUntil(self.clients.openWindow(targetUrl));
});
