"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import SMCLogo from "@/components/brand/SMCLogo"
import SMCNavIcon from "@/components/ui/SMCNavIcon"
import SMCCoachNavItem, {
  type CoachNavItem,
} from "@/components/ui/SMCCoachNavItem"
import NotificationBell from "@/components/notifications/NotificationBell"

export default function CoachMobileNav({
  items,
}: {
  items: CoachNavItem[]
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const hasNotifications = items.some(
    (item) =>
      !item.mutedBadge &&
      typeof item.badge === "number" &&
      item.badge > 0
  )

  return (
    <>
      <header className="smc-competition mb-5 flex items-center justify-between rounded-smc-lg border border-smc-border bg-smc-panel p-4 lg:hidden">

        <div className="flex min-w-0 items-center gap-3">
          <SMCLogo size={48} decorative />

          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-smc-gold">
              Steve Moran Coaching
            </p>

            <h1 className="mt-1 text-lg font-semibold tracking-tight text-white">
              Coach Portal
            </h1>
          </div>
        </div>

                <div className="ml-2 flex shrink-0 items-center gap-2">
          <NotificationBell />

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={open}
            aria-controls="coach-mobile-menu"
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-smc-md border border-smc-border bg-smc-card text-smc-gold transition-colors hover:bg-smc-gold/10"
          >
            <SMCNavIcon name="menu" size={22} />

            {hasNotifications && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-smc-gold" />
            )}
          </button>
        </div>
      </header>

      {open && (
        <div className="smc-competition fixed inset-0 z-[200] lg:hidden">

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation menu"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <aside
            id="coach-mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Coach navigation"
            className="absolute right-0 top-0 flex h-dvh w-[min(340px,88vw)] flex-col border-l border-smc-border bg-smc-black shadow-[-20px_0_70px_rgba(0,0,0,0.7)]"
          >

            <div className="flex items-center justify-between border-b border-smc-border p-5">
              <div className="flex items-center gap-3">
                <SMCLogo size={48} decorative />

                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-smc-gold">
                    Steve Moran Coaching
                  </p>

                  <h2 className="mt-1 text-lg font-semibold text-white">
                    Navigation
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-smc-md border border-smc-border text-smc-muted hover:text-white"
              >
                <SMCNavIcon name="close" size={20} />
              </button>
            </div>

            <nav
              aria-label="Coach pages"
              className="min-h-0 flex-1 space-y-1 overflow-y-auto p-4"
            >
              {items.map((item) => (
                <SMCCoachNavItem
                  key={item.href}
                  item={item}
                  onClick={() => setOpen(false)}
                />
              ))}
            </nav>

            <div className="border-t border-smc-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <form action="/auth/sign-out" method="post">
                <button
                  type="submit"
                  className="flex min-h-12 w-full items-center gap-3 rounded-smc-md px-3 text-sm font-medium text-smc-muted transition-colors hover:bg-smc-danger/10 hover:text-smc-danger"
                >
                  <SMCNavIcon name="logout" size={20} />
                  Log Out
                </button>
              </form>
            </div>

          </aside>
        </div>
      )}
    </>
  )
}