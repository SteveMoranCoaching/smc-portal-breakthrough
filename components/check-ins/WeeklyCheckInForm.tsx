"use client"

import Image from "next/image"
import { useEffect, useMemo, useRef, useState } from "react"
import type { CheckInDraftPayload } from "@/lib/checkInDraft"
import { useCheckInAutosave } from "@/hooks/useCheckInAutosave"
import { supabase } from "@/lib/supabase"

const premiumCard =
  "relative overflow-hidden rounded-3xl border border-[rgba(255,255,255,0.06)] bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.025))] shadow-2xl"

const innerPanel =
  "rounded-2xl border border-[rgba(255,255,255,0.06)] bg-[rgba(0,0,0,0.35)]"

const inputClass =
  "w-full min-w-0 rounded-2xl border border-zinc-800 bg-black/50 px-3 py-3 text-base text-white outline-none placeholder:text-zinc-600 focus:border-[#C9A45C]/70 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"

function RatingField({
  name,
  label,
  description,
  value,
  onChange,
}: {
  name: string
  label: string
  description?: string
  value: number | null
  onChange: (value: number) => void
}) {
  return (
    <div className={`${innerPanel} min-w-0 p-3`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-white">
          {label}
        </p>

        <div className="shrink-0 text-right">
          <span className="text-xl font-black text-[#C9A45C]">
            {value ?? "—"}
          </span>

          <span className="text-xs font-bold text-zinc-500">
            {" / 10"}
          </span>
        </div>
      </div>

      {description && (
        <p className="mt-1 text-xs leading-5 text-zinc-500">
          {description}
        </p>
      )}

      <input
        type="hidden"
        name={name}
        value={value ?? ""}
      />

      <div className="mt-3 grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }, (_, index) => {
          const rating = index + 1
          const selected = value !== null && rating <= value

          return (
            <button
              key={rating}
              type="button"
              onClick={() => onChange(rating)}
              aria-label={`${label}: ${rating} out of 10`}
              aria-pressed={value === rating}
              className={`flex h-11 min-w-0 items-center justify-center rounded-lg border text-[11px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C9A45C] ${
                selected
                  ? "border-[#C9A45C] bg-[#C9A45C] text-black"
                  : "border-zinc-800 bg-black/60 text-zinc-400 hover:border-[#C9A45C]/50 hover:text-[#C9A45C]"
              }`}
            >
              {rating}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type NutritionDay = {
  key: string
  label: string
  calories: string
  protein: string
  carbs: string
  fat: string
}

const initialNutritionDays: NutritionDay[] = [
  { key: "mon", label: "Monday", calories: "", protein: "", carbs: "", fat: "" },
  { key: "tue", label: "Tuesday", calories: "", protein: "", carbs: "", fat: "" },
  { key: "wed", label: "Wednesday", calories: "", protein: "", carbs: "", fat: "" },
  { key: "thu", label: "Thursday", calories: "", protein: "", carbs: "", fat: "" },
  { key: "fri", label: "Friday", calories: "", protein: "", carbs: "", fat: "" },
  { key: "sat", label: "Saturday", calories: "", protein: "", carbs: "", fat: "" },
  { key: "sun", label: "Sunday", calories: "", protein: "", carbs: "", fat: "" },
]

function averageFilledValues(
  days: NutritionDay[],
  field: "calories" | "protein" | "carbs" | "fat"
) {
  const values = days
    .map((day) => Number(day[field]))
    .filter((value) => Number.isFinite(value) && value > 0)

  if (!values.length) return null

  return values.reduce((total, value) => total + value, 0) / values.length
}

type BodyActivityDay = {
  key: string
  label: string
  bodyweight: string
  steps: string
  cardioMinutes: string
}

const initialBodyActivityDays: BodyActivityDay[] = [
  { key: "mon", label: "Monday", bodyweight: "", steps: "", cardioMinutes: "" },
  { key: "tue", label: "Tuesday", bodyweight: "", steps: "", cardioMinutes: "" },
  { key: "wed", label: "Wednesday", bodyweight: "", steps: "", cardioMinutes: "" },
  { key: "thu", label: "Thursday", bodyweight: "", steps: "", cardioMinutes: "" },
  { key: "fri", label: "Friday", bodyweight: "", steps: "", cardioMinutes: "" },
  { key: "sat", label: "Saturday", bodyweight: "", steps: "", cardioMinutes: "" },
  { key: "sun", label: "Sunday", bodyweight: "", steps: "", cardioMinutes: "" },
]

type ProgressPhotoKey = "front" | "side" | "back"

type ProgressPhotoState = Record<
  ProgressPhotoKey,
  {
    file: File | null
    previewUrl: string | null
  }
>

const initialProgressPhotos: ProgressPhotoState = {
  front: { file: null, previewUrl: null },
  side: { file: null, previewUrl: null },
  back: { file: null, previewUrl: null },
}

export default function WeeklyCheckInForm({
  userId,
  weekKey,
  previousCoachFeedback,
  previousCoachFeedbackDate,
}: {
  userId: string
  weekKey: string
  previousCoachFeedback?: string | null
  previousCoachFeedbackDate?: string | null
}) {

  const [ratings, setRatings] = useState<
  Record<string, number>
>({})

function ratingProps(name: string) {
  return {
    value: ratings[name] ?? null,
    onChange: (value: number) => {
      setRatings((current) => ({
        ...current,
        [name]: value,
      }))
    },
  }
}

const [textFields, setTextFields] =
  useState<CheckInDraftPayload>({})

function textFieldProps(name: string) {
  return {
    value: textFields[name] ?? "",
    onChange: (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement
      >
    ) => {
      const value = event.target.value

      setTextFields((current) => ({
        ...current,
        [name]: value,
      }))
    },
  }
}

const [hasPain, setHasPain] = useState(false)

  const [didNotTrackNutrition, setDidNotTrackNutrition] = useState(false)

  const [hasProgressPhotos, setHasProgressPhotos] = useState(false)

const [isSubmitting, setIsSubmitting] = useState(false)
const [submitError, setSubmitError] = useState<string | null>(null)

  const [progressPhotos, setProgressPhotos] =
  useState<ProgressPhotoState>(initialProgressPhotos)

function selectProgressPhoto(
  view: ProgressPhotoKey,
  file: File | null
) {
  if (!file) return

  setProgressPhotos((current) => {
    if (current[view].previewUrl) {
      URL.revokeObjectURL(current[view].previewUrl)
    }

    return {
      ...current,
      [view]: {
        file,
        previewUrl: URL.createObjectURL(file),
      },
    }
  })
}

function removeProgressPhoto(view: ProgressPhotoKey) {
  setProgressPhotos((current) => {
    if (current[view].previewUrl) {
      URL.revokeObjectURL(current[view].previewUrl)
    }

    return {
      ...current,
      [view]: {
        file: null,
        previewUrl: null,
      },
    }
  })
}

  const [nutritionDays, setNutritionDays] =
  useState<NutritionDay[]>(initialNutritionDays)

function updateNutritionDay(
  dayKey: string,
  field: "calories" | "protein" | "carbs" | "fat",
  value: string
) {
  setNutritionDays((current) =>
    current.map((day) =>
      day.key === dayKey
        ? { ...day, [field]: value }
        : day
    )
  )
}

const [bodyActivityDays, setBodyActivityDays] =
  useState<BodyActivityDay[]>(initialBodyActivityDays)

function updateBodyActivityDay(
  dayKey: string,
  field: "bodyweight" | "steps" | "cardioMinutes",
  value: string
) {
  setBodyActivityDays((current) =>
    current.map((day) =>
      day.key === dayKey
        ? { ...day, [field]: value }
        : day
    )
  )
}

const draftPayload = useMemo<CheckInDraftPayload>(() => {
  const payload: CheckInDraftPayload = {
    ...textFields,
    pain_niggles: hasPain ? "yes" : "no",
    nutrition_not_tracked: didNotTrackNutrition ? "yes" : "no",
    has_progress_photos: "no",
  }

  for (const [name, value] of Object.entries(ratings)) {
    payload[name] = String(value)
  }

  for (const day of nutritionDays) {
    payload[`nutrition_${day.key}_calories`] = day.calories
    payload[`nutrition_${day.key}_protein`] = day.protein
    payload[`nutrition_${day.key}_carbs`] = day.carbs
    payload[`nutrition_${day.key}_fat`] = day.fat
  }

  for (const day of bodyActivityDays) {
    payload[`activity_${day.key}_bodyweight`] = day.bodyweight
    payload[`activity_${day.key}_steps`] = day.steps
    payload[`activity_${day.key}_cardio`] = day.cardioMinutes
  }

  return payload
}, [
  textFields,
  ratings,
  hasPain,
  didNotTrackNutrition,
  hasProgressPhotos,
  nutritionDays,
  bodyActivityDays,
])

function restoreDraft(payload: CheckInDraftPayload) {
  const restoredRatings: Record<string, number> = {}
  const restoredText: CheckInDraftPayload = {}

  for (const name of [
    "training_rating",
    "training_enjoyment",
    "recovery_rating",
    "sleep_quality",
    "stress_rating",
    "fatigue_rating",
    "nutrition_rating",
  ]) {
    const value = Number(payload[name])

    if (Number.isInteger(value) && value >= 1 && value <= 10) {
      restoredRatings[name] = value
    }
  }

  for (const name of [
    "pain_notes",
    "notes",
    "sleep_hours",
    "weekly_win",
    "weekly_challenge",
    "support_needed",
  ]) {
    restoredText[name] = payload[name] ?? ""
  }

  setRatings(restoredRatings)
  setTextFields(restoredText)

  setHasPain(payload.pain_niggles === "yes")

  setDidNotTrackNutrition(
    payload.nutrition_not_tracked === "yes"
  )

  setHasProgressPhotos(false)

  setNutritionDays(
    initialNutritionDays.map((day) => ({
      ...day,
      calories: payload[`nutrition_${day.key}_calories`] ?? "",
      protein: payload[`nutrition_${day.key}_protein`] ?? "",
      carbs: payload[`nutrition_${day.key}_carbs`] ?? "",
      fat: payload[`nutrition_${day.key}_fat`] ?? "",
    }))
  )

  setBodyActivityDays(
    initialBodyActivityDays.map((day) => ({
      ...day,
      bodyweight: payload[`activity_${day.key}_bodyweight`] ?? "",
      steps: payload[`activity_${day.key}_steps`] ?? "",
      cardioMinutes: payload[`activity_${day.key}_cardio`] ?? "",
    }))
  )
}

const autosave = useCheckInAutosave({
  userId,
  weekKey,
  payload: draftPayload,
  onRestore: restoreDraft,
})

const [showSavedToast, setShowSavedToast] = useState(false)
const autosaveActivityRef = useRef(false)

useEffect(() => {
  if (
    autosave.status === "pending" ||
    autosave.status === "saving"
  ) {
    autosaveActivityRef.current = true
    setShowSavedToast(false)
    return
  }

  if (
    autosave.status === "saved" &&
    autosave.isSynced &&
    autosaveActivityRef.current
  ) {
    setShowSavedToast(true)

    const timeout = window.setTimeout(() => {
      setShowSavedToast(false)
      autosaveActivityRef.current = false
    }, 3000)

    return () => window.clearTimeout(timeout)
  }

  setShowSavedToast(false)
}, [autosave.status, autosave.isSynced])

const showAutosaveToast =
  isSubmitting ||
  autosave.status === "pending" ||
  autosave.status === "saving" ||
  autosave.status === "offline" ||
  autosave.status === "error" ||
  autosave.status === "conflict" ||
  autosave.status === "locked" ||
  (autosave.status === "saved" &&
    autosave.isSynced &&
    showSavedToast)

const nutritionAverages = useMemo(
  () => ({
    calories: averageFilledValues(nutritionDays, "calories"),
    protein: averageFilledValues(nutritionDays, "protein"),
    carbs: averageFilledValues(nutritionDays, "carbs"),
    fat: averageFilledValues(nutritionDays, "fat"),
  }),
  [nutritionDays]
)

const nutritionDaysTracked = nutritionDays.filter((day) =>
  [day.calories, day.protein, day.carbs, day.fat].some(
    (value) => value.trim() !== ""
  )
).length

const bodyweightValues = bodyActivityDays
  .map((day) => Number(day.bodyweight))
  .filter((value) => Number.isFinite(value) && value > 0)

const stepValues = bodyActivityDays
  .map((day) => Number(day.steps))
  .filter((value) => Number.isFinite(value) && value > 0)

const cardioValues = bodyActivityDays
  .map((day) => Number(day.cardioMinutes))
  .filter((value) => Number.isFinite(value) && value > 0)

const averageBodyweight =
  bodyweightValues.length > 0
    ? bodyweightValues.reduce((total, value) => total + value, 0) /
      bodyweightValues.length
    : null

const averageSteps =
  stepValues.length > 0
    ? stepValues.reduce((total, value) => total + value, 0) /
      stepValues.length
    : null

const totalCardio =
  cardioValues.length > 0
    ? cardioValues.reduce((total, value) => total + value, 0)
    : null

async function handleSubmit(
  event: React.FormEvent<HTMLFormElement>
) {
  event.preventDefault()

  if (isSubmitting) return

  const submission = autosave.beginSubmission()

  if (!submission) {
    setSubmitError(
      "Please wait until your latest changes have been saved."
    )
    return
  }

  setIsSubmitting(true)
  setSubmitError(null)

  let submissionCompleted = false

  try {
    const formData = new FormData(event.currentTarget)

    formData.set(
      "weekKey",
      submission.weekKey
    )

    formData.set(
      "expectedRevision",
      String(submission.expectedRevision)
    )

    formData.set(
      "draftPayload",
      JSON.stringify(submission.payload)
    )

    formData.delete("progress_photo_front")
    formData.delete("progress_photo_side")
    formData.delete("progress_photo_back")

    if (hasProgressPhotos) {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error(
          "Unable to confirm your account before uploading photos."
        )
      }

      const photoDate = new Date().toLocaleDateString(
        "en-CA",
        {
          timeZone: "Europe/London",
        }
      )

      const views: ProgressPhotoKey[] = [
        "front",
        "side",
        "back",
      ]

      for (const view of views) {
        const file = progressPhotos[view].file

        if (!file) continue

        const extension =
          file.name.split(".").pop()?.toLowerCase() ||
          "jpg"

        const storagePath =
          `${user.id}/${photoDate}/${view}.${extension}`

        const { error: uploadError } =
          await supabase.storage
            .from("progress-photos")
            .upload(storagePath, file, {
              contentType: file.type || undefined,
              upsert: true,
            })

        if (uploadError) {
          throw new Error(
            `Could not upload ${view} progress photo: ${uploadError.message}`
          )
        }

        formData.set(
          `progress_photo_${view}_path`,
          storagePath
        )
      }
    }

    const response = await fetch("/api/check-ins", {
      method: "POST",
      body: formData,
    })

    const result = await response.json()

    if (!response.ok) {
      if (
        result.code === "REVISION_CONFLICT" ||
        result.code === "ALREADY_SUBMITTED" ||
        result.code === "WEEK_CHANGED" ||
        result.code === "WINDOW_CLOSED"
      ) {
        await autosave.handleSubmissionConflict()
      }

      throw new Error(
        result.error ||
          "Something went wrong while submitting your check-in."
      )
    }

    if (result.success !== true) {
      throw new Error(
        "Could not confirm your check-in submission."
      )
    }

    submissionCompleted = true

    autosave.completeSubmission()

    window.location.assign(
      "/dashboard/check-ins?submitted=true"
    )
  } catch (error) {
    console.error(
      "Check-in submission error:",
      error
    )

    setSubmitError(
      error instanceof Error
        ? error.message
        : "Something went wrong while submitting your check-in."
    )
  } finally {
    if (!submissionCompleted) {
      autosave.resume()
      setIsSubmitting(false)
    }
  }
}

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-20">
    {(autosave.status === "loading" ||
    autosave.status === "conflict" ||
    autosave.status === "error" ||
    autosave.status === "offline" ||
    autosave.status === "locked") && (
    <div
      id="check-in-autosave-status"
      role="status"
      aria-live="polite"
      className={`${innerPanel} scroll-mt-6 p-4`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
            autosave.status === "loading"
              ? "animate-pulse bg-[#C9A45C]"
              : autosave.status === "error"
              ? "bg-red-400"
              : "bg-amber-400"
          }`}
        />

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">
            {autosave.status === "loading"
              ? "Loading your check-in..."
              : autosave.status === "conflict"
              ? "Changes detected on another device"
              : autosave.status === "offline"
              ? "Waiting for connection"
              : autosave.status === "locked"
              ? "Check-in locked"
              : "Unable to synchronise"}
          </p>

          <p className="mt-1 text-xs leading-5 text-zinc-500">
            {autosave.error ||
              (autosave.status === "offline"
                ? autosave.localBackupAvailable
                  ? "Your changes are backed up on this device."
                  : "Local backup unavailable. Keep this page open."
                : autosave.status === "loading"
                ? "Retrieving your latest saved check-in."
                : autosave.status === "locked"
                ? "Refresh this page to view your current check-in status."
                : "Please resolve the issue before continuing.")}
          </p>
        </div>
      </div>

      {autosave.status === "conflict" && (
        <div className="mt-4 grid gap-2">
          <p className="text-xs leading-5 text-zinc-400">
            Choose which version to keep. Keeping your changes
            will replace the latest saved version.
          </p>

          <button
            type="button"
            onClick={autosave.keepLocalDraft}
            className="rounded-xl bg-[#C9A45C] px-4 py-3 text-sm font-bold text-black"
          >
            Keep my changes
          </button>

          <button
            type="button"
            onClick={autosave.useServerDraft}
            className="rounded-xl border border-zinc-700 px-4 py-3 text-sm font-bold text-white"
          >
            Use latest saved version
          </button>
        </div>
      )}

      {(autosave.status === "error" ||
        autosave.status === "offline") && (
        <button
          type="button"
          onClick={autosave.retry}
          className="mt-3 rounded-xl border border-[#C9A45C]/30 px-4 py-2 text-xs font-bold text-[#C9A45C]"
        >
          Retry synchronisation
        </button>
      )}
    </div>
  )}

  <fieldset
    disabled={
      !autosave.ready ||
      autosave.status === "conflict" ||
      autosave.status === "locked" ||
      isSubmitting
    }
    className="min-w-0 space-y-5 border-0 p-0"
  >
      {/* TRAINING */}
      <section className={`${premiumCard} p-5 sm:p-6`}>
        <div className="relative z-10">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 text-lg">
              🏋️
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#c9a45c]">
                01 · Training
              </p>

              <h2 className="mt-1 text-xl font-black text-white">
                How did training go this week?
              </h2>

              <p className="mt-1 text-sm text-zinc-500">
                Give Steve a quick picture of performance, enjoyment and
                anything that affected your sessions.
              </p>
            </div>
          </div>

          <div className="mt-5 grid min-w-0 grid-cols-1 gap-3">
            <RatingField
              name="training_rating"
{...ratingProps("training_rating")}
              label="Training performance"
              description="How well did you perform across the week?"
            />

            <RatingField
              name="training_enjoyment"
{...ratingProps("training_enjoyment")}
              label="Training enjoyment"
              description="How much did you enjoy your training this week?"
            />
          </div>

          <div className={`${innerPanel} mt-4 p-4`}>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-black text-white">
                  Any pain or niggles?
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Anything Steve should know about before your next week of
                  training.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:w-56">
                <button
                  type="button"
                  onClick={() => setHasPain(false)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-black transition ${
                    !hasPain
                      ? "border-[#c9a45c] bg-[#c9a45c] text-black"
                      : "border-zinc-800 bg-black/50 text-zinc-400"
                  }`}
                >
                  No
                </button>

                <button
                  type="button"
                  onClick={() => setHasPain(true)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-black transition ${
                    hasPain
                      ? "border-[#c9a45c] bg-[#c9a45c] text-black"
                      : "border-zinc-800 bg-black/50 text-zinc-400"
                  }`}
                >
                  Yes
                </button>
              </div>
            </div>

            <input
              type="hidden"
              name="pain_niggles"
              value={hasPain ? "yes" : "no"}
            />

            {hasPain && (
              <div className="mt-4">
                <label className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-wide text-[#c9a45c]">
                    Tell me what&apos;s going on
                  </span>

                  <textarea
                    name="pain_notes"
{...textFieldProps("pain_notes")}
                    rows={3}
                    placeholder="Where is it, when do you notice it, and has it affected any exercises?"
                    className={inputClass}
                  />
                </label>
              </div>
            )}
          </div>

          <label className="mt-4 block space-y-2">
            <span className="text-sm font-black text-white">
              Training comments
            </span>

            <textarea
              name="notes"
{...textFieldProps("notes")}
              rows={4}
              placeholder="PBs, missed sessions, movements that felt great, anything you want Steve to know..."
              className={inputClass}
            />
          </label>
        </div>
      </section>

      {/* RECOVERY */}
      <section className={`${premiumCard} p-5 sm:p-6`}>
        <div className="relative z-10">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 text-lg">
              🌙
            </div>

            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#c9a45c]">
                02 · Recovery
              </p>

              <h2 className="mt-1 text-xl font-black text-white">
                How are you recovering?
              </h2>

              <p className="mt-1 text-sm text-zinc-500">
                Sleep, stress and fatigue help put your training performance
                into context.
              </p>
            </div>
          </div>

          <div className="mt-5 grid min-w-0 grid-cols-1 gap-3">
            <RatingField
              name="recovery_rating"
{...ratingProps("recovery_rating")}
              label="Overall recovery"
              description="How recovered have you generally felt?"
            />

            <RatingField
              name="sleep_quality"
{...ratingProps("sleep_quality")}
              label="Sleep quality"
              description="How good has the quality of your sleep been?"
            />
          </div>

          <div className="mt-4 grid min-w-0 grid-cols-1 gap-3">
            <label className={`${innerPanel} block p-4`}>
              <span className="text-sm font-black text-white">
                Average sleep
              </span>

              <span className="mt-1 block text-xs text-zinc-500">
                Hours per night
              </span>

              <div className="mt-4 flex items-center gap-3">
  <input
    name="sleep_hours"
    {...textFieldProps("sleep_hours")}
    type="number"
    inputMode="decimal"
    min="0"
    max="24"
    step="0.1"
    placeholder="e.g. 7.5"
    className={`${inputClass} min-w-0 flex-1`}
  />

  <span className="shrink-0 text-xs font-bold text-zinc-500">
    Hours
  </span>
</div>
            </label>

            <RatingField
              name="stress_rating"
{...ratingProps("stress_rating")}
              label="Stress"
              description="1 = very low, 10 = extremely high"
            />

            <RatingField
              name="fatigue_rating"
{...ratingProps("fatigue_rating")}
              label="Fatigue"
              description="1 = fresh, 10 = completely drained"
            />
          </div>
        </div>
      </section>

      {/* PREVIOUS COACH FEEDBACK */}
      {previousCoachFeedback && (
        <section className="rounded-3xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 p-5">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-[#c9a45c]">
            Last Week&apos;s Coach Feedback
          </p>

          {previousCoachFeedbackDate && (
            <p className="mt-1 text-xs text-zinc-500">
              From {previousCoachFeedbackDate}
            </p>
          )}

          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">
            {previousCoachFeedback}
          </p>
        </section>
      )}

      {/* NUTRITION */}
<section className={`${premiumCard} p-5 sm:p-6`}>
  <div className="relative z-10">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 text-lg">
        🍽️
      </div>

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#c9a45c]">
          03 · Nutrition
        </p>

        <h2 className="mt-1 text-xl font-black text-white">
          How did nutrition look this week?
        </h2>

        <p className="mt-1 text-sm leading-5 text-zinc-500">
          Add whatever you tracked through the week. You don&apos;t need to
          complete every day to submit your check-in.
        </p>
      </div>
    </div>

    <div className="mt-5">
      <RatingField
        name="nutrition_rating"
{...ratingProps("nutrition_rating")}
        label="Nutrition adherence"
        description="How well did you stick to your nutrition targets this week?"
      />
    </div>

    <div className="my-5 flex items-center gap-3">
  <div className="h-px flex-1 bg-[#c9a45c]/30" />

  <p className="shrink-0 text-center text-[9px] font-black uppercase leading-4 tracking-[0.16em] text-[#c9a45c]">
  Enter tracked calories
  <br />
  & macros below
</p>

  <div className="h-px flex-1 bg-[#c9a45c]/30" />
</div>

    <div className="mt-4">
  <button
    type="button"
    onClick={() => setDidNotTrackNutrition((current) => !current)}
    className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
      didNotTrackNutrition
        ? "border-[#c9a45c]/50 bg-[#c9a45c]/10"
        : "border-zinc-800 bg-black/40 hover:border-zinc-700"
    }`}
  >
    <div
  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-black transition ${
    didNotTrackNutrition
      ? "border-[#c9a45c] bg-[#c9a45c] text-black"
      : "border-zinc-700 bg-zinc-950"
  }`}
>
  {didNotTrackNutrition && "✓"}
</div>

<div>
  <p
    className={`text-sm font-bold leading-5 transition ${
      didNotTrackNutrition ? "text-[#c9a45c]" : "text-zinc-500"
    }`}
  >
        I didn&apos;t track my nutrition this week because I like to make
        Steve&apos;s life harder
      </p>

      {didNotTrackNutrition && (
        <p className="mt-1 text-xs text-zinc-500">
          Fair enough. We&apos;ll work with what we&apos;ve got 😂
        </p>
      )}
    </div>
  </button>

  <input
    type="hidden"
    name="nutrition_not_tracked"
    value={didNotTrackNutrition ? "yes" : "no"}
  />
</div>

{!didNotTrackNutrition && (
  <>
    <div className="mt-5 space-y-3">
      {nutritionDays.map((day) => (
        <div key={day.key} className={`${innerPanel} p-4`}>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-black text-white">
              {day.label}
            </p>

            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-600">
              Daily intake
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Calories
              </span>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  name={`nutrition_${day.key}_calories`}
                  value={day.calories}
                  onChange={(event) =>
                    updateNutritionDay(
                      day.key,
                      "calories",
                      event.target.value
                    )
                  }
                  placeholder="2450"
                  className={`${inputClass} pr-12`}
                />

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-600">
                  KCAL
                </span>
              </div>
            </label>

            <label>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Protein
              </span>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  name={`nutrition_${day.key}_protein`}
                  value={day.protein}
                  onChange={(event) =>
                    updateNutritionDay(
                      day.key,
                      "protein",
                      event.target.value
                    )
                  }
                  placeholder="180"
                  className={`${inputClass} pr-9`}
                />

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-600">
                  G
                </span>
              </div>
            </label>

            <label>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Carbs
              </span>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  name={`nutrition_${day.key}_carbs`}
                  value={day.carbs}
                  onChange={(event) =>
                    updateNutritionDay(
                      day.key,
                      "carbs",
                      event.target.value
                    )
                  }
                  placeholder="275"
                  className={`${inputClass} pr-9`}
                />

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-600">
                  G
                </span>
              </div>
            </label>

            <label>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Fat
              </span>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  name={`nutrition_${day.key}_fat`}
                  value={day.fat}
                  onChange={(event) =>
                    updateNutritionDay(
                      day.key,
                      "fat",
                      event.target.value
                    )
                  }
                  placeholder="70"
                  className={`${inputClass} pr-9`}
                />

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-600">
                  G
                </span>
              </div>
            </label>
          </div>
        </div>
      ))}
    </div>

    <div className="mt-4 rounded-2xl border border-[#c9a45c]/20 bg-[#c9a45c]/[0.06] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-[#c9a45c]">
            Weekly Averages
          </p>

          <p className="mt-1 text-xs text-zinc-500">
            Based on {nutritionDaysTracked} tracked{" "}
            {nutritionDaysTracked === 1 ? "day" : "days"}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-xl font-black text-white">
            {nutritionAverages.calories !== null
              ? Math.round(nutritionAverages.calories).toLocaleString()
              : "—"}
          </p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Avg kcal
          </p>
        </div>

        <div>
          <p className="text-xl font-black text-white">
            {nutritionAverages.protein !== null
              ? `${Math.round(nutritionAverages.protein)}g`
              : "—"}
          </p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Avg protein
          </p>
        </div>

        <div>
          <p className="text-xl font-black text-white">
            {nutritionAverages.carbs !== null
              ? `${Math.round(nutritionAverages.carbs)}g`
              : "—"}
          </p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Avg carbs
          </p>
        </div>

        <div>
          <p className="text-xl font-black text-white">
            {nutritionAverages.fat !== null
              ? `${Math.round(nutritionAverages.fat)}g`
              : "—"}
          </p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Avg fat
          </p>
                </div>
      </div>
    </div>
  </>
)}
  </div>
</section>


{/* BODY & ACTIVITY */}
<section className={`${premiumCard} p-5 sm:p-6`}>
  <div className="relative z-10">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 text-lg">
        ⚖️
      </div>

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#c9a45c]">
          04 · Body & Activity
        </p>

        <h2 className="mt-1 text-xl font-black text-white">
          Bodyweight & movement
        </h2>

        <p className="mt-1 text-sm leading-5 text-zinc-500">
          Add whatever you tracked this week. Every day is optional.
        </p>
      </div>
    </div>

    <div className="mt-5 space-y-3">
      {bodyActivityDays.map((day) => (
        <div key={day.key} className={`${innerPanel} p-4`}>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-black text-white">
              {day.label}
            </p>

            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-600">
              Daily metrics
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Bodyweight
              </span>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  inputMode="decimal"
                  name={`activity_${day.key}_bodyweight`}
                  value={day.bodyweight}
                  onChange={(event) =>
                    updateBodyActivityDay(
                      day.key,
                      "bodyweight",
                      event.target.value
                    )
                  }
                  placeholder="89.4"
                  className={`${inputClass} pr-10`}
                />

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-600">
                  KG
                </span>
              </div>
            </label>

            <label>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Steps
              </span>

              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                name={`activity_${day.key}_steps`}
                value={day.steps}
                onChange={(event) =>
                  updateBodyActivityDay(
                    day.key,
                    "steps",
                    event.target.value
                  )
                }
                placeholder="8450"
                className={inputClass}
              />
            </label>

            <label className="col-span-2">
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-zinc-500">
                Cardio
              </span>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  name={`activity_${day.key}_cardio`}
                  value={day.cardioMinutes}
                  onChange={(event) =>
                    updateBodyActivityDay(
                      day.key,
                      "cardioMinutes",
                      event.target.value
                    )
                  }
                  placeholder="30"
                  className={`${inputClass} pr-14`}
                />

                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-600">
                  MIN
                </span>
              </div>
            </label>
          </div>
        </div>
      ))}
    </div>

    <div className="mt-4 rounded-2xl border border-[#c9a45c]/20 bg-[#c9a45c]/[0.06] p-4">
      <p className="text-xs font-black uppercase tracking-[0.16em] text-[#c9a45c]">
        Weekly Summary
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-xl font-black text-white">
            {averageBodyweight !== null
              ? `${averageBodyweight.toFixed(1)}kg`
              : "—"}
          </p>

          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Avg bodyweight
          </p>
        </div>

        <div>
          <p className="text-xl font-black text-white">
            {averageSteps !== null
              ? Math.round(averageSteps).toLocaleString()
              : "—"}
          </p>

          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Avg daily steps
          </p>
        </div>

        <div>
          <p className="text-xl font-black text-white">
            {totalCardio !== null
              ? `${Math.round(totalCardio)} min`
              : "—"}
          </p>

          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            Total cardio
          </p>
        </div>

        <div>
          <p className="text-xl font-black text-zinc-600">
            —
          </p>

          <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-zinc-500">
            BW change
          </p>
        </div>
      </div>
    </div>
  </div>
</section>

{/* PROGRESS PHOTOS */}
<section className={`${premiumCard} p-5 sm:p-6`}>
  <div className="relative z-10">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 text-lg">
        📸
      </div>

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#c9a45c]">
          05 · Progress Photos
        </p>

        <h2 className="mt-1 text-xl font-black text-white">
          Have you taken progress photos this week?
        </h2>

        <p className="mt-1 text-sm leading-5 text-zinc-500">
  Optional, but useful for tracking physical changes over time.
</p>

<p className="mt-2 text-xs font-medium leading-5 text-[#C9A45C]">
  Progress photos are not autosaved. Please add your photos
  just before submitting your weekly check-in.
</p>
      </div>
    </div>

    <div className="mt-5 grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => setHasProgressPhotos(false)}
        className={`rounded-xl border px-4 py-3 text-sm font-black transition ${
          !hasProgressPhotos
            ? "border-[#c9a45c] bg-[#c9a45c] text-black"
            : "border-zinc-800 bg-black/50 text-zinc-400"
        }`}
      >
        No
      </button>

      <button
        type="button"
        onClick={() => setHasProgressPhotos(true)}
        className={`rounded-xl border px-4 py-3 text-sm font-black transition ${
          hasProgressPhotos
            ? "border-[#c9a45c] bg-[#c9a45c] text-black"
            : "border-zinc-800 bg-black/50 text-zinc-400"
        }`}
      >
        Yes
      </button>
    </div>

    <input
      type="hidden"
      name="has_progress_photos"
      value={hasProgressPhotos ? "yes" : "no"}
    />

    {hasProgressPhotos && (
  <div className="mt-5 space-y-3">
    {[
      {
        key: "front" as ProgressPhotoKey,
        label: "Front",
        description: "Front-facing progress photo",
      },
      {
        key: "side" as ProgressPhotoKey,
        label: "Side",
        description: "Side-facing progress photo",
      },
      {
        key: "back" as ProgressPhotoKey,
        label: "Back",
        description: "Back-facing progress photo",
      },
    ].map((photo) => {
      const selectedPhoto = progressPhotos[photo.key]

      return (
        <div
          key={photo.key}
          className={`${innerPanel} overflow-hidden`}
        >
          {selectedPhoto.previewUrl ? (
            <>
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-black">
                <Image
  src={selectedPhoto.previewUrl}
  alt={`${photo.label} progress preview`}
  fill
  unoptimized
  className="object-cover"
/>

                <div className="absolute left-3 top-3 rounded-full border border-[#c9a45c]/30 bg-black/80 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#c9a45c] backdrop-blur">
                  {photo.label}
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-white">
                      {photo.label} photo
                    </p>

                    <p className="mt-1 truncate text-xs text-zinc-500">
                      {selectedPhoto.file?.name}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <label className="cursor-pointer rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 px-3 py-2 text-xs font-black text-[#c9a45c] transition hover:bg-[#c9a45c]/20">
                      Replace

                      <input
                        type="file"
                        name={`progress_photo_${photo.key}`}
                        accept="image/*"
                        className="hidden"
                        onChange={(event) =>
                          selectProgressPhoto(
                            photo.key,
                            event.target.files?.[0] ?? null
                          )
                        }
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => removeProgressPhoto(photo.key)}
                      className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-black text-red-400 transition hover:bg-red-500/20"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <label className="block cursor-pointer p-4 transition hover:bg-white/[0.02]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-black text-white">
                    {photo.label}
                  </p>

                  <p className="mt-1 text-xs text-zinc-500">
                    {photo.description}
                  </p>
                </div>

                <div className="shrink-0 rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 px-3 py-2 text-xs font-black text-[#c9a45c]">
                  + Add photo
                </div>
              </div>

              <input
                type="file"
                name={`progress_photo_${photo.key}`}
                accept="image/*"
                className="hidden"
                onChange={(event) =>
                  selectProgressPhoto(
                    photo.key,
                    event.target.files?.[0] ?? null
                  )
                }
              />
                        </label>
          )}
        </div>
      )
    })}
  </div>
)}
</div>
</section>

{/* WEEKLY REFLECTION */}
<section className={`${premiumCard} p-5 sm:p-6`}>
  <div className="relative z-10">
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c9a45c]/30 bg-[#c9a45c]/10 text-lg">
        💭
      </div>

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#c9a45c]">
          06 · Weekly Reflection
        </p>

        <h2 className="mt-1 text-xl font-black text-white">
          Anything else Steve should know?
        </h2>

        <p className="mt-1 text-sm leading-5 text-zinc-500">
          A quick look back at the week before we plan the next one.
        </p>
      </div>
    </div>

    <div className="mt-5 space-y-4">
      <label className={`${innerPanel} block p-4`}>
        <span className="text-sm font-black text-white">
          What went well this week?
        </span>

        <span className="mt-1 block text-xs leading-5 text-zinc-500">
          Training, nutrition, recovery, life — anything you&apos;re happy with.
        </span>

        <textarea
          name="weekly_win"
{...textFieldProps("weekly_win")}
          rows={3}
          placeholder="Tell me about the wins..."
          className={`${inputClass} mt-4 resize-none`}
        />
      </label>

      <label className={`${innerPanel} block p-4`}>
        <span className="text-sm font-black text-white">
          What was your biggest challenge?
        </span>

        <span className="mt-1 block text-xs leading-5 text-zinc-500">
          Anything that made the week harder than it needed to be.
        </span>

        <textarea
          name="weekly_challenge"
{...textFieldProps("weekly_challenge")}
          rows={3}
          placeholder="What got in the way?"
          className={`${inputClass} mt-4 resize-none`}
        />
      </label>

      <label className={`${innerPanel} block p-4`}>
        <span className="text-sm font-black text-white">
          Anything you need from Steve?
        </span>

        <span className="mt-1 block text-xs leading-5 text-zinc-500">
          Programme changes, feedback, support, questions — fire away.
        </span>

        <textarea
          name="support_needed"
{...textFieldProps("support_needed")}
          rows={3}
          placeholder="Anything I can help with?"
          className={`${inputClass} mt-4 resize-none`}
        />
      </label>
    </div>
  </div>
</section>

{submitError && (
  <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4">
    <p className="text-sm font-bold text-red-400">
      {submitError}
    </p>
  </div>
)}

      <div className={`${innerPanel} space-y-3 p-4`}>
  <p className="text-center text-sm font-bold text-[#C9A45C]">
    {autosave.submissionOpen
      ? "Submission window is open"
      : "Submission opens Friday"}
  </p>

  <p className="text-center text-xs leading-5 text-zinc-400">
    {autosave.submissionOpen
      ? "Once submitted, your check-in will be sent to Steve for review."
      : "Continue completing your check-in throughout the week. Your entries are saved automatically."}
  </p>

  <button
  type="submit"
  disabled={
    isSubmitting ||
    !autosave.ready ||
    !autosave.submissionOpen ||
    !autosave.isSynced
  }
  className="w-full rounded-2xl bg-[#C9A45C] px-5 py-4 text-sm font-black text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
>
  {isSubmitting
    ? "Submitting Check-In..."
    : !autosave.submissionOpen
    ? "Submission opens Friday"
    : !autosave.isSynced
    ? "Waiting for saved changes"
    : "Submit Check-In →"}
</button>
</div>
  </fieldset>

      {showAutosaveToast && (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex justify-center px-4"
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={`flex max-w-full items-center gap-2.5 rounded-full border bg-black/95 px-4 py-2.5 shadow-xl backdrop-blur-md ${
          autosave.status === "error"
            ? "border-red-400/50 text-red-400"
            : autosave.status === "offline" ||
              autosave.status === "conflict" ||
              autosave.status === "locked"
            ? "border-amber-400/50 text-amber-400"
            : "border-[#C9A45C]/50 text-[#C9A45C]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full bg-current ${
            autosave.status === "saving" ||
            autosave.status === "pending" ||
            isSubmitting
              ? "animate-pulse"
              : ""
          }`}
        />

        <span className="text-center text-xs font-semibold tracking-wide">
          {isSubmitting
            ? "Submitting check-in..."
            : autosave.status === "conflict"
            ? "Draft conflict"
            : autosave.status === "locked"
            ? "Check-in locked"
            : autosave.status === "error"
            ? "Unable to save"
            : autosave.status === "offline"
            ? autosave.localBackupAvailable
              ? "Offline · Backed up on device"
              : "Offline · Backup unavailable"
            : autosave.status === "saving" ||
              autosave.status === "pending"
            ? "Saving changes..."
            : "All changes saved"}
        </span>

        {(autosave.status === "conflict" ||
          autosave.status === "error" ||
          autosave.status === "offline" ||
          autosave.status === "locked") && (
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("check-in-autosave-status")
                ?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                })
            }
            className="pointer-events-auto shrink-0 border-l border-current pl-2.5 text-xs font-bold"
          >
            Details ↑
          </button>
        )}
      </div>
    </div>
  )}
    </form>
  )
}