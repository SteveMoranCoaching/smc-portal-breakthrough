"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import {
  validateCheckInDraft,
  type CheckInDraft,
  type CheckInDraftPayload,
  type CheckInDraftResponse,
} from "@/lib/checkInDraft"

type SaveStatus =
  | "loading"
  | "ready"
  | "pending"
  | "saving"
  | "saved"
  | "offline"
  | "error"
  | "conflict"
  | "locked"

type LocalBackup = {
  payload: CheckInDraftPayload
  revision: number
}

type Options = {
  userId: string
  weekKey: string
  payload: CheckInDraftPayload
  onRestore: (payload: CheckInDraftPayload) => void
}

function fingerprint(payload: CheckInDraftPayload) {
  return JSON.stringify(
    Object.entries(payload)
      .filter(([, value]) => value !== "")
      .sort(([a], [b]) => a.localeCompare(b))
  )
}

function readBackup(key: string): LocalBackup | null {
  try {
    const raw = localStorage.getItem(key)

    if (!raw) return null

    const backup = JSON.parse(raw)

    if (
      !Number.isSafeInteger(backup.revision) ||
      backup.revision < 0
    ) {
      return null
    }

    return {
      revision: backup.revision,
      payload: validateCheckInDraft(backup.payload),
    }
  } catch {
    return null
  }
}

export function useCheckInAutosave({
  userId,
  weekKey,
  payload,
  onRestore,
}: Options) {
  const storageKey =
    `smc-check-in-draft-${userId}-${weekKey}`

  const [status, setStatus] =
    useState<SaveStatus>("loading")

  const [error, setError] =
    useState<string | null>(null)

  const [ready, setReady] = useState(false)

  const [submissionOpen, setSubmissionOpen] =
    useState(false)

  const [lastSavedAt, setLastSavedAt] =
    useState<string | null>(null)

  const [conflictDraft, setConflictDraft] =
    useState<CheckInDraft | null>(null)

  const [localBackupAvailable, setLocalBackupAvailable] =
    useState(false)

  const [retryCount, setRetryCount] = useState(0)

  const payloadRef = useRef(payload)
const restoreRef = useRef(onRestore)
const previousPayloadFingerprintRef = useRef(
  fingerprint(payload)
)

  const revisionRef = useRef(0)
const savedFingerprintRef = useRef("")
const savedPayloadRef = useRef<CheckInDraftPayload | null>(null)
const initialPayloadRef = useRef({ ...payload })

const savingRef = useRef(false)
const blockedRef = useRef(false)
const pausedRef = useRef(false)
const mountedRef = useRef(false)

  const timerRef = useRef<
    ReturnType<typeof setTimeout> | null
  >(null)

  payloadRef.current = payload
  restoreRef.current = onRestore

  const writeBackup = useCallback(
    (contents: CheckInDraftPayload, revision: number) => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            payload: contents,
            revision,
          })
        )

        setLocalBackupAvailable(true)
      } catch {
        setLocalBackupAvailable(false)
      }
    },
    [storageKey]
  )

  const clearBackup = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Browser storage may be unavailable.
    }

    setLocalBackupAvailable(false)
  }, [storageKey])

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false

      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function initialise() {
      setReady(false)
      setStatus("loading")
      setError(null)

      blockedRef.current = false
      pausedRef.current = false

      try {
        const response = await fetch(
          "/api/check-ins/draft",
          { cache: "no-store" }
        )

        const result = await response.json()

        if (cancelled) return

        if (!response.ok) {
          throw new Error(
            result.error || "Could not load your check-in."
          )
        }

        const data = result as CheckInDraftResponse

        setSubmissionOpen(data.submissionOpen)

        if (
          data.weekKey !== weekKey ||
          data.hasSubmitted
        ) {
          blockedRef.current = true

          if (data.hasSubmitted) {
            clearBackup()
          }

          setStatus("locked")
          setError(
            data.hasSubmitted
              ? "This week's check-in has already been submitted."
              : "A new check-in week has started. Refresh this page."
          )

          return
        }

        const serverDraft = data.draft
        const backup = readBackup(storageKey)

        const serverRevision =
          serverDraft?.revision ?? 0

        revisionRef.current = serverRevision

        setLastSavedAt(
          serverDraft?.updated_at ?? null
        )

        const serverPayload =
  serverDraft?.payload ?? initialPayloadRef.current

savedPayloadRef.current =
  serverDraft ? { ...serverDraft.payload } : null

savedFingerprintRef.current =
  fingerprint(serverPayload)

        if (backup) {
          setLocalBackupAvailable(true)

          const differs =
            fingerprint(backup.payload) !==
            fingerprint(serverPayload)

          if (
            differs &&
            backup.revision !== serverRevision
          ) {
            blockedRef.current = true

            setConflictDraft(serverDraft)
            restoreRef.current(backup.payload)

            setStatus("conflict")
            setError(
              "Your local changes differ from the latest saved draft."
            )

            setReady(true)
            return
          }

          if (differs) {
            restoreRef.current(backup.payload)
            setStatus("pending")
          } else {
            restoreRef.current(serverPayload)
            clearBackup()
            setStatus("saved")
          }
        } else if (serverDraft) {
          restoreRef.current(serverDraft.payload)
          setStatus("saved")
        } else {
          setStatus("ready")
        }

        setReady(true)
      } catch (err) {
        if (cancelled) return

        setStatus("error")
        setError(
          err instanceof Error
            ? err.message
            : "Could not load your check-in."
        )
      }
    }

    void initialise()

    return () => {
      cancelled = true
    }
  }, [
    storageKey,
    weekKey,
    retryCount,
    clearBackup,
  ])

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (
      !ready ||
      blockedRef.current ||
      pausedRef.current ||
      savingRef.current
    ) {
      return false
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const snapshot = { ...payloadRef.current }
    const snapshotFingerprint = fingerprint(snapshot)

    if (
      snapshotFingerprint ===
      savedFingerprintRef.current
    ) {
      return true
    }

    writeBackup(snapshot, revisionRef.current)

    try {
      validateCheckInDraft(snapshot)
    } catch (err) {
      setStatus("error")
      setError(
        err instanceof Error
          ? err.message
          : "Please check your entries."
      )

      return false
    }

    if (!navigator.onLine) {
      setStatus("offline")
      return false
    }

    savingRef.current = true
    setStatus("saving")
    setError(null)

    try {
      const response = await fetch(
        "/api/check-ins/draft",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            weekKey,
            expectedRevision: revisionRef.current,
            payload: snapshot,
          }),
        }
      )

      const result = await response.json()

      if (!mountedRef.current) return false

      if (!response.ok) {
        if (result.code === "REVISION_CONFLICT") {
          blockedRef.current = true

          setConflictDraft(result.draft ?? null)
          setStatus("conflict")
          setError(
            "Your check-in was updated on another device."
          )

          return false
        }

        if (
          result.code === "ALREADY_SUBMITTED" ||
          result.code === "WEEK_CHANGED"
        ) {
          blockedRef.current = true
          setStatus("locked")
          setError(result.error)

          if (result.code === "ALREADY_SUBMITTED") {
            clearBackup()
          }

          return false
        }

        throw new Error(
          result.error || "Could not save your check-in."
        )
      }

      const draft = result.draft as CheckInDraft

      revisionRef.current = draft.revision

savedPayloadRef.current = {
  ...draft.payload,
}

savedFingerprintRef.current =
  fingerprint(draft.payload)

setLastSavedAt(draft.updated_at)

      const latest = payloadRef.current

      if (
        fingerprint(latest) === snapshotFingerprint
      ) {
        clearBackup()
        setStatus("saved")
      } else {
        writeBackup(latest, draft.revision)
        setStatus("pending")
      }

      return true
    } catch (err) {
      if (!mountedRef.current) return false

      setStatus(
        navigator.onLine ? "error" : "offline"
      )

      setError(
        err instanceof Error
          ? err.message
          : "Could not synchronise your check-in."
      )

      return false
    } finally {
      savingRef.current = false
    }
  }, [
    ready,
    weekKey,
    writeBackup,
    clearBackup,
  ])

  useEffect(() => {
    if (
      !ready ||
      blockedRef.current ||
      pausedRef.current
    ) {
      return
    }

    const changed =
      fingerprint(payload) !==
      savedFingerprintRef.current

    if (!changed) {
      if (!savingRef.current) {
        clearBackup()

        if (
          status === "pending" ||
          status === "offline" ||
          status === "error"
        ) {
          setStatus(
            revisionRef.current > 0
              ? "saved"
              : "ready"
          )
        }
      }

      return
    }

    writeBackup(payload, revisionRef.current)

if (savingRef.current) return

if (
  status === "error" ||
  status === "offline"
) {
  try {
    validateCheckInDraft(payload)
  } catch {
    return
  }

  if (!navigator.onLine) {
    return
  }

  // Retry only when the athlete changes their entries.
  // Avoid repeatedly retrying an unchanged failed request.
  return
}

if (status !== "pending") {
  setStatus("pending")
}

if (timerRef.current) {
  clearTimeout(timerRef.current)
}

    timerRef.current = setTimeout(() => {
      void saveNow()
    }, 750)

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [
    payload,
    ready,
    status,
    saveNow,
    writeBackup,
    clearBackup,
  ])

  useEffect(() => {
    function handleOnline() {
      if (
        ready &&
        !blockedRef.current &&
        !pausedRef.current
      ) {
        void saveNow()
      }
    }

    window.addEventListener("online", handleOnline)

    return () => {
      window.removeEventListener(
        "online",
        handleOnline
      )
    }
  }, [ready, saveNow])

  useEffect(() => {
  const currentFingerprint = fingerprint(payload)

  const entriesChanged =
    currentFingerprint !==
    previousPayloadFingerprintRef.current

  previousPayloadFingerprintRef.current =
    currentFingerprint

  if (
    !entriesChanged ||
    !ready ||
    blockedRef.current ||
    pausedRef.current ||
    savingRef.current ||
    (status !== "error" && status !== "offline")
  ) {
    return
  }

  try {
    validateCheckInDraft(payload)
  } catch {
    return
  }

  if (!navigator.onLine) return

  setError(null)
  setStatus("pending")
}, [payload, ready, status])

useEffect(() => {
  if (!ready) return

  let cancelled = false
  let checking = false

  async function refreshSubmissionWindow() {
    if (
      cancelled ||
      checking ||
      blockedRef.current ||
      pausedRef.current ||
      document.visibilityState !== "visible"
    ) {
      return
    }

    checking = true

    try {
      const response = await fetch(
        "/api/check-ins/draft",
        { cache: "no-store" }
      )

      if (!response.ok || cancelled) return

      const data =
        (await response.json()) as CheckInDraftResponse

      if (cancelled || pausedRef.current) return

      setSubmissionOpen(
        data.weekKey === weekKey &&
        !data.hasSubmitted &&
        data.submissionOpen
      )

      if (data.weekKey !== weekKey) {
        blockedRef.current = true

        setStatus("locked")
        setError(
          "A new check-in week has started. Refresh this page."
        )
      }

      if (
        data.weekKey === weekKey &&
        data.hasSubmitted
      ) {
        blockedRef.current = true

        clearBackup()

        setStatus("locked")
        setError(
          "This week's check-in has already been submitted."
        )
      }
    } catch {
      // Preserve the existing draft if connectivity fails.
    } finally {
      checking = false
    }
  }

  const interval = window.setInterval(
    refreshSubmissionWindow,
    60_000
  )

  window.addEventListener(
    "focus",
    refreshSubmissionWindow
  )

  document.addEventListener(
    "visibilitychange",
    refreshSubmissionWindow
  )

  return () => {
    cancelled = true

    window.clearInterval(interval)

    window.removeEventListener(
      "focus",
      refreshSubmissionWindow
    )

    document.removeEventListener(
      "visibilitychange",
      refreshSubmissionWindow
    )
  }
}, [ready, weekKey, clearBackup])

  function retry() {
    if (blockedRef.current) return

    if (!ready) {
      setRetryCount((current) => current + 1)
      return
    }

    void saveNow()
  }

  function useServerDraft() {
    if (status !== "conflict") return

    // If the server draft disappeared, reload rather
    // than guessing which values should be restored.
    if (!conflictDraft) {
  restoreRef.current({
    ...initialPayloadRef.current,
  })

  savedPayloadRef.current = null

  clearBackup()
  setRetryCount((current) => current + 1)
  return
}

revisionRef.current = conflictDraft.revision

savedPayloadRef.current = {
  ...conflictDraft.payload,
}

savedFingerprintRef.current =
  fingerprint(conflictDraft.payload)

    restoreRef.current(conflictDraft.payload)

    setLastSavedAt(conflictDraft.updated_at)

    clearBackup()

    blockedRef.current = false

    setConflictDraft(null)
    setError(null)
    setStatus("saved")
  }

  function keepLocalDraft() {
    if (status !== "conflict") return

    revisionRef.current =
  conflictDraft?.revision ?? 0

savedPayloadRef.current = conflictDraft
  ? { ...conflictDraft.payload }
  : null

savedFingerprintRef.current =
  fingerprint(conflictDraft?.payload ?? {})

    writeBackup(
      payloadRef.current,
      revisionRef.current
    )

    blockedRef.current = false

    setConflictDraft(null)
    setError(null)
    setStatus("pending")
  }

  const isSynced =
  ready &&
  status === "saved" &&
  revisionRef.current > 0 &&
  savedPayloadRef.current !== null &&
  !savingRef.current &&
  !blockedRef.current &&
  !pausedRef.current &&
  fingerprint(payload) === savedFingerprintRef.current

function pause() {
  pausedRef.current = true

  if (timerRef.current) {
    clearTimeout(timerRef.current)
    timerRef.current = null
  }
}

function resume() {
  pausedRef.current = false

  if (!blockedRef.current) {
    void saveNow()
  }
}

function beginSubmission() {
  if (
    !ready ||
    !submissionOpen ||
    status !== "saved" ||
    savingRef.current ||
    blockedRef.current ||
    pausedRef.current ||
    revisionRef.current < 1 ||
    !savedPayloadRef.current ||
    fingerprint(payloadRef.current) !==
      savedFingerprintRef.current
  ) {
    return null
  }

  pause()

  return {
    weekKey,
    expectedRevision: revisionRef.current,
    payload: {
      ...savedPayloadRef.current,
    },
  }
}

function completeSubmission() {
  pause()

  blockedRef.current = true

  clearBackup()

  setStatus("locked")
  setError(null)
}

async function handleSubmissionConflict() {
  pause()

  blockedRef.current = true

  setStatus("loading")
  setError(null)

  try {
    const response = await fetch(
      "/api/check-ins/draft",
      { cache: "no-store" }
    )

    const result = await response.json()

    if (!response.ok) {
      throw new Error(
        result.error ||
          "Could not retrieve the latest check-in."
      )
    }

    const data = result as CheckInDraftResponse

    setSubmissionOpen(data.submissionOpen)

    if (
      data.weekKey !== weekKey ||
      data.hasSubmitted
    ) {
      if (
        data.weekKey === weekKey &&
        data.hasSubmitted
      ) {
        clearBackup()
      }

      setStatus("locked")
      setError(
        data.weekKey !== weekKey
          ? "A new check-in week has started. Refresh this page."
          : "This week's check-in has already been submitted."
      )

      return
    }

    writeBackup(
      payloadRef.current,
      revisionRef.current
    )

    setConflictDraft(data.draft)
    setStatus("conflict")
    setError(
      "Your check-in was updated on another device."
    )
  } catch (err) {
    blockedRef.current = false

    setReady(false)
    setStatus("error")
    setError(
      err instanceof Error
        ? err.message
        : "Could not verify your latest check-in."
    )
  } finally {
    pausedRef.current = false
  }
}

return {
  status,
  error,
  ready,
  submissionOpen,
  lastSavedAt,
  localBackupAvailable,
  isSynced,
  saveNow,
  retry,
  useServerDraft,
  keepLocalDraft,
  clearBackup,
  pause,
  resume,
  beginSubmission,
  completeSubmission,
  handleSubmissionConflict,
}
}