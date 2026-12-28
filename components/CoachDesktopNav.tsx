import SMCLogo from "@/components/brand/SMCLogo"
import SMCNavIcon from "@/components/ui/SMCNavIcon"
import NotificationBell from "@/components/notifications/NotificationBell"

import SMCCoachNavItem, {
  type CoachNavItem,
} from "@/components/ui/SMCCoachNavItem"

export default function CoachDesktopNav({
  items,
}: {
  items: CoachNavItem[]
}) {
  return (
    <aside className="smc-competition hidden w-[245px] shrink-0 border-r border-smc-border bg-smc-black lg:block">
      <div className="sticky top-0 flex h-dvh flex-col px-3 py-4">

        {/* Brand */}
        <div className="mb-3 flex shrink-0 flex-col items-center border-b border-smc-border pb-3">
          <SMCLogo size={72} decorative />

          <p className="mt-3 text-sm font-bold uppercase tracking-[0.16em] text-white">
            Steve <span className="text-smc-gold">Moran</span>
          </p>

          <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.35em] text-smc-gold">
            Coaching
          </p>

          <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.2em] text-smc-muted">
            Coach Portal
          </p>
        </div>

                {/* Notifications */}
        <div className="mb-3 shrink-0">
          <NotificationBell expanded />
        </div>

        {/* Navigation */}
        <nav
          aria-label="Coach navigation"
          className="min-h-0 flex-1 space-y-0.5 overflow-y-auto"
        >
          {items.map((item) => (
            <SMCCoachNavItem
              key={item.href}
              item={item}
              compact
            />
          ))}
        </nav>

        {/* Footer */}
        <div className="mt-3 shrink-0 border-t border-smc-border pt-3">
          <form action="/auth/sign-out" method="post">
            <button
              type="submit"
              className="flex min-h-10 w-full items-center gap-2.5 rounded-smc-md px-2.5 text-[13px] font-medium text-smc-muted transition-colors hover:bg-smc-danger/10 hover:text-smc-danger"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                <SMCNavIcon name="logout" size={18} />
              </span>

              Log Out
            </button>
          </form>
        </div>

      </div>
    </aside>
  )
}