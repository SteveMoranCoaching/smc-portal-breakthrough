"use client"

import MultiFileUploader from "@/components/MultiFileUploader"

type UploadedVideo = {
  path: string
  name: string
  type: "image" | "video" | "file"
  size: number
}

type WorkoutVideoUploaderProps = {
  userId: string
  sessionId: string
  exerciseIndex: number
  videos: UploadedVideo[]
  disabled?: boolean
  onUploaded: (video: UploadedVideo) => void
  onRemove: (videoIndex: number) => void
  onStatusChange?: (
    uploading: boolean,
    hasFailures: boolean
  ) => void
}

export default function WorkoutVideoUploader({
  userId,
  sessionId,
  exerciseIndex,
  videos,
  disabled = false,
  onUploaded,
  onRemove,
  onStatusChange,
}: WorkoutVideoUploaderProps) {
  return (
    <details className="mt-2 rounded-xl border border-white/[0.055] bg-black/20">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-white/45">
            Training Videos
          </p>

          {videos.length > 0 && (
            <p className="mt-0.5 text-[10px] text-smc-gold/65">
              {videos.length}{" "}
              {videos.length === 1 ? "video" : "videos"} attached
            </p>
          )}
        </div>

        <span className="text-sm font-black text-white/30">
          {videos.length > 0 ? "✓" : "＋"}
        </span>
      </summary>

      <div className="border-t border-white/[0.05] p-2">
        <MultiFileUploader
          bucket="exercise-videos"
          pathPrefix={`${userId}/${sessionId}/${exerciseIndex}`}
          accept="video/*"
          label="Add training videos"
          maxFiles={10}
          maxVideoMb={500}
          disabled={disabled}
          onUploaded={onUploaded}
          onRemove={(video) => {
            const videoIndex = videos.findIndex(
              (entry) => entry.path === video.path
            )

            if (videoIndex !== -1) {
              onRemove(videoIndex)
            }
          }}
          onStatusChange={onStatusChange}
        />
      </div>
    </details>
  )
}