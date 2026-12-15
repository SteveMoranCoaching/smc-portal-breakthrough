import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { calculateReviewCounts } from "./reviewCounts"

export async function getReviewCounts(
  supabase: SupabaseClient
) {
  const [
    clientsResult,
    logsResult,
    videosResult,
    checkInsResult,
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("user_id"),

    supabase
      .from("workout_logs")
      .select("user_id, session_id")
      .eq("reviewed", false)
      .order("created_at", { ascending: false })
      .limit(300),

    supabase
      .from("exercise_videos")
      .select("user_id, session_id")
      .eq("reviewed", false)
      .order("created_at", { ascending: false })
      .limit(300),

    supabase
      .from("check_ins")
      .select("id, user_id")
      .eq("reviewed", false)
      .order("created_at", { ascending: false })
      .limit(300),
  ])

  const error =
    clientsResult.error ||
    logsResult.error ||
    videosResult.error ||
    checkInsResult.error

  if (error) {
    console.error("Review count query failed:", error)
    throw new Error("Unable to load review counts")
  }

  const clientUserIds = (clientsResult.data || [])
    .map((client) => client.user_id)
    .filter((id): id is string => typeof id === "string")

  return calculateReviewCounts({
    workoutLogs: logsResult.data || [],
    videos: videosResult.data || [],
    checkIns: checkInsResult.data || [],
    clientUserIds,
  })
}