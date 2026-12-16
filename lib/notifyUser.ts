
import "server-only"

import {
  createSupabaseAdminClient,
} from "@/lib/supabaseAdmin"

import {
  sendPushNotification,
  type PushNotificationPayload,
} from "@/lib/sendPushNotification"

type NotifyUserInput =
  PushNotificationPayload & {
    userId: string
  }

export async function notifyUser({
  userId,
  title,
  body,
  url,
  type = "general",
  tag,
  messageId,
}: NotifyUserInput) {
  const adminSupabase =
    createSupabaseAdminClient()

  const { data: subscriptions, error } =
    await adminSupabase
      .from("notification_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", userId)

  if (error) {
    throw new Error(error.message)
  }

  const results = await Promise.allSettled(
    (subscriptions || []).map(
      (subscription) =>
        sendPushNotification(subscription, {
          title,
          body,
          url,
          type,
          tag,
          messageId,
        })
    )
  )

  return {
    requestedUserId: userId,
    subscriptionCount:
      subscriptions?.length || 0,
    sent: results.filter(
      (result) =>
        result.status === "fulfilled"
    ).length,
    failed: results.filter(
      (result) =>
        result.status === "rejected"
    ).length,
  }
}
