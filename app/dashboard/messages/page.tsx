
import Link from "next/link"

import {
  createSupabaseServerClient,
} from "@/lib/supabaseServer"

import ConversationView from "@/components/messaging/ConversationView"

import NotificationPermissionButton from "@/components/NotificationPermissionButton"

import {
  getInitialConversation,
} from "@/lib/messaging/getInitialConversation"

export const dynamic = "force-dynamic"

export default async function ClientMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{
    message?: string | string[]
  }>
}) {
  const query = await searchParams

  const requestedMessageId =
    typeof query.message === "string"
      ? query.message
      : null

  const supabase =
    await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return (
      <div className="space-y-4 p-6 text-white">
        <Link
          href="/login"
          className="text-sm text-smc-gold"
        >
          Sign in
        </Link>

        <p>You must be logged in.</p>
      </div>
    )
  }

  const { data: client } = await supabase
    .from("clients")
    .select("coach_id")
    .eq("user_id", user.id)
    .single()

  const coachId = client?.coach_id

  if (!coachId) {
    return (
      <div className="space-y-4 p-6 text-white">
        <Link
          href="/dashboard"
          className="text-sm text-smc-gold"
        >
          ← Back to Dashboard
        </Link>

        <p className="text-white/60">
          Coach account not linked yet.
        </p>
      </div>
    )
  }

  const {
    initialPage,
    targetMessageId,
  } = await getInitialConversation(
    supabase,
    {
      clientUserId: user.id,
      currentUserId: user.id,
      recipientId: coachId,
    },
    requestedMessageId
  )

  return (
    <ConversationView
      key={`${user.id}:${coachId}:${targetMessageId || "latest"}`}
      clientUserId={user.id}
      currentUserId={user.id}
      recipientId={coachId}
      otherUserName="Steve"
      avatarUrl="/images/steve-avatar.jpeg"
      backHref="/dashboard"
      isCoach={false}
      initialPage={initialPage}
      targetMessageId={targetMessageId}
      headerActions={
        <NotificationPermissionButton />
      }
    />
  )
}