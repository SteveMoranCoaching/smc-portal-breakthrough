"use client"

import { useNotifications } from "./NotificationProvider"

export default function NotificationBell({
  expanded = false,
  compact = false,
  tile = false,
}: {
  expanded?: boolean
  compact?: boolean
  tile?: boolean
}) {
  const {
    unreadCount,
    open,
    setOpen,
    refresh,
  } = useNotifications()

  return (
    <button
      type="button"
      aria-label={
        unreadCount > 0
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      aria-haspopup="dialog"
      aria-expanded={open}
      title="Notifications"
      onClick={() => {
        setOpen(!open)

        if (!open) {
          void refresh()
        }
      }}
      className={`relative flex shrink-0 items-center justify-center rounded-smc-md border border-smc-border bg-smc-card text-smc-gold transition-colors hover:border-smc-gold/50 hover:bg-smc-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-smc-gold ${
                 tile
          ? "min-h-[62px] min-w-0 w-full flex-col gap-1.5"
          : expanded
            ? "min-h-11 w-full gap-3 px-3"
            : compact
              ? "h-10 w-10"
              : "h-11 w-11"
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </svg>

            {expanded && !tile && (
        <span className="flex-1 text-left text-[13px] font-semibold">
          Notifications
        </span>
      )}

      {tile && (
        <span className="text-[10px] font-medium text-smc-muted">
          Alerts
        </span>
      )}

      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className={`smc-numeric flex h-5 min-w-5 items-center justify-center rounded-full bg-smc-gold px-1 text-[10px] font-bold leading-none text-black ${
            expanded
              ? ""
              : "absolute -right-1 -top-1 ring-2 ring-smc-black"
          }`}
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  )
}