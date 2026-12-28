import "server-only"

import { randomUUID } from "node:crypto"

import {
  createSupabaseAdminClient,
} from "@/lib/supabaseAdmin"

import {
  sendPushNotification,
  type PushNotificationPayload,
} from "@/lib/sendPushNotification"

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferenceKey,
} from "@/lib/notificationPreferences"

export type NotificationCategory =
  | "message"
  | "community"
  | "workout_completed"
  | "checkin_submitted"
  | "workout_feedback"
  | "checkin_feedback"
  | "programme_assigned"
  | "programme_updated"
  | "workout_reminder"
  | "checkin_reminder"
  | "general"

type NotifyUserInput =
  Omit<PushNotificationPayload, "type"> & {
    userId: string
    actorId?: string
    type?: NotificationCategory
    eventKey?: string
  }

const CATEGORY_PREFERENCES: Partial<
  Record<
    NotificationCategory,
    NotificationPreferenceKey
  >
> = {
  message: "message_notifications",
  community: "community_notifications",
  programme_assigned: "programme_notifications",
  programme_updated: "programme_notifications",
  workout_reminder: "workout_reminders",
  checkin_reminder: "checkin_reminders",
}

export async function notifyUser({
  userId,
  actorId,
  title,
  body,
  url,
  type = "general",
  tag,
  messageId,
  eventKey,
}: NotifyUserInput) {
  const adminSupabase =
    createSupabaseAdminClient()

  const baseResult = {
    requestedUserId: userId,
    subscriptionCount: 0,
    sent: 0,
    failed: 0,
  }

  const { data: preferences, error: preferenceError } =
    await adminSupabase
      .from("notification_preferences")
      .select(`
        message_notifications,
        message_previews,
        community_notifications,
        workout_reminders,
        checkin_reminders,
        programme_notifications
      `)
      .eq("user_id", userId)
      .maybeSingle()

  if (preferenceError) {
    console.error(
      "Notification preference lookup failed:",
      preferenceError.code
    )

    return {
      ...baseResult,
      skipped: true,
      reason: "preferences_unavailable",
    }
  }

  const effectivePreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...preferences,
  }

  const preferenceKey =
    CATEGORY_PREFERENCES[type]

  if (
    preferenceKey &&
    !effectivePreferences[preferenceKey]
  ) {
    return {
      ...baseResult,
      skipped: true,
      reason: "disabled_by_user",
    }
  }

  const privateMessage =
    type === "message" &&
    !effectivePreferences.message_previews

  const safeTitle = Array.from(
    privateMessage
      ? "SMC Portal"
      : title.trim() || "SMC Portal"
  )
    .slice(0, 160)
    .join("")

  const safeBody = Array.from(
    privateMessage
      ? "You have a new message."
      : body
  )
    .slice(0, 1000)
    .join("")

  const safeUrl =
    typeof url === "string" &&
    url.startsWith("/") &&
    !url.startsWith("//") &&
    !url.includes("\\") &&
    !/[\u0000-\u001f\u007f]/.test(url) &&
    url.length <= 1000
      ? url
      : undefined

  const resolvedEventKey =
    eventKey ||
    (
      type === "message" && messageId
        ? `message:${messageId}`
        : `${type}:${randomUUID()}`
    )

  const { data: notification, error: insertError } =
    await adminSupabase
      .from("notifications")
      .insert({
        user_id: userId,
        actor_id: privateMessage
          ? null
          : actorId || null,
        category: type,
        title: safeTitle,
        body: safeBody,
        url: safeUrl || null,
        event_key: resolvedEventKey,
        push_status: "processing",
        push_attempted_at:
          new Date().toISOString(),
      })
      .select("id")
      .single()

  if (insertError?.code === "23505") {
    return {
      ...baseResult,
      skipped: true,
      reason: "duplicate_event",
    }
  }

  if (insertError || !notification) {
    console.error(
      "Notification history creation failed:",
      insertError?.code
    )

    throw new Error(
      "Unable to create notification"
    )
  }

    const notificationId = notification.id

  async function updateDeliveryStatus(
    status:
      | "sent"
      | "partial"
      | "failed"
      | "skipped",
    sent: number,
    failed: number
  ) {
    const { error } = await adminSupabase
      .from("notifications")
      .update({
        push_status: status,
        push_sent_count: sent,
        push_failed_count: failed,
      })
            .eq("id", notificationId)
      .eq("user_id", userId)

    if (error) {
      console.error(
        "Notification delivery status update failed:",
        error.code
      )
    }
  }

  const payload: PushNotificationPayload = {
    title: safeTitle,
    body: safeBody,
    url: safeUrl,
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
    await updateDeliveryStatus(
      "failed",
      0,
      0
    )

    return {
      ...baseResult,
      notificationId: notification.id,
      skipped: false,
      reason: "subscriptions_unavailable",
    }
  }

  if (!subscriptions?.length) {
    await updateDeliveryStatus(
      "skipped",
      0,
      0
    )

    return {
      ...baseResult,
      notificationId: notification.id,
      skipped: true,
      reason: "no_push_subscriptions",
    }
  }

  const results = await Promise.allSettled(
    subscriptions.map(
      (subscription) =>
        sendPushNotification(
          subscription,
          payload
        )
    )
  )

  const sent = results.filter(
    (result) =>
      result.status === "fulfilled"
  ).length

  const failed = results.filter(
    (result) =>
      result.status === "rejected"
  ).length

  const deliveryStatus =
    failed === 0
      ? "sent"
      : sent === 0
        ? "failed"
        : "partial"

  await updateDeliveryStatus(
    deliveryStatus,
    sent,
    failed
  )

  return {
    requestedUserId: userId,
    notificationId: notification.id,
    subscriptionCount: subscriptions.length,
    sent,
    failed,
    skipped: false,
  }
}