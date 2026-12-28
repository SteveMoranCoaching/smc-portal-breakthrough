import "server-only"

import {
  createSupabaseAdminClient,
} from "@/lib/supabaseAdmin"

import {
  getCheckInReminderSchedule,
} from "@/lib/checkInReminderSchedule"

import { notifyUser } from "@/lib/notifyUser"

type ReminderOptions = {
  now?: Date
  dryRun?: boolean
}

export async function sendCheckInReminders({
  now = new Date(),
  dryRun = true,
}: ReminderOptions = {}) {
  const schedule = getCheckInReminderSchedule(now)

  if (!schedule) {
    return {
      status: "outside_delivery_window",
      dryRun,
      eligibleCount: 0,
    }
  }

  const admin = createSupabaseAdminClient()

  const activeClients: {
    user_id: string
    coach_id: string
  }[] = []

  const pageSize = 500

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await admin
      .from("clients")
      .select("user_id, coach_id")
      .eq("status", "Active")
      .not("user_id", "is", null)
      .not("coach_id", "is", null)
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(
        `Active client lookup failed: ${error.code}`
      )
    }

    activeClients.push(...(data || []))

    if (!data || data.length < pageSize) {
      break
    }
  }

  const athleteIds = [
    ...new Set(
      activeClients
        .filter(
          (client) =>
            client.user_id &&
            client.coach_id &&
            client.user_id !== client.coach_id
        )
        .map((client) => client.user_id)
    ),
  ]

  const eligibleAthleteIds: string[] = []

  let alreadySubmittedCount = 0
  let alreadyNotifiedCount = 0

  for (const athleteId of athleteIds) {
    if (schedule.kind === "sunday") {
      const { data, error } = await admin
        .from("check_ins")
        .select("id")
        .eq("user_id", athleteId)
        .gte("created_at", schedule.weekStart)
        .lt("created_at", schedule.weekEnd)
        .limit(1)
        .maybeSingle()

      if (error) {
        throw new Error(
          `Check-in lookup failed: ${error.code}`
        )
      }

      if (data) {
        alreadySubmittedCount++
        continue
      }
    }

    const { data: existingNotification, error } =
      await admin
        .from("notifications")
        .select("id")
        .eq("user_id", athleteId)
        .eq("event_key", schedule.eventKey)
        .limit(1)
        .maybeSingle()

    if (error) {
      throw new Error(
        `Notification lookup failed: ${error.code}`
      )
    }

    if (existingNotification) {
      alreadyNotifiedCount++
      continue
    }

    eligibleAthleteIds.push(athleteId)
  }

  const summary = {
    status: dryRun ? "dry_run" : "completed",
    dryRun,
    kind: schedule.kind,
    weekKey: schedule.weekKey,
    eventKey: schedule.eventKey,
    activeAthleteCount: athleteIds.length,
    alreadySubmittedCount,
    alreadyNotifiedCount,
    eligibleCount: eligibleAthleteIds.length,
  }

  if (dryRun) {
    return summary
  }

  let processedCount = 0
  let failedCount = 0

  for (const athleteId of eligibleAthleteIds) {
    try {
      await notifyUser({
        userId: athleteId,
        type: "checkin_reminder",
        title: schedule.title,
        body: schedule.body,
        url: schedule.url,
        eventKey: schedule.eventKey,
        tag: schedule.eventKey,
      })

      processedCount++
    } catch (error) {
      failedCount++

      console.error(
        "Scheduled check-in reminder failed:",
        error instanceof Error
          ? error.message
          : "Unknown error"
      )
    }
  }

  return {
    ...summary,
    processedCount,
    failedCount,
  }
}