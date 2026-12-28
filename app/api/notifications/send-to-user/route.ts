
import { NextResponse } from "next/server"

import {
  createSupabaseServerClient,
} from "@/lib/supabaseServer"

import { notifyUser } from "@/lib/notifyUser"

import {
  claimMessageNotification,
  getNotificationRateLimit,
} from "@/lib/notificationSecurity"

import {
  getNotificationPreview,
} from "@/lib/messaging/notificationPreview"

export const runtime = "nodejs"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const MAX_MESSAGE_AGE = 5 * 60 * 1000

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

    let requestBody: unknown

    try {
      requestBody = await request.json()
    } catch {
      return NextResponse.json(
        { error: "Invalid request" },
        { status: 400 }
      )
    }

    const messageId =
      requestBody &&
      typeof requestBody === "object" &&
      "messageId" in requestBody
        ? requestBody.messageId
        : null

    if (
      typeof messageId !== "string" ||
      !UUID_PATTERN.test(messageId)
    ) {
      return NextResponse.json(
        { error: "Invalid message ID" },
        { status: 400 }
      )
    }

    const rateLimit =
      await getNotificationRateLimit()
        .limit(user.id)

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: "Too many notification requests" },
        { status: 429 }
      )
    }

    const { data: message, error: messageError } =
      await supabase
        .from("messages")
        .select(`
          id,
          created_at,
          sender_id,
          recipient_id,
          client_user_id,
          body,
          attachment_type,
attachments
        `)
        .eq("id", messageId)
        .eq("sender_id", user.id)
        .maybeSingle()

    if (messageError || !message) {
      return NextResponse.json(
        { error: "Message unavailable" },
        { status: 404 }
      )
    }

    const messageAge =
      Date.now() -
      new Date(message.created_at).getTime()

    if (
      !Number.isFinite(messageAge) ||
      messageAge > MAX_MESSAGE_AGE ||
      messageAge < -30000
    ) {
      return NextResponse.json(
        { error: "Message notification expired" },
        { status: 400 }
      )
    }

    if (
      message.sender_id ===
      message.recipient_id
    ) {
      return NextResponse.json(
        { error: "Invalid recipient" },
        { status: 400 }
      )
    }

    const { data: client, error: clientError } =
      await supabase
        .from("clients")
        .select(`
          id,
          user_id,
          coach_id,
          name
        `)
        .eq(
          "user_id",
          message.client_user_id
        )
        .maybeSingle()

    if (
      clientError ||
      !client?.user_id ||
      !client?.coach_id
    ) {
      return NextResponse.json(
        { error: "Conversation unavailable" },
        { status: 403 }
      )
    }

    const coachToClient =
      message.sender_id === client.coach_id &&
      message.recipient_id === client.user_id

    const clientToCoach =
      message.sender_id === client.user_id &&
      message.recipient_id === client.coach_id

    if (!coachToClient && !clientToCoach) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      )
    }

    const { data: profile } =
      await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle()

    if (
      !profile ||
      (coachToClient &&
        profile.role !== "coach") ||
      (clientToCoach &&
        profile.role === "coach")
    ) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      )
    }

    const claimed =
      await claimMessageNotification(
        message.id
      )

    if (!claimed) {
      return NextResponse.json({
        success: true,
        duplicate: true,
      })
    }

    const senderName = coachToClient
      ? "Steve Moran"
      : client.name?.trim() || "SMC Client"

    const title =
      Array.from(senderName)
        .slice(0, 80)
        .join("")

    const body =
      getNotificationPreview(message)

    const conversationUrl = coachToClient
      ? "/dashboard/messages"
      : `/coach/messages/${client.user_id}`

    const url =
      `${conversationUrl}?message=${message.id}`

    const result = await notifyUser({
      userId: message.recipient_id,
      title,
      body,
      url,
      type: "message",
      tag: `smc-chat-${client.user_id}`,
      messageId: message.id,
    })

    return NextResponse.json({
      success: true,
      ...result,
    })
  } catch (error) {
    console.error(
      "Message notification failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    )

    return NextResponse.json(
      { error: "Failed to send notification" },
      { status: 500 }
    )
  }
}
