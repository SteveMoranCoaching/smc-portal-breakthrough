import { NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import { notifyAssignedCoach } from "@/lib/notifyAssignedCoach"

export const runtime = "nodejs"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorised" },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => null)

    const programmeId = body?.programmeId
    const sessionId = body?.sessionId

    if (
      typeof programmeId !== "string" ||
      typeof sessionId !== "string" ||
      !UUID_PATTERN.test(programmeId) ||
      !UUID_PATTERN.test(sessionId)
    ) {
      return NextResponse.json(
        { error: "Invalid workout details" },
        { status: 400 }
      )
    }

    const { data: isAthlete, error: membershipError } =
      await supabase.rpc("is_coaching_athlete")

    if (membershipError || !isAthlete) {
      return NextResponse.json(
        { error: "Access denied" },
        { status: 403 }
      )
    }

    const { data: completion, error: completionError } =
      await supabase
        .from("session_completions")
        .select(`
          id,
          user_id,
          programme_id,
          session_id,
          completed,
          manual_entry,
          submitted_by,
          source,
          created_at
        `)
        .eq("user_id", user.id)
        .eq("programme_id", programmeId)
        .eq("session_id", sessionId)
        .maybeSingle()

    if (completionError || !completion) {
      return NextResponse.json(
        { error: "Workout completion not found" },
        { status: 404 }
      )
    }

    if (
      completion.completed !== true ||
      completion.manual_entry !== false ||
      completion.submitted_by !== "client" ||
      completion.source !== "client_workout"
    ) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "ineligible_completion",
      })
    }

    const createdAt = Date.parse(
      completion.created_at || ""
    )

    const age = Date.now() - createdAt

    if (
      !Number.isFinite(createdAt) ||
      age < -30000 ||
      age > 5 * 60 * 1000
    ) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "historical_completion",
      })
    }

    const { data: programme, error: programmeError } =
      await supabase
        .from("programmes")
        .select("id")
        .eq("id", programmeId)
        .eq("user_id", user.id)
        .maybeSingle()

    if (programmeError || !programme) {
      return NextResponse.json(
        { error: "Programme not found" },
        { status: 404 }
      )
    }

    const { data: session, error: sessionError } =
      await supabase
        .from("programme_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("programme_id", programmeId)
        .maybeSingle()

    if (sessionError || !session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      )
    }

    const result = await notifyAssignedCoach({
      athleteUserId: user.id,
      type: "workout_completed",
      eventKey: `workout_completed:${completion.id}`,
      url: "/coach/review",
    })

    return NextResponse.json({
      success: true,
      notification: result,
    })
  } catch (error) {
    console.error(
      "Workout completion notification error:",
      error
    )

    return NextResponse.json(
      { error: "Unable to process notification" },
      { status: 500 }
    )
  }
}