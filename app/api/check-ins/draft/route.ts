import { NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import { createSupabaseAdminClient } from "@/lib/supabaseAdmin"
import { getCheckInWeek } from "@/lib/checkInWeek"
import { validateCheckInDraft } from "@/lib/checkInDraft"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const DRAFT_FIELDS =
  "id, week_start, payload, revision, updated_at"

function respond(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  })
}

async function getAthleteContext() {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return {
      error: respond(
        { error: "You must be logged in." },
        401
      ),
    }
  }

  const {
    data: isAthlete,
    error: membershipError,
  } = await supabase.rpc("is_coaching_athlete")

  if (membershipError) {
    return {
      error: respond(
        { error: "Could not verify coaching access." },
        500
      ),
    }
  }

  if (!isAthlete) {
    return {
      error: respond(
        { error: "Coaching athlete access required." },
        403
      ),
    }
  }

  const week = getCheckInWeek()

  const {
    data: submitted,
    error: submittedError,
  } = await supabase
    .from("check_ins")
    .select("id")
    .eq("user_id", user.id)
    .gte("created_at", week.weekStart)
    .lt("created_at", week.weekEnd)
    .limit(1)
    .maybeSingle()

  if (submittedError) {
    console.error(
      "Draft submission lookup failed:",
      submittedError.code
    )

    return {
      error: respond(
        { error: "Could not verify check-in status." },
        500
      ),
    }
  }

  return {
    user,
    week,
    hasSubmitted: Boolean(submitted),
    admin: createSupabaseAdminClient(),
  }
}

export async function GET() {
  try {
    const context = await getAthleteContext()

    if (context.error) return context.error

    const {
      user,
      week,
      hasSubmitted,
      admin,
    } = context

    if (hasSubmitted) {
      return respond({
        weekKey: week.weekKey,
        submissionOpen: week.submissionOpen,
        hasSubmitted: true,
        draft: null,
      })
    }

    const { data: draft, error } = await admin
      .from("check_in_drafts")
      .select(DRAFT_FIELDS)
      .eq("user_id", user.id)
      .eq("week_start", week.weekKey)
      .maybeSingle()

    if (error) {
      console.error(
        "Check-in draft lookup failed:",
        error.code
      )

      return respond(
        { error: "Could not load your check-in draft." },
        500
      )
    }

    return respond({
      weekKey: week.weekKey,
      submissionOpen: week.submissionOpen,
      hasSubmitted: false,
      draft,
    })
  } catch (error) {
    console.error("Check-in draft GET error:", error)

    return respond(
      { error: "Could not load your check-in draft." },
      500
    )
  }
}

export async function PUT(request: Request) {
  try {
    const context = await getAthleteContext()

    if (context.error) return context.error

    const {
      user,
      week,
      hasSubmitted,
      admin,
    } = context

    if (hasSubmitted) {
      return respond(
        {
          error: "This week's check-in has already been submitted.",
          code: "ALREADY_SUBMITTED",
        },
        409
      )
    }

    const rawBody = await request.text()

    if (
      new TextEncoder().encode(rawBody).length > 70000
    ) {
      return respond(
        { error: "Check-in draft is too large." },
        413
      )
    }

    let body

    try {
      body = JSON.parse(rawBody)
    } catch {
      return respond(
        { error: "Invalid draft request." },
        400
      )
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return respond(
        { error: "Invalid draft request." },
        400
      )
    }

    if (body.weekKey !== week.weekKey) {
      return respond(
        {
          error: "A new check-in week has started.",
          code: "WEEK_CHANGED",
          weekKey: week.weekKey,
        },
        409
      )
    }

    const expectedRevision = body.expectedRevision

    if (
      !Number.isSafeInteger(expectedRevision) ||
      expectedRevision < 0 ||
      expectedRevision >= Number.MAX_SAFE_INTEGER
    ) {
      return respond(
        { error: "Invalid draft revision." },
        400
      )
    }

    let payload

    try {
      payload = validateCheckInDraft(body.payload)
    } catch (error) {
      return respond(
        {
          error:
            error instanceof Error
              ? error.message
              : "Invalid draft contents.",
        },
        400
      )
    }

    const { data: result, error } = await admin.rpc(
  "save_weekly_check_in_draft",
  {
    p_user_id: user.id,
    p_week_start: week.weekKey,
    p_expected_revision: expectedRevision,
    p_payload: payload,
  }
)

if (error || !result) {
  console.error(
    "Controlled check-in draft save failed:",
    error?.code
  )

  return respond(
    { error: "Could not save your check-in draft." },
    500
  )
}

if (result.code === "WEEK_CHANGED") {
  return respond(
    {
      error: "A new check-in week has started.",
      code: "WEEK_CHANGED",
      weekKey: result.weekKey,
    },
    409
  )
}

if (result.code === "ALREADY_SUBMITTED") {
  return respond(
    {
      error: "This week's check-in has already been submitted.",
      code: "ALREADY_SUBMITTED",
    },
    409
  )
}

function formatDraft(draft: any) {
  if (!draft) return null

  return {
    id: draft.id,
    week_start: draft.week_start,
    payload: draft.payload,
    revision: draft.revision,
    updated_at: draft.updated_at,
  }
}

if (result.code === "REVISION_CONFLICT") {
  return respond(
    {
      error: "Your check-in was updated on another device.",
      code: "REVISION_CONFLICT",
      draft: formatDraft(result.draft),
    },
    409
  )
}

if (result.success !== true || !result.draft) {
  return respond(
    { error: "Could not confirm your draft was saved." },
    500
  )
}

return respond({
  success: true,
  draft: formatDraft(result.draft),
})
  } catch (error) {
    console.error("Check-in draft PUT error:", error)

    return respond(
      { error: "Could not save your check-in draft." },
      500
    )
  }
}