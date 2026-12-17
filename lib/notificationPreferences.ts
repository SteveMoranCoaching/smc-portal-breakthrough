
export type NotificationPreferences = {
  message_notifications: boolean
  message_previews: boolean
  community_notifications: boolean
  workout_reminders: boolean
  checkin_reminders: boolean
  programme_notifications: boolean
}

export type NotificationPreferenceKey =
  keyof NotificationPreferences

export const DEFAULT_NOTIFICATION_PREFERENCES:
  NotificationPreferences = {
    message_notifications: true,
    message_previews: true,
    community_notifications: true,
    workout_reminders: true,
    checkin_reminders: true,
    programme_notifications: true,
  }

export const NOTIFICATION_PREFERENCE_KEYS = [
  "message_notifications",
  "message_previews",
  "community_notifications",
  "workout_reminders",
  "checkin_reminders",
  "programme_notifications",
] as const

export function isNotificationPreferenceKey(
  value: unknown
): value is NotificationPreferenceKey {
  return (
    typeof value === "string" &&
    NOTIFICATION_PREFERENCE_KEYS.some(
      (key) => key === value
    )
  )
}
