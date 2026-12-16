
self.addEventListener("push", function (event) {
  let data = {}

  try {
    data = event.data
      ? event.data.json()
      : {}
  } catch {
    data = {}
  }

  const title =
    data.title || "SMC Portal"

  const options = {
    body:
      data.body ||
      "You have a new update.",

    icon: "/brand/smc-icon-192.png",

    badge: "/brand/smc-icon-192.png",

    timestamp: Date.now(),

    data: {
      url: data.url || "/dashboard",
      type: data.type || "general",
      messageId: data.messageId || null,
    },
  }

  if (
    typeof data.tag === "string" &&
    data.tag
  ) {
    options.tag = data.tag
    options.renotify = true
  }

  event.waitUntil(
    self.registration.showNotification(
      title,
      options
    )
  )
})

self.addEventListener(
  "notificationclick",
  function (event) {
    event.notification.close()

    event.waitUntil(
      (async function () {
        let targetUrl

        try {
          targetUrl = new URL(
            event.notification.data?.url ||
              "/dashboard",
            self.location.origin
          )
        } catch {
          targetUrl = new URL(
            "/dashboard",
            self.location.origin
          )
        }

        if (
          targetUrl.origin !==
          self.location.origin
        ) {
          targetUrl = new URL(
            "/dashboard",
            self.location.origin
          )
        }

        const windowClients =
          await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true,
          })

        const exactWindow =
          windowClients.find(
            (client) =>
              client.url === targetUrl.href
          )

        if (exactWindow) {
          try {
            await exactWindow.focus()
            return
          } catch {
            // Continue to navigation fallback.
          }
        }

        const existingWindow =
          windowClients.find((client) => {
            try {
              return (
                new URL(client.url).origin ===
                self.location.origin
              )
            } catch {
              return false
            }
          })

        if (existingWindow) {
          try {
            const navigatedWindow =
              await existingWindow.navigate(
                targetUrl.href
              )

            if (navigatedWindow) {
              await navigatedWindow.focus()
              return
            }
          } catch {
            // Fall back to opening the portal.
          }
        }

        await self.clients.openWindow(
          targetUrl.href
        )
      })()
    )
  }
)
