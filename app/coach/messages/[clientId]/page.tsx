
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

export default async function CoachClientMessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ clientId: string }>
  searchParams: Promise<{
    message?: string | string[]
  }>
}) {
  const { clientId } = await params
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
      <div className="p-6 text-white">
        You must be logged in.
      </div>
    )
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "coach") {
    return (
      <div className="p-6 text-white">
        Coach access only.
      </div>
    )
  }

  const validId =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      clientId
    )

  if (!validId) {
    return (
      <div className="space-y-4 p-6">
        <Link
          href="/coach/messages"
          className="text-sm text-smc-gold"
        >
          ← Back to Messages
        </Link>

        <p>Invalid conversation.</p>
      </div>
    )
  }

  const { data: client, error: clientError } =
    await supabase
      .from("clients")
      .select("id, user_id, name, email, coach_id")
      .or(
        `id.eq.${clientId},user_id.eq.${clientId}`
      )
      .eq("coach_id", user.id)
      .single()

  if (clientError || !client?.user_id) {
    return (
      <div className="space-y-4 p-6">
        <Link
          href="/coach/messages"
          className="text-sm text-smc-gold"
        >
          ← Back to Messages
        </Link>

        <p className="text-white/60">
          This conversation is unavailable.
        </p>
      </div>
    )
  }

  const clientUserId = client.user_id

  const clientName =
    client.name || client.email || "Client"

  const {
    initialPage,
    targetMessageId,
  } = await getInitialConversation(
    supabase,
    {
      clientUserId,
      currentUserId: user.id,
      recipientId: clientUserId,
    },
    requestedMessageId
  )

  return (
    <ConversationView
      key={`${user.id}:${clientUserId}:${targetMessageId || "latest"}`}
      clientUserId={clientUserId}
      currentUserId={user.id}
      recipientId={clientUserId}
      otherUserName={clientName}
      backHref="/coach/messages"
      isCoach={true}
      initialPage={initialPage}
      targetMessageId={targetMessageId}
      headerActions={
        <NotificationPermissionButton />
      }
    />
  )
}