
"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { supabase } from "@/lib/supabase"
import { getMessagePage } from "@/lib/messaging/getMessagePage"
import { mergeMessages } from "@/lib/messaging/messageUtils"

import type {
  ConversationIdentity,
  Message,
  MessagePage,
} from "@/lib/messaging/types"

type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"

export function useConversation({
  clientUserId,
  currentUserId,
  recipientId,
  initialPage,
}: ConversationIdentity & {
  initialPage: MessagePage
}) {
  const conversation = useMemo(
    () => ({
      clientUserId,
      currentUserId,
      recipientId,
    }),
    [clientUserId, currentUserId, recipientId]
  )

  const [messages, setMessages] = useState<Message[]>(
    initialPage.messages
  )

  const [hasMore, setHasMore] = useState(
    initialPage.hasMore
  )

  const [loadingOlder, setLoadingOlder] = useState(false)

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting")

  const [historyError, setHistoryError] = useState("")

  const cursorRef = useRef(initialPage.nextCursor)
  const loadingOlderRef = useRef(false)
  const mountedRef = useRef(false)
  const refreshingRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  const belongsToConversation = useCallback(
    (message: Message) => {
      if (message.client_user_id !== clientUserId) {
        return false
      }

      return (
        (message.sender_id === currentUserId &&
          message.recipient_id === recipientId) ||
        (message.sender_id === recipientId &&
          message.recipient_id === currentUserId)
      )
    },
    [clientUserId, currentUserId, recipientId]
  )

  const addMessage = useCallback(
    (message: Message) => {
      if (!belongsToConversation(message)) return

      setMessages((current) =>
        mergeMessages(current, [message])
      )
    },
    [belongsToConversation]
  )

  const loadOlderMessages = useCallback(async () => {
    if (
      loadingOlderRef.current ||
      !cursorRef.current
    ) {
      return false
    }

    loadingOlderRef.current = true
    setLoadingOlder(true)
    setHistoryError("")

    try {
      const page = await getMessagePage(
        supabase,
        conversation,
        cursorRef.current
      )

      if (!mountedRef.current) return false

      cursorRef.current = page.nextCursor

      setHasMore(page.hasMore)

      setMessages((current) =>
        mergeMessages(current, page.messages)
      )

      return page.messages.length > 0
    } catch (error) {
      console.error("Unable to load message history:", error)

      if (mountedRef.current) {
        setHistoryError(
          "Unable to load older messages. Please try again."
        )
      }

      return false
    } finally {
      loadingOlderRef.current = false

      if (mountedRef.current) {
        setLoadingOlder(false)
      }
    }
  }, [conversation])

  const refreshLatestMessages = useCallback(async () => {
    if (refreshingRef.current) return

    refreshingRef.current = true

    try {
      const page = await getMessagePage(
        supabase,
        conversation
      )

      if (!mountedRef.current) return

      setMessages((current) =>
        mergeMessages(current, page.messages)
      )
    } catch (error) {
      console.error("Message refresh failed:", error)
    } finally {
      refreshingRef.current = false
    }
  }, [conversation])

  useEffect(() => {
    let active = true

    setConnectionStatus("connecting")

    const channel = supabase
      .channel(
        `smc-conversation-${clientUserId}-${currentUserId}`
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `client_user_id=eq.${clientUserId}`,
        },
        (payload) => {
          if (!active) return

          addMessage(payload.new as Message)
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `client_user_id=eq.${clientUserId}`,
        },
        (payload) => {
          if (!active) return

          const updatedMessage = payload.new as Message

          if (!belongsToConversation(updatedMessage)) {
            return
          }

          setMessages((current) => {
            const exists = current.some(
              (message) =>
                message.id === updatedMessage.id
            )

            if (!exists) return current

            return mergeMessages(current, [
              updatedMessage,
            ])
          })
        }
      )
      .subscribe((status) => {
        if (!active) return

        if (status === "SUBSCRIBED") {
          setConnectionStatus("connected")
          void refreshLatestMessages()
          return
        }

        if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setConnectionStatus("disconnected")
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [
    clientUserId,
    currentUserId,
    addMessage,
    belongsToConversation,
    refreshLatestMessages,
  ])

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refreshLatestMessages()
      }
    }

    function handleOnline() {
      void refreshLatestMessages()
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    )

    window.addEventListener("online", handleOnline)

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      )

      window.removeEventListener("online", handleOnline)
    }
  }, [refreshLatestMessages])

  return {
    messages,
    hasMore,
    loadingOlder,
    historyError,
    connectionStatus,
    addMessage,
    loadOlderMessages,
    refreshLatestMessages,
  }
}
