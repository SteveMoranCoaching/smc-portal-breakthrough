
import "server-only"

import { Redis } from "@upstash/redis"
import { Ratelimit } from "@upstash/ratelimit"

let cachedRedis: Redis | null = null
let cachedRateLimit: Ratelimit | null = null

function getNotificationRedis(): Redis {
  if (cachedRedis) return cachedRedis

  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim()

  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim()

  if (!url || !token) {
    throw new Error(
      "Notification security is not configured."
    )
  }

  const parsedUrl = new URL(url)

  if (
    parsedUrl.protocol !== "https:" ||
    !parsedUrl.hostname ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new Error(
      "Invalid notification Redis endpoint."
    )
  }

  cachedRedis = new Redis({
    url: parsedUrl.toString(),
    token,
  })

  return cachedRedis
}

export function getNotificationRateLimit(): Ratelimit {
  if (cachedRateLimit) return cachedRateLimit

  cachedRateLimit = new Ratelimit({
    redis: getNotificationRedis(),
    limiter: Ratelimit.slidingWindow(60, "1 m"),
    prefix: "smc:message-notifications:rate",
    analytics: false,
  })

  return cachedRateLimit
}

export async function claimMessageNotification(
  messageId: string
): Promise<boolean> {
  const redis = getNotificationRedis()

  const result = await redis.set(
    `smc:message-notifications:sent:${messageId}`,
    "claimed",
    {
      nx: true,
      ex: 86400,
    }
  )

  return result === "OK"
}
