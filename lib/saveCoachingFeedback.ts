import "server-only"

import { randomUUID } from "node:crypto"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import { notifyUser } from "@/lib/notifyUser"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const TABLES = {
  session: "session_completions",
  log: "workout_logs",
  video: "exercise_videos",
  checkin: "check_ins",
} as const

type FeedbackKind = keyof typeof TABLES

type FeedbackEntry = {
  kind: FeedbackKind
  id: string
  feedback: string
  markReviewed?: boolean
}

export async function saveCoachingFeedback(input: unknown) {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error("Authentication required.")
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "coach") {
    throw new Error("Coach access required.")
  }

  if (
    !Array.isArray(input) ||
    input.length === 0 ||
    input.length > 200
  ) {
    throw new Error("Invalid feedback submission.")
  }

  const entries: FeedbackEntry[] = []
  const seen = new Set<string>()

  for (const entry of input) {
    if (
      !entry ||
      !Object.prototype.hasOwnProperty.call(
        TABLES,
        entry.kind
      ) ||
      typeof entry.id !== "string" ||
      !UUID_PATTERN.test(entry.id) ||
      typeof entry.feedback !== "string" ||
      entry.feedback.length > 20000 ||
      (
        entry.markReviewed !== undefined &&
        typeof entry.markReviewed !== "boolean"
      )
    ) {
      throw new Error("Invalid feedback entry.")
    }

    const key = `${entry.kind}:${entry.id}`

    if (seen.has(key)) {
      throw new Error("Duplicate feedback entry.")
    }

    seen.add(key)

    entries.push({
      kind: entry.kind,
      id: entry.id,
      feedback: entry.feedback.trim(),
      markReviewed: entry.markReviewed === true,
    })
  }

  const isCheckIn = entries[0].kind === "checkin"

  if (
    entries.some(
      (entry) => (entry.kind === "checkin") !== isCheckIn
    ) ||
    (isCheckIn && entries.length !== 1)
  ) {
    throw new Error("Invalid feedback grouping.")
  }

  const prepared: {
    entry: FeedbackEntry
    table: string
    field: string
    previousFeedback: string | null
    athleteUserId: string
    changed: boolean
  }[] = []

  let athleteUserId = ""
  let sessionKey = ""

  for (const entry of entries) {
    const table = TABLES[entry.kind]

    const field =
      entry.kind === "video"
        ? "feedback"
        : "coach_feedback"

    const columns =
      entry.kind === "checkin"
        ? `id,user_id,${field}`
        : `id,user_id,programme_id,session_id,${field}`

    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("id", entry.id)
      .single()

    if (error || !data) {
      throw new Error(
        "Feedback record not found or access denied."
      )
    }

    const row = data as unknown as Record<string, any>

    if (!row.user_id) {
      throw new Error("Invalid athlete record.")
    }

    if (
      athleteUserId &&
      athleteUserId !== row.user_id
    ) {
      throw new Error(
        "Feedback must belong to the same athlete."
      )
    }

    athleteUserId = row.user_id

    if (!isCheckIn) {
      const rowSessionKey =
        `${row.programme_id}:${row.session_id}`

      if (sessionKey && sessionKey !== rowSessionKey) {
        throw new Error(
          "Feedback must belong to the same session."
        )
      }

      sessionKey = rowSessionKey
    }

    const previousFeedback =
      typeof row[field] === "string"
        ? row[field]
        : null

    prepared.push({
      entry,
      table,
      field,
      previousFeedback,
      athleteUserId: row.user_id,
      changed:
        entry.feedback !==
        (previousFeedback || "").trim(),
    })
  }

  const { data: client, error: clientError } =
    await supabase
      .from("clients")
      .select("id,user_id,coach_id")
      .eq("user_id", athleteUserId)
      .eq("coach_id", user.id)
      .maybeSingle()

  if (clientError || !client) {
    throw new Error("Assigned athlete access required.")
  }

  let changedFeedbackCount = 0
  let savedCount = 0

  const errors: string[] = []

  for (const item of prepared) {
    const { entry, table, field } = item

    const updateData: Record<string, any> = {}

    if (item.changed) {
      updateData[field] = entry.feedback

      if (
        entry.kind === "session" ||
        entry.kind === "log"
      ) {
        updateData.feedback_read =
          entry.feedback.length === 0
      }

      if (entry.kind === "checkin") {
        updateData.feedback_seen =
          entry.feedback.length === 0
      }
    }

    if (
      entry.markReviewed &&
      entry.kind !== "session"
    ) {
      updateData.reviewed = true
    }

    if (Object.keys(updateData).length === 0) {
      savedCount++
      continue
    }

    let query = supabase
      .from(table)
      .update(updateData)
      .eq("id", entry.id)
      .eq("user_id", athleteUserId)

    query =
      item.previousFeedback === null
        ? query.is(field, null)
        : query.eq(field, item.previousFeedback)

    const { data: updated, error } = await query
      .select("id")
      .maybeSingle()

    if (error || !updated) {
      errors.push(
        error?.message ||
          "Feedback changed elsewhere. Refresh and retry."
      )

      continue
    }

    savedCount++

    if (
      item.changed &&
      entry.feedback.length > 0
    ) {
      changedFeedbackCount++
    }
  }

  if (changedFeedbackCount > 0) {
    const category = isCheckIn
      ? "checkin_feedback"
      : "workout_feedback"

    try {
      await notifyUser({
        userId: athleteUserId,
        actorId: user.id,
        type: category,
        title: isCheckIn
          ? "New check-in feedback"
          : "New workout feedback",
        body: isCheckIn
          ? "Your coach has left feedback on your weekly check-in."
          : "Your coach has left feedback on your training.",
        url: isCheckIn
          ? "/dashboard/check-ins"
          : "/dashboard/workouts",
        eventKey: `${category}:${randomUUID()}`,
      })
    } catch (error) {
      console.error(
        "Coaching feedback notification failed:",
        error
      )
    }
  }

  return {
    success: errors.length === 0,
    savedCount,
    changedFeedbackCount,
    error: errors[0] || null,
  }
}