"use client"

import { useRef, useState } from "react"
import { uploadExerciseMedia } from "@/lib/uploadExerciseMedia"

type UploadProgress = {
  percentage: number
  uploadedBytes: number
  totalBytes: number
  bytesPerSecond: number
  secondsRemaining: number | null
}

function formatMb(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

function formatTime(seconds: number | null) {
  if (seconds === null) return "Calculating..."
  if (seconds <= 0) return "Finishing..."
  if (seconds < 60) return `${Math.ceil(seconds)}s left`

  const minutes = Math.floor(seconds / 60)
  const remainder = Math.ceil(seconds % 60)

  return `${minutes}m ${remainder}s left`
}

export default function ExerciseMediaUploader({
  folder,
  label,
  disabled = false,
  onUploaded,
  onUploadingChange,
onErrorChange,
onClear,
}: {
  folder: "videos" | "thumbnails"
  label: string
  disabled?: boolean
  onUploaded: (path: string) => void
  onUploadingChange: (uploading: boolean) => void
  onErrorChange: (hasError: boolean) => void
  onClear: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)

  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploaded, setUploaded] = useState(false)
  const [progress, setProgress] =
    useState<UploadProgress | null>(null)
  const [error, setError] = useState("")

  const isVideo = folder === "videos"

  async function handleUpload(selectedFile: File) {
    if (busyRef.current || disabled) return

    busyRef.current = true
    setFile(selectedFile)
setError("")
onErrorChange(false)
    setProgress(null)
    setUploaded(false)
    setUploading(true)

    onUploadingChange(true)
    onClear()

    try {
      const path = await uploadExerciseMedia({
        file: selectedFile,
        folder,
        onProgress: setProgress,
      })

      onUploaded(path)
      setUploaded(true)
    } catch (err) {
  onErrorChange(true)
  setError(
        err instanceof Error
          ? err.message
          : "Upload failed. Please try again."
      )
    } finally {
      busyRef.current = false
      setUploading(false)
      onUploadingChange(false)

      if (inputRef.current) {
        inputRef.current.value = ""
      }
    }
  }

  function clearFile() {
    if (busyRef.current || disabled) return

    setFile(null)
    setUploaded(false)
    setProgress(null)
setError("")
onErrorChange(false)

    if (inputRef.current) {
      inputRef.current.value = ""
    }

    onClear()
  }

  const percentage = uploaded
    ? 100
    : progress?.percentage || 0

  return (
    <div
      className={`min-w-0 w-full max-w-full overflow-hidden rounded-[1rem] border bg-black/40 transition ${
        error
          ? "border-red-500/30"
          : uploaded
            ? "border-green-500/30"
            : uploading
              ? "border-smc-gold/40"
              : "border-white/[0.08]"
      }`}
    >
      <label
        className={`flex items-center gap-3 p-3 ${
          disabled || uploading
            ? "pointer-events-none opacity-70"
            : "cursor-pointer"
        }`}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-lg">
          {isVideo ? "🎥" : "📷"}
        </div>

        <div className="min-w-0 flex-1">
<p className="block w-full truncate text-xs font-black text-white/85">
            {file ? file.name : label}
          </p>

          <p className="mt-1 text-[10px] font-semibold text-white/35">
            {file
              ? `${formatMb(file.size)} · ${
                  uploaded
                    ? "Uploaded"
                    : uploading
                      ? "Uploading"
                      : "Selected"
                }`
              : isVideo
                ? "Original quality · Up to 500MB"
                : "Choose thumbnail image"}
          </p>
        </div>

        <span
          className={`shrink-0 rounded-xl px-3 py-2 text-[10px] font-black ${
            uploaded
              ? "bg-green-400 text-black"
              : uploading
                ? "bg-smc-gold/10 text-smc-gold"
                : "bg-smc-gold text-black"
          }`}
        >
          {uploading
            ? `${percentage}%`
            : uploaded
              ? "Replace"
              : "Choose"}
        </span>

        <input
          ref={inputRef}
          type="file"
          accept={isVideo ? "video/*" : "image/*"}
          disabled={disabled || uploading}
          className="hidden"
          onChange={(event) => {
            const selectedFile = event.target.files?.[0]

            if (selectedFile) {
              void handleUpload(selectedFile)
            }
          }}
        />
      </label>

      {(uploading || uploaded) && (
        <div className="space-y-2 border-t border-white/[0.06] p-3">
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                uploaded ? "bg-green-400" : "bg-smc-gold"
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10px] font-semibold text-white/40">
            <p>
              {formatMb(
                uploaded
                  ? file?.size || 0
                  : progress?.uploadedBytes || 0
              )}
              {" / "}
              {formatMb(file?.size || 0)}
            </p>

            <p className="text-right">
              {uploaded
                ? "Upload complete"
                : formatTime(
                    progress?.secondsRemaining ?? null
                  )}
            </p>

            <p>
              {progress
                ? `${(
                    progress.bytesPerSecond /
                    1024 /
                    1024
                  ).toFixed(1)}MB/s`
                : "Preparing..."}
            </p>

            <p className="text-right">
              {uploaded
                ? "Ready to save"
                : "Keep this page open"}
            </p>
          </div>
        </div>
      )}

      {uploaded && (
        <div className="border-t border-green-500/10 bg-green-500/[0.04] px-3 py-2">
          <p className="text-[10px] font-semibold text-green-300">
            ✓ Upload complete. Save the exercise to apply.
          </p>
        </div>
      )}

      {error && (
        <div className="space-y-2 border-t border-red-500/20 bg-red-500/10 p-3">
          <p className="break-words text-xs font-semibold text-red-300">
            {error}
          </p>

          {file && (
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => void handleUpload(file)}
              className="rounded-lg border border-red-500/30 px-3 py-1.5 text-[10px] font-black text-red-300 disabled:opacity-50"
            >
              Retry upload
            </button>
          )}
        </div>
      )}

      {file && !uploading && (
        <div className="border-t border-white/[0.06] px-3 py-2">
          <button
            type="button"
            onClick={clearFile}
            disabled={disabled}
            className="text-[10px] font-semibold text-white/45 underline disabled:opacity-50"
          >
            Remove selection
          </button>
        </div>
      )}
    </div>
  )
}