import SMCLogo from "@/components/brand/SMCLogo"
import Link from "next/link"
import { redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import PrefetchSession from "@/components/PrefetchSession"
import MomentumCard from "@/components/MomentumCard"
import ClosestAchievementsCard from "@/components/ClosestAchievementsCard"
import { calculateAchievementProgress } from "@/lib/achievementProgress"
import SMCNavIcon from "@/components/ui/SMCNavIcon"
import DashboardCalendarPreview from "@/components/DashboardCalendarPreview"
import NotificationBell from "@/components/notifications/NotificationBell"
import { getCheckInWeek } from "@/lib/checkInWeek"

export const dynamic = "force-dynamic"

const softBorder = "border-[rgba(255,255,255,0.08)]"

const glassCard =
  "relative overflow-hidden rounded-smc-lg border border-smc-border bg-smc-card"

const labelStyle =
  "text-[10px] font-semibold uppercase tracking-[0.18em] text-smc-gold"

function Icon({
  type,
  className = "h-5 w-5",
}: {
  type:
    | "message"
    | "plus"
    | "check"
    | "clipboard"
    | "trend"
    | "chat"
    | "calendar"
    | "list"
    | "grid"
    | "trophy"
    | "spark"
    | "bolt"
    | "target"
    | "flame"
  className?: string
}) {
  const base =
    "fill-none stroke-current stroke-[2] stroke-linecap-round stroke-linejoin-round"

  if (type === "message") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M4 6h16v12H4z" />
        <path className={base} d="m4 7 8 6 8-6" />
      </svg>
    )
  }

  if (type === "trophy") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M8 4h8v4a4 4 0 0 1-8 0z" />
        <path className={base} d="M8 6H5a3 3 0 0 0 3 3" />
        <path className={base} d="M16 6h3a3 3 0 0 1-3 3" />
        <path className={base} d="M12 12v4" />
        <path className={base} d="M9 20h6" />
        <path className={base} d="M10 16h4v4h-4z" />
      </svg>
    )
  }

  if (type === "spark") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          className={base}
          d="M12 3l1.5 5.5L19 11l-5.5 2.5L12 19l-1.5-5.5L5 11l5.5-2.5z"
        />
      </svg>
    )
  }

  if (type === "bolt") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M13 2 5 14h6l-1 8 8-12h-6z" />
      </svg>
    )
  }

  if (type === "target") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
        <path className={base} d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" />
        <path className={base} d="M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
      </svg>
    )
  }

  if (type === "flame") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          className={base}
          d="M12 22c4 0 7-2.8 7-6.8 0-2.9-1.7-5.2-4.5-7.8.1 2.1-.8 3.4-2.1 4.2.2-3.1-1.3-5.5-4-8.1.2 4.1-3.4 6.2-3.4 11.3C5 19.1 8 22 12 22z"
        />
      </svg>
    )
  }

  if (type === "plus") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M12 5v14M5 12h14" />
      </svg>
    )
  }

  if (type === "check") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="m5 12 4 4L19 6" />
      </svg>
    )
  }

  if (type === "clipboard") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M8 5h8M9 3h6v4H9z" />
        <path className={base} d="M6 6h12v15H6z" />
      </svg>
    )
  }

  if (type === "trend") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M4 16 9 11l4 4 7-8" />
        <path className={base} d="M15 7h5v5" />
      </svg>
    )
  }

  if (type === "chat") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M5 6h14v9H8l-3 3z" />
        <path className={base} d="M9 10h.01M12 10h.01M15 10h.01" />
      </svg>
    )
  }

  if (type === "calendar") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M5 5h14v15H5z" />
        <path className={base} d="M8 3v4M16 3v4M5 9h14" />
      </svg>
    )
  }

  if (type === "list") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path className={base} d="M9 7h11M9 12h11M9 17h11" />
        <path className={base} d="M4 7h.01M4 12h.01M4 17h.01" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        className={base}
        d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"
      />
    </svg>
  )
}

function IconBubble({
  type,
  subtle = false,
}: {
  type: Parameters<typeof Icon>[0]["type"]
  subtle?: boolean
}) {
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
        subtle
          ? "border-[rgba(255,255,255,0.07)] bg-white/[0.03] text-smc-gold"
          : "border-smc-gold/25 bg-smc-gold/10 text-smc-gold"
      }`}
    >
      <Icon type={type} className="h-3.5 w-3.5" />
    </span>
  )
}

function getStartOfWeek() {
  const now = new Date()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)

  const monday = new Date(now)
  monday.setDate(diff)
  monday.setHours(0, 0, 0, 0)

  return monday.toISOString()
}

function getStartOfWeekDate(dateInput?: string | Date) {
  const date = dateInput ? new Date(dateInput) : new Date()
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)

  const monday = new Date(date)
  monday.setDate(diff)
  monday.setHours(0, 0, 0, 0)

  return monday
}

function getEndOfWeek() {
  const start = new Date(getStartOfWeek())
  const end = new Date(start)
  end.setDate(start.getDate() + 7)

  return end.toISOString()
}

function formatTimestamp(dateString: string) {
  const date = new Date(dateString)

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  })
}

function formatPBType(type: string) {
  if (type === "estimated_1rm") return "Estimated 1RM"
  if (type === "heaviest") return "Heaviest"
  if (type === "rep") return "Rep PB"
  return "PB"
}

function getWeekRange(weeksAgo = 0) {
  const now = new Date()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)

  const start = new Date(now)
  start.setDate(diff - weeksAgo * 7)
  start.setHours(0, 0, 0, 0)

  const end = new Date(start)
  end.setDate(start.getDate() + 7)

  return {
    start,
    end,
  }
}

function calculateAdherenceStreak({
  sessionCompletions,
  checkIns,
  sessions,
}: {
  sessionCompletions: any[]
  checkIns: any[]
  sessions: any[]
}) {
  if (!sessions.length) return 0

  let streak = 0

  for (let weeksAgo = 1; weeksAgo < 52; weeksAgo++) {
    const { start, end } = getWeekRange(weeksAgo)

    const weekSessions = sessions.filter((session: any) => {
      const programmeStart = getStartOfWeekDate(
        session.programme_start_date
      )

      const weeksFromStart = Math.floor(
        (start.getTime() - programmeStart.getTime()) /
          (1000 * 60 * 60 * 24 * 7)
      )

      return (
        weeksFromStart >= 0 &&
        Number(session.week_number || 1) ===
          weeksFromStart + 1
      )
    })

    if (!weekSessions.length) {
      continue
    }

    const completedSessionIds = new Set(
      sessionCompletions
        .filter((completion: any) => {
          const completedDate = new Date(
            completion.created_at
          )

          return (
            completedDate >= start &&
            completedDate < end
          )
        })
        .map((completion: any) => completion.session_id)
    )

    const completedAllSessions =
      weekSessions.every((session: any) =>
        completedSessionIds.has(session.id)
      )

    const submittedCheckIn = checkIns.some(
      (checkIn: any) => {
        const checkInDate = new Date(
          checkIn.created_at
        )

        return (
          checkInDate >= start &&
          checkInDate < end
        )
      }
    )

    if (completedAllSessions && submittedCheckIn) {
      streak++
      continue
    }

    break
  }

  return streak
}

function getDayOrder(day?: string | null) {
  const match = String(day || "").match(/\d+/)
  return match ? Number(match[0]) : 999
}

function sortProgrammeSessions(sessions: any[]) {
  return [...sessions].sort((a, b) => {
    const weekA = Number(a.week_number || 1)
    const weekB = Number(b.week_number || 1)

    if (weekA !== weekB) return weekA - weekB

    return getDayOrder(a.day) - getDayOrder(b.day)
  })
}

function getProgressMessage({
  totalCount,
  completedCount,
  progressPercent,
}: {
  totalCount: number
  completedCount: number
  progressPercent: number
}) {
  if (totalCount === 0) return "Your programme progress will appear here."

  const sessionsLeft = Math.max(totalCount - completedCount, 0)

  if (progressPercent === 100) return "Programme complete. Strong work."
  if (sessionsLeft === 1) return "1 session left this week."
  if (sessionsLeft > 1) return `${sessionsLeft} sessions left this block.`
  if (completedCount > 0) return "Momentum is building."

  return "Ready to get the first session ticked off."
}

function getEffectiveWeekNumber({
  programmeWeekNumber,
  programmeStartDate,
  coachCurrentWeek,
  sessions,
  completedSessionIds,
}: {
  programmeWeekNumber: number
  programmeStartDate?: string | null
  coachCurrentWeek?: number | null
  sessions: any[]
  completedSessionIds: Set<string>
}) {
  const weeks = Array.from(
    new Set(sessions.map((session: any) => Number(session.week_number || 1)))
  ).sort((a, b) => a - b)

  if (!weeks.length) return programmeWeekNumber || 1

  const minWeek = weeks[0]
  const maxWeek = weeks[weeks.length - 1]

  const coachOverrideWeek =
  coachCurrentWeek && Number.isFinite(Number(coachCurrentWeek))
    ? Math.min(Math.max(Number(coachCurrentWeek), minWeek), maxWeek)
    : minWeek

  const startDate = programmeStartDate
    ? new Date(`${programmeStartDate}T00:00:00`)
    : new Date()

  startDate.setHours(0, 0, 0, 0)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const daysElapsed = Math.max(
    0,
    Math.floor(
      (today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
    )
  )

  const dateBasedWeek = Math.min(
    minWeek + Math.floor(daysElapsed / 7),
    maxWeek
  )

  let completionBasedWeek = minWeek

  for (const week of weeks) {
    const weekSessions = sessions.filter(
      (session: any) => Number(session.week_number || 1) === week
    )

    const weekComplete =
      weekSessions.length > 0 &&
      weekSessions.every((session: any) => completedSessionIds.has(session.id))

    if (weekComplete && week < maxWeek) {
      completionBasedWeek = week + 1
      continue
    }

    if (weekComplete && week === maxWeek) {
      completionBasedWeek = maxWeek
    }

    break
  }

  return Math.min(
  Math.max(dateBasedWeek, completionBasedWeek, coachOverrideWeek),
  maxWeek
)
}

export default async function Dashboard() {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const startOfWeek = getStartOfWeek()
const endOfWeek = getEndOfWeek()

const checkInWeek = getCheckInWeek()

  const { data: client } = await supabase
    .from("clients")
    .select("name")
    .eq("user_id", user.id)
    .single()

  const { data: programmes } = await supabase
    .from("programmes")
    .select(`
      id,
      title,
      week_number,
      notes,
      start_date,
      coach_current_week,
      created_at,
      is_active,
      programme_sessions (
        id,
        week_number,
        day,
        title,
        exercises
      )
    `)
    .eq("user_id", user.id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false })

  const { data: workoutLogs } = await supabase
    .from("workout_logs")
    .select(
      "id, session_id, exercise_name, coach_feedback, feedback_read, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  const { data: sessionCompletions } = await supabase
  .from("session_completions")
  .select("id, session_id, completed, created_at")
  .eq("user_id", user.id)
  .eq("completed", true)  

  const { data: videos } = await supabase
    .from("exercise_videos")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  const { data: latestPBs } = await supabase
    .from("exercise_pbs")
    .select(
      "id, exercise_name, pb_type, weight, reps, estimated_1rm, previous_best, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20)

  const [
  {
    data: thisWeeksCheckIns,
    error: weeklyCheckInError,
  },
  {
    data: weeklyCheckInDraft,
    error: weeklyDraftError,
  },
] = await Promise.all([
  supabase
    .from("check_ins")
    .select("id, created_at, reviewed")
    .eq("user_id", user.id)
    .gte("created_at", checkInWeek.weekStart)
    .lt("created_at", checkInWeek.weekEnd)
    .order("created_at", { ascending: false })
    .limit(1),

  supabase
    .from("check_in_drafts")
    .select("id")
    .eq("user_id", user.id)
    .eq("week_start", checkInWeek.weekKey)
    .maybeSingle(),
])

if (weeklyCheckInError || weeklyDraftError) {
  console.error(
    "Dashboard weekly check-in lookup failed:",
    weeklyCheckInError?.code,
    weeklyDraftError?.code
  )
}

    const { data: allCheckIns } = await supabase
  .from("check_ins")
  .select("id, created_at")
  .eq("user_id", user.id)
  .order("created_at", { ascending: false })

  const { data: achievementDefinitions } = await supabase
  .from("achievement_definitions")
  .select("*")

  const { data: achievements } = await supabase
    .from("user_achievements")
    .select(`
      id,
      achievement_code,
      unlocked_at,
      achievement_definitions (
        title,
        description,
        category,
        icon
      )
    `)
    .eq("user_id", user.id)
    .order("unlocked_at", { ascending: false })

  const currentProgramme: any =
    programmes?.find((programme: any) => programme.is_active) || programmes?.[0]

  const { data: weeklySchedule } = await supabase
  .from("client_weekly_session_schedule")
  .select("id, session_id, planned_date, planned_order, week_number")
  .eq("user_id", user.id)
  .eq("programme_id", currentProgramme?.id || "")
  .gte("planned_date", startOfWeek)
  .lt("planned_date", endOfWeek)
  .order("planned_date", { ascending: true })
  .order("planned_order", { ascending: true })
  
    const allProgrammeSessions = (programmes || [])
  .flatMap((programme: any) =>
    (programme.programme_sessions || []).map((session: any) => ({
      ...session,
      programme_id: programme.id,
      programme_start_date:
        programme.start_date || programme.created_at,
    }))
  )

const sessions = sortProgrammeSessions(
  currentProgramme?.programme_sessions || []
)

  const allWorkoutLogs = workoutLogs || []

  const thisWeekLogs =
    allWorkoutLogs.filter(
      (log: any) =>
        new Date(log.created_at).getTime() >= new Date(startOfWeek).getTime()
    ) || []

  const completedSessionIds = new Set(
  (sessionCompletions || []).map((completion: any) => completion.session_id)
)

  const completedCount = sessions.filter((session: any) =>
  completedSessionIds.has(session.id)
).length

const totalCount = sessions.length
const progressPercent =
  totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

const sessionsLeft = Math.max(totalCount - completedCount, 0)
const progressMessage = getProgressMessage({
  totalCount,
  completedCount,
  progressPercent,
})

const scheduledWeekNumber =
  weeklySchedule?.[0]?.week_number
    ? Number(weeklySchedule[0].week_number)
    : null

const currentWeekNumber = getEffectiveWeekNumber({
  programmeWeekNumber: Number(
    scheduledWeekNumber ||
      currentProgramme?.week_number ||
      sessions[0]?.week_number ||
      1
  ),
  programmeStartDate:
    currentProgramme?.start_date || currentProgramme?.created_at,
  coachCurrentWeek: currentProgramme?.coach_current_week,
  sessions,
  completedSessionIds,
})

const activeWeekSchedule = (weeklySchedule || []).filter(
  (item: any) => Number(item.week_number || 1) === Number(currentWeekNumber)
)

const scheduledSessionIds = activeWeekSchedule.map(
  (item: any) => item.session_id
)

const scheduledSessions = scheduledSessionIds
  .map((sessionId: string) =>
    sessions.find((session: any) => session.id === sessionId)
  )
  .filter(Boolean)

const nextWorkout =
  scheduledSessions.find(
    (session: any) => !completedSessionIds.has(session.id)
  ) ||
  sessions.find(
    (session: any) =>
      Number(session.week_number || 1) === Number(currentWeekNumber) &&
      !completedSessionIds.has(session.id)
  ) ||
  sessions.find((session: any) => !completedSessionIds.has(session.id)) ||
  sessions[0]

  const unreadLogFeedbackIds =
    allWorkoutLogs
      ?.filter((log: any) => log.coach_feedback && !log.feedback_read)
      .map((log: any) => log.id) || []

  const unreadVideoFeedbackIds =
    videos
      ?.filter((video: any) => video.feedback && !video.feedback_read)
      .map((video: any) => video.id) || []

  const unreadFeedbackCount =
    unreadLogFeedbackIds.length + unreadVideoFeedbackIds.length

  const submittedWeeklyCheckIn =
  thisWeeksCheckIns?.[0] ?? null

const hasCheckedInThisWeek =
  Boolean(submittedWeeklyCheckIn)

const hasWeeklyCheckInDraft =
  Boolean(weeklyCheckInDraft)

const checkInStatusUnavailable =
  Boolean(weeklyCheckInError || weeklyDraftError)

const checkInWindowOpen =
  checkInWeek.submissionOpen

const checkInDue =
  !checkInStatusUnavailable &&
  checkInWindowOpen &&
  !hasCheckedInThisWeek

const checkInCardStatus =
  checkInStatusUnavailable
    ? "Open your check-in to view its current status"
    : hasCheckedInThisWeek
      ? submittedWeeklyCheckIn?.reviewed
        ? "Reviewed by your coach"
        : "Awaiting coach review"
      : checkInWindowOpen
        ? "Submission window is open"
        : "Submission opens Friday"

const checkInCardButton =
  checkInStatusUnavailable
    ? "Open Weekly Check-In"
    : hasCheckedInThisWeek
      ? submittedWeeklyCheckIn?.reviewed
        ? "View Reviewed Check-In"
        : "View Submitted Check-In"
      : checkInWindowOpen
        ? "Complete & Submit Check-In"
        : hasWeeklyCheckInDraft
          ? "Continue Weekly Check-In"
          : "Start Weekly Check-In"
  const latestPB: any = latestPBs?.[0] || null

  const unlockedCodes =
  achievements?.map((achievement: any) => achievement.achievement_code) || []

  const workoutCount = completedSessionIds.size
const pbCount = latestPBs?.length || 0
const checkInCount = allCheckIns?.length || 0

  const adherenceStreak = calculateAdherenceStreak({
  sessionCompletions: sessionCompletions || [],
  checkIns: allCheckIns || [],
  sessions: allProgrammeSessions,
})

const thisWeekSessions = sessions.filter(
  (session: any) =>
    Number(session.week_number || 1) === Number(currentWeekNumber)
)

const thisWeekAssigned = thisWeekSessions.length

const thisWeekCompleted = thisWeekSessions.filter((session: any) =>
  completedSessionIds.has(session.id)
).length

const thisWeekPBs =
  latestPBs?.filter(
    (pb: any) =>
      new Date(pb.created_at).getTime() >=
      new Date(startOfWeek).getTime()
  ) || []

const thisWeekRemaining = Math.max(
  thisWeekAssigned - thisWeekCompleted,
  0
)

const momentumItems = [
  {
    label: "Logged activity this week",
    complete: thisWeekLogs.length > 0,
  },
  {
    label: "Submitted check-in",
    complete: hasCheckedInThisWeek,
  },
  {
    label: "Coach feedback reviewed",
    complete: unreadFeedbackCount === 0,
  },
  {
    label: "Completed all workouts",
    complete:
      thisWeekAssigned > 0 &&
      thisWeekCompleted >= thisWeekAssigned,
  },
  {
    label: "Maintained streak",
    complete: adherenceStreak > 0,
  },
  {
    label: "Hit a PB",
    complete:
      latestPB &&
      new Date(latestPB.created_at).getTime() >=
        new Date(startOfWeek).getTime(),
  },
]

const momentumScore =
  momentumItems.filter((item) => item.complete).length

  const achievementProgress = calculateAchievementProgress({
  definitions: achievementDefinitions || [],
  unlockedCodes,
  workoutCount,
  pbCount,
  checkInCount,
})

const closestAchievements = achievementProgress
  .filter(
    (achievement) =>
      !achievement.unlocked && achievement.progress < 100
  )
  .sort((a, b) => b.progress - a.progress)
  .slice(0, 3)

    const compactCheckInStatus =
    checkInStatusUnavailable
      ? "View your current check-in status"
      : hasCheckedInThisWeek
        ? submittedWeeklyCheckIn?.reviewed
          ? "Reviewed by your coach"
          : "Submitted · Awaiting coach review"
        : checkInWindowOpen
          ? "Submission window is open"
          : hasWeeklyCheckInDraft
            ? "Draft saved · Submission opens Friday"
            : "Submission opens Friday"

  return (
    <div className="smc-competition flex flex-col gap-3">

      {/* ATHLETE HEADER */}

      <section className="rounded-smc-lg border border-smc-border bg-smc-panel p-3 sm:p-4">

        <div className="flex items-center justify-center gap-3">
          <SMCLogo size={48} decorative />

          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-smc-gold">
              Steve Moran Coaching
            </p>

            <p className="mt-1 text-base font-semibold text-smc-text">
              Athlete Portal
            </p>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-smc-border pt-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-smc-muted">
              Welcome back,
            </p>

            <h1 className="mt-0.5 break-words text-xl font-bold tracking-tight text-smc-text sm:text-2xl">
              {client?.name || "Athlete"}
            </h1>
          </div>

          <form
            action="/auth/sign-out"
            method="post"
            className="shrink-0"
          >
            <button
              type="submit"
              aria-label="Log out"
              title="Log out"
              className="flex h-10 w-10 items-center justify-center rounded-smc-md text-smc-muted transition hover:bg-white/5 hover:text-smc-gold"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 fill-none stroke-current stroke-2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 17l5-5-5-5" />
                <path d="M15 12H3" />
                <path d="M14 3h5a2 2 0 012 2v14a2 2 0 01-2 2h-5" />
              </svg>
            </button>
          </form>
        </div>

        {/* QUICK ACCESS */}

        <div className="mt-2 grid grid-cols-4 gap-2">

          <Link
            href="#streak"
            aria-label="View adherence streak"
            className={`relative flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-smc-md border transition ${
              adherenceStreak > 0
                ? "border-smc-gold/30 bg-smc-gold/10 text-smc-gold"
                : "border-smc-border bg-smc-card text-smc-muted"
            }`}
          >
            <Icon type="flame" className="h-5 w-5" />

            <span className="text-[10px] font-medium text-smc-muted">
              Streak
            </span>

            {adherenceStreak > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-smc-gold px-1 text-[10px] font-bold text-black">
                {adherenceStreak}
              </span>
            )}
          </Link>

          <Link
            href="/dashboard/history/feedback"
            aria-label={`Coach feedback, ${unreadFeedbackCount} unread items`}
            className={`relative flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-smc-md border text-smc-gold transition ${
              unreadFeedbackCount > 0
                ? "border-smc-gold/30 bg-smc-gold/10"
                : "border-smc-border bg-smc-card"
            }`}
          >
            <Icon type="chat" className="h-5 w-5" />

            <span className="text-[10px] font-medium text-smc-muted">
              Feedback
            </span>

            {unreadFeedbackCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-smc-gold px-1 text-[10px] font-bold text-black">
                {unreadFeedbackCount > 99
                  ? "99+"
                  : unreadFeedbackCount}
              </span>
            )}
          </Link>

          <Link
            href="/dashboard/profile"
            aria-label="Open profile and settings"
            className="flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-smc-md border border-smc-border bg-smc-card text-smc-gold transition hover:border-smc-gold/30"
          >
            <SMCNavIcon name="settings" size={20} />

            <span className="text-[10px] font-medium text-smc-muted">
              Settings
            </span>
          </Link>

          <NotificationBell tile />

        </div>

        {/* COMPACT WEEKLY CHECK-IN */}

        <Link
  href="/dashboard/check-ins"
  className="mx-auto mt-2 flex min-h-[46px] w-[calc(75%_+_2px)] items-center gap-2 rounded-smc-md border border-smc-gold/70 bg-smc-gold/[0.025] px-2.5 py-2 text-smc-gold transition hover:border-smc-gold hover:bg-smc-gold/[0.08] active:scale-[0.99]"
>
  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-smc-gold/10">
    <Icon
      type={hasCheckedInThisWeek ? "check" : "clipboard"}
      className="h-4 w-4"
    />
  </span>

  <div className="min-w-0 flex-1">
    <p className="text-xs font-bold leading-tight">
      {checkInCardButton}
    </p>

    <p className="mt-0.5 text-[10px] font-medium leading-tight text-smc-muted">
      {compactCheckInStatus}
    </p>
  </div>

  <span
    aria-hidden="true"
    className="shrink-0 text-base"
  >
    →
  </span>
</Link>

      </section>

      {/* NEXT WORKOUT */}

<section className={`${glassCard} p-3 sm:p-4`}>

        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[64%] bg-cover bg-center opacity-55"
          style={{
            backgroundImage:
              "url('/images/dashboard-plates.jpeg')",
          }}
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070707] via-[#070707]/70 to-[#070707]/15" />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505] via-transparent to-transparent" />

        <div className="relative z-10">

          {nextWorkout && currentProgramme ? (
            <>
              <div className="flex items-center justify-between gap-3">
  <div className="flex min-w-0 items-center gap-2">
    <Icon
      type="plus"
      className="h-4 w-4 shrink-0 text-smc-gold"
    />

    <p className={labelStyle}>
      Next Workout
    </p>
  </div>

  <span className="shrink-0 rounded-full border border-white/[0.08] bg-black/40 px-2 py-1 text-[10px] text-smc-muted">
    {nextWorkout.exercises?.length || 0}
    {" "}
    {nextWorkout.exercises?.length === 1
      ? "exercise"
      : "exercises"}
  </span>
</div>

<h2 className="mt-1.5 text-center text-base font-black leading-tight tracking-tight text-smc-text">
  {nextWorkout.title ||
    `Week ${nextWorkout.week_number || 1} · ${nextWorkout.day}`}
</h2>

{nextWorkout.title &&
  nextWorkout.title !==
    `Week ${nextWorkout.week_number || 1} · ${nextWorkout.day}` && (
    <p className="mt-0.5 text-center text-[10px] leading-tight text-smc-muted">
  Week {nextWorkout.week_number || 1} · {nextWorkout.day}
</p>
)}

              <PrefetchSession
                href={`/dashboard/session/${nextWorkout.id}?programmeId=${currentProgramme.id}`}
              />

              <Link
                href={`/dashboard/session/${nextWorkout.id}?programmeId=${currentProgramme.id}`}
                className="mx-auto mt-2 flex min-h-[44px] w-[calc(75%_+_2px)] items-center justify-center rounded-smc-md bg-smc-gold px-4 text-center text-xs font-black text-black shadow-[0_0_16px_rgba(201,164,92,0.15)] transition active:scale-[0.99]"
              >
                Start Workout
                <span className="ml-3 text-lg">→</span>
              </Link>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <IconBubble type="clipboard" />

                <p className={labelStyle}>
                  Current Status
                </p>
              </div>

              <h2 className="mt-2 text-lg font-black text-smc-text">
                {totalCount > 0 && completedCount >= totalCount
                  ? "Programme Complete"
                  : currentProgramme
                    ? "No Upcoming Workout"
                    : "Programme Pending"}
              </h2>

              <p className="mt-1 text-xs leading-5 text-smc-muted">
                {totalCount > 0 && completedCount >= totalCount
                  ? "Strong work. You've completed all sessions in this block."
                  : currentProgramme
                    ? "View your programme to review your sessions."
                    : "Your programme will appear here once it has been assigned."}
              </p>

              {currentProgramme && (
                <Link
                  href="/dashboard/workouts"
                  className="mt-3 flex min-h-[40px] items-center justify-center rounded-smc-md bg-smc-gold px-4 text-sm font-black text-black"
                >
                  View Programme →
                </Link>
              )}
            </>
          )}

        </div>
      </section>

      {/* CALENDAR AND BLOCK PROGRESS */}

      <section className="flex flex-col gap-2">

        <DashboardCalendarPreview />

        <div className={`${glassCard} p-3.5`}>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <IconBubble type="trend" />

              <p className={labelStyle}>
                Current Block Progress
              </p>
            </div>

            <span className="text-sm font-bold text-smc-gold">
              {progressPercent}%
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <p className="text-2xl font-black tracking-tight text-smc-gold">
              {completedCount} / {totalCount || 0}
            </p>

            <p className="text-xs text-smc-muted">
              sessions completed
            </p>
          </div>

          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-smc-gold shadow-[0_0_16px_rgba(201,164,92,0.35)] transition-all duration-500"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, progressPercent)
                )}%`,
              }}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">

            <div className="rounded-smc-md border border-smc-border bg-black/30 p-3">
              <p className="text-[10px] text-smc-muted">
                Sessions remaining
              </p>

              <p className="mt-1 text-xl font-black text-smc-text">
                {Math.max(0, sessionsLeft)}
              </p>
            </div>

            <div className="rounded-smc-md border border-smc-border bg-black/30 p-3">
              <p className="text-[10px] text-smc-muted">
                Next workout week
              </p>

              <p className="mt-1 text-xl font-black text-smc-text">
                {nextWorkout
                  ? `Week ${nextWorkout.week_number || 1}`
                  : "—"}
              </p>
            </div>

          </div>

          <Link
            href="/dashboard/workouts"
            className="mt-3 flex items-center justify-between border-t border-smc-border pt-3 text-xs font-semibold text-smc-gold transition hover:brightness-125"
          >
            View Full Programme
            <span aria-hidden="true">→</span>
          </Link>

        </div>

      </section>

      {/* WEEKLY PERFORMANCE */}

      <section className={`${glassCard} p-3.5`}>

        <div className="flex items-center justify-between gap-3">
          <p className={labelStyle}>
            Weekly Performance
          </p>

          <Icon
            type="trend"
            className="h-4 w-4 text-smc-gold"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">

          <div className="rounded-smc-md border border-smc-border bg-black/30 p-3">
            <p className="text-xl font-black text-smc-gold">
              {thisWeekCompleted}
            </p>

            <p className="mt-1 text-[10px] text-smc-muted">
              Workouts this week
            </p>
          </div>

          <Link
            href="/dashboard/pbs"
            className="rounded-smc-md border border-smc-border bg-black/30 p-3 transition hover:border-smc-gold/30"
          >
            <p className="text-xl font-black text-smc-gold">
              {thisWeekPBs.length}
            </p>

            <p className="mt-1 text-[10px] text-smc-muted">
              PBs achieved this week
            </p>
          </Link>

          <Link
            href="/dashboard/pbs"
            className="rounded-smc-md border border-smc-border bg-black/30 p-3 transition hover:border-smc-gold/30"
          >
            <p className="text-[9px] font-semibold uppercase tracking-wider text-smc-muted">
              Latest PB
            </p>

            <p className="mt-1 text-xl font-black text-smc-gold">
              {latestPB ? `${latestPB.weight}kg` : "—"}
            </p>

            <p className="mt-1 break-words text-[10px] leading-4 text-smc-muted">
              {latestPB
                ? `${latestPB.exercise_name} · ${formatPBType(latestPB.pb_type)}`
                : "No PB logged yet"}
            </p>
          </Link>

          <Link
            href="#streak"
            className="rounded-smc-md border border-smc-border bg-black/30 p-3 transition hover:border-smc-gold/30"
          >
            <p className="text-[9px] font-semibold uppercase tracking-wider text-smc-muted">
              Adherence Streak
            </p>

            <p className="mt-1 text-xl font-black text-smc-gold">
              {adherenceStreak}
              <span className="ml-1 text-xs font-semibold">
                {adherenceStreak === 1 ? "week" : "weeks"}
              </span>
            </p>

            <p className="mt-1 text-[10px] leading-4 text-smc-muted">
              {adherenceStreak > 0
                ? "Keep building your streak"
                : "Ready to build"}
            </p>
          </Link>

        </div>

        <div className="mt-3">
          <MomentumCard
            score={momentumScore}
            items={momentumItems}
          />
        </div>

        {/* EXPANDABLE STREAK DETAILS */}

        <details
          id="streak"
          className="mt-3 scroll-mt-4 rounded-smc-md border border-smc-border bg-black/20"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 text-xs font-semibold text-smc-gold">
            <span className="flex items-center gap-2">
              <Icon type="flame" className="h-4 w-4" />
              Adherence Streak Details
            </span>

            <span aria-hidden="true">▾</span>
          </summary>

          <div className="border-t border-smc-border px-3 pb-3 pt-3">

            <p className="text-sm font-black text-smc-text">
              {adherenceStreak > 0
                ? `${adherenceStreak} Perfect ${
                    adherenceStreak === 1
                      ? "Week"
                      : "Weeks"
                  }`
                : "Streak ready to build."}
            </p>

            <p className="mt-1 text-xs leading-5 text-smc-muted">
              Complete all assigned sessions and submit your weekly check-in to build your perfect week streak.
            </p>

          </div>
        </details>

      </section>

      {/* ACHIEVEMENTS */}

      <ClosestAchievementsCard
        achievements={closestAchievements}
      />

    </div>
  )
}