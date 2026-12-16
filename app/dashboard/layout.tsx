
import { ReactNode } from "react"
import BottomNav from "@/components/BottomNav"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import GlobalMessageNotifications from "@/components/GlobalMessageNotifications"
import PortalChatLayout from "@/components/messaging/PortalChatLayout"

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

  let unreadClientMessages = 0

  if (user) {
    const { count } = await supabase
      .from("messages")
      .select("*", {
        count: "exact",
        head: true,
      })
      .eq("recipient_id", user.id)
      .eq("read_by_client", false)

    unreadClientMessages = count || 0
  }

  return (
    <main className="min-h-screen bg-smc-bg text-smc-text">
      <PortalChatLayout
        variant="athlete"
        mobileNav={
          <BottomNav
            unreadMessages={unreadClientMessages}
            currentUserId={user?.id}
          />
        }
      >
        {children}
      </PortalChatLayout>

      <GlobalMessageNotifications
        currentUserId={user?.id}
      />
    </main>
  )
}
