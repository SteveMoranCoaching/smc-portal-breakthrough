const TIME_ZONE = "Europe/London"

function getLondonDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)

  function getPart(type: string) {
    return Number(
      parts.find((part) => part.type === type)?.value
    )
  }

  return {
    year: getPart("year"),
    month: getPart("month"),
    day: getPart("day"),
    hour: getPart("hour"),
    minute: getPart("minute"),
    second: getPart("second"),
  }
}

function londonMidnightToUtc(date: Date) {
  const target = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  )

  let timestamp = target

  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = getLondonDateParts(new Date(timestamp))

    const represented = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    )

    const difference = target - represented

    timestamp += difference

    if (difference === 0) break
  }

  return new Date(timestamp).toISOString()
}

export function getCheckInWeek(now = new Date()) {
  const london = getLondonDateParts(now)

  const today = new Date(
    Date.UTC(london.year, london.month - 1, london.day)
  )

  const day = today.getUTCDay()
  const daysSinceMonday = (day + 6) % 7

  const monday = new Date(today)
  monday.setUTCDate(
    monday.getUTCDate() - daysSinceMonday
  )

  const nextMonday = new Date(monday)
  nextMonday.setUTCDate(
    nextMonday.getUTCDate() + 7
  )

  const dayKeys = [
    "mon",
    "tue",
    "wed",
    "thu",
    "fri",
    "sat",
    "sun",
  ] as const

  const metricDates = Object.fromEntries(
    dayKeys.map((key, index) => {
      const date = new Date(monday)
      date.setUTCDate(date.getUTCDate() + index)

      return [key, date.toISOString().slice(0, 10)]
    })
  ) as Record<(typeof dayKeys)[number], string>

  return {
    weekKey: monday.toISOString().slice(0, 10),
    weekStart: londonMidnightToUtc(monday),
    weekEnd: londonMidnightToUtc(nextMonday),
    todayKey: today.toISOString().slice(0, 10),
    dayOfWeek: day,
    hour: london.hour,
    minute: london.minute,
    submissionOpen: day === 5 || day === 6 || day === 0,
    metricDates,
  }
}

export function getWeekWindow(now = new Date()) {
  const { weekStart, weekEnd } = getCheckInWeek(now)

  return { weekStart, weekEnd }
}

export function isCheckInWindowOpen(now = new Date()) {
  return getCheckInWeek(now).submissionOpen
}