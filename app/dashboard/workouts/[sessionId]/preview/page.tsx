import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import EmptyStateCard from "@/components/ui/EmptyStateCard"
import { createSupabaseServerClient } from "@/lib/supabaseServer"
import {
  isWarmupExercise,
  isStretchExercise,
  isCircuitExercise,
  isSupersetExercise,
} from "@/lib/exerciseSections"
import { getDemoForExercise } from "@/lib/exerciseHelpers"
import WorkoutPreviewDemoButton from "@/components/workouts/WorkoutPreviewDemoButton"

export const dynamic = "force-dynamic"

const shellCard =
  "relative overflow-hidden rounded-[1.35rem] border border-white/[0.06] bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.016))] p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.68)] before:pointer-events-none before:absolute before:inset-0 before:rounded-[1.35rem] before:bg-[linear-gradient(rgba(255,255,255,0.035),transparent)]"

type PreviewExercise = {
  exercise: any
  originalIndex: number
}

function getExerciseCount(exercises: any[]) {
  return exercises.reduce((total: number, exercise: any) => {
    if (
      (isCircuitExercise(exercise) ||
        isSupersetExercise(exercise)) &&
      exercise?.circuit?.exercises?.length
    ) {
      return total + exercise.circuit.exercises.length
    }

    return total + 1
  }, 0)
}

function renderPreviewExercise(
  exercise: any,
  index: number,
  exerciseDemos: any[],
  showNumber: boolean
) {
  if (isCircuitExercise(exercise) && exercise?.circuit) {
    return (
      <div
        key={`${exercise.name || "circuit"}-${index}`}
        className="rounded-[1.1rem] border border-white/[0.06] bg-black/30 p-3"
      >
        <p className="text-[9px] font-black uppercase tracking-[0.22em] text-smc-gold">
          Circuit {index + 1}
        </p>

        <div className="mt-2 flex flex-wrap gap-2">
          <span className="rounded-full border border-smc-gold/20 bg-smc-gold/10 px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-smc-gold">
            Circuit
          </span>

          <span className="rounded-full border border-white/[0.07] bg-white/[0.035] px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
            {exercise.circuit.rounds || 1} rounds
          </span>

          {exercise.circuit.workSeconds ? (
            <span className="rounded-full border border-white/[0.07] bg-white/[0.035] px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
              {exercise.circuit.workSeconds}s work
            </span>
          ) : null}

          {exercise.circuit.restSeconds ? (
            <span className="rounded-full border border-white/[0.07] bg-white/[0.035] px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white/45">
              {exercise.circuit.restSeconds}s rest
            </span>
          ) : null}
        </div>

        <h3 className="mt-2 break-words text-base font-black text-white">
          {exercise.name || "Circuit"}
        </h3>

        {exercise.prescription ? (
          <p className="mt-1 break-words text-xs font-bold text-white/45">
            {exercise.prescription}
          </p>
        ) : null}

        <div className="mt-3 space-y-1.5">
          {exercise.circuit.exercises?.map(
            (item: any, itemIndex: number) => (
              <div
                key={`${item.name || "circuit-exercise"}-${itemIndex}`}
                className="rounded-[0.85rem] border border-white/[0.045] bg-black/35 px-3 py-2"
              >
                <p className="text-xs font-black text-white">
                  {item.name ||
                    `Circuit exercise ${itemIndex + 1}`}
                </p>

                {item.prescription ? (
                  <p className="mt-0.5 text-[11px] leading-5 text-white/40">
                    {item.prescription}
                  </p>
                ) : null}
              </div>
            )
          )}
        </div>
      </div>
    )
  }

  const demo = getDemoForExercise(
    exerciseDemos,
    exercise?.name || ""
  )

  const prescriptionLines = String(
    exercise?.prescription || ""
  )
    .split("|")
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <div
      key={`${exercise?.name || "exercise"}-${index}`}
      className="rounded-[1.1rem] border border-white/[0.06] bg-black/30 p-3"
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {showNumber && (
            <p className="mb-1 text-[9px] font-black uppercase tracking-[0.22em] text-smc-gold">
              Exercise {index + 1}
            </p>
          )}

          <h3 className="break-words text-sm font-black leading-tight text-white">
            {exercise?.name || "Unnamed exercise"}
          </h3>

          <div className="mt-1 space-y-0.5">
            {prescriptionLines.length > 0 ? (
              prescriptionLines.map((line, lineIndex) => (
                <p
                  key={`${line}-${lineIndex}`}
                  className="break-words text-xs font-bold leading-5 text-white/45"
                >
                  {line}
                </p>
              ))
            ) : (
              <p className="text-xs font-bold text-white/30">
                No prescription added
              </p>
            )}
          </div>

          {exercise?.notes ? (
            <p className="mt-2 break-words text-xs leading-5 text-white/38">
              {exercise.notes}
            </p>
          ) : null}
        </div>

        <WorkoutPreviewDemoButton demo={demo} />
      </div>
    </div>
  )
}

function PreviewSection({
  title,
  exercises,
  exerciseDemos,
  showNumbers = false,
}: {
  title: string
  exercises: PreviewExercise[]
  exerciseDemos: any[]
  showNumbers?: boolean
}) {
  if (exercises.length === 0) return null

  const count = getExerciseCount(
    exercises.map((item) => item.exercise)
  )

  return (
    <section className={shellCard}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-smc-gold/30 to-transparent" />

      <div className="relative z-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-black text-white">
            {title}
          </h2>

          <p className="shrink-0 text-[11px] font-bold text-white/35">
            {count} {count === 1 ? "exercise" : "exercises"}
          </p>
        </div>

        <div className="space-y-2">
          {exercises.map((item) =>
            renderPreviewExercise(
              item.exercise,
              item.originalIndex,
              exerciseDemos,
              showNumbers
            )
          )}
        </div>
      </div>
    </section>
  )
}

export default async function PreviewSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = await params

  if (!sessionId) notFound()

  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: session, error: sessionError } = await supabase
    .from("programme_sessions")
    .select("id, programme_id, week_number, day, title, exercises")
    .eq("id", sessionId)
    .maybeSingle()

  if (sessionError) {
    throw new Error("Workout session failed to load")
  }

  if (!session) notFound()

  const { data: programme, error: programmeError } =
    await supabase
      .from("programmes")
      .select("id, title, week_number, user_id")
      .eq("id", session.programme_id)
      .eq("user_id", user.id)
      .maybeSingle()

  if (programmeError) {
    throw new Error("Workout programme failed to load")
  }

  if (!programme) notFound()

  const exercises = Array.isArray(session.exercises)
    ? session.exercises
    : []

  const displayExerciseCount = getExerciseCount(exercises)

  const indexedExercises: PreviewExercise[] = exercises.map(
    (exercise: any, originalIndex: number) => ({
      exercise,
      originalIndex,
    })
  )

  const prepExercises = indexedExercises.filter(
    (item) => isWarmupExercise(item.exercise)
  )

  const mainExercises = indexedExercises.filter(
    (item) =>
      !isWarmupExercise(item.exercise) &&
      !isStretchExercise(item.exercise)
  )

  const cooldownExercises = indexedExercises.filter(
    (item) => isStretchExercise(item.exercise)
  )

  const exerciseNames = Array.from(
    new Set<string>(
      exercises
        .map((exercise: any) =>
          String(exercise?.name || "").trim()
        )
        .filter(Boolean)
    )
  )

  const { data: demoRows, error: demoRowsError } =
    exerciseNames.length > 0
      ? await supabase
          .from("exercise_demo_videos")
          .select(
            "id, exercise_name, aliases, video_path, thumbnail_path, coach_notes"
          )
      : { data: [], error: null }

  if (demoRowsError) {
    console.error(
      "Workout preview demo lookup failed:",
      demoRowsError.message
    )
  }

  const matchedDemoIds = new Set<string>()

  for (const exerciseName of exerciseNames) {
    const matchedDemo = getDemoForExercise(
      demoRows || [],
      exerciseName
    )

    if (matchedDemo?.id) {
      matchedDemoIds.add(matchedDemo.id)
    }
  }

  const matchedDemos = (demoRows || []).filter(
    (demo: any) => matchedDemoIds.has(demo.id)
  )

  const exerciseDemos = await Promise.all(
    matchedDemos.map(async (demo: any) => {
      const [videoUrl, thumbnailUrl] = await Promise.all([
        demo.video_path
          ? supabase.storage
              .from("exercise-demo-videos")
              .createSignedUrl(demo.video_path, 60 * 60)
          : Promise.resolve(null),

        demo.thumbnail_path
          ? supabase.storage
              .from("exercise-demo-videos")
              .createSignedUrl(demo.thumbnail_path, 60 * 60)
          : Promise.resolve(null),
      ])

      return {
        id: demo.id,
        exercise_name: demo.exercise_name,
        aliases: demo.aliases || [],
        coach_notes: demo.coach_notes,
        video_url: videoUrl?.data?.signedUrl || null,
        thumbnail_url:
          thumbnailUrl?.data?.signedUrl || null,
      }
    })
  )

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(212,175,55,0.10),transparent_32%),#050505] px-3 py-4 pb-32 text-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/dashboard/workouts"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-smc-gold/15 bg-smc-gold/[0.06] px-3 py-2 text-xs font-black text-smc-gold transition hover:border-smc-gold/30 hover:bg-smc-gold/10 active:scale-[0.98]"
          >
            ← Workouts
          </Link>

          <p className="shrink-0 text-xs font-bold text-white/35">
            Preview
          </p>
        </div>

        <section className={shellCard}>
          <div
            className="absolute inset-0 bg-cover bg-center opacity-20"
            style={{
              backgroundImage:
                "url('/images/dashboard-plates.jpeg')",
            }}
          />

          <div className="absolute inset-0 bg-black/78" />

          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-smc-gold/45 to-transparent" />

          <div className="relative z-10">
            <p className="text-[9px] font-black uppercase tracking-[0.24em] text-smc-gold/80">
              Workout Preview
            </p>

            <h1 className="mt-1.5 break-words text-2xl font-black leading-tight tracking-tight text-white">
              {session.title || "Untitled session"}
            </h1>

            <p className="mt-1 break-words text-xs leading-5 text-white/50">
              Week{" "}
              {session.week_number ||
                programme.week_number ||
                "—"}{" "}
              · {session.day || "Session"} ·{" "}
              {displayExerciseCount}{" "}
              {displayExerciseCount === 1
                ? "exercise"
                : "exercises"}
            </p>

            <p className="mt-3 rounded-[1rem] border border-white/[0.06] bg-black/35 px-3 py-2 text-xs leading-5 text-white/45">
              Here’s what’s coming up. Review your
              exercises, prescriptions and available
              demonstrations before starting your workout.
            </p>
          </div>
        </section>

        {exercises.length === 0 ? (
          <section className={shellCard}>
            <div className="relative z-10">
              <EmptyStateCard
                eyebrow="Session plan"
                title="No exercises added yet"
                body="This session exists, but there are no exercises attached to it yet. Once your coach adds the work, it’ll appear here ready to preview and log."
                href="/dashboard/workouts"
                actionLabel="Back to workouts"
                className="shadow-none"
              />
            </div>
          </section>
        ) : (
          <>
            <PreviewSection
              title="Prep Work"
              exercises={prepExercises}
              exerciseDemos={exerciseDemos}
            />

            <PreviewSection
              title="Main Workout"
              exercises={mainExercises}
              exerciseDemos={exerciseDemos}
              showNumbers
            />

            <PreviewSection
              title="Cool Down"
              exercises={cooldownExercises}
              exerciseDemos={exerciseDemos}
            />
          </>
        )}

        {exercises.length > 0 ? (
          <div className="sticky bottom-3 z-20 rounded-[1.35rem] border border-white/[0.07] bg-black/80 p-2 shadow-[0_-10px_32px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            <Link
              href={`/dashboard/workouts/${session.id}`}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-smc-gold px-5 py-3 text-sm font-black text-black shadow-[0_0_24px_rgba(212,175,55,0.22)] transition hover:bg-smc-gold-soft active:scale-[0.98]"
            >
              Start Workout
            </Link>
          </div>
        ) : null}
      </div>
    </main>
  )
}