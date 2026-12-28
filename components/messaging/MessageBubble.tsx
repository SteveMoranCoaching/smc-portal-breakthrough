"use client"

import { memo } from "react"

import { formatMessageTime } from "@/lib/messaging/messageUtils"
import type { Message } from "@/lib/messaging/types"

import MessageAttachmentView from "./MessageAttachmentView"

type MessageBubbleProps = {
  message: Message
  currentUserId: string
  isCoach: boolean
  highlighted?: boolean
}

function MessageBubble({
  message,
  currentUserId,
  isCoach,
  highlighted = false,
}: MessageBubbleProps) {
  const isOwn =
    message.sender_id === currentUserId

  const isRead = isCoach
    ? message.read_by_client
    : message.read_by_coach

  const attachments =
    Array.isArray(message.attachments) &&
    message.attachments.length > 0
      ? message.attachments
      : message.attachment_path
        ? [
            {
              path: message.attachment_path,
              type: message.attachment_type || null,
              name: message.attachment_name || null,
            },
          ]
        : []

  return (
    <div
      id={`message-${message.id}`}
      className={`flex ${
        isOwn ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`
          min-w-[76px] max-w-[85%]
          overflow-hidden rounded-2xl
          px-3 py-2 text-[15px] leading-relaxed
          ${
            isOwn
              ? "rounded-br-sm bg-smc-gold text-black"
              : "rounded-bl-sm bg-[#202020] text-white"
          }
          ${
            highlighted
              ? "ring-2 ring-white/70"
              : ""
          }
        `}
      >
        {attachments.length > 1 && (
          <div
            className="
              mb-2 flex items-center gap-1.5
              text-[11px] font-bold opacity-70
            "
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l10-10a4 4 0 0 1 5.66 5.66l-10 10a2 2 0 0 1-2.83-2.83l9.19-9.19" />
            </svg>

            {attachments.length} attachments
          </div>
        )}

        {attachments.map((attachment, index) => (
          <MessageAttachmentView
            key={`${message.id}:${index}:${attachment.path}`}
            messageId={message.id}
            attachmentIndex={index}
            attachmentType={attachment.type}
            attachmentName={attachment.name}
          />
        ))}

        {message.body && (
          <p className="whitespace-pre-wrap break-words">
            {message.body}
          </p>
        )}

        <div
          className={`
            mt-1 flex items-center
            justify-end gap-1
            text-[10px] leading-none
            ${
              isOwn
                ? "text-black/55"
                : "text-white/40"
            }
          `}
        >
          <time suppressHydrationWarning>
            {formatMessageTime(message.created_at)}
          </time>

          {isOwn && (
            <span
              title={isRead ? "Read" : "Sent"}
              aria-label={isRead ? "Read" : "Sent"}
            >
              {isRead ? "✓✓" : "✓"}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export default memo(MessageBubble)