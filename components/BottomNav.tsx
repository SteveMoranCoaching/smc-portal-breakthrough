"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { supabase } from "@/lib/supabase"

import SMCLogo from "@/components/brand/SMCLogo"
import SMCNavIcon, {
  type SMCNavIconName,
} from "@/components/ui/SMCNavIcon"

type NavItem = {
  label: string
  href: string
  icon: SMCNavIconName | "smc"
}

const navItems: NavItem[] = [
  { label: "Home", href: "/dashboard", icon: "home" },
  { label: "Calendar", href: "/dashboard/calendar", icon: "calendar" },
  { label: "Workout", href: "/dashboard/workouts", icon: "workout" },
  { label: "History", href: "/dashboard/history", icon: "history" },
  { label: "Messages", href: "/dashboard/messages", icon: "messages" },
  { label: "Community", href: "/dashboard/smc-home", icon: "smc" },
]

export default function BottomNav({
  unreadMessages = 0,
  currentUserId,
}: {
  unreadMessages?: number
  currentUserId?: string
}) {
  const pathname = usePathname()

  const [liveUnreadMessages, setLiveUnreadMessages] =
    useState(unreadMessages)

  useEffect(() => {
    setLiveUnreadMessages(unreadMessages)
  }, [unreadMessages])

  useEffect(() => {
    if (!currentUserId) return

    async function refreshUnreadMessages() {
      const { count, error } = await supabase
        .from("messages")
        .select("*", { count: "exact", head: true })
        .eq("recipient_id", currentUserId)
        .eq("read_by_client", false)

      if (!error) {
        setLiveUnreadMessages(count || 0)
      }
    }

    const channel = supabase
      .channel(`bottom-nav-unread-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
        },
        () => {
          refreshUnreadMessages()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentUserId])

  return (
    <nav
      aria-label="Client navigation"
      className="smc-competition fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1"
    >
      <div className="mx-auto max-w-md rounded-smc-xl border border-smc-border bg-smc-panel/95 p-2 shadow-[0_-10px_35px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        <div className="grid grid-cols-6 items-center gap-0.5">
          {navItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`)

            const isMessages =
              item.href === "/dashboard/messages"

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                aria-label={
                  isMessages && liveUnreadMessages > 0
                    ? `Messages, ${liveUnreadMessages} unread`
                    : item.label
                }
                className={`relative flex min-h-[56px] min-w-0 flex-col items-center justify-center rounded-smc-md px-0.5 py-2 transition-colors duration-200 motion-safe:active:scale-[0.98] ${
                  isActive
                    ? "bg-smc-gold/10 text-smc-gold"
                    : "text-smc-muted hover:bg-smc-card-soft hover:text-white"
                }`}
              >
                <div className="flex h-6 items-center justify-center">
                  {item.icon === "smc" ? (
                    <SMCLogo
                      size={30}
                      decorative
                      variant="gold"
                    />
                  ) : (
                    <SMCNavIcon
                      name={item.icon}
                      size={21}
                    />
                  )}
                </div>

                <span className="mt-1.5 whitespace-nowrap text-[9px] font-medium leading-none tracking-tight">
                  {item.label}
                </span>

                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-0.5 w-4 rounded-full transition-colors ${
                    isActive
                      ? "bg-smc-gold"
                      : "bg-transparent"
                  }`}
                />

                {isMessages && liveUnreadMessages > 0 && (
                  <span
                    aria-hidden="true"
                    className="smc-numeric absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-smc-gold px-1 text-[9px] font-bold leading-none text-black ring-2 ring-smc-panel"
                  >
                    {liveUnreadMessages > 9
                      ? "9+"
                      : liveUnreadMessages}
                  </span>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}