import { ReactNode } from "react"
import { redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import GlobalMessageNotifications from "@/components/GlobalMessageNotifications"
import CoachMobileNav from "@/components/CoachMobileNav"
import CoachDesktopNav from "@/components/CoachDesktopNav"
import type { CoachNavItem } from "@/components/ui/SMCCoachNavItem"
import { getReviewCounts } from "@/lib/coach/getReviewCounts"
import PortalChatLayout from "@/components/messaging/PortalChatLayout"
import NotificationProvider from "@/components/notifications/NotificationProvider"
import NotificationPanel from "@/components/notifications/NotificationPanel"

export const dynamic = "force-dynamic"

export default async function CoachLayout({
  children,
}: {
  children: ReactNode
}) {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "coach") {
    return (
      <main className="min-h-screen bg-black p-6 text-white">
        You do not have permission to view this page.
      </main>
    )
  }

  const { count: unreadMessages } = await supabase
    .from("messages")
    .select("*", { count: "exact", head: true })
    .eq("recipient_id", user.id)
    .eq("read_by_coach", false)

  const { count: clientCount } = await supabase
  .from("clients")
  .select("*", { count: "exact", head: true })
  .eq("coach_id", user.id)
  .eq("status", "Active")

  const reviewCounts = await getReviewCounts(supabase)
const reviewQueueCount = reviewCounts.total

  const { count: newEnquiryCount } = await supabase
  .from("coaching_enquiries")
  .select("*", { count: "exact", head: true })
  .eq("status", "new")

  const navItems: CoachNavItem[] = [
  {
    label: "Dashboard",
    href: "/coach",
    icon: "dashboard",
  },
  {
    label: "SMC Home",
    href: "/coach/smc-home",
    icon: "smc",
  },
  {
    label: "Review Queue",
    href: "/coach/review",
    icon: "review",
    badge: reviewQueueCount,
  },
  {
    label: "Messages",
    href: "/coach/messages",
    icon: "messages",
    badge: unreadMessages || 0,
  },
  {
    label: "Enquiries",
    href: "/coach/enquiries",
    icon: "mail",
    badge: newEnquiryCount || 0,
  },
  {
    label: "Clients",
    href: "/coach/clients",
    icon: "users",
    badge: clientCount || 0,
    mutedBadge: true,
  },
  {
    label: "Programming",
    href: "/coach/programmes",
    icon: "workout",
  },
  {
    label: "Calendar",
    href: "/coach/calendar",
    icon: "calendar",
  },
  {
    label: "Exercise Demos",
    href: "/coach/exercise-demos",
    icon: "play",
  },
    {
    label: "Media Manager",
    href: "/coach/media",
    icon: "media",
  },
  {
    label: "Settings",
    href: "/coach/settings",
    icon: "settings",
  },
]

      return (
    <main className="relative min-h-screen bg-smc-black text-white">
      <GlobalMessageNotifications
        currentUserId={user.id}
      />

            <NotificationProvider
        key={user.id}
        currentUserId={user.id}
      >
        <PortalChatLayout
          variant="coach"
          desktopNav={
            <CoachDesktopNav items={navItems} />
          }
          mobileNav={
            <CoachMobileNav items={navItems} />
          }
        >
          {children}
        </PortalChatLayout>

        <NotificationPanel />
      </NotificationProvider>
    </main>
  )
}