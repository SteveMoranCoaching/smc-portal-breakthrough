import "server-only"

import { ECDH } from "node:crypto"

export function isTrustedPushEndpoint(
  endpoint: unknown
): endpoint is string {
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 4096
  ) {
    return false
  }

  try {
    const url = new URL(endpoint)

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash
    ) {
      return false
    }

    const hostname = url.hostname.toLowerCase()

    return (
      hostname === "fcm.googleapis.com" ||
      hostname === "updates.push.services.mozilla.com" ||
      hostname === "web.push.apple.com" ||
      hostname.endsWith(".web.push.apple.com")
    )
  } catch {
    return false
  }
}

export function isValidPushSubscription(
  endpoint: unknown,
  p256dh: unknown,
  auth: unknown
): boolean {
  if (!isTrustedPushEndpoint(endpoint)) {
    return false
  }

  if (
    typeof p256dh !== "string" ||
    typeof auth !== "string" ||
    !/^[A-Za-z0-9_-]{87}$/.test(p256dh) ||
    !/^[A-Za-z0-9_-]{22}$/.test(auth)
  ) {
    return false
  }

  try {
    const publicKey = Buffer.from(p256dh, "base64url")
    const authKey = Buffer.from(auth, "base64url")

    if (
      publicKey.length !== 65 ||
      publicKey[0] !== 4 ||
      authKey.length !== 16
    ) {
      return false
    }

    ECDH.convertKey(publicKey, "prime256v1")

    return true
  } catch {
    return false
  }
}