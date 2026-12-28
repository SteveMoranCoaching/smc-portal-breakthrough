import { NextResponse } from "next/server"
import { timingSafeEqual } from "node:crypto"

import {
  sendCheckInReminders,
} from "@/lib/sendCheckInReminders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function isAuthorised(request: Request) {
  const secret = process.env.CRON_SECRET

  if (!secret) {
    return false
  }

  const received = Buffer.from(
    request.headers.get("authorization") || ""
  )

  const expected = Buffer.from(
    `Bearer ${secret}`
  )

  return (
    received.length === expected.length &&
    timingSafeEqual(received, expected)
  )
}

export async function POST(request: Request) {
  if (!isAuthorised(request)) {
    return NextResponse.json(
      { error: "Unauthorised" },
      { status: 401 }
    )
  }

  try {
    const url = new URL(request.url)

    const dryRun =
      url.searchParams.get("dryRun") !== "false"

    const simulatedNow =
      url.searchParams.get("now")

    if (simulatedNow && !dryRun) {
      return NextResponse.json(
        {
          error:
            "Simulated dates are only permitted in dry-run mode.",
        },
        { status: 400 }
      )
    }

    const now = simulatedNow
      ? new Date(simulatedNow)
      : new Date()

    if (Number.isNaN(now.getTime())) {
      return NextResponse.json(
        { error: "Invalid simulated date" },
        { status: 400 }
      )
    }

    const result = await sendCheckInReminders({
      now,
      dryRun,
    })

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error(
      "Scheduled check-in reminder error:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    )

    return NextResponse.json(
      {
        error:
          "Unable to process scheduled check-in reminders.",
      },
      { status: 500 }
    )
  }
}