"use client"

import { useEffect, useRef, useState } from "react"
import type { ChangeEvent } from "react"

import useUploadQueue from "@/hooks/useUploadQueue"
import { supabase } from "@/lib/supabase"
import { uploadWithProgress } from "@/lib/uploadWithProgress"

export type UploadedFile = {
  path: string
  name: string
  type: "image" | "video" | "file"
  size: number
}

type MultiFileUploaderProps = {
  bucket: string
  pathPrefix: string
  accept?: string
  label?: string
  maxFiles?: number
  maxImageMb?: number
  maxVideoMb?: number
  maxFileMb?: number
  disabled?: boolean
  onUploaded: (file: UploadedFile) => void
  onRemove: (file: UploadedFile) => void
  onStatusChange?: (
    uploading: boolean,
    hasFailures: boolean
  ) => void
}

function getFileKind(file: File): UploadedFile["type"] {
  if (file.type.startsWith("image/")) return "image"
  if (file.type.startsWith("video/")) return "video"
  return "file"
}

function formatMb(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

export default function MultiFileUploader({
  bucket,
  pathPrefix,
  accept = "image/*,video/*",
  label = "Add attachments",
  maxFiles = 10,
  maxImageMb = 20,
  maxVideoMb = 500,
  maxFileMb = 50,
  disabled = false,
  onUploaded,
  onRemove,
  onStatusChange,
}: MultiFileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState("")

  function validateFile(file: File) {
    const type = getFileKind(file)

    const accepted = accept
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)

    const mimeType = file.type.toLowerCase()
    const fileName = file.name.toLowerCase()

    const allowed =
      accepted.length === 0 ||
      accepted.some((value) => {
        if (value === "*/*") return true

        if (value.startsWith(".")) {
          return fileName.endsWith(value)
        }

        if (value.endsWith("/*")) {
          return mimeType.startsWith(
            value.slice(0, -1)
          )
        }

        return mimeType === value
      })

    if (!allowed) {
      throw new Error(
        `${file.name}: unsupported file type.`
      )
    }

    const maxSize =
      type === "image"
        ? maxImageMb
        : type === "video"
          ? maxVideoMb
          : maxFileMb

    if (file.size === 0) {
      throw new Error(`${file.name}: file is empty.`)
    }

    if (file.size > maxSize * 1024 * 1024) {
      throw new Error(
        `${file.name}: exceeds the ${maxSize}MB limit.`
      )
    }
  }

  const queue = useUploadQueue<UploadedFile>({
    maxFiles,
    concurrency: 2,

    upload: async (file, onProgress) => {
      validateFile(file)

      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error(
          "Session expired. Please sign in again."
        )
      }

      const safeName = file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "-"
      )

      const path =
        `${pathPrefix}/` +
        `${crypto.randomUUID()}-${safeName}`

      await uploadWithProgress({
        bucket,
        file,
        path,
        accessToken: session.access_token,
        onProgress: (progress) => {
          onProgress(progress.percentage)
        },
      })

      const result: UploadedFile = {
        path,
        name: file.name,
        type: getFileKind(file),
        size: file.size,
      }

      onUploaded(result)

      return result
    },
  })

  useEffect(() => {
    onStatusChange?.(
      queue.uploading,
      queue.hasFailures
    )
  }, [
    queue.uploading,
    queue.hasFailures,
    onStatusChange,
  ])

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(
      event.target.files || []
    )

    event.target.value = ""

    if (!files.length || disabled) return

    setError("")

    try {
      files.forEach(validateFile)
    } catch (validationError) {
      setError(
        validationError instanceof Error
          ? validationError.message
          : "Invalid attachment."
      )
      return
    }

    const result = queue.addFiles(files)

    if (!result.success) {
      setError(result.error)
      return
    }

    if (result.added > 0) {
      onStatusChange?.(true, queue.hasFailures)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-white/[0.07] bg-black/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black text-white/75">
          {label}
        </p>

        <span className="text-[10px] font-bold text-white/35">
          {queue.items.length}/{maxFiles}
        </span>
      </div>

      {queue.items.map((item) => (
        <div
          key={item.id}
          className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5"
        >
          <div className="flex items-center gap-2">
            <span className="text-lg">
              {getFileKind(item.file) === "video"
                ? "🎥"
                : getFileKind(item.file) === "image"
                  ? "📷"
                  : "📎"}
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white/80">
                {item.file.name}
              </p>

              <p className="mt-0.5 text-[10px] text-white/40">
                {formatMb(item.file.size)}
                {" · "}
                {item.status === "queued"
                  ? "Queued"
                  : item.status === "uploading"
                    ? item.progress === 0
                      ? "Preparing upload"
                      : `Uploading · ~${item.progress}%`
                    : item.status === "uploaded"
                      ? "Uploaded"
                      : "Upload failed"}
              </p>
            </div>

            {item.status === "uploaded" && (
              <span className="text-sm font-black text-green-400">
                ✓
              </span>
            )}

            {item.status === "failed" && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onStatusChange?.(true, true)
                  queue.retry(item.id)
                }}
                className="rounded-lg bg-smc-gold/10 px-2.5 py-2 text-[10px] font-black text-smc-gold disabled:opacity-40"
              >
                Retry
              </button>
            )}

            {item.status !== "uploading" && (
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove ${item.file.name}`}
                onClick={() => {
                  if (!queue.remove(item.id)) return

                  if (item.result) {
                    onRemove(item.result)
                  }

                  setError("")
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/[0.07] text-red-300/75 disabled:opacity-40"
              >
                ×
              </button>
            )}
          </div>

          {item.status === "uploading" && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-smc-gold transition-all"
                style={{
                  width: `${item.progress}%`,
                }}
              />
            </div>
          )}

          {item.status === "failed" && (
            <p className="mt-2 text-[10px] text-red-300">
              {item.error}
            </p>
          )}
        </div>
      ))}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        onChange={handleFileChange}
        disabled={
          disabled ||
          queue.remainingSlots === 0
        }
        className="hidden"
      />

      <button
        type="button"
        disabled={
          disabled ||
          queue.remainingSlots === 0
        }
        onClick={() => inputRef.current?.click()}
        className="min-h-10 w-full rounded-xl border border-smc-gold/25 bg-smc-gold/[0.06] px-3 py-2 text-xs font-black text-smc-gold disabled:opacity-35"
      >
        {queue.remainingSlots === 0
          ? "Attachment limit reached"
          : "＋ Choose files"}
      </button>

      {queue.uploading && (
        <p className="text-center text-[10px] text-white/40">
          Uploading attachments. Keep this page open.
        </p>
      )}

      {queue.hasFailures && (
        <p className="text-center text-[10px] text-red-300">
          Retry or remove failed uploads before continuing.
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}