
"use client"

import {
  useEffect,
  useState,
} from "react"

import NotificationPermissionButton from
  "@/components/NotificationPermissionButton"

import type {
  NotificationPreferences,
  NotificationPreferenceKey,
} from "@/lib/notificationPreferences"

type PreferenceItem = {
  key: NotificationPreferenceKey
  title: string
  description: string
}

const messagingPreferences: PreferenceItem[] = [
  {
    key: "message_notifications",
    title: "Message notifications",
    description:
      "Receive alerts when you get a new message.",
  },
  {
    key: "message_previews",
    title: "Show message previews",
    description:
      "Display sender names and message content in notifications.",
  },
]

const communityPreferences: PreferenceItem[] = [
  {
    key: "community_notifications",
    title: "Community announcements",
    description:
      "Receive SMC news, events and team updates.",
  },
]

const coachingPreferences: PreferenceItem[] = [
  {
    key: "checkin_reminders",
    title: "Weekly check-in reminders",
    description:
      "Receive a reminder when your submission window opens on Friday, and on Sunday if you haven't submitted your weekly check-in.",
  },
]

type NotificationSettingsProps = {
  showCoachingPreferences?: boolean
}

export default function NotificationSettings({
  showCoachingPreferences = false,
}: NotificationSettingsProps) {
  const [preferences, setPreferences] =
    useState<NotificationPreferences | null>(
      null
    )

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState<NotificationPreferenceKey | null>(
      null
    )

  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)

  async function loadPreferences(
    signal?: AbortSignal
  ) {
    setLoading(true)
    setError("")

    try {
      const response = await fetch(
        "/api/notifications/preferences",
        {
          cache: "no-store",
          signal,
        }
      )

      if (!response.ok) {
        throw new Error(
          "Unable to load preferences"
        )
      }

      const data = await response.json()

      if (!signal?.aborted) {
        setPreferences(data.preferences)
      }
    } catch {
      if (!signal?.aborted) {
        setError(
          "Unable to load your preferences. Please try again."
        )
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    void loadPreferences(controller.signal)

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!saved) return

    const timer = window.setTimeout(
      () => setSaved(false),
      2000
    )

    return () => window.clearTimeout(timer)
  }, [saved])

  async function updatePreference(
    key: NotificationPreferenceKey
  ) {
    if (!preferences || saving) return

    const previous = preferences
    const value = !preferences[key]

    setPreferences({
      ...preferences,
      [key]: value,
    })

    setSaving(key)
    setSaved(false)
    setError("")

    try {
      const response = await fetch(
        "/api/notifications/preferences",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            key,
            value,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(
          "Unable to save preference"
        )
      }

      const data = await response.json()

      setPreferences(data.preferences)
      setSaved(true)
    } catch {
      setPreferences(previous)

      setError(
        "Your change could not be saved. Please try again."
      )
    } finally {
      setSaving(null)
    }
  }

  function renderPreference(
    item: PreferenceItem
  ) {
    if (!preferences) return null

    const enabled = preferences[item.key]

    const disabled =
      saving !== null ||
      (
        item.key === "message_previews" &&
        !preferences.message_notifications
      )

    return (
      <div
        key={item.key}
        className="
          flex items-center justify-between
          gap-4 px-4 py-4
        "
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">
            {item.title}
          </p>

          <p className="mt-1 text-xs leading-5 text-smc-muted">
            {item.description}
          </p>
        </div>

                <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={item.title}
          disabled={disabled}
          onClick={() => {
            void updatePreference(item.key)
          }}
          className={`
            relative h-7 w-12 shrink-0
            rounded-full transition-colors
            duration-200 disabled:opacity-40
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-smc-gold
            focus-visible:ring-offset-2
            focus-visible:ring-offset-black
            ${
              enabled
                ? "bg-smc-gold"
                : "bg-white/15"
            }
          `}
        >
          <span
            className={`
              absolute left-1 top-1
              h-5 w-5 rounded-full
              shadow-sm
              transition-all
              duration-200
              ${
                enabled
                  ? "translate-x-5 bg-black"
                  : "translate-x-0 bg-white"
              }
            `}
          />
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">

      <section className="space-y-3">
        <h2 className="
          text-[10px] font-semibold uppercase
          tracking-[0.2em] text-smc-gold
        ">
          This device
        </h2>

        <NotificationPermissionButton />

        <p className="px-1 text-xs leading-5 text-smc-muted">
          Device permissions apply only to
          the phone or computer you are
          currently using.
        </p>
      </section>

      {loading && (
        <div
          aria-label="Loading preferences"
          className="
            animate-pulse space-y-3
            rounded-2xl border
            border-smc-border p-4
          "
        >
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="
                h-12 rounded-lg bg-white/5
              "
            />
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="
            rounded-xl border border-red-500/20
            bg-red-500/5 p-3
            text-xs leading-5 text-red-300
          "
        >
          {error}

          {!preferences && (
            <button
              type="button"
              onClick={() => {
                void loadPreferences()
              }}
              className="
                mt-2 block font-semibold
                text-smc-gold
              "
            >
              Try again
            </button>
          )}
        </div>
      )}

      {preferences && !loading && (
        <>
          <section className="space-y-3">
            <h2 className="
              text-[10px] font-semibold uppercase
              tracking-[0.2em] text-smc-gold
            ">
              Messaging
            </h2>

            <div className="
              divide-y divide-smc-border
              rounded-2xl border border-smc-border
              bg-smc-panel
            ">
              {messagingPreferences.map(
                renderPreference
              )}
            </div>
          </section>

                    {showCoachingPreferences && (
            <section className="space-y-3">
              <h2 className="
                text-[10px] font-semibold uppercase
                tracking-[0.2em] text-smc-gold
              ">
                Coaching
              </h2>

              <div className="
                divide-y divide-smc-border
                rounded-2xl border border-smc-border
                bg-smc-panel
              ">
                {coachingPreferences.map(
                  renderPreference
                )}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="
              text-[10px] font-semibold uppercase
              tracking-[0.2em] text-smc-gold
            ">
              SMC Community
            </h2>

            <div className="
              divide-y divide-smc-border
              rounded-2xl border border-smc-border
              bg-smc-panel
            ">
              {communityPreferences.map(
                renderPreference
              )}
            </div>
          </section>

          <div
            aria-live="polite"
            className="
              min-h-5 text-center text-xs
              text-smc-gold
            "
          >
            {saving
              ? "Saving preferences..."
              : saved
                ? "Preferences saved"
                : ""}
          </div>

          <p className="
            text-center text-xs leading-5
            text-smc-muted
          ">
            Account preferences apply across
            all your devices.
          </p>
        </>
      )}
    </div>
  )
}
