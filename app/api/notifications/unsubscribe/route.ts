
import { NextResponse } from "next/server"

import {
  createSupabaseServerClient,
} from "@/lib/supabaseServer"

export async function POST(request: Request) {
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

    const endpoint = body?.endpoint

    if (
      typeof endpoint !== "string" ||
      !endpoint ||
      endpoint.length > 4096
    ) {
      return NextResponse.json(
        { error: "Invalid subscription endpoint" },
        { status: 400 }
      )
    }

    const { error } = await supabase
      .from("notification_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", endpoint)

    if (error) {
      console.error(
        "Notification unsubscribe failed:",
        error.code
      )

      return NextResponse.json(
        { error: "Unable to disable notifications" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
    })
  } catch {
    return NextResponse.json(
      { error: "Unable to disable notifications" },
      { status: 500 }
    )
  }
}
