import { notFound, redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import WorkoutSessionForm from "@/components/WorkoutSessionForm"

export const dynamic = "force-dynamic"

export default async function WorkoutSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = await params

  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: session, error: sessionError } = await supabase
    .from("programme_sessions")
    .select("*")
    .eq("id", sessionId)
    .single()

  if (sessionError || !session) notFound()

  const programmeId = session.programme_id

  const [
    existingLogsResult,
    previousLogsResult,
    completionResult,
    exerciseDemosResult,
    videosResult,
  ] = await Promise.all([
    supabase
      .from("workout_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("programme_id", programmeId)
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true }),

    supabase
      .from("workout_logs")
      .select("*")
      .eq("user_id", user.id)
      .neq("session_id", sessionId)
      .order("created_at", { ascending: false }),

    supabase
      .from("session_completions")
      .select("*")
      .eq("user_id", user.id)
      .eq("programme_id", programmeId)
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),

    supabase
      .from("exercise_demo_videos")
      .select("*"),

    supabase
      .from("exercise_videos")
      .select("id, exercise_name, exercise_index, video_path")
      .eq("user_id", user.id)
      .eq("programme_id", programmeId)
      .eq("session_id", sessionId),
  ])

  if (
    existingLogsResult.error ||
    completionResult.error ||
    videosResult.error
  ) {
    throw new Error("Unable to load saved workout data.")
  }

  const existingLogs = existingLogsResult.data || []
  const existingCompletion = completionResult.data

  if (!existingCompletion?.completed || !existingLogs.length) {
    redirect(`/dashboard/workouts/${sessionId}/completed`)
  }

  return (
    <main className="min-h-screen bg-black px-3 py-4 pb-28 text-white">
      <div className="mx-auto w-full max-w-5xl">
        <WorkoutSessionForm
          session={session}
          programmeId={programmeId}
          userId={user.id}
          previousLogs={previousLogsResult.data || []}
          exerciseDemos={exerciseDemosResult.data || []}
          existingLogs={existingLogs}
          existingCompletion={existingCompletion}
          existingVideos={videosResult.data || []}
          isEditMode={true}
        />
      </div>
    </main>
  )
}