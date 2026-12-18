import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { calculateReviewCounts } from "./reviewCounts"

export async function getReviewCounts(
  supabase: SupabaseClient
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error("Unauthorised")
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()

  if (profileError || profile?.role !== "coach") {
    throw new Error("Unauthorised")
  }

  const {
    data: clients,
    error: clientsError,
  } = await supabase
    .from("clients")
    .select("user_id")
    .eq("coach_id", user.id)

  if (clientsError) {
    console.error(
      "Review client query failed:",
      clientsError
    )

    throw new Error("Unable to load review counts")
  }

  const clientUserIds = [
    ...new Set(
      (clients || [])
        .map((client) => client.user_id)
        .filter(
          (id): id is string =>
            typeof id === "string"
        )
    ),
  ]

  if (clientUserIds.length === 0) {
    return calculateReviewCounts({
      workoutLogs: [],
      videos: [],
      checkIns: [],
      clientUserIds: [],
    })
  }

  const [
    logsResult,
    videosResult,
    checkInsResult,
  ] = await Promise.all([
    supabase
      .from("workout_logs")
      .select("user_id, session_id")
      .in("user_id", clientUserIds)
      .eq("reviewed", false)
      .order("created_at", { ascending: false })
      .limit(300),

    supabase
      .from("exercise_videos")
      .select("user_id, session_id")
      .in("user_id", clientUserIds)
      .eq("reviewed", false)
      .order("created_at", { ascending: false })
      .limit(300),

    supabase
      .from("check_ins")
      .select("id, user_id")
      .in("user_id", clientUserIds)
      .eq("reviewed", false)
      .order("created_at", { ascending: false })
      .limit(300),
  ])

  const error =
    logsResult.error ||
    videosResult.error ||
    checkInsResult.error

  if (error) {
    console.error("Review count query failed:", error)
    throw new Error("Unable to load review counts")
  }

  return calculateReviewCounts({
    workoutLogs: logsResult.data || [],
    videos: videosResult.data || [],
    checkIns: checkInsResult.data || [],
    clientUserIds,
  })
}