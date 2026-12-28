export const CHECK_IN_DAY_KEYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const

export const CHECK_IN_RATING_FIELDS = [
  "training_rating",
  "training_enjoyment",
  "recovery_rating",
  "sleep_quality",
  "stress_rating",
  "fatigue_rating",
  "nutrition_rating",
] as const

export const CHECK_IN_TEXT_FIELDS = [
  "pain_notes",
  "notes",
  "weekly_win",
  "weekly_challenge",
  "support_needed",
  "cardio_steps",
] as const

export const CHECK_IN_BOOLEAN_FIELDS = [
  "pain_niggles",
  "nutrition_not_tracked",
  "has_progress_photos",
] as const

export type CheckInDraftPayload = Record<string, string>

export type CheckInDraft = {
  id: string
  week_start: string
  payload: CheckInDraftPayload
  revision: number
  updated_at: string
}

export type CheckInDraftResponse = {
  weekKey: string
  submissionOpen: boolean
  hasSubmitted: boolean
  draft: CheckInDraft | null
}

const ratingFields = new Set<string>(
  CHECK_IN_RATING_FIELDS
)

const textFields = new Set<string>(
  CHECK_IN_TEXT_FIELDS
)

const booleanFields = new Set<string>(
  CHECK_IN_BOOLEAN_FIELDS
)

const numericFields = new Set<string>([
  "sleep_hours",

  ...CHECK_IN_DAY_KEYS.flatMap((day) => [
    `nutrition_${day}_calories`,
    `nutrition_${day}_protein`,
    `nutrition_${day}_carbs`,
    `nutrition_${day}_fat`,
    `activity_${day}_bodyweight`,
    `activity_${day}_steps`,
    `activity_${day}_cardio`,
  ]),
])

export function validateCheckInDraft(
  input: unknown
): CheckInDraftPayload {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new Error("Invalid check-in draft.")
  }

  const payload: CheckInDraftPayload = {}

  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== "string") {
      throw new Error(`Invalid value for ${key}.`)
    }

    if (ratingFields.has(key)) {
      if (
        value !== "" &&
        !/^(?:[1-9]|10)$/.test(value)
      ) {
        throw new Error(`Invalid rating for ${key}.`)
      }
    } else if (textFields.has(key)) {
      if (value.length > 5000) {
        throw new Error(`${key} is too long.`)
      }
    } else if (booleanFields.has(key)) {
      if (value !== "yes" && value !== "no") {
        throw new Error(`Invalid selection for ${key}.`)
      }
    } else if (numericFields.has(key)) {
      if (value !== "") {
        const number = Number(value)

        if (
          !/^\d+(?:\.\d+)?$/.test(value) ||
          !Number.isFinite(number) ||
          number < 0 ||
          number > 1000000 ||
          value.length > 20
        ) {
          throw new Error(`Invalid number for ${key}.`)
        }

        if (key === "sleep_hours" && number > 24) {
          throw new Error("Sleep cannot exceed 24 hours.")
        }
      }
    } else {
      throw new Error(`Unknown draft field: ${key}.`)
    }

    payload[key] = value
  }

  if (
    new TextEncoder().encode(
      JSON.stringify(payload)
    ).length > 60000
  ) {
    throw new Error("Check-in draft is too large.")
  }

  return payload
}