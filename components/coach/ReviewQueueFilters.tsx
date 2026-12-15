"use client"

export type ReviewFilter = "all" | "session" | "check-in"

type ReviewQueueFiltersProps = {
  filter: ReviewFilter
  onChange: (filter: ReviewFilter) => void
  sessionCount: number
  checkInCount: number
  disabled?: boolean
}

export default function ReviewQueueFilters({
  filter,
  onChange,
  sessionCount,
  checkInCount,
  disabled = false,
}: ReviewQueueFiltersProps) {
  const options = [
    {
      value: "all",
      label: "All",
      count: sessionCount + checkInCount,
    },
    {
      value: "session",
      label: "Workout Logs",
      count: sessionCount,
    },
    {
      value: "check-in",
      label: "Check-ins",
      count: checkInCount,
    },
  ] as const

  return (
    <div className="smc-competition mb-5 space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          {
            label: "Outstanding",
            count: sessionCount + checkInCount,
          },
          {
            label: "Workouts",
            count: sessionCount,
          },
          {
            label: "Check-ins",
            count: checkInCount,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-smc-lg border border-smc-border bg-smc-card p-3 sm:p-4"
          >
            <p className="text-xs font-medium text-smc-muted">
              {item.label}
            </p>

            <p className="smc-numeric mt-2 text-2xl font-bold text-smc-gold">
              {item.count}
            </p>
          </div>
        ))}
      </div>

      <div
        role="group"
        aria-label="Filter review queue"
        className="grid grid-cols-3 gap-1 rounded-smc-lg border border-smc-border bg-smc-panel p-1.5"
      >
        {options.map((option) => {
          const active = filter === option.value

          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-smc-md px-1 py-3 text-[11px] font-semibold transition-colors disabled:opacity-50 sm:text-sm ${
                active
                  ? "bg-smc-gold text-black"
                  : "text-smc-muted hover:bg-smc-card-soft hover:text-white"
              }`}
            >
              {option.label}

              <span
                className={`smc-numeric rounded-full px-1.5 py-0.5 text-[10px] ${
                  active
                    ? "bg-black/15 text-black"
                    : "bg-smc-card-soft text-smc-muted"
                }`}
              >
                {option.count}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}