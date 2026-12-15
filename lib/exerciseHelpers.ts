export function getPrescribedSetCount(exercise: any) {
  const prescriptionBlocks = Array.isArray(exercise?.prescriptions)
    ? exercise.prescriptions
    : []

  const blockSetCount = prescriptionBlocks.reduce(
    (total: number, block: any) => {
      const sets = Number(block?.sets)

      return Number.isFinite(sets) && sets > 0
        ? total + sets
        : total
    },
    0
  )

  if (blockSetCount > 0) {
    return blockSetCount
  }

  const directSets = Number(exercise?.sets)

  if (Number.isFinite(directSets) && directSets > 0) {
    return directSets
  }

  const prescription = String(exercise?.prescription || "")
  const match = prescription.match(/(\d+)\s*x\s*\d+/i)

  return match?.[1] ? Number(match[1]) : 1
}

export function getPreviousSessionsForExercise(
  previousLogs: any[],
  exerciseName: string
) {
  return previousLogs
    .filter(
      (log) =>
        String(log?.exercise_name || "").trim().toLowerCase() ===
        String(exerciseName || "").trim().toLowerCase()
    )
    .sort(
      (a, b) =>
        new Date(b?.created_at || 0).getTime() -
        new Date(a?.created_at || 0).getTime()
    )
}

export function getPreviousLogForExercise(
  previousLogs: any[],
  exerciseName: string
) {
  return (
    getPreviousSessionsForExercise(
      previousLogs,
      exerciseName
    ).find(
      (log) =>
        Array.isArray(log.sets_completed) &&
        log.sets_completed.length > 0
    ) || null
  )
}

export function getPreviousFeedbackLogForExercise(
  previousLogs: any[],
  exerciseName: string
) {
  return (
    getPreviousSessionsForExercise(
      previousLogs,
      exerciseName
    ).find(
      (log) =>
        String(log.coach_feedback || "").trim() !== ""
    ) || null
  )
}

export function getDemoForExercise(
  exerciseDemos: any[],
  exerciseName: string
) {
  const normalise = (value: unknown) =>
    String(value || "").trim().toLowerCase()

  const targetName = normalise(exerciseName)

  return exerciseDemos.find((demo) => {
    const mainName = normalise(demo.exercise_name)

    const aliases = Array.isArray(demo.aliases)
      ? demo.aliases
      : []

    return (
      mainName === targetName ||
      aliases.some(
        (alias: string) => normalise(alias) === targetName
      )
    )
  })
}

export function getExerciseDisplayLabel(exercise: any) {
  const prescription = exercise?.prescription
  const notes = exercise?.notes

  if (prescription && notes) return `${prescription} · ${notes}`
  if (prescription) return prescription
  if (notes) return notes

  return "Complete before starting the main workout"
}

export function getPreviousCoachFeedback(previousLog: any) {
  return String(previousLog?.coach_feedback || "").trim()
}