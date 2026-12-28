"use client"

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"

type AttachmentLink = {
  url: string
  expiresAt: number
}

export default function useMessageAttachment(
  messageId: string,
  attachmentIndex: number = 0
) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState("")

  const linkRef = useRef<AttachmentLink | null>(null)

  const pendingRef =
    useRef<Promise<string | null> | null>(null)

  const downloadLockRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  const requestLink = useCallback(
    async (
      mode: "view" | "download"
    ): Promise<AttachmentLink> => {
      const response = await fetch(
        "/api/messages/attachment",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messageId,
            mode,
            attachmentIndex,
          }),
        }
      )

      const data = await response.json()
        .catch(() => null)

      if (
        !response.ok ||
        typeof data?.url !== "string" ||
        typeof data?.expiresAt !== "number"
      ) {
        throw new Error(
          data?.error || "Attachment unavailable"
        )
      }

      return data
    },
    [messageId, attachmentIndex]
  )

  const load = useCallback(
    async (force = false): Promise<string | null> => {
      const existing = linkRef.current

      if (
        !force &&
        existing &&
        existing.expiresAt > Date.now() + 60000
      ) {
        return existing.url
      }

      if (pendingRef.current) {
        return pendingRef.current
      }

      setLoading(true)
      setError("")

      const pending = (async () => {
        try {
          const link = await requestLink("view")

          linkRef.current = link

          if (mountedRef.current) {
            setUrl(link.url)
          }

          return link.url

        } catch {
          if (mountedRef.current) {
            setError("Unable to load attachment")
          }

          return null

        } finally {
          pendingRef.current = null

          if (mountedRef.current) {
            setLoading(false)
          }
        }
      })()

      pendingRef.current = pending

      return pending
    },
    [requestLink]
  )

  const download = useCallback(async () => {
    if (downloadLockRef.current) return

    downloadLockRef.current = true

    setDownloading(true)
    setError("")

    try {
      const link = await requestLink("download")

      const anchor = document.createElement("a")

      anchor.href = link.url
      anchor.rel = "noopener noreferrer"
      anchor.referrerPolicy = "no-referrer"

      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()

    } catch {
      if (mountedRef.current) {
        setError("Unable to download attachment")
      }

    } finally {
      downloadLockRef.current = false

      if (mountedRef.current) {
        setDownloading(false)
      }
    }
  }, [requestLink])

  return {
    url,
    loading,
    downloading,
    error,
    load,
    download,
  }
}