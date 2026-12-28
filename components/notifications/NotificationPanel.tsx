"use client"

import {
  useEffect,
  useRef,
} from "react"

import {
  usePathname,
  useRouter,
} from "next/navigation"

import {
  useNotifications,
  type PortalNotification,
} from "./NotificationProvider"

function NotificationIcon({
  category,
}: {
  category: string
}) {
  let paths

  switch (category) {
    case "message":
      paths = (
        <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
      )
      break

    case "workout_completed":
    case "workout_feedback":
    case "workout_reminder":
      paths = (
        <>
          <path d="m6.5 17.5 11-11" />
          <path d="m3 14 7 7M14 3l7 7" />
          <path d="m5 12 7 7M12 5l7 7" />
          <path d="m3 21 2-2M19 5l2-2" />
        </>
      )
      break

    case "checkin_submitted":
    case "checkin_feedback":
    case "checkin_reminder":
      paths = (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <rect x="9" y="2" width="6" height="4" rx="1" />
          <path d="m9 13 2 2 4-4" />
        </>
      )
      break

    case "community":
      paths = (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20v-2a6 6 0 0 1 12 0v2" />
          <path d="M16 5a3 3 0 0 1 0 6M21 20v-2a6 6 0 0 0-4-5.7" />
        </>
      )
      break

    default:
      paths = (
        <>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </>
      )
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths}
    </svg>
  )
}

function formatTime(value: string) {
  const date = new Date(value)

  const minutes = Math.max(
    0,
    Math.floor(
      (Date.now() - date.getTime()) / 60000
    )
  )

  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)

  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)

  if (days < 7) {
    return days === 1
      ? "Yesterday"
      : `${days} days ago`
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() !== new Date().getFullYear()
        ? "numeric"
        : undefined,
  })
}

export default function NotificationPanel() {
  const router = useRouter()
  const pathname = usePathname()

  const dialogRef = useRef<HTMLDialogElement>(null)

  const {
    notifications,
    unreadCount,
    open,
    loading,
    saving,
    error,
    filter,
    hasMore,
    setOpen,
    setFilter,
    refresh,
    loadMore,
    markRead,
    markAllRead,
  } = useNotifications()

  useEffect(() => {
    setOpen(false)
  }, [pathname, setOpen])

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) return

    if (open && !dialog.open) {
      dialog.showModal()
    }

    if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  async function openNotification(
    notification: PortalNotification
  ) {
    if (!notification.read_at) {
      const success = await markRead(notification.id)

      if (!success) return
    }

    const url = notification.url

    if (
      url &&
      url.startsWith("/") &&
      !url.startsWith("//") &&
      !url.includes("\\") &&
      !/[\u0000-\u001f\u007f]/.test(url)
    ) {
      setOpen(false)
      router.push(url)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="notification-panel-title"
      onCancel={(event) => {
        event.preventDefault()
        setOpen(false)
      }}
      onClose={() => setOpen(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setOpen(false)
        }
      }}
      className="smc-competition fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-smc-border bg-smc-black p-0 text-white shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-6 sm:max-h-[calc(100dvh-3rem)] sm:w-[420px] sm:rounded-smc-xl"
    >
      <section className="flex max-h-[85dvh] flex-col sm:max-h-[calc(100dvh-3rem)]">
        <header className="shrink-0 border-b border-smc-border p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-smc-gold">
                SMC Portal
              </p>

              <h2
                id="notification-panel-title"
                className="mt-1 text-xl font-semibold tracking-tight"
              >
                Notifications
              </h2>

              <p className="mt-1 text-xs text-smc-muted">
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                  : "You're all caught up"}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close notifications"
              onClick={() => setOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-smc-md border border-smc-border text-smc-muted hover:text-white"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-smc-md border border-smc-border bg-smc-panel p-1">
              {(["all", "unread"] as const).map(
                (value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`rounded-smc-md px-3 py-2 text-xs font-semibold transition-colors ${
                      filter === value
                        ? "bg-smc-gold text-black"
                        : "text-smc-muted hover:text-white"
                    }`}
                  >
                    {value === "all"
                      ? "All"
                      : `Unread (${unreadCount})`}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              disabled={saving || unreadCount === 0}
              onClick={() => void markAllRead()}
              className="text-xs font-semibold text-smc-gold hover:underline disabled:cursor-not-allowed disabled:opacity-40"
            >
              Mark all as read
            </button>
          </div>
        </header>

        <div
          aria-busy={loading}
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3"
        >
          {error && (
            <div
              role="alert"
              className="rounded-smc-md border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
            >
              {error}

              <button
                type="button"
                onClick={() => void refresh()}
                className="ml-2 font-semibold underline"
              >
                Refresh
              </button>
            </div>
          )}

          {loading && notifications.length === 0 && (
            <p className="py-12 text-center text-sm text-smc-muted">
              Loading notifications...
            </p>
          )}

          {!loading &&
            !error &&
            notifications.length === 0 && (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-smc-border bg-smc-panel text-smc-gold">
                  <NotificationIcon category="general" />
                </div>

                <p className="text-sm font-semibold">
                  {filter === "unread"
                    ? "You're all caught up"
                    : "No notifications yet"}
                </p>

                <p className="text-xs leading-relaxed text-smc-muted">
                  {filter === "unread"
                    ? "Your unread notifications will appear here."
                    : "Your latest SMC updates will appear here."}
                </p>
              </div>
            )}

          {notifications.map((notification) => {
            const unread = !notification.read_at

            return (
              <article
                key={notification.id}
                className={`rounded-smc-lg border transition-colors ${
                  unread
                    ? "border-smc-gold/25 bg-smc-gold/[0.06]"
                    : "border-smc-border bg-smc-panel"
                }`}
              >
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void openNotification(notification)
                  }
                  className="flex w-full items-start gap-3 p-3 text-left hover:bg-white/[0.03] disabled:opacity-70"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-smc-md border border-smc-gold/20 bg-smc-gold/10 text-smc-gold">
                    <NotificationIcon
                      category={notification.category}
                    />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold text-white">
                      {notification.title}
                    </span>

                    <span className="mt-1 block break-words text-xs leading-relaxed text-smc-muted">
                      {notification.body}
                    </span>

                    <span className="mt-2 block text-[10px] text-smc-muted">
                      {formatTime(
                        notification.created_at
                      )}
                    </span>
                  </span>

                  {unread && (
                    <span
                      aria-label="Unread"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-smc-gold"
                    />
                  )}
                </button>

                {unread && (
                  <div className="flex justify-end px-3 pb-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void markRead(notification.id)
                      }
                      className="text-[10px] font-medium text-smc-gold hover:underline disabled:opacity-40"
                    >
                      Mark as read
                    </button>
                  </div>
                )}
              </article>
            )
          })}

          {hasMore && (
            <button
              type="button"
              disabled={loading}
              onClick={loadMore}
              className="w-full rounded-smc-md border border-smc-border py-3 text-xs font-semibold text-smc-gold hover:bg-smc-gold/10 disabled:opacity-50"
            >
              {loading
                ? "Loading..."
                : "Load more notifications"}
            </button>
          )}
        </div>

        <footer className="shrink-0 border-t border-smc-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-smc-muted">
            Steve Moran Coaching
          </p>
        </footer>
      </section>
    </dialog>
  )
}