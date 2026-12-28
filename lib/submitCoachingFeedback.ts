type FeedbackEntry = {
  kind: "session" | "log" | "video" | "checkin"
  id: string
  feedback: string
  markReviewed?: boolean
}

export async function submitCoachingFeedback(
  entries: FeedbackEntry[]
): Promise<{
  error: { message: string } | null
}> {
  try {
    const response = await fetch(
      "/api/coach/feedback",
      {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ entries }),
      }
    )

    const result = await response.json()

    if (!response.ok || !result.success) {
      return {
        error: {
          message:
            result.error ||
            "Feedback could not be saved.",
        },
      }
    }

    return { error: null }
  } catch {
    return {
      error: {
        message:
          "Unable to connect. Please try again.",
      },
    }
  }
}