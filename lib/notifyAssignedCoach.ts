import "server-only"

import {
  createSupabaseAdminClient,
} from "@/lib/supabaseAdmin"

import { notifyUser } from "@/lib/notifyUser"

type CoachNotificationInput = {
  athleteUserId: string
  type:
    | "workout_completed"
    | "checkin_submitted"
  eventKey: string
  url: string
}

export async function notifyAssignedCoach({
  athleteUserId,
  type,
  eventKey,
  url,
}: CoachNotificationInput) {
  try {
    const admin = createSupabaseAdminClient()

    const { data: client, error } =
      await admin
        .from("clients")
        .select("user_id, coach_id, name")
        .eq("user_id", athleteUserId)
        .eq("status", "Active")
        .maybeSingle()

    if (error) {
      console.error(
        "Assigned coach lookup failed:",
        error.code
      )
      return null
    }

    if (
      !client?.coach_id ||
      client.coach_id === athleteUserId
    ) {
      return null
    }

    const athleteName =
      client.name?.trim() || "An athlete"

    const title =
      type === "workout_completed"
        ? `${athleteName} completed a workout`
        : `${athleteName} submitted a check-in`

    const body =
      type === "workout_completed"
        ? "A training session is ready for review."
        : "A weekly check-in is ready for review."

    return await notifyUser({
      userId: client.coach_id,
      actorId: athleteUserId,
      title,
      body,
      url,
      type,
      eventKey,
      tag: eventKey,
    })
  } catch (error) {
    console.error(
      "Assigned coach notification failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    )

    return null
  }
}