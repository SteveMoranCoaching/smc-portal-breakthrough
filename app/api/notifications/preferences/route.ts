
import { NextResponse } from "next/server"

import {
  createSupabaseServerClient,
} from "@/lib/supabaseServer"

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  isNotificationPreferenceKey,
} from "@/lib/notificationPreferences"

const PREFERENCE_COLUMNS = `
  message_notifications,
  message_previews,
  community_notifications,
  workout_reminders,
  checkin_reminders,
  programme_notifications
`

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const supabase =
      await createSupabaseServerClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorised" },
        { status: 401 }
      )
    }

    const { data, error } = await supabase
      .from("notification_preferences")
      .select(PREFERENCE_COLUMNS)
      .eq("user_id", user.id)
      .maybeSingle()

    if (error) throw error

    return NextResponse.json(
      {
        preferences: {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          ...data,
        },
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    )
  } catch {
    return NextResponse.json(
      { error: "Unable to load preferences" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase =
      await createSupabaseServerClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorised" },
        { status: 401 }
      )
    }

    const body = await request.json()
      .catch(() => null)

    const key = body?.key
    const value = body?.value

    if (
      !isNotificationPreferenceKey(key) ||
      typeof value !== "boolean"
    ) {
      return NextResponse.json(
        { error: "Invalid preference" },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from("notification_preferences")
            .upsert(
        [
          {
            user_id: user.id,
            [key]: value,
          },
        ],
        {
          onConflict: "user_id",
          defaultToNull: false,
        }
      )
      .select(PREFERENCE_COLUMNS)
      .single()

    if (error) throw error

    return NextResponse.json({
      preferences: data,
    })
  } catch {
    return NextResponse.json(
      { error: "Unable to save preference" },
      { status: 500 }
    )
  }
}
