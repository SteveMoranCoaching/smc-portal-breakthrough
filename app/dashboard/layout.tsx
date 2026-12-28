import { ReactNode } from "react"
import { redirect } from "next/navigation"
import BottomNav from "@/components/BottomNav"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import GlobalMessageNotifications from "@/components/GlobalMessageNotifications"
import PortalChatLayout from "@/components/messaging/PortalChatLayout"
import NotificationProvider from "@/components/notifications/NotificationProvider"
import NotificationPanel from "@/components/notifications/NotificationPanel"

export const dynamic = "force-dynamic"

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode
}) {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: isAthlete, error: membershipError } =
    await supabase.rpc("is_coaching_athlete")

  if (membershipError || isAthlete !== true) {
    redirect("/post-login")
  }

  const { count } = await supabase
    .from("messages")
    .select("*", {
      count: "exact",
      head: true,
    })
    .eq("recipient_id", user.id)
    .eq("read_by_client", false)

  const unreadClientMessages = count || 0

  return (
    <main className="min-h-screen bg-smc-bg text-smc-text">
            <NotificationProvider
        key={user.id}
        currentUserId={user.id}
      >
        <PortalChatLayout
          variant="athlete"
          mobileNav={
            <BottomNav
              unreadMessages={unreadClientMessages}
              currentUserId={user.id}
            />
          }
        >
          {children}
        </PortalChatLayout>

        <NotificationPanel />
      </NotificationProvider>

      <GlobalMessageNotifications
        currentUserId={user.id}
      />
    </main>
  )
}