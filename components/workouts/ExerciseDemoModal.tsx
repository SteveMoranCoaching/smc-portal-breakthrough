"use client"

import { useEffect } from "react"
import { createPortal } from "react-dom"

type ExerciseDemo = {
  exercise_name: string
  video_url?: string | null
  thumbnail_url?: string | null
  coach_notes?: string | null
}

export default function ExerciseDemoModal({
  demo,
  onClose,
}: {
  demo: ExerciseDemo | null
  onClose: () => void
}) {
  const isOpen = Boolean(demo?.video_url)

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!demo?.video_url || typeof document === "undefined") {
    return null
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${demo.exercise_name} demonstration`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/92 px-3 backdrop-blur-xl"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-smc-gold/20 bg-[#050505] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 p-4">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-smc-gold">
              Exercise Demo
            </p>

            <h2 className="mt-1 break-words text-lg font-black text-white">
              {demo.exercise_name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            autoFocus
            aria-label="Close exercise demo"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-xl font-black text-white"
          >
            ×
          </button>
        </div>

        <video
          key={demo.video_url}
          src={demo.video_url}
          poster={demo.thumbnail_url || undefined}
          controls
          playsInline
          preload="metadata"
          className="max-h-[70vh] w-full bg-black"
        />

        {demo.coach_notes && (
          <div className="border-t border-white/10 p-4">
            <p className="text-sm leading-6 text-white/55">
              {demo.coach_notes}
            </p>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}