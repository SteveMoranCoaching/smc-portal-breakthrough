
"use client"

import { memo, useState } from "react"
import { supabase } from "@/lib/supabase"
import { formatMessageTime } from "@/lib/messaging/messageUtils"
import type { Message } from "@/lib/messaging/types"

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
  const [videoOpen, setVideoOpen] = useState(false)
  const [imageOpen, setImageOpen] = useState(false)

  const isOwn = message.sender_id === currentUserId

  const isRead = isCoach
    ? message.read_by_client
    : message.read_by_coach

  const attachmentUrl = message.attachment_path
    ? supabase.storage
        .from("message-attachments")
        .getPublicUrl(message.attachment_path).data.publicUrl
    : null

  const downloadUrl = message.attachment_path
    ? supabase.storage
        .from("message-attachments")
        .getPublicUrl(message.attachment_path, {
          download: message.attachment_name || true,
        }).data.publicUrl
    : null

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
        {attachmentUrl &&
          message.attachment_type === "image" && (
            <button
              type="button"
              aria-label="View image"
              onClick={() => setImageOpen(true)}
              className="
                mb-1 block w-full overflow-hidden
                rounded-xl
              "
            >
              <img
                src={attachmentUrl}
                alt={message.attachment_name || "Image"}
                loading="lazy"
                decoding="async"
                className="
                  aspect-[4/3] w-full max-w-[280px]
                  bg-black/15 object-contain
                "
              />
            </button>
          )}

        {attachmentUrl &&
          message.attachment_type === "video" && (
            <div
              className="
                mb-1 w-[250px] max-w-full
                overflow-hidden rounded-xl
                bg-black/20
              "
            >
              {videoOpen ? (
                <video
                  src={attachmentUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="
                    aspect-video w-full
                    bg-black object-contain
                  "
                />
              ) : (
                <button
                  type="button"
                  aria-label="Load video"
                  onClick={() => setVideoOpen(true)}
                  className="
                    flex aspect-video w-full
                    flex-col items-center
                    justify-center gap-2
                    bg-[#151515] text-smc-gold
                  "
                >
                  <svg
                    width="42"
                    height="42"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path
                      d="m10 8 6 4-6 4V8Z"
                      fill="currentColor"
                    />
                  </svg>

                  <span className="text-xs text-white/60">
                    Tap to load video
                  </span>
                </button>
              )}

              <div className="truncate px-2.5 py-2 text-xs">
                {message.attachment_name || "Video"}
              </div>
            </div>
          )}

        {attachmentUrl &&
          message.attachment_type === "file" && (
            <a
              href={attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="
                mb-1 block break-all rounded-lg
                bg-black/10 p-2 text-sm underline
              "
            >
              {message.attachment_name || "View file"}
            </a>
          )}

        {message.body && (
          <p className="whitespace-pre-wrap break-words">
            {message.body}
          </p>
        )}

        {downloadUrl && (
          <a
            href={downloadUrl}
            className="
              mt-1 inline-block text-[11px]
              font-medium opacity-60 underline
            "
          >
            Download
          </a>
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

      {imageOpen && attachmentUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          className="
            fixed inset-0 z-[150] flex
            items-center justify-center bg-black/95
            p-3
          "
        >
          <button
            type="button"
            aria-label="Close image"
            onClick={() => setImageOpen(false)}
            className="
              absolute right-4
              top-[calc(env(safe-area-inset-top)+12px)]
              flex h-11 w-11 items-center
              justify-center rounded-full
              bg-white/10 text-2xl text-white
            "
          >
            ×
          </button>

          <img
            src={attachmentUrl}
            alt={message.attachment_name || "Image"}
            className="
              max-h-[85dvh] max-w-full
              object-contain
            "
          />
        </div>
      )}
    </div>
  )
}

export default memo(MessageBubble)
