type ReviewSessionRecord = {
  user_id: string | null
  session_id: string | null
}

type ReviewCheckInRecord = {
  id: string
  user_id: string | null
}

type ReviewCountsInput = {
  workoutLogs: ReviewSessionRecord[]
  videos: ReviewSessionRecord[]
  checkIns: ReviewCheckInRecord[]
  clientUserIds: string[]
}

export function calculateReviewCounts({
  workoutLogs,
  videos,
  checkIns,
  clientUserIds,
}: ReviewCountsInput) {
  const validClientIds = new Set(clientUserIds)

  const pendingSessions = new Set<string>()
  const pendingCheckIns = new Set<string>()

  for (const item of [...workoutLogs, ...videos]) {
    if (!item.user_id || !item.session_id) continue
    if (!validClientIds.has(item.user_id)) continue

    pendingSessions.add(
      `${item.user_id}-${item.session_id}`
    )
  }

  for (const checkIn of checkIns) {
    if (!checkIn.user_id) continue
    if (!validClientIds.has(checkIn.user_id)) continue

    pendingCheckIns.add(checkIn.id)
  }

  return {
    sessions: pendingSessions.size,
    checkIns: pendingCheckIns.size,
    total: pendingSessions.size + pendingCheckIns.size,
  }
}