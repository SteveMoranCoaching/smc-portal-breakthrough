"use client"

import { useState } from "react"
import ExerciseDemoModal from "@/components/workouts/ExerciseDemoModal"

type PreviewDemo = {
  exercise_name: string
  video_url?: string | null
  thumbnail_url?: string | null
  coach_notes?: string | null
}

export default function WorkoutPreviewDemoButton({
  demo,
}: {
  demo?: PreviewDemo | null
}) {
  const [open, setOpen] = useState(false)

  if (!demo?.video_url) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Watch ${demo.exercise_name} demonstration`}
        title="Watch exercise demo"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-smc-gold/30 bg-smc-gold/[0.06] text-smc-gold transition hover:border-smc-gold/60 hover:bg-smc-gold/15 active:scale-95"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path
            d="M10 8.5L15 12L10 15.5Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      </button>

      <ExerciseDemoModal
        demo={open ? demo : null}
        onClose={() => setOpen(false)}
      />
    </>
  )
}