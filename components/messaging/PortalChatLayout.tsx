
"use client"

import {
  type ReactNode,
  useEffect,
} from "react"
import { usePathname } from "next/navigation"
import NotificationBell from "@/components/notifications/NotificationBell"
import SMCLogo from "@/components/brand/SMCLogo"

type PortalChatLayoutProps = {
  variant: "coach" | "athlete"
  children: ReactNode
  mobileNav: ReactNode
  desktopNav?: ReactNode
}

export default function PortalChatLayout({
  variant,
  children,
  mobileNav,
  desktopNav,
}: PortalChatLayoutProps) {
  const pathname = usePathname()

  const isConversation =
    variant === "coach"
      ? /^\/coach\/messages\/[^/]+\/?$/.test(
          pathname
        )
      : /^\/dashboard\/messages\/?$/.test(
          pathname
        )

  useEffect(() => {
    if (!isConversation) return

    const mediaQuery = window.matchMedia(
      "(max-width: 1023px)"
    )

    const previousBodyOverflow =
      document.body.style.overflow

    const previousHtmlOverflow =
      document.documentElement.style.overflow

    function updateScrollLock() {
      if (mediaQuery.matches) {
        document.body.style.overflow = "hidden"

        document.documentElement.style.overflow =
          "hidden"
      } else {
        document.body.style.overflow =
          previousBodyOverflow

        document.documentElement.style.overflow =
          previousHtmlOverflow
      }
    }

    updateScrollLock()

    mediaQuery.addEventListener(
      "change",
      updateScrollLock
    )

    return () => {
      document.body.style.overflow =
        previousBodyOverflow

      document.documentElement.style.overflow =
        previousHtmlOverflow

      mediaQuery.removeEventListener(
        "change",
        updateScrollLock
      )
    }
  }, [isConversation])

  if (variant === "coach") {
    return (
      <div
        className={
          isConversation
            ? "relative mx-auto flex min-h-0 w-full max-w-[1500px] lg:min-h-screen"
            : "relative mx-auto flex min-h-screen w-full max-w-[1500px]"
        }
      >
        {desktopNav}

        <section
          className={
            isConversation
              ? "flex min-h-0 min-w-0 flex-1 flex-col lg:px-7 lg:py-6"
              : "flex min-w-0 flex-1 flex-col px-4 py-5 pb-28 sm:px-6 lg:px-7 lg:pb-8"
          }
        >
          {!isConversation && mobileNav}

          <div className="w-full min-w-0">
            {children}
          </div>
        </section>
      </div>
    )
  }

  return (
    <>
            <div
        className={
          isConversation
            ? "mx-auto min-h-0 w-full lg:max-w-3xl lg:px-4 lg:py-6"
            : "mx-auto min-h-screen w-full max-w-md px-4 pb-32 pt-5"
        }
      >
                {!isConversation && pathname !== "/dashboard" && (
          <header className="smc-competition mb-4 flex items-center justify-between rounded-smc-lg border border-smc-border bg-smc-panel px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <SMCLogo size={40} decorative />

              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-smc-gold">
                  Steve Moran Coaching
                </p>

                <p className="mt-0.5 text-sm font-semibold text-white">
                  Athlete Portal
                </p>
              </div>
            </div>

            <NotificationBell />
          </header>
        )}

        {children}
      </div>

      {!isConversation && mobileNav}
    </>
  )
}
