import { getCheckInWeek } from "@/lib/checkInWeek"

export type CheckInReminderKind =
  | "friday"
  | "sunday"

export function getCheckInReminderSchedule(
  now = new Date()
) {
  const week = getCheckInWeek(now)

  let kind: CheckInReminderKind | null = null

  if (
    week.dayOfWeek === 5 &&
    week.hour === 9
  ) {
    kind = "friday"
  }

  if (
    week.dayOfWeek === 0 &&
    week.hour === 18
  ) {
    kind = "sunday"
  }

  if (!kind) {
    return null
  }

  const eventKey =
    `checkin_reminder:${kind}:${week.weekKey}`

  return {
    kind,
    weekKey: week.weekKey,
    weekStart: week.weekStart,
    weekEnd: week.weekEnd,
    eventKey,

    title:
      kind === "friday"
        ? "Your check-in window is open!"
        : "Don't forget your weekly check-in!",

    body:
      kind === "friday"
        ? "Your weekly check-in is now available to submit. Complete it before midnight on Sunday."
        : "Your weekly check-in is due before midnight tonight. Head into your portal to complete and submit it.",

    url: "/dashboard/check-ins",
  }
}