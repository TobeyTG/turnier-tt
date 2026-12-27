// Runs without a page: shows a call from src/backend/push.ts, a tap opens the player's matches.
self.addEventListener("push", (event) => {
  const { title, body, tag, url } = event.data.json();
  const options = { body, tag, renotify: true, icon: "/icon-192.png", data: { url } };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Always the player's page: an open tab may meanwhile show another one, and the browser does not say so.
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
