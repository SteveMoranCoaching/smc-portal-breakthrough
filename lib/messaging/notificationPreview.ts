
type NotificationMessage = {
  body?: string | null
  attachment_type?: string | null
}

const MAX_PREVIEW_LENGTH = 160

function truncatePreview(value: string): string {
  const characters = Array.from(value)

  if (characters.length <= MAX_PREVIEW_LENGTH) {
    return value
  }

  return (
    characters
      .slice(0, MAX_PREVIEW_LENGTH - 1)
      .join("") + "…"
  )
}

export function getNotificationPreview(
  message: NotificationMessage,
  privatePreview = false
): string {
  if (privatePreview) {
    return "You have a new message."
  }

  const body = message.body
    ?.trim()
    .replace(/\s+/g, " ")

  const attachmentType = message.attachment_type

  if (attachmentType === "image") {
    return body
      ? truncatePreview(`📷 ${body}`)
      : "📷 Sent you an image"
  }

  if (attachmentType === "video") {
    return body
      ? truncatePreview(`🎥 ${body}`)
      : "🎥 Sent you a video"
  }

  if (attachmentType === "file") {
    return body
      ? truncatePreview(`📎 ${body}`)
      : "📎 Sent you an attachment"
  }

  if (body) {
    return truncatePreview(body)
  }

  return "You have a new message."
}
