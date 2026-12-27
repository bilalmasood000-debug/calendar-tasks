// Shows reminders when the app is closed. Newer iPhones show them without
// this file, and then the event may come without any data.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, tag, navigate } = event.data.json().notification;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icon-192.png",
      data: { url: navigate },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(([open]) =>
        open
          ? open.focus()
          : self.clients.openWindow(event.notification.data.url),
      ),
  );
});
