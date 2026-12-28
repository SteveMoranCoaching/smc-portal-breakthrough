import { NextResponse } from "next/server"

import { createSupabaseServerClient } from "@/lib/supabaseServer"
import { createSupabaseAdminClient } from "@/lib/supabaseAdmin"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const BUCKET = "message-attachments"

const VIEW_EXPIRY = 3600
const DOWNLOAD_EXPIRY = 300

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  })
}

export async function POST(request: Request) {
  try {
    const supabase =
      await createSupabaseServerClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return respond(
        { error: "Unauthorised" },
        401
      )
    }

    const body = await request.json()
      .catch(() => null)

    const messageId = body?.messageId
const mode = body?.mode ?? "view"
const attachmentIndex = body?.attachmentIndex ?? 0

    if (
  typeof messageId !== "string" ||
  !UUID_PATTERN.test(messageId) ||
  !["view", "download"].includes(mode) ||
  !Number.isInteger(attachmentIndex) ||
  attachmentIndex < 0 ||
  attachmentIndex > 9
) {
      return respond(
        { error: "Invalid attachment request" },
        400
      )
    }

    // Retrieve using the authenticated client.
    // Our messaging RLS policies apply here.

    const { data: message, error: messageError } =
      await supabase
        .from("messages")
        .select(`
          id,
          sender_id,
          recipient_id,
          client_user_id,
          attachment_path,
          attachment_type,
          attachment_name,
          attachments
        `)
        .eq("id", messageId)
        .maybeSingle()

    if (messageError) {
      return respond(
        { error: "Unable to retrieve attachment" },
        500
      )
    }

    if (
  !message ||
  (
    message.sender_id !== user.id &&
    message.recipient_id !== user.id
  )
) {
      return respond(
        { error: "Attachment not found" },
        404
      )
    }

    // Independently verify conversation membership.

    const { data: allowed, error: accessError } =
      await supabase.rpc(
        "is_message_participant",
        {
          p_client_user_id: message.client_user_id,
          p_sender_id: message.sender_id,
          p_recipient_id: message.recipient_id,
        }
      )

    if (accessError || allowed !== true) {
      return respond(
        { error: "Attachment not found" },
        404
      )
    }

    // Resolve attachments exclusively from the authorised message.

const attachments =
  Array.isArray(message.attachments) &&
  message.attachments.length > 0
    ? message.attachments
    : message.attachment_path
      ? [
          {
            path: message.attachment_path,
            type: message.attachment_type,
            name: message.attachment_name,
          },
        ]
      : []

const attachment = attachments[attachmentIndex]

if (
  !attachment ||
  typeof attachment.path !== "string" ||
  !["image", "video", "file"].includes(attachment.type)
) {
  return respond(
    { error: "Attachment not found" },
    404
  )
}

// Never sign an arbitrary browser-supplied path.

const parts = attachment.path.split("/")

    if (
      parts.length !== 3 ||
      parts[0] !== message.client_user_id ||
      parts[1] !== message.sender_id ||
      !/^[a-zA-Z0-9._-]+$/.test(parts[2]) ||
      parts[2] === "." ||
      parts[2] === ".."
    ) {
      return respond(
        { error: "Invalid attachment location" },
        404
      )
    }

    const admin = createSupabaseAdminClient()

    const expiry =
      mode === "download"
        ? DOWNLOAD_EXPIRY
        : VIEW_EXPIRY

    const safeName =
  (
    typeof attachment.name === "string"
      ? attachment.name || "attachment"
      : "attachment"
  )
    .replace(/[\r\n/\\]/g, "-")
    .slice(0, 200)

const download =
  mode === "download" ||
  attachment.type === "file"

    const { data, error } =
      await admin.storage
        .from(BUCKET)
        .createSignedUrl(
  attachment.path,
  expiry,
          download
            ? { download: safeName }
            : undefined
        )

    if (error || !data?.signedUrl) {
      return respond(
        { error: "Attachment unavailable" },
        404
      )
    }

    return respond({
      url: data.signedUrl,
      expiresAt: Date.now() + expiry * 1000,
    })

  } catch {
    return respond(
      { error: "Unable to load attachment" },
      500
    )
  }
}