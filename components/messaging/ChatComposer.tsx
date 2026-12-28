
"use client"

import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from "react"

import MultiFileUploader from "@/components/MultiFileUploader"

import type {
  MessageAttachment,
} from "@/lib/messaging/types"

type ChatComposerProps = {
  currentUserId: string
  clientUserId: string
    onSend: (
    body: string,
    attachments: MessageAttachment[]
  ) => Promise<void>
  onTyping?: () => void
  onStopTyping?: () => void
}

export default function ChatComposer({
  currentUserId,
  clientUserId,
  onSend,
  onTyping,
  onStopTyping,
}: ChatComposerProps) {
  const draftKey =
    `smc-chat-draft:${currentUserId}:${clientUserId}`

  const [body, setBody] = useState("")
  const [draftReady, setDraftReady] = useState(false)

    const [attachments, setAttachments] =
    useState<MessageAttachment[]>([])

  const [attachmentsOpen, setAttachmentsOpen] =
    useState(false)

  const [uploadResetKey, setUploadResetKey] =
    useState(0)

  const [uploading, setUploading] = useState(false)
  const [hasFailures, setHasFailures] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")

  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const sendLockRef = useRef(false)
  const uploadLockRef = useRef(false)
  const failureLockRef = useRef(false)
  const lastTypingRef = useRef(0)

  const typingTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null)

  const resizeFrameRef = useRef(0)

  useEffect(() => {
    try {
      setBody(localStorage.getItem(draftKey) || "")
    } catch {
      setBody("")
    }

    setDraftReady(true)
  }, [draftKey])

  useEffect(() => {
    if (!draftReady) return

    const timer = window.setTimeout(() => {
      try {
        if (body.trim()) {
          localStorage.setItem(draftKey, body)
        } else {
          localStorage.removeItem(draftKey)
        }
      } catch {
        // Messaging remains available if storage is blocked.
      }
    }, 300)

    return () => window.clearTimeout(timer)
  }, [body, draftKey, draftReady])

  function resizeTextarea() {
    cancelAnimationFrame(resizeFrameRef.current)

    resizeFrameRef.current = requestAnimationFrame(() => {
      const textarea = textareaRef.current

      if (!textarea) return

      textarea.style.height = "auto"

      textarea.style.height =
        `${Math.min(textarea.scrollHeight, 112)}px`
    })
  }

  useEffect(() => {
    resizeTextarea()

    return () => {
      cancelAnimationFrame(resizeFrameRef.current)
    }
  }, [body])

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current)
      }
    }
  }, [])

  function stopTyping() {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current)
      typingTimerRef.current = null
    }

    lastTypingRef.current = 0
    onStopTyping?.()
  }

  function handleBodyChange(
    event: ChangeEvent<HTMLTextAreaElement>
  ) {
    const value = event.target.value

    setBody(value)

    if (error) setError("")

    if (!value.trim()) {
      stopTyping()
      return
    }

    const now = Date.now()

    if (now - lastTypingRef.current >= 2000) {
      lastTypingRef.current = now
      onTyping?.()
    }

    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current)
    }

    typingTimerRef.current = setTimeout(() => {
      stopTyping()
    }, 3000)
  }

    function clearAttachments() {
    setAttachments([])
    setAttachmentsOpen(false)
    setUploadResetKey((current) => current + 1)

    uploadLockRef.current = false
    failureLockRef.current = false

    setUploading(false)
    setHasFailures(false)
  }

  function handleAttachmentUploaded(
    attachment: MessageAttachment
  ) {
    setAttachments((current) => {
      if (
        current.some(
          (entry) => entry.path === attachment.path
        )
      ) {
        return current
      }

      return [...current, attachment]
    })
  }

  function handleAttachmentRemoved(
    attachment: MessageAttachment
  ) {
    setAttachments((current) =>
      current.filter(
        (entry) => entry.path !== attachment.path
      )
    )
  }

  function handleUploadStatus(
    isUploading: boolean,
    hasFailedUploads: boolean
  ) {
    uploadLockRef.current = isUploading
    failureLockRef.current = hasFailedUploads

    setUploading(isUploading)
    setHasFailures(hasFailedUploads)
  }

    async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    const trimmedBody = body.trim()

    if (
      sendLockRef.current ||
      uploadLockRef.current ||
      failureLockRef.current ||
      (!trimmedBody && attachments.length === 0)
    ) {
      return
    }

    sendLockRef.current = true
    setSending(true)
    setError("")

    stopTyping()

    try {
      await onSend(trimmedBody, attachments)

      setBody("")
      clearAttachments()

      try {
        localStorage.removeItem(draftKey)
      } catch {
        // Ignore unavailable local storage.
      }

      if (textareaRef.current) {
        textareaRef.current.style.height = "auto"
      }
        } catch (sendError) {
      console.error("SMC message send failed:", sendError)

      setError(
        "Message could not be sent. Please try again."
      )
    } finally {
      sendLockRef.current = false
      setSending(false)
    }
  }

  const canSend =
    !sending &&
    !uploading &&
    !hasFailures &&
    (!!body.trim() || attachments.length > 0)

    return (
    <form
      onSubmit={handleSubmit}
      className="space-y-2 px-3 py-2"
    >
      <div
        className={
          attachmentsOpen ? "block" : "hidden"
        }
      >
        <div className="max-h-[35dvh] overflow-y-auto">
          <MultiFileUploader
            key={`${draftKey}:${uploadResetKey}`}
            bucket="message-attachments"
            pathPrefix={`${clientUserId}/${currentUserId}`}
            accept="image/*,video/*"
            label="Message attachments"
            maxFiles={10}
            maxImageMb={20}
            maxVideoMb={500}
            maxFileMb={50}
            disabled={sending}
            onUploaded={handleAttachmentUploaded}
            onRemove={handleAttachmentRemoved}
            onStatusChange={handleUploadStatus}
          />
        </div>
      </div>

      {!attachmentsOpen && uploading && (
        <p className="px-1 text-xs text-smc-gold">
          Uploading attachments...
        </p>
      )}

      {!attachmentsOpen && hasFailures && (
        <button
          type="button"
          onClick={() => setAttachmentsOpen(true)}
          className="px-1 text-xs text-red-300"
        >
          Upload failed. Tap to retry or remove.
        </button>
      )}

      {!attachmentsOpen && attachments.length > 0 && (
        <button
          type="button"
          onClick={() => setAttachmentsOpen(true)}
          className="px-1 text-xs font-medium text-smc-gold"
        >
          {attachments.length}{" "}
          {attachments.length === 1
            ? "attachment"
            : "attachments"}{" "}
          ready
        </button>
      )}

      {error && (
        <p
          role="alert"
          className="px-1 text-xs text-red-300"
        >
          {error}
        </p>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          aria-label={
            attachmentsOpen
              ? "Hide attachments"
              : "Add attachments"
          }
          aria-expanded={attachmentsOpen}
          disabled={sending}
          onClick={() =>
            setAttachmentsOpen((current) => !current)
          }
          className="
            relative flex h-11 w-9 shrink-0
            items-center justify-center
            text-smc-gold disabled:opacity-35
          "
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className={
              attachmentsOpen
                ? "rotate-45 transition-transform"
                : "transition-transform"
            }
          >
            <path d="M12 5v14M5 12h14" />
          </svg>

          {attachments.length > 0 && (
            <span
              className="
                absolute -right-0.5 top-0
                flex h-4 min-w-4 items-center
                justify-center rounded-full
                bg-smc-gold px-1 text-[9px]
                font-black text-black
              "
            >
              {attachments.length}
            </span>
          )}
        </button>

        <div
          className="
            min-w-0 flex-1 rounded-[1.4rem]
            border border-white/[0.07]
            bg-[#1a1a1a] px-3.5 py-2.5
            focus-within:border-smc-gold/30
          "
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={body}
            onChange={handleBodyChange}
            onBlur={stopTyping}
            placeholder="Message..."
            aria-label="Message"
            readOnly={sending}
            className="
              block max-h-[112px] min-h-[24px]
              w-full resize-none bg-transparent
              text-[16px] leading-6 text-white
              outline-none placeholder:text-white/35
            "
          />
        </div>

        <button
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
          onPointerDown={(event) => {
            if (
              document.activeElement ===
              textareaRef.current
            ) {
              event.preventDefault()
            }
          }}
          className="
            flex h-11 w-11 shrink-0 items-center
            justify-center rounded-full
            bg-smc-gold text-black
            transition active:scale-95
            disabled:opacity-30
          "
        >
          {sending ? (
            <span
              className="
                h-5 w-5 animate-spin rounded-full
                border-2 border-black/20
                border-t-black
              "
            />
          ) : (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m22 2-7 20-4-9-9-4 20-7Z" />
              <path d="M22 2 11 13" />
            </svg>
          )}
        </button>
      </div>
    </form>
  )
}
