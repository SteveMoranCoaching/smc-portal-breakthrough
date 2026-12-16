import type { Message } from "./types"

export function getMessagePreview(message: Message): string {
  if (message.body?.trim()) {
    return message.body.trim()
  }

  if (message.attachment_type === "image") {
    return "Sent an image"
  }

  if (message.attachment_type === "video") {
    return "Sent a video"
  }

  if (message.attachment_name) {
    return `Sent ${message.attachment_name}`
  }

  return "Sent an attachment"
}

export function sortMessages(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => {
    const timeDifference =
      new Date(a.created_at).getTime() -
      new Date(b.created_at).getTime()

    if (timeDifference !== 0) {
      return timeDifference
    }

    return a.id.localeCompare(b.id)
  })
}

export function mergeMessages(
  current: Message[],
  incoming: Message[]
): Message[] {
  const messageMap = new Map<string, Message>()

  for (const message of current) {
    messageMap.set(message.id, message)
  }

  for (const message of incoming) {
    messageMap.set(message.id, {
      ...messageMap.get(message.id),
      ...message,
    })
  }

  return sortMessages(Array.from(messageMap.values()))
}

export function formatMessageTime(value: string): string {
  return new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function getMessageDateKey(value: string): string {
  const date = new Date(value)

  return [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
  ].join("-")
}

export function formatMessageDate(value: string): string {
  const date = new Date(value)
  const today = new Date()
  const yesterday = new Date()

  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === today.toDateString()) {
    return "Today"
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday"
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== today.getFullYear()
      ? { year: "numeric" }
      : {}),
  })
}