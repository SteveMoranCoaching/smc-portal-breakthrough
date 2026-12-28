import { NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import { isValidPushSubscription } from "@/lib/validatePushSubscription"

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin")

    if (origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      )
    }

    const supabase = await createSupabaseServerClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      return NextResponse.json(
        { error: "Unauthorised" },
        { status: 401 }
      )
    }

    const { data: hasAccess, error: accessError } =
      await supabase.rpc("has_coaching_access")

    if (accessError || hasAccess !== true) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      )
    }

    const subscription = await request.json()
      .catch(() => null)

    const endpoint = subscription?.endpoint
    const p256dh = subscription?.keys?.p256dh
    const auth = subscription?.keys?.auth

    if (!isValidPushSubscription(endpoint, p256dh, auth)) {
      return NextResponse.json(
        { error: "Invalid subscription" },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from("notification_subscriptions")
      .upsert(
        {
          user_id: user.id,
          endpoint,
          p256dh,
          auth,
          user_agent:
            request.headers.get("user-agent")?.slice(0, 500) ||
            null,
        },
        {
          onConflict: "endpoint",
        }
      )
      .select("id")
      .single()

    if (error) {
      console.error(
        "Notification subscription failed:",
        error.code
      )

      return NextResponse.json(
        { error: "Unable to enable notifications" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      id: data?.id,
    })
  } catch {
    return NextResponse.json(
      { error: "Unable to enable notifications" },
      { status: 500 }
    )
  }
}