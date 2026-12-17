
import "server-only"

import {
  createSupabaseAdminClient,
} from "@/lib/supabaseAdmin"

import {
  sendPushNotification,
  type PushNotificationPayload,
} from "@/lib/sendPushNotification"

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "@/lib/notificationPreferences"

type NotificationCategory =
  | "message"
  | "community"
  | "general"

type NotifyUserInput =
  Omit<PushNotificationPayload, "type"> & {
    userId: string
    type?: NotificationCategory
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

  const { data: preferences, error: preferenceError } =
    await adminSupabase
      .from("notification_preferences")
      .select(`
        message_notifications,
        message_previews,
        community_notifications
      `)
      .eq("user_id", userId)
      .maybeSingle()

  if (preferenceError) {
    console.error(
      "Notification preference lookup failed:",
      preferenceError.code
    )

    return {
      requestedUserId: userId,
      subscriptionCount: 0,
      sent: 0,
      failed: 0,
      skipped: true,
      reason: "preferences_unavailable",
    }
  }

  const effectivePreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...preferences,
  }

  const notificationsDisabled =
    (
      type === "message" &&
      !effectivePreferences.message_notifications
    ) ||
    (
      type === "community" &&
      !effectivePreferences.community_notifications
    )

  if (notificationsDisabled) {
    return {
      requestedUserId: userId,
      subscriptionCount: 0,
      sent: 0,
      failed: 0,
      skipped: true,
      reason: "disabled_by_user",
    }
  }

  const privateMessage =
    type === "message" &&
    !effectivePreferences.message_previews

  const payload: PushNotificationPayload = {
    title: privateMessage
      ? "SMC Portal"
      : title,

    body: privateMessage
      ? "You have a new message."
      : body,

    url,

    type: type === "message"
      ? "message"
      : "general",

    tag: privateMessage
      ? "smc-private-message"
      : tag,

    messageId,
  }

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
        sendPushNotification(
          subscription,
          payload
        )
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
    skipped: false,
  }
}