
"use client"

import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from "react"

import { supabase } from "@/lib/supabase"
import { uploadWithProgress } from "@/lib/uploadWithProgress"

import type {
  MessageAttachment,
} from "@/lib/messaging/types"

type ChatComposerProps = {
  currentUserId: string
  clientUserId: string
  onSend: (
    body: string,
    attachment: MessageAttachment | null
  ) => Promise<void>
  onTyping?: () => void
  onStopTyping?: () => void
}

const FILE_LIMITS = {
  image: 20,
  video: 500,
  file: 50,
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

  const [attachment, setAttachment] =
    useState<MessageAttachment | null>(null)

  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadName, setUploadName] = useState("")
  const [sending, setSending] = useState(false)

  const [error, setError] = useState("")
  const [popup, setPopup] = useState<{
    title: string
    message: string
  } | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sendLockRef = useRef(false)
  const uploadLockRef = useRef(false)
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

  function clearAttachment() {
    setAttachment(null)
    setUploadName("")
    setUploadProgress(0)

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]

    event.target.value = ""

    if (
      !file ||
      uploadLockRef.current ||
      sendLockRef.current
    ) {
      return
    }

    const type: MessageAttachment["type"] =
      file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("video/")
          ? "video"
          : "file"

    const limit = FILE_LIMITS[type]

    if (file.size > limit * 1024 * 1024) {
      setPopup({
        title:
          type === "video"
            ? "Video too large"
            : type === "image"
              ? "Image too large"
              : "File too large",
        message:
          `Your selected ${type} exceeds the ` +
          `${limit}MB upload limit. ` +
          "Please select a smaller file.",
      })

      return
    }

    uploadLockRef.current = true

    setAttachment(null)
    setUploading(true)
    setUploadName(file.name)
    setUploadProgress(0)
    setError("")

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error(
          "Your session has expired. Please sign in again."
        )
      }

      const safeName = file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "-"
      )

      const path =
        `${clientUserId}/${currentUserId}/` +
        `${crypto.randomUUID()}-${safeName}`

      await uploadWithProgress({
        bucket: "message-attachments",
        file,
        path,
        accessToken: session.access_token,
        onProgress: (progress) => {
          setUploadProgress(
            Math.round(progress.percentage)
          )
        },
      })

      setAttachment({
        path,
        name: file.name,
        type,
        size: file.size,
      })

      setUploadProgress(100)
    } catch (uploadError) {
      setPopup({
        title: "Upload unsuccessful",
        message:
          uploadError instanceof Error
            ? uploadError.message
            : "Please try uploading your file again.",
      })

      clearAttachment()
    } finally {
      uploadLockRef.current = false
      setUploading(false)
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    const trimmedBody = body.trim()

    if (
      sendLockRef.current ||
      uploadLockRef.current ||
      (!trimmedBody && !attachment)
    ) {
      return
    }

    sendLockRef.current = true
    setSending(true)
    setError("")

    stopTyping()

    try {
      await onSend(trimmedBody, attachment)

      setBody("")
      clearAttachment()

      try {
        localStorage.removeItem(draftKey)
      } catch {
        // Ignore unavailable local storage.
      }

      if (textareaRef.current) {
        textareaRef.current.style.height = "auto"
      }
    } catch {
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
    (!!body.trim() || !!attachment)

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="space-y-2 px-3 py-2"
      >
        {(uploading || attachment) && (
          <div
            className="
              rounded-xl border border-white/[0.08]
              bg-[#171717] p-3
            "
          >
            <div className="flex items-center gap-3">
              <div
                className="
                  flex h-10 w-10 shrink-0
                  items-center justify-center
                  rounded-lg bg-smc-gold/10
                  text-smc-gold
                "
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                  <path d="M14 2v6h6" />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {uploadName}
                </p>

                <p className="mt-0.5 text-xs text-white/40">
                  {uploading
                    ? `Uploading · ${uploadProgress}%`
                    : "Ready to send"}
                </p>
              </div>

              {!uploading && (
                <button
                  type="button"
                  aria-label="Remove attachment"
                  disabled={sending}
                  onClick={clearAttachment}
                  className="
                    flex h-10 w-10 items-center
                    justify-center text-xl text-white/50
                  "
                >
                  ×
                </button>
              )}
            </div>

            {uploading && (
              <div
                className="
                  mt-3 h-1.5 overflow-hidden
                  rounded-full bg-white/10
                "
              >
                <div
                  className="
                    h-full rounded-full
                    bg-smc-gold transition-all
                  "
                  style={{
                    width: `${uploadProgress}%`,
                  }}
                />
              </div>
            )}
          </div>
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
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            disabled={uploading || sending}
            className="hidden"
          />

          <button
            type="button"
            aria-label="Add attachment"
            disabled={uploading || sending}
            onClick={() => fileInputRef.current?.click()}
            className="
              flex h-11 w-9 shrink-0 items-center
              justify-center text-smc-gold
              disabled:opacity-35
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
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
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

      {popup && (
        <div
          className="
            fixed inset-0 z-[200] flex
            items-center justify-center
            bg-black/75 p-6 backdrop-blur-sm
          "
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="chat-popup-title"
            aria-describedby="chat-popup-description"
            className="
              w-full max-w-[340px] rounded-2xl
              border border-white/10 bg-[#111111]
              p-5 text-center shadow-2xl
            "
          >
            <div
              className="
                mx-auto mb-4 flex h-12 w-12
                items-center justify-center rounded-full
                bg-smc-gold/10 text-2xl text-smc-gold
              "
            >
              !
            </div>

            <h2
              id="chat-popup-title"
              className="text-lg font-bold"
            >
              {popup.title}
            </h2>

            <p
              id="chat-popup-description"
              className="mt-2 text-sm leading-6 text-white/60"
            >
              {popup.message}
            </p>

            <button
              type="button"
              autoFocus
              onClick={() => setPopup(null)}
              className="
                mt-5 min-h-11 w-full rounded-xl
                bg-smc-gold font-bold text-black
              "
            >
              OK
            </button>
          </div>
        </div>
      )}
    </>
  )
}
