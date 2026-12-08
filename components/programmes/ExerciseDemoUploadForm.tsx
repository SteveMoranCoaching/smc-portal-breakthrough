"use client"

import { useRef, useState, type ReactNode } from "react"
import { unstable_rethrow } from "next/navigation"
import ExerciseMediaUploader from "@/components/programmes/ExerciseMediaUploader"

export default function ExerciseDemoUploadForm({
  action,
  children,
  editing = false,
  className = "",
}: {
  action: (formData: FormData) => Promise<void>
  children: ReactNode
  editing?: boolean
  className?: string
}) {
  const [videoPath, setVideoPath] = useState("")
  const [thumbnailPath, setThumbnailPath] = useState("")

  const [videoUploading, setVideoUploading] = useState(false)
  const [thumbnailUploading, setThumbnailUploading] = useState(false)

  const [videoFailed, setVideoFailed] = useState(false)
const [thumbnailFailed, setThumbnailFailed] = useState(false)

const videoFailedRef = useRef(false)
const thumbnailFailedRef = useRef(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const savingRef = useRef(false)
  const videoUploadingRef = useRef(false)
  const thumbnailUploadingRef = useRef(false)

  const uploading = videoUploading || thumbnailUploading
  const uploadFailed = videoFailed || thumbnailFailed
const busy = uploading || saving || uploadFailed

  async function handleSave(formData: FormData) {
    if (
      savingRef.current ||
      videoUploadingRef.current ||
      thumbnailUploadingRef.current ||
videoFailedRef.current ||
thumbnailFailedRef.current
    ) {
      return
    }

    savingRef.current = true
    setSaving(true)
    setError("")

    try {
      await action(formData)
    } catch (err) {
  unstable_rethrow(err)

  setError(
        err instanceof Error
          ? err.message
          : "Unable to save exercise. Please try again."
      )
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <form
      action={handleSave}
      className={`min-w-0 w-full max-w-full ${className}`}
      onSubmit={(event) => {
        if (
          savingRef.current ||
          videoUploadingRef.current ||
          thumbnailUploadingRef.current ||
videoFailedRef.current ||
thumbnailFailedRef.current
        ) {
          event.preventDefault()
        }
      }}
    >
      {children}

      <input
        type="hidden"
        name="uploadedVideoPath"
        value={videoPath}
      />

      <input
        type="hidden"
        name="uploadedThumbnailPath"
        value={thumbnailPath}
      />

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/35">
            {editing ? "Replace video" : "Demo video"}
          </p>

          <ExerciseMediaUploader
            folder="videos"
            label={
              editing ? "Replace video" : "Add demo video"
            }
            disabled={saving}
            onUploaded={setVideoPath}
            onErrorChange={(value) => {
  videoFailedRef.current = value
  setVideoFailed(value)
}}
            onClear={() => setVideoPath("")}
            onUploadingChange={(value) => {
              videoUploadingRef.current = value
              setVideoUploading(value)
            }}
          />
        </div>

        <div className="min-w-0 space-y-2">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/35">
            {editing ? "Replace thumbnail" : "Thumbnail image"}
          </p>

          <ExerciseMediaUploader
            folder="thumbnails"
            label={
              editing
                ? "Replace thumbnail"
                : "Add thumbnail"
            }
            disabled={saving}
            onUploaded={setThumbnailPath}
            onErrorChange={(value) => {
  thumbnailFailedRef.current = value
  setThumbnailFailed(value)
}}
            onClear={() => setThumbnailPath("")}
            onUploadingChange={(value) => {
              thumbnailUploadingRef.current = value
              setThumbnailUploading(value)
            }}
          />
        </div>
      </div>

      {uploadFailed && (
  <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2">
    <p className="text-xs font-semibold text-red-300">
      Please retry or remove the failed upload before saving.
    </p>
  </div>
)}

      {uploading && (
        <div className="rounded-xl border border-smc-gold/20 bg-smc-gold/[0.05] px-3 py-2">
          <p className="text-xs font-semibold text-smc-gold">
            Upload in progress. Please wait before saving.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2">
          <p className="text-xs font-semibold text-red-300">
            {error}
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl bg-smc-gold px-4 text-sm font-black text-black shadow-[0_0_18px_rgba(212,175,55,0.18)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving
          ? "Saving exercise..."
          : uploading
  ? "Uploading media..."
  : uploadFailed
    ? "Resolve failed upload"
    : editing
      ? "Save Changes"
      : "Save New Exercise"}
      </button>
    </form>
  )
}