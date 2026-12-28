"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requireAssignedClient } from "@/lib/coach/requireAssignedClient"
import { checkForPBs } from "@/lib/pbs"
import { isMainExercise } from "@/lib/exerciseSections"

type SetEntry = {
  weight?: string
  bodyweight?: string
  height?: string
  speed?: string
  distance?: string
  reps?: string
  time?: string
  calories?: string
  rounds?: string
  rpe?: string
}

type ExerciseEntry = {
  exerciseName?: string
  notes?: string
  sets?: SetEntry[]
}

function cleanField(value: unknown) {
  return String(value || "").trim()
}

function hasUsefulSet(set: SetEntry) {
  return Boolean(
    cleanField(set.weight) ||
      cleanField(set.bodyweight) ||
      cleanField(set.height) ||
      cleanField(set.speed) ||
      cleanField(set.distance) ||
      cleanField(set.reps) ||
      cleanField(set.time) ||
      cleanField(set.calories) ||
      cleanField(set.rounds) ||
      cleanField(set.rpe)
  )
}

export async function addCoachSession(
  formData: FormData,
  returnResult = false
) {
  const clientId = String(formData.get("clientId") || "")
  const programmeId = String(formData.get("programmeId") || "")
  const sessionId = String(formData.get("sessionId") || "")
  const sessionNotes = String(formData.get("sessionNotes") || "").trim()
  const sessionRatingRaw = String(formData.get("sessionRating") || "").trim()
  const durationMinutesRaw = String(formData.get("durationMinutes") || "").trim()
  const entriesJson = String(formData.get("entriesJson") || "[]")

  if (!clientId || !programmeId || !sessionId) {
    redirect(
      `/coach/${clientId || ""}?coachSessionError=${encodeURIComponent(
        "Missing client, programme or session"
      )}`
    )
  }

  const { user, client, admin } =
  await requireAssignedClient(clientId)

  let entries: ExerciseEntry[] = []

  try {
    entries = JSON.parse(entriesJson)
  } catch {
    redirect(
      `/coach/${clientId}?coachSessionError=${encodeURIComponent(
        "Could not read submitted session data"
      )}`
    )
  }

  const cleanEntries = entries
    .map((entry) => ({
      exerciseName: String(entry.exerciseName || "").trim(),
      notes: String(entry.notes || "").trim(),
      sets: Array.isArray(entry.sets)
  ? entry.sets
      .map((set) => ({
        weight: cleanField(set.weight),
        bodyweight: cleanField(set.bodyweight),
        height: cleanField(set.height),
        speed: cleanField(set.speed),
        distance: cleanField(set.distance),
        reps: cleanField(set.reps),
        time: cleanField(set.time),
        calories: cleanField(set.calories),
        rounds: cleanField(set.rounds),
        rpe: cleanField(set.rpe),
      }))
      .filter(hasUsefulSet)
  : [],
    }))
    .filter((entry) => entry.exerciseName && entry.sets.length > 0)

  if (cleanEntries.length === 0) {
    redirect(
      `/coach/${clientId}?coachSessionError=${encodeURIComponent(
        "No completed sets were entered"
      )}`
    )
  }

  const { data: programme, error: programmeError } = await admin
  .from("programmes")
  .select("id")
  .eq("id", programmeId)
  .eq("user_id", client.user_id)
  .single()

if (programmeError || !programme) {
  throw new Error("Programme does not belong to this client.")
}

const { data: workoutSession, error: workoutSessionError } = await admin
  .from("programme_sessions")
  .select("id, exercises")
  .eq("id", sessionId)
  .eq("programme_id", programmeId)
  .single()

if (workoutSessionError || !workoutSession) {
  throw new Error("Workout session could not be verified.")
}

const exercises = Array.isArray(workoutSession.exercises)
  ? workoutSession.exercises
  : []

const exerciseNames = exercises
  .filter(isMainExercise)
  .map((exercise: any) => exercise.name)
  .filter(Boolean)

const historicalLogsByExercise: Record<string, any[]> = {}

if (exerciseNames.length > 0) {
  const pageSize = 500
  let offset = 0

  while (true) {
    const { data: historicalLogs, error: historyError } = await admin
      .from("workout_logs")
      .select("id, exercise_name, sets_completed, created_at")
      .eq("user_id", client.user_id)
      .in("exercise_name", exerciseNames)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (historyError) throw historyError

    for (const log of historicalLogs || []) {
      const key = String(log.exercise_name || "")
        .toLowerCase()
        .trim()

      if (!historicalLogsByExercise[key]) {
        historicalLogsByExercise[key] = []
      }

      historicalLogsByExercise[key].push(log)
    }

    if (!historicalLogs || historicalLogs.length < pageSize) break

    offset += pageSize
  }
}

const pbFormData = exercises.map((exercise: any) => ({
  sets: cleanEntries
    .filter((entry) => entry.exerciseName === exercise.name)
    .flatMap((entry) => entry.sets),
}))

const detectedPBs = checkForPBs(
  exercises,
  pbFormData,
  historicalLogsByExercise
)

    const { data: currentLogs, error: currentLogsError } = await admin
    .from("workout_logs")
    .select("id, exercise_name")
    .eq("user_id", client.user_id)
    .eq("programme_id", programmeId)
    .eq("session_id", sessionId)

  if (currentLogsError) {
    redirect(
      `/coach/${clientId}?coachSessionError=${encodeURIComponent(
        currentLogsError.message
      )}`
    )
  }

  for (const entry of cleanEntries) {
    const existingLog = (currentLogs || []).find(
      (log) =>
        String(log.exercise_name || "").toLowerCase().trim() ===
        String(entry.exerciseName).toLowerCase().trim()
    )

    const payload = {
      user_id: client.user_id,
      programme_id: programmeId,
      session_id: sessionId,
      exercise_name: entry.exerciseName,
      sets_completed: entry.sets,
      notes: entry.notes || null,
      reviewed: true,
      coach_feedback: null,
      feedback_read: true,
      manual_entry: true,
      submitted_by: "coach",
      coach_id: user.id,
      source: "coach_session",
    }

        const { error: logError } = existingLog?.id
      ? await admin
          .from("workout_logs")
          .update({
            sets_completed: entry.sets,
            notes: entry.notes || null,
            reviewed: true,
            manual_entry: true,
            submitted_by: "coach",
            coach_id: user.id,
            source: "coach_session",
          })
          .eq("id", existingLog.id)
          .eq("user_id", client.user_id)
          .eq("programme_id", programmeId)
          .eq("session_id", sessionId)
      : await admin.from("workout_logs").insert(payload)

    if (logError) {
      redirect(
        `/coach/${clientId}?coachSessionError=${encodeURIComponent(
          logError.message
        )}`
      )
    }
  }

  const sessionRating = sessionRatingRaw ? Number(sessionRatingRaw) : null
  const durationMinutes = durationMinutesRaw ? Number(durationMinutesRaw) : null

    const {
    data: existingCompletion,
    error: completionLookupError,
  } = await admin
    .from("session_completions")
    .select("id")
    .eq("user_id", client.user_id)
    .eq("programme_id", programmeId)
    .eq("session_id", sessionId)
    .maybeSingle()

  if (completionLookupError) {
    redirect(
      `/coach/${clientId}?coachSessionError=${encodeURIComponent(
        completionLookupError.message
      )}`
    )
  }

  const completionPayload = {
    user_id: client.user_id,
    programme_id: programmeId,
    session_id: sessionId,
    completed: true,
    session_rating: Number.isFinite(sessionRating) ? sessionRating : null,
    duration_minutes: Number.isFinite(durationMinutes) ? durationMinutes : null,
    notes: sessionNotes || null,
    manual_entry: true,
    submitted_by: "coach",
    coach_id: user.id,
    source: "coach_session",
  }

    const { error: completionError } = existingCompletion?.id
    ? await admin
        .from("session_completions")
        .update(completionPayload)
        .eq("id", existingCompletion.id)
        .eq("user_id", client.user_id)
        .eq("programme_id", programmeId)
        .eq("session_id", sessionId)
    : await admin.from("session_completions").insert(completionPayload)

  if (completionError) {
    redirect(
      `/coach/${clientId}?coachSessionError=${encodeURIComponent(
        completionError.message
      )}`
    )
  }

  let pbSaveWarning: string | null = null

if (detectedPBs.length > 0) {
  const pbRows = detectedPBs.map((pb) => ({
    user_id: client.user_id,
    programme_id: programmeId,
    session_id: sessionId,
    exercise_name: pb.exerciseName,
    pb_type: pb.type,
    weight: pb.weight,
    reps: pb.reps,
    estimated_1rm: pb.estimated1RM,
    previous_best: pb.previousBest ?? null,
  }))

  const { error: pbError } = await admin
    .from("exercise_pbs")
    .upsert(pbRows, {
      onConflict:
        "user_id,programme_id,session_id,exercise_name,pb_type,weight,reps,estimated_1rm",
      ignoreDuplicates: true,
    })

  if (pbError) {
    console.error("Coach session PB save failed:", pbError)
    pbSaveWarning =
      "Workout saved, but the detected PB records could not be saved."
  }
}

  revalidatePath(`/coach/${clientId}`)
  revalidatePath("/coach")
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/workouts")

  if (returnResult) {
  return {
    success: true,
    pbResults: detectedPBs,
    pbSaveWarning,
    redirectTo: `/coach/${clientId}?tab=overview&coachSessionAdded=true`,
  }
}

redirect(`/coach/${clientId}?tab=overview&coachSessionAdded=true`)
}

export async function saveCoachWorkout(payload: {
  clientId: string
  programmeId: string
  sessionId: string
  entries: any[]
  sessionRating?: string
  sessionNotes?: string
}) {
  const formData = new FormData()

  formData.set("clientId", payload.clientId)
  formData.set("programmeId", payload.programmeId)
  formData.set("sessionId", payload.sessionId)
  formData.set("entriesJson", JSON.stringify(payload.entries || []))
  formData.set("sessionRating", payload.sessionRating || "")
  formData.set("sessionNotes", payload.sessionNotes || "")

  return addCoachSession(formData, true)
}