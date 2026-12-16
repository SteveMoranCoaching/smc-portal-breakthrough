
"use client"

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"

import { supabase } from "@/lib/supabase"

import type {
  RealtimeChannel,
} from "@supabase/supabase-js"

type ConversationTypingProps = {
  clientUserId: string
  currentUserId: string
  recipientId: string
}

type TypingPayload = {
  userId: string
  clientUserId: string
  isTyping: boolean
}

const BROADCAST_INTERVAL = 2000
const TYPING_EXPIRY = 4000

export function useConversationTyping({
  clientUserId,
  currentUserId,
  recipientId,
}: ConversationTypingProps) {
  const [otherUserTyping, setOtherUserTyping] =
    useState(false)

  const channelRef =
    useRef<RealtimeChannel | null>(null)

  const connectedRef = useRef(false)
  const localTypingRef = useRef(false)
  const lastBroadcastRef = useRef(0)

  const expiryTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(
      null
    )

  const clearOtherUserTyping = useCallback(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current)
      expiryTimerRef.current = null
    }

    setOtherUserTyping(false)
  }, [])

  const broadcastTyping = useCallback(
    (isTyping: boolean) => {
      const channel = channelRef.current

      if (!channel || !connectedRef.current) {
        return
      }

      void channel
        .send({
          type: "broadcast",
          event: "typing",
          payload: {
            userId: currentUserId,
            clientUserId,
            isTyping,
          },
        })
        .catch(() => {
          // Typing indicators are best-effort.
          // Never interrupt message composition.
        })
    },
    [currentUserId, clientUserId]
  )

  const startTyping = useCallback(() => {
    if (!connectedRef.current) return

    const now = Date.now()

    if (
      localTypingRef.current &&
      now - lastBroadcastRef.current <
        BROADCAST_INTERVAL
    ) {
      return
    }

    localTypingRef.current = true
    lastBroadcastRef.current = now

    broadcastTyping(true)
  }, [broadcastTyping])

  const stopTyping = useCallback(() => {
    if (!localTypingRef.current) return

    localTypingRef.current = false
    lastBroadcastRef.current = 0

    broadcastTyping(false)
  }, [broadcastTyping])

  useEffect(() => {
    let active = true

    connectedRef.current = false
    localTypingRef.current = false
    lastBroadcastRef.current = 0

    clearOtherUserTyping()

    const participantKey = [
      currentUserId,
      recipientId,
    ]
      .sort()
      .join("-")

    const channel = supabase.channel(
      `smc-typing-${clientUserId}-${participantKey}`,
      {
        config: {
          broadcast: {
            self: false,
            ack: false,
          },
        },
      }
    )

    channelRef.current = channel

    channel
      .on(
        "broadcast",
        { event: "typing" },
        ({ payload }) => {
          if (!active) return

          const event = payload as TypingPayload

          if (
            !event ||
            event.userId !== recipientId ||
            event.clientUserId !== clientUserId ||
            typeof event.isTyping !== "boolean"
          ) {
            return
          }

          if (!event.isTyping) {
            clearOtherUserTyping()
            return
          }

          if (expiryTimerRef.current) {
            clearTimeout(expiryTimerRef.current)
          }

          setOtherUserTyping(true)

          expiryTimerRef.current = setTimeout(() => {
            if (active) {
              clearOtherUserTyping()
            }
          }, TYPING_EXPIRY)
        }
      )
      .subscribe((status) => {
        if (!active) return

        connectedRef.current =
          status === "SUBSCRIBED"

        if (!connectedRef.current) {
          localTypingRef.current = false
          lastBroadcastRef.current = 0

          clearOtherUserTyping()
        }
      })

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        stopTyping()
        clearOtherUserTyping()
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    )

    return () => {
      active = false

      stopTyping()

      connectedRef.current = false
      channelRef.current = null

      if (expiryTimerRef.current) {
        clearTimeout(expiryTimerRef.current)
        expiryTimerRef.current = null
      }

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      )

      void supabase.removeChannel(channel)
    }
  }, [
    clientUserId,
    currentUserId,
    recipientId,
    clearOtherUserTyping,
    stopTyping,
  ])

  return {
    otherUserTyping,
    startTyping,
    stopTyping,
  }
}
