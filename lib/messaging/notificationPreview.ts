type NotificationMessage = {
  body?: string | null
  attachment_type?: string | null
  attachments?: {
    type: string
  }[] | null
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

  const attachments = Array.isArray(message.attachments)
    ? message.attachments
    : []

  const attachmentCount = attachments.length

  if (attachmentCount > 1) {
    const allImages = attachments.every(
      (attachment) => attachment.type === "image"
    )

    const allVideos = attachments.every(
      (attachment) => attachment.type === "video"
    )

    const icon = allImages
      ? "📷"
      : allVideos
        ? "🎥"
        : "📎"

    const label = allImages
      ? "images"
      : allVideos
        ? "videos"
        : "attachments"

    return body
      ? truncatePreview(
          `${icon} ${attachmentCount} ${label} · ${body}`
        )
      : `${icon} Sent you ${attachmentCount} ${label}`
  }

  const attachmentType =
    attachments[0]?.type || message.attachment_type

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