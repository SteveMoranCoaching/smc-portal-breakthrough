import { NextResponse } from "next/server"
import { saveCoachingFeedback } from "@/lib/saveCoachingFeedback"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const result = await saveCoachingFeedback(
      body?.entries
    )

    return NextResponse.json(result, {
      status: result.success ? 200 : 409,
    })
  } catch (error) {
    console.error(
      "Coaching feedback request failed:",
      error
    )

    return NextResponse.json(
      {
        success: false,
        error:
          "Unable to save feedback. Check your access and try again.",
      },
      { status: 400 }
    )
  }
}