import Link from "next/link"
import CoachActivityFeed from "@/components/CoachActivityFeed"
import RealtimeUnreadMessageCount from "@/components/RealtimeUnreadMessageCount"
import { requireCoach } from "@/lib/authGuards"
import { getEffectiveProgrammeWeek } from "@/lib/programmes/progression"
import { getUploadedProgrammeWeekCount } from "@/lib/programmes/sessions"
import {
  buildCoachAttentionItems,
  getFlagLabel,
} from "@/lib/coachIntelligence"
import ProgrammeWeekProgressCell from "@/components/ProgrammeWeekProgressCell"
import { getReviewCounts } from "@/lib/coach/getReviewCounts"

export const dynamic = "force-dynamic"

type SetEntry = {
  weight: string
  reps: string
  rpe: string
}

const shellCard =
  "relative overflow-hidden rounded-[1.1rem] border border-white/[0.06] bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.014))] p-2.5 shadow-[0_10px_24px_rgba(0,0,0,0.56)] before:pointer-events-none before:absolute before:inset-0 before:rounded-[1.1rem] before:bg-[linear-gradient(rgba(255,255,255,0.028),transparent)]"

const innerCard =
  "rounded-[0.9rem] border border-white/[0.065] bg-black/42 p-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.3)] backdrop-blur-md"

const goldPill =
  "rounded-full border border-smc-gold/20 bg-smc-gold/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-smc-gold"

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
}

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

function formatDate(dateString: string) {
  const date = new Date(dateString)
  const day = date.getDate().toString().padStart(2, "0")
  const month = monthNames[date.getMonth()]

  return `${day} ${month}`
}

function daysSince(dateString?: string) {
  if (!dateString) return null

  const diff =
    (Date.now() - new Date(dateString).getTime()) / (1000 * 60 * 60 * 24)

  return Math.floor(diff)
}

function getWeekStartDate(dateInput?: string | Date) {
  const date = dateInput ? new Date(dateInput) : new Date()
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)

  const monday = new Date(date)
  monday.setDate(diff)
  monday.setHours(0, 0, 0, 0)

  return monday
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function formatWeekHeader(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })
}

function getProgrammedSessionCountForWeek(
  sessions: any[],
  weekNumber: number
) {
  return (sessions || []).filter((session: any) => {
    const matchesWeek =
      Number(session?.week_number || 1) === Number(weekNumber)

    const hasExercises =
      Array.isArray(session?.exercises) &&
      session.exercises.length > 0

    return matchesWeek && hasExercises
  }).length
}

function getWeekSessionProgress(
  sessions: any[],
  weekNumber: number,
  completedSessionIds: Set<string>
) {
  const programmedSessions = (sessions || []).filter(
    (session: any) => {
      const correctWeek =
        Number(session?.week_number || 1) ===
        Number(weekNumber)

      const hasExercises =
        Array.isArray(session?.exercises) &&
        session.exercises.length > 0

      return correctWeek && hasExercises
    }
  )

  const sessionItems = programmedSessions.map(
    (session: any) => ({
      id: session.id,
      title:
        session.title ||
        session.day ||
        "Training Session",
      completed: completedSessionIds.has(String(session.id)),
    })
  )

  return {
    completed: sessionItems.filter(
      (session) => session.completed
    ).length,
    total: sessionItems.length,
    sessions: sessionItems,
  }
}

function getProgrammeProgressCell(
  programme: any,
  currentWeek: number,
  weekOffset: number
) {
  if (!programme) {
    return {
      label: "Needs Programme",
      tone: "red" as const,
      icon: "🚨",
    }
  }

  const sessions = programme.programme_sessions || []

  const uploadedWeeks = getUploadedProgrammeWeekCount(sessions)

  const plannedWeeks = Number(
    programme.planned_weeks || uploadedWeeks || 4
  )

  const forecastWeek = currentWeek + weekOffset

  if (forecastWeek > plannedWeeks) {
    return {
      label: "Needs Programme",
      tone: "red" as const,
      icon: "🚨",
    }
  }

  const programmedSessionCount =
    getProgrammedSessionCountForWeek(
      sessions,
      forecastWeek
    )

  if (programmedSessionCount < 2) {
    return {
      label: `Week ${forecastWeek}`,
      tone: "yellow" as const,
      icon: "⚠️",
    }
  }

  return {
    label: `Week ${forecastWeek}`,
    tone: "green" as const,
    icon: "",
  }
}


export default async function CoachDashboard({
  searchParams,
}: {
  searchParams?: { posted?: string } | Promise<{ posted?: string }>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : {}

  const { supabase, user } = await requireCoach()

  const { count: unreadMessages } = await supabase
    .from("messages")
    .select("*", { count: "exact", head: true })
    .eq("recipient_id", user.id)
.eq("read_by_coach", false)

  const { data: clients, error } = await supabase
  .from("clients")
  .select("id, user_id, name, email, goal, status")
  .eq("coach_id", user.id)
  .eq("status", "Active")
  .order("name", { ascending: true })

  if (error) {
    return <div className="p-6 text-white">Error loading clients.</div>
  }

  const clientUserIds = clients?.map((client) => client.user_id).filter(Boolean) || []

  const { data: programmeProgressProgrammes } =
    clientUserIds.length > 0
      ? await supabase
          .from("programmes")
          .select(`
            id,
            user_id,
            title,
            week_number,
            start_date,
            created_at,
            is_active,
            planned_weeks,
            coach_current_week,
            programme_sessions (
  id,
  week_number,
  day,
  title,
  exercises
)
          `)
          .in("user_id", clientUserIds)
          .order("is_active", { ascending: false })
          .order("created_at", { ascending: false })
      : { data: [] }



const programmeSessionCompletions: {
  user_id: string
  session_id: string
  completed: boolean
}[] = []

if (clientUserIds.length > 0) {
  const batchSize = 1000
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from("session_completions")
      .select("user_id, session_id, completed")
      .in("user_id", clientUserIds)
      .eq("completed", true)
      .order("id", { ascending: true })
      .range(offset, offset + batchSize - 1)

    if (error) {
      console.error("Programme completions query failed:", error)
      throw new Error("Failed to load programme session completions")
    }

    programmeSessionCompletions.push(...(data || []))

    if (!data || data.length < batchSize) {
      break
    }

    offset += batchSize
  }
}

  const { data: pendingPBs } =
  clientUserIds.length > 0
    ? await supabase
        .from("exercise_pbs")
        .select(
          "id, user_id, exercise_name, pb_type, weight, reps, estimated_1rm, previous_best, created_at, team_feed_status"
        )
        .in("user_id", clientUserIds)
        .eq("team_feed_status", "pending")
        .neq("pb_type", "estimated_1rm")
        .order("created_at", { ascending: false })
        .limit(10)
    : { data: [] }

const { data: videos } =
  clientUserIds.length > 0
    ? await supabase
        .from("exercise_videos")
        .select(
          "id, user_id, exercise_name, created_at, reviewed"
        )
        .in("user_id", clientUserIds)
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] }

const { data: workoutLogs } =
  clientUserIds.length > 0
    ? await supabase
        .from("workout_logs")
        .select(
          "id, user_id, exercise_name, sets_completed, notes, created_at, reviewed"
        )
        .in("user_id", clientUserIds)
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] }

const { data: recentCheckIns } =
  clientUserIds.length > 0
    ? await supabase
        .from("check_ins")
        .select(
          "id, user_id, created_at, bodyweight, training_rating, recovery_rating, nutrition_rating, cardio_steps, notes, reviewed"
        )
        .in("user_id", clientUserIds)
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] }

  const clientMap: Record<string, string> = {}
  const clientIdMap: Record<string, string> = {}
  const unreviewedCountMap: Record<string, number> = {}
  const lastActivityMap: Record<string, string> = {}

  clients?.forEach((client) => {
    clientMap[client.user_id] = client.name
    clientIdMap[client.user_id] = client.id
    unreviewedCountMap[client.user_id] = 0
  })

  const reviewCounts = await getReviewCounts(supabase)

const newVideoCount = videos?.filter((video) => !video.reviewed).length || 0
const newLogCount = workoutLogs?.filter((log) => !log.reviewed).length || 0
const newCheckInCount =
  recentCheckIns?.filter((checkIn) => !checkIn.reviewed).length || 0
const pendingPBCount = pendingPBs?.length || 0
const unreadMessageCount = unreadMessages || 0

const reviewQueueCount = reviewCounts.total

const totalNewItems =
  reviewQueueCount + unreadMessageCount + pendingPBCount

  videos?.forEach((video) => {
    if (!video.reviewed) {
      unreviewedCountMap[video.user_id] =
        (unreviewedCountMap[video.user_id] || 0) + 1
    }

    if (
      !lastActivityMap[video.user_id] ||
      new Date(video.created_at) > new Date(lastActivityMap[video.user_id])
    ) {
      lastActivityMap[video.user_id] = video.created_at
    }
  })

  workoutLogs?.forEach((log) => {
    if (!log.reviewed) {
      unreviewedCountMap[log.user_id] =
        (unreviewedCountMap[log.user_id] || 0) + 1
    }

    if (
      !lastActivityMap[log.user_id] ||
      new Date(log.created_at) > new Date(lastActivityMap[log.user_id])
    ) {
      lastActivityMap[log.user_id] = log.created_at
    }
  })

  recentCheckIns?.forEach((checkIn) => {
    if (!checkIn.reviewed) {
      unreviewedCountMap[checkIn.user_id] =
        (unreviewedCountMap[checkIn.user_id] || 0) + 1
    }

    if (
      !lastActivityMap[checkIn.user_id] ||
      new Date(checkIn.created_at) > new Date(lastActivityMap[checkIn.user_id])
    ) {
      lastActivityMap[checkIn.user_id] = checkIn.created_at
    }
  })

  const activityItems = [
    ...(videos || []).map((video) => ({
      type: "video" as const,
      id: video.id,
      user_id: video.user_id,
      clientId: clientIdMap[video.user_id],
      clientName: clientMap[video.user_id] || "Unknown client",
      exercise_name: video.exercise_name,
      created_at: video.created_at,
      reviewed: video.reviewed,
    })),
    ...(workoutLogs || []).map((log) => ({
      type: "log" as const,
      id: log.id,
      user_id: log.user_id,
      clientId: clientIdMap[log.user_id],
      clientName: clientMap[log.user_id] || "Unknown client",
      exercise_name: log.exercise_name,
      created_at: log.created_at,
      reviewed: log.reviewed,
      sets_completed: log.sets_completed as SetEntry[] | null,
      notes: log.notes,
    })),
    ...(recentCheckIns || []).map((checkIn) => ({
      type: "check-in" as const,
      id: checkIn.id,
      user_id: checkIn.user_id,
      clientId: clientIdMap[checkIn.user_id],
      clientName: clientMap[checkIn.user_id] || "Unknown client",
      created_at: checkIn.created_at,
      reviewed: checkIn.reviewed,
      notes: checkIn.notes,
      bodyweight: checkIn.bodyweight,
      training_rating: checkIn.training_rating,
      recovery_rating: checkIn.recovery_rating,
      nutrition_rating: checkIn.nutrition_rating,
      cardio_steps: checkIn.cardio_steps,
    })),
  ]
    .filter((item) => item.clientId)
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, 10)

  const coachAttentionItems = buildCoachAttentionItems({
  clients: clients || [],
  workoutLogs: workoutLogs || [],
  videos: videos || [],
  checkIns: recentCheckIns || [],
})

const clientsNeedingAttention = coachAttentionItems.length

  const weekStart = getWeekStartDate()

const programmeForecastWeeks = [
  {
    offset: -1,
    date: addDays(weekStart, -7),
    label: formatWeekHeader(addDays(weekStart, -7)),
    title: "Last Week",
    tone: "past",
  },
  {
    offset: 0,
    date: weekStart,
    label: formatWeekHeader(weekStart),
    title: "This Week",
    tone: "current",
  },
  {
    offset: 1,
    date: addDays(weekStart, 7),
    label: formatWeekHeader(addDays(weekStart, 7)),
    title: "Next Week",
    tone: "future",
  },
  {
    offset: 2,
    date: addDays(weekStart, 14),
    label: formatWeekHeader(addDays(weekStart, 14)),
    title: "Following Week",
    tone: "future",
  },
]

  const programmesByUserId: Record<string, any[]> = {}

  ;(programmeProgressProgrammes || []).forEach((programme: any) => {
    programmesByUserId[programme.user_id] = [
      ...(programmesByUserId[programme.user_id] || []),
      programme,
    ]
  })

  const completedProgrammeSessionsByUser: Record<
  string,
  Set<string>
> = {}

;(programmeSessionCompletions || []).forEach(
  (completion: any) => {
    if (!completedProgrammeSessionsByUser[completion.user_id]) {
      completedProgrammeSessionsByUser[completion.user_id] =
        new Set<string>()
    }

    completedProgrammeSessionsByUser[
  completion.user_id
].add(String(completion.session_id))
  }
)

  const programmeProgressRows =
    clients?.map((client) => {
      const clientProgrammes = programmesByUserId[client.user_id] || []
      const activeProgramme =
        clientProgrammes.find((programme: any) => programme.is_active) ||
        clientProgrammes[0] ||
        null

      const uploadedWeeks = activeProgramme
  ? Array.from(
      new Set<number>(
        (activeProgramme.programme_sessions || [])
          .filter((session: any) => {
            return (
              Array.isArray(session?.exercises) &&
              session.exercises.length > 0
            )
          })
          .map((session: any) =>
            Number(session.week_number || 1)
          )
      )
    ).filter((weekNumber) => {
      const programmedSessionCount =
        getProgrammedSessionCountForWeek(
          activeProgramme.programme_sessions || [],
          weekNumber
        )

      return programmedSessionCount >= 2
    }).length
  : 0

const plannedWeeks = activeProgramme
  ? Number(activeProgramme.planned_weeks || uploadedWeeks || 4)
  : 0


const completedSessionIds =
  completedProgrammeSessionsByUser[client.user_id] ||
  new Set<string>()

const currentWeek = activeProgramme
  ? getEffectiveProgrammeWeek({
      programmeStartDate:
        activeProgramme.start_date || activeProgramme.created_at,
      coachCurrentWeek: activeProgramme.coach_current_week,
      sessions: activeProgramme.programme_sessions || [],
      completedSessionIds,
    })
  : 0

const previousWeekProgress = activeProgramme
  ? getWeekSessionProgress(
      activeProgramme.programme_sessions || [],
      currentWeek - 1,
      completedSessionIds
    )
  : {
      completed: 0,
      total: 0,
      sessions: [],
    }

const currentWeekProgress = activeProgramme
  ? getWeekSessionProgress(
      activeProgramme.programme_sessions || [],
      currentWeek,
      completedSessionIds
    )
  : {
      completed: 0,
      total: 0,
      sessions: [],
    }  

const cells = programmeForecastWeeks.map((week) =>
  getProgrammeProgressCell(
    activeProgramme,
    currentWeek,
    week.offset
  )
)

      const nextWeekCell = cells[2]

      const needsNumbers = nextWeekCell?.tone === "yellow"
      const needsProgramme = nextWeekCell?.tone === "red"

      return {
        client,
        activeProgramme,
        uploadedWeeks,
        plannedWeeks,
        currentWeek,
        cells,
        previousWeekProgress,
        currentWeekProgress,
        needsNumbers,
        needsProgramme,
      }
    }) || []

  const clientsNeedingNumbers = programmeProgressRows.filter(
    (row) => row.needsNumbers
  ).length

  const clientsNeedingProgrammes = programmeProgressRows.filter(
    (row) => row.needsProgramme
  ).length

  const topClients =
    clients
      ?.map((client) => ({
        ...client,
        unreviewed: unreviewedCountMap[client.user_id] || 0,
        lastActivity: lastActivityMap[client.user_id],
      }))
      .sort((a, b) => {
        if (b.unreviewed !== a.unreviewed) return b.unreviewed - a.unreviewed

        return (
          new Date(b.lastActivity || 0).getTime() -
          new Date(a.lastActivity || 0).getTime()
        )
      })
      .slice(0, 6) || []

  const missionTitle =
  reviewQueueCount > 0
    ? `${reviewQueueCount} review item${reviewQueueCount === 1 ? "" : "s"} need your eyes`
    : pendingPBCount > 0
      ? `${pendingPBCount} PB${pendingPBCount === 1 ? "" : "s"} pending approval`
      : unreadMessageCount > 0
        ? `${unreadMessageCount} unread message${unreadMessageCount === 1 ? "" : "s"}`
        : "All clear for now"

  const missionSubtitle =
    clientsNeedingAttention > 0
      ? `${clientsNeedingAttention} client${
          clientsNeedingAttention === 1 ? "" : "s"
        } flagged for attention.`
      : totalNewItems > 0
        ? "Clear the review queue, reply to messages, then update programming."
        : "No urgent coaching actions waiting."

  return (
    <div className="relative flex flex-col gap-2.5 overflow-hidden pb-8">
      <div className="pointer-events-none absolute inset-x-[-40px] top-[-120px] h-[320px] rounded-full bg-smc-gold/10 blur-[90px]" />
      <div className="pointer-events-none absolute right-[-90px] top-[260px] h-[240px] w-[240px] rounded-full bg-smc-gold/8 blur-[80px]" />

      <section className="relative overflow-hidden rounded-[1.45rem] border border-smc-gold/25 bg-black p-3 shadow-[0_20px_50px_rgba(0,0,0,0.82)]">
        <div className="absolute inset-0 bg-[url('/images/coach-hero-placeholder.png')] bg-cover bg-center opacity-55 saturate-[1.08] contrast-[1.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_18%,rgba(201,164,92,0.25),transparent_30%),linear-gradient(90deg,rgba(0,0,0,0.9),rgba(0,0,0,0.64),rgba(0,0,0,0.36)),linear-gradient(180deg,rgba(0,0,0,0.08),rgba(0,0,0,0.9))]" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.06),transparent_28%,rgba(201,164,92,0.06)_72%,transparent)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-smc-gold/80 to-transparent" />
        <div className="pointer-events-none absolute inset-x-8 bottom-0 h-px bg-gradient-to-r from-transparent via-smc-gold/35 to-transparent" />

        <div className="relative z-10 grid gap-3 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.28em] text-smc-gold">
              Today’s Mission
            </p>

            <h1 className="mt-1.5 text-2xl font-black leading-tight tracking-tight text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.85)] sm:text-3xl">
              {missionTitle}
            </h1>

            {coachAttentionItems.length > 0 && (
  <div className="mt-3 flex flex-wrap gap-2">
    {coachAttentionItems.slice(0, 3).map((client) => (
      <Link
        key={client.clientId}
        href={`/coach/${client.clientId}`}
        className="rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-[10px] font-black text-red-300 transition hover:border-red-500/40"
      >
        {client.name} · {getFlagLabel(client.flags[0])}
      </Link>
    ))}
  </div>
)}

            <p className="mt-1.5 max-w-xl text-sm leading-6 text-white/64">
              {missionSubtitle}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              <Link
  href={
    reviewQueueCount > 0
      ? "/coach/review"
      : pendingPBCount > 0
        ? "/coach/pbs/review"
        : unreadMessageCount > 0
          ? "/coach/messages"
          : "/coach/calendar"
  }
  className="inline-flex min-h-[36px] items-center justify-center rounded-[0.9rem] bg-smc-gold px-4 py-2 text-[10px] font-black uppercase tracking-[0.14em] text-black shadow-[0_0_26px_rgba(201,164,92,0.34)] transition hover:brightness-110 active:scale-[0.98]"
>
  {reviewQueueCount > 0
    ? "Start Review"
    : pendingPBCount > 0
      ? "Review PBs"
      : unreadMessageCount > 0
        ? "Open Messages"
        : "Open Calendar"}
</Link>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 lg:grid-cols-2">
            <Link
              href="/coach/review"
              className={`${innerCard} min-h-[68px] bg-black/50 transition hover:border-smc-gold/40`}
            >
              <p className="text-[8px] uppercase tracking-[0.18em] text-white/42">
                Waiting
              </p>
              <p className="mt-1 text-xl font-black text-smc-gold">
                {reviewQueueCount}
              </p>
            </Link>

            <Link
              href="/coach/messages"
              className={`${innerCard} min-h-[68px] bg-black/50 transition hover:border-smc-gold/40`}
            >
              <p className="text-[8px] uppercase tracking-[0.18em] text-white/42">
                Messages
              </p>
              <p className="mt-1 text-xl font-black text-white">
                <RealtimeUnreadMessageCount
                  initialCount={unreadMessageCount}
                  currentUserId={user.id}
                  mode="coach"
                  variant="number"
                />
              </p>
            </Link>

            <Link
              href="/coach/review"
              className={`${innerCard} min-h-[68px] bg-black/50 transition hover:border-smc-gold/40`}
            >
              <p className="text-[8px] uppercase tracking-[0.18em] text-white/42">
                Reviews
              </p>
              <p className="mt-1 text-xl font-black text-white">
                {reviewQueueCount}
              </p>
            </Link>

            <Link
  href="/coach/pbs/review"
  className={`${innerCard} min-h-[68px] bg-black/50 transition hover:border-smc-gold/40`}
>
  <p className="text-[8px] uppercase tracking-[0.18em] text-white/42">
    PBs
  </p>

  <p className="mt-1 text-xl font-black text-white">
    {pendingPBCount}
  </p>
</Link>
          </div>
        </div>
      </section>

      {resolvedSearchParams?.posted === "true" && (
        <div className="rounded-[1rem] border border-green-500/25 bg-green-500/10 px-3 py-2 text-sm text-green-300">
          Post published successfully.
        </div>
      )}


      <section className="relative overflow-hidden rounded-[1.25rem] border border-white/[0.06] bg-black p-3 shadow-[0_16px_38px_rgba(0,0,0,0.72)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-smc-gold/50 to-transparent" />

        <div className="relative z-10">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/85">
                Programme Planner
              </p>

              <h2 className="mt-1 text-base font-black text-white">
                Client Programme Progress
              </h2>

              <p className="mt-1 text-[11px] leading-4 text-white/42">
                Forecasts who needs numbers adding and who needs a new block.
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="rounded-full border border-amber-400/25 bg-amber-400/12 px-2 py-0.5 text-[8px] font-black uppercase text-amber-200">
                {clientsNeedingNumbers} need numbers
              </span>

              <span className="rounded-full border border-red-500/25 bg-red-500/12 px-2 py-0.5 text-[8px] font-black uppercase text-red-300">
                {clientsNeedingProgrammes} need programmes
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[1rem] border border-white/[0.06] bg-black/40">
            <div className="min-w-[720px]">
              <div className="grid grid-cols-[1.25fr_repeat(4,0.8fr)_0.9fr] border-b border-white/[0.06] bg-white/[0.025]">
                <div className="px-3 py-2 text-[8px] font-black uppercase tracking-[0.2em] text-white/42">
                  Client
                </div>

                {programmeForecastWeeks.map((week) => (
  <div
    key={week.label}
    className={`px-2 py-2 text-center text-[8px] font-black uppercase tracking-[0.16em] ${
      week.tone === "current"
        ? "border-x border-smc-gold/25 bg-smc-gold/[0.08] text-smc-gold"
        : week.tone === "past"
          ? "bg-white/[0.015] text-white/24"
          : "bg-white/[0.025] text-white/38"
    }`}
  >
    <span className="block">{week.title}</span>
    <span className="mt-0.5 block text-[8px] opacity-75">{week.label}</span>
  </div>
))}

                <div className="px-3 py-2 text-right text-[8px] font-black uppercase tracking-[0.2em] text-white/42">
                  Block
                </div>
              </div>

              <div className="divide-y divide-white/[0.05]">
                {programmeProgressRows.map((row) => (
                  <div
  key={row.client.id}
  className="grid grid-cols-[1.25fr_repeat(4,0.8fr)_0.9fr] items-center transition hover:bg-white/[0.025]"
>
                    <Link
  href={`/coach/${row.client.id}?tab=programme`}
  className="min-w-0 px-3 py-2 transition hover:bg-white/[0.025]"
>
  <p className="truncate text-[12px] font-black text-white">
    {row.client.name}
  </p>

  <p className="mt-0.5 truncate text-[10px] text-white/32">
    {row.activeProgramme?.title || "No active programme"}
  </p>
</Link>

                    {row.cells.map((cell, index) => {
  const week = programmeForecastWeeks[index]

  const isPreviousWeek = index === 0
const isCurrentWeek = index === 1

const progress = isPreviousWeek
  ? row.previousWeekProgress
  : isCurrentWeek
    ? row.currentWeekProgress
    : null

  return (
    <div
      key={`${row.client.id}-${index}`}
      className={`px-1.5 py-2 ${
        week?.tone === "current"
          ? "border-x border-smc-gold/18 bg-smc-gold/[0.045]"
          : week?.tone === "past"
            ? "opacity-45"
            : "opacity-80"
      }`}
    >
      {progress ? (
  <ProgrammeWeekProgressCell
    weekNumber={
      isPreviousWeek
        ? row.currentWeek - 1
        : row.currentWeek
    }
    completed={progress.completed}
    total={progress.total}
    sessions={progress.sessions}
    isPast={isPreviousWeek}
    isCurrent={isCurrentWeek}
  />
) : (
  <div
    className={`flex min-h-[30px] items-center justify-center rounded-[0.75rem] border px-2 text-center text-[10px] font-black ${
      cell.tone === "red"
        ? "border-red-500/25 bg-red-500/12 text-red-300"
        : cell.tone === "yellow"
          ? "border-amber-400/25 bg-amber-400/12 text-amber-200"
          : "border-green-500/20 bg-green-500/10 text-green-300"
    }`}
  >
    <span className="truncate">
      {cell.label} {cell.icon}
    </span>
  </div>
)}
    </div>
  )
})}

                    <div className="px-3 py-2 text-right">
                      {row.activeProgramme ? (
                        <>
                          <p className="text-[11px] font-black text-white">
                            {row.uploadedWeeks}/{row.plannedWeeks}
                          </p>

                          <p className="mt-0.5 text-[9px] text-white/32">
                            uploaded/planned
                          </p>
                        </>
                      ) : (
                        <p className="text-[10px] font-black text-red-300">
                          Missing
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden rounded-[1.25rem] border border-white/[0.06] bg-black p-3 shadow-[0_16px_38px_rgba(0,0,0,0.72)]">
  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-smc-gold/50 to-transparent" />

  <div className="relative z-10">
    <div className="mb-3">
      <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/85">
        Review Centre
      </p>

      <h2 className="mt-1 text-base font-black text-white">
        Action Queues
      </h2>
    </div>

    <div className="grid gap-2 md:grid-cols-3">
      <Link
        href="/coach/review"
        className={`${shellCard} block min-h-[96px] transition hover:border-smc-gold/35 hover:bg-white/[0.035]`}
      >
        <div className="relative z-10">
          <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/75">
            Reviews
          </p>

          <h2 className="mt-1.5 text-2xl font-black text-white">
            {reviewQueueCount}
          </h2>

          <p className="mt-1 text-[11px] leading-4 text-white/42">
            {newLogCount} logs · {newVideoCount} videos · {newCheckInCount} check-ins
          </p>
        </div>
      </Link>

      <Link
        href="/coach/pbs/review"
        className={`${shellCard} block min-h-[96px] transition hover:border-smc-gold/35 hover:bg-white/[0.035]`}
      >
        <div className="relative z-10">
          <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/75">
            PB Approvals
          </p>

          <h2 className="mt-1.5 text-2xl font-black text-white">
            {pendingPBCount}
          </h2>

          <p className="mt-1 text-[11px] leading-4 text-white/42">
            Estimated 1RM PBs awaiting community approval.
          </p>
        </div>
      </Link>

      <Link
        href="/coach/messages"
        className={`${shellCard} block min-h-[96px] transition hover:border-smc-gold/35 hover:bg-white/[0.035]`}
      >
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/75">
              Messages
            </p>

            <h2 className="mt-1.5 text-2xl font-black text-white">
              <RealtimeUnreadMessageCount
                initialCount={unreadMessageCount}
                currentUserId={user.id}
                mode="coach"
                variant="number"
              />
            </h2>

            <p className="mt-1 text-[11px] leading-4 text-white/42">
              Unread coach messages.
            </p>
          </div>
        </div>
      </Link>
    </div>
  </div>
</section>

      {coachAttentionItems.length > 0 && (
        <section className="relative overflow-hidden rounded-[1.25rem] border border-smc-gold/16 bg-black p-3 shadow-[0_16px_38px_rgba(0,0,0,0.72)]">
          <div className="absolute inset-0 bg-[url('/images/coach-priority-placeholder.png')] bg-cover bg-center opacity-34 saturate-[0.9] contrast-[1.08]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_10%,rgba(201,164,92,0.16),transparent_34%),radial-gradient(circle_at_88%_20%,rgba(239,68,68,0.12),transparent_26%),linear-gradient(90deg,rgba(0,0,0,0.9),rgba(0,0,0,0.68)),linear-gradient(180deg,rgba(0,0,0,0.18),rgba(0,0,0,0.94))]" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-smc-gold/50 to-transparent" />

          <div className="relative z-10">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/85">
                  Priority
                </p>

                <h2 className="mt-1 text-base font-black text-white">
                  Clients Needing Attention
                </h2>
              </div>

              <Link
                href="/coach/calendar"
                className="rounded-full border border-smc-gold/25 bg-smc-gold/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.12em] text-smc-gold backdrop-blur-sm transition hover:border-smc-gold/50"
              >
                {coachAttentionItems.length} flagged
              </Link>
            </div>

            <div className="grid gap-2 lg:grid-cols-2">
              {coachAttentionItems.slice(0, 6).map((client) => (
                <Link
                  key={client.clientId}
                  href={`/coach/${client.clientId}`}
                  className="block rounded-[0.95rem] border border-white/[0.07] bg-black/50 p-2.5 backdrop-blur-md transition hover:border-smc-gold/35 hover:bg-black/60"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-smc-gold/24 bg-smc-gold/10 text-[11px] font-black text-smc-gold">
                      {getInitials(client.name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-black text-white">
                            {client.name}
                          </h3>

                          <p className="mt-0.5 truncate text-[11px] text-white/36">
                            {client.email}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-full border border-amber-400/25 bg-amber-400/12 px-2 py-0.5 text-[8px] font-black uppercase text-amber-200">
                          {client.summary}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
  {client.flags?.map((flag: string) => (
    <span
      key={flag}
      className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-300"
    >
      {flag}
    </span>
  ))}
</div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="relative overflow-hidden rounded-[1.1rem] border border-white/[0.06] bg-black p-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.62)]">
        <div className="absolute inset-0 bg-[url('/images/coach-activity-placeholder.png')] bg-cover bg-center opacity-20 saturate-[0.9] contrast-[1.05]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgba(201,164,92,0.12),transparent_30%),linear-gradient(180deg,rgba(0,0,0,0.72),rgba(0,0,0,0.92))]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/18 to-transparent" />

        <div className="relative z-10">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.24em] text-smc-gold/80">
                Snapshot
              </p>

              <h2 className="mt-1 text-base font-black text-white">
                Recent / Review Clients
              </h2>
            </div>

            <Link
              href="/coach/clients"
              className="rounded-full border border-smc-gold/25 bg-smc-gold/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.12em] text-smc-gold transition hover:border-smc-gold/50"
            >
              View All
            </Link>
          </div>

          <div className="grid gap-2 lg:grid-cols-2">
            {topClients.map((client) => (
              <Link
                key={client.id}
                href={`/coach/${client.id}`}
                className={`${innerCard} block bg-black/52 transition hover:border-smc-gold/35 hover:bg-black/62`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-smc-gold/20 bg-smc-gold/10 text-[11px] font-black text-smc-gold">
                    {getInitials(client.name)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-black text-white">
                      {client.name}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-white/32">
                      {client.email}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    {client.unreviewed > 0 ? (
                      <span className={goldPill}>{client.unreviewed} new</span>
                    ) : (
                      <span className="rounded-full border border-green-500/20 bg-green-500/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-green-400">
                        Clear
                      </span>
                    )}

                    <p className="mt-1 text-[10px] text-white/28">
                      {client.lastActivity
                        ? formatDate(client.lastActivity)
                        : "No activity"}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <CoachActivityFeed
        activityItems={activityItems}
        newVideoCount={newVideoCount}
        newLogCount={newLogCount}
        newCheckInCount={newCheckInCount}
      />
    </div>
  )
}