type ValidationSession = {
  week: number
  day: string
  title: string
  exercises: readonly { name: string }[]
}

export function validateUniqueExercises(
  sessions: readonly ValidationSession[]
): string | null {
  for (const session of sessions) {
    const seen = new Set<string>()

    for (const exercise of session.exercises) {
      const name = exercise.name.trim()
      const key = name.toLowerCase()

      if (!key) continue

      if (seen.has(key)) {
        const location = [
          `Week ${session.week}`,
          session.day,
          session.title,
        ].filter(Boolean).join(" - ")

        return `${location}: ${name} appears more than once. Add another prescription to the existing exercise instead.`
      }

      seen.add(key)
    }
  }

  return null
}
