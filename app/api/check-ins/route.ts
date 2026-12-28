import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import { checkCheckInAchievements } from "@/lib/achievements"
import { notifyAssignedCoach } from "@/lib/notifyAssignedCoach"
import { createSupabaseAdminClient } from "@/lib/supabaseAdmin"
import { getCheckInWeek } from "@/lib/checkInWeek"
import { validateCheckInDraft } from "@/lib/checkInDraft"

export const runtime = "nodejs"

export async function POST(request: Request) {
  let committedCheckInId: string | null = null

  try {
    const supabase = await createSupabaseServerClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to submit a check-in." },
        { status: 401 }
      )
    }

    const {
  data: isAthlete,
  error: membershipError,
} = await supabase.rpc("is_coaching_athlete")

if (membershipError) {
  return NextResponse.json(
    { error: "Could not verify coaching access." },
    { status: 500 }
  )
}

if (!isAthlete) {
  return NextResponse.json(
    { error: "Coaching athlete access required." },
    { status: 403 }
  )
}

const week = getCheckInWeek()

if (!week.submissionOpen) {
  return NextResponse.json(
    {
      error: "Weekly check-ins can be submitted from Friday through Sunday.",
      code: "WINDOW_CLOSED",
    },
    { status: 403 }
  )
}

const formData = await request.formData()

const submittedWeekKey = String(
  formData.get("weekKey") || ""
)

if (submittedWeekKey !== week.weekKey) {
  return NextResponse.json(
    {
      error: "A new check-in week has started. Refresh this page.",
      code: "WEEK_CHANGED",
    },
    { status: 409 }
  )
}

const expectedRevision = Number(
  formData.get("expectedRevision")
)

if (
  !Number.isSafeInteger(expectedRevision) ||
  expectedRevision < 1
) {
  return NextResponse.json(
    { error: "Please save your check-in before submitting." },
    { status: 400 }
  )
}

let payload

try {
  payload = validateCheckInDraft(
    JSON.parse(
      String(formData.get("draftPayload") || "")
    )
  )
} catch (error) {
  return NextResponse.json(
    {
      error:
        error instanceof Error
          ? error.message
          : "Invalid check-in contents.",
    },
    { status: 400 }
  )
}

const admin = createSupabaseAdminClient()

const { data: result, error: checkInError } =
  await admin.rpc("submit_weekly_check_in", {
    p_user_id: user.id,
    p_week_start: submittedWeekKey,
    p_expected_revision: expectedRevision,
    p_payload: payload,
  })

if (checkInError || !result) {
  console.error(
    "Controlled check-in submission failed:",
    checkInError?.code
  )

  return NextResponse.json(
    { error: "Could not submit your check-in." },
    { status: 500 }
  )
}

if (result.code === "WEEK_CHANGED") {
  return NextResponse.json(
    {
      error: "A new check-in week has started. Refresh this page.",
      code: "WEEK_CHANGED",
    },
    { status: 409 }
  )
}

if (result.code === "WINDOW_CLOSED") {
  return NextResponse.json(
    {
      error: "The check-in submission window is closed.",
      code: "WINDOW_CLOSED",
    },
    { status: 403 }
  )
}

if (result.code === "ALREADY_SUBMITTED") {
  return NextResponse.json(
    {
      error: "You've already completed this week's check-in.",
      code: "ALREADY_SUBMITTED",
    },
    { status: 409 }
  )
}

if (result.code === "REVISION_CONFLICT") {
  return NextResponse.json(
    {
      error: "Your check-in has changed on another device. Synchronise your latest changes before submitting.",
      code: "REVISION_CONFLICT",
    },
    { status: 409 }
  )
}

if (result.success !== true || !result.checkInId) {
  return NextResponse.json(
    { error: "Could not confirm check-in submission." },
    { status: 500 }
  )
}

const createdCheckIn = {
  id: String(result.checkInId),
}

committedCheckInId = createdCheckIn.id

    const dayKeys = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const

    const dailyMetricRows = dayKeys
  .map((dayKey) => {
    const nutritionTracked =
      payload.nutrition_not_tracked !== "yes"

    const calories = nutritionTracked
      ? Number(payload[`nutrition_${dayKey}_calories`])
      : 0

    const protein = nutritionTracked
      ? Number(payload[`nutrition_${dayKey}_protein`])
      : 0

    const carbs = nutritionTracked
      ? Number(payload[`nutrition_${dayKey}_carbs`])
      : 0

    const fat = nutritionTracked
      ? Number(payload[`nutrition_${dayKey}_fat`])
      : 0

    const bodyweight = Number(
      payload[`activity_${dayKey}_bodyweight`]
    )

    const steps = Number(
      payload[`activity_${dayKey}_steps`]
    )

    const cardioMinutes = Number(
      payload[`activity_${dayKey}_cardio`]
    )

    const hasDailyData =
      calories > 0 ||
      protein > 0 ||
      carbs > 0 ||
      fat > 0 ||
      bodyweight > 0 ||
      steps > 0 ||
      cardioMinutes > 0

    if (!hasDailyData) return null

    return {
      user_id: user.id,
      check_in_id: createdCheckIn.id,

      metric_date: week.metricDates[dayKey],

      calories: calories > 0 ? calories : null,
      protein: protein > 0 ? protein : null,
      carbs: carbs > 0 ? carbs : null,
      fat: fat > 0 ? fat : null,

      bodyweight:
        bodyweight > 0 ? bodyweight : null,

      steps:
        steps > 0 ? steps : null,

      cardio_minutes:
        cardioMinutes > 0 ? cardioMinutes : null,
    }
  })
  .filter((row) => row !== null)

      const weeklyBodyweights = dailyMetricRows
  .map((row) => row.bodyweight)
  .filter(
    (bodyweight): bodyweight is number =>
      typeof bodyweight === "number" && bodyweight > 0
  )

const averageBodyweight =
  weeklyBodyweights.length > 0
    ? Number(
        (
          weeklyBodyweights.reduce(
            (total, bodyweight) => total + bodyweight,
            0
          ) / weeklyBodyweights.length
        ).toFixed(1)
      )
    : null

if (averageBodyweight !== null) {
  const { error: bodyweightUpdateError } = await supabase
    .from("check_ins")
    .update({
      bodyweight: averageBodyweight,
    })
    .eq("id", createdCheckIn.id)
    .eq("user_id", user.id)

  if (bodyweightUpdateError) {
    console.error(
      "Check-in average bodyweight update error:",
      bodyweightUpdateError
    )
  }
}

    if (dailyMetricRows.length > 0) {
      const { error: dailyMetricsError } =
        await supabase
          .from("client_daily_metrics")
          .upsert(dailyMetricRows, {
            onConflict: "user_id,metric_date",
          })

      if (dailyMetricsError) {
        console.error(
          "Daily metrics insert error:",
          dailyMetricsError
        )
      }
    }

    const hasProgressPhotos =
      String(formData.get("has_progress_photos") || "") === "yes"

    if (hasProgressPhotos) {
      const progressPhotoViews = [
        "front",
        "side",
        "back",
      ] as const

      const photoDate = week.todayKey

      for (const view of progressPhotoViews) {
        const storagePath = String(
          formData.get(`progress_photo_${view}_path`) || ""
        ).trim()

        if (!storagePath) continue

        if (!storagePath.startsWith(`${user.id}/`)) {
          console.error(
            `Invalid progress photo path (${view}):`,
            storagePath
          )
          continue
        }

        const { error: photoMetadataError } =
          await supabase
            .from("progress_photos")
            .upsert(
              {
                user_id: user.id,
                check_in_id: createdCheckIn.id,
                photo_date: photoDate,
                view,
                storage_path: storagePath,
              },
              {
                onConflict:
                  "user_id,photo_date,view",
              }
            )

        if (photoMetadataError) {
          console.error(
            `Progress photo metadata error (${view}):`,
            photoMetadataError
          )
        }
      }
    }

        try {
  await notifyAssignedCoach({
    athleteUserId: user.id,
    type: "checkin_submitted",
    eventKey: `checkin_submitted:${createdCheckIn.id}`,
    url: `/coach/check-ins/${createdCheckIn.id}`,
  })
} catch (error) {
  console.error(
    "Post-submission coach notification failed:",
    error
  )
}

try {
  await checkCheckInAchievements(
    supabase,
    user.id
  )
} catch (error) {
  console.error(
    "Post-submission achievement check failed:",
    error
  )
}

try {
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/check-ins")
  revalidatePath("/coach")
} catch (error) {
  console.error(
    "Post-submission revalidation failed:",
    error
  )
}

    return NextResponse.json({
      success: true,
      checkInId: createdCheckIn.id,
    })
  } catch (error) {
  if (committedCheckInId) {
    console.error(
      "Check-in committed but post-submission processing failed:",
      committedCheckInId,
      error
    )

    return NextResponse.json({
      success: true,
      checkInId: committedCheckInId,
      warning: "POST_SUBMISSION_PROCESSING_INCOMPLETE",
    })
  }

  console.error("Check-in API error:", error)

  return NextResponse.json(
    {
      error: "Something went wrong while submitting your check-in.",
    },
    { status: 500 }
  )
}
}