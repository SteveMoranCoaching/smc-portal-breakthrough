
"use client"

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
} from "react"

import { supabase } from "@/lib/supabase"

import { useConversation } from "@/hooks/useConversation"
import { useConversationTyping } from "@/hooks/useConversationTyping"

import ChatShell from "./ChatShell"
import ChatThread from "./ChatThread"
import ChatComposer from "./ChatComposer"

import type {
  Message,
  MessageAttachment,
  MessagePage,
} from "@/lib/messaging/types"

type ConversationViewProps = {
  clientUserId: string
  currentUserId: string
  recipientId: string
  otherUserName: string
  avatarUrl?: string | null
  backHref: string
  isCoach: boolean
  initialPage: MessagePage
  headerActions?: ReactNode
  targetMessageId?: string | null
}

export default function ConversationView({
  clientUserId,
  currentUserId,
  recipientId,
  otherUserName,
  avatarUrl,
  backHref,
  isCoach,
  initialPage,
  headerActions,
  targetMessageId,
}: ConversationViewProps) {
  const {
    messages,
    hasMore,
    loadingOlder,
    historyError,
    connectionStatus,
    addMessage,
    loadOlderMessages,
    refreshLatestMessages,
  } = useConversation({
    clientUserId,
    currentUserId,
    recipientId,
    initialPage,
  })

  const {
    otherUserTyping,
    startTyping,
    stopTyping,
  } = useConversationTyping({
    clientUserId,
    currentUserId,
    recipientId,
  })

  const markingReadRef = useRef(false)

  const markMessagesRead = useCallback(async () => {
    if (
      markingReadRef.current ||
      document.visibilityState !== "visible" ||
      !document.hasFocus()
    ) {
      return
    }

    const unreadIds = messages
      .filter((message) => {
        if (
          message.sender_id !== recipientId ||
          message.recipient_id !== currentUserId
        ) {
          return false
        }

        return isCoach
          ? !message.read_by_coach
          : !message.read_by_client
      })
      .map((message) => message.id)

    if (!unreadIds.length) return

    markingReadRef.current = true

    try {
      const { data, error } = await supabase
        .from("messages")
        .update(
          isCoach
            ? { read_by_coach: true }
            : { read_by_client: true }
        )
        .eq("client_user_id", clientUserId)
        .eq("recipient_id", currentUserId)
        .eq("sender_id", recipientId)
        .in("id", unreadIds)
        .select("*")

      if (error) throw error

      for (const message of data || []) {
        addMessage(message as Message)
      }
    } catch (error) {
      console.error(
        "Unable to mark messages as read:",
        error
      )
    } finally {
      markingReadRef.current = false
    }
  }, [
    messages,
    clientUserId,
    currentUserId,
    recipientId,
    isCoach,
    addMessage,
  ])

  useEffect(() => {
    void markMessagesRead()

    function handleFocus() {
      void markMessagesRead()
    }

    window.addEventListener("focus", handleFocus)

    document.addEventListener(
      "visibilitychange",
      handleFocus
    )

    return () => {
      window.removeEventListener(
        "focus",
        handleFocus
      )

      document.removeEventListener(
        "visibilitychange",
        handleFocus
      )
    }
  }, [markMessagesRead])

  const handleSend = useCallback(
        async (
      body: string,
      attachment: MessageAttachment | MessageAttachment[] | null
    ) => {
      const attachments = Array.isArray(attachment)
        ? attachment
        : attachment
          ? [attachment]
          : []

      if (!body.trim() && attachments.length === 0) return

      if (attachments.length > 10) {
        throw new Error(
          "Maximum 10 attachments per message."
        )
      }

      const firstAttachment = attachments[0]

      const { data, error } = await supabase
        .from("messages")
        .insert({
          sender_id: currentUserId,
          recipient_id: recipientId,
          client_user_id: clientUserId,
          body: body.trim() || null,
          read_by_coach: isCoach,
          read_by_client: !isCoach,
          attachments,
          attachment_path:
            firstAttachment?.path || null,
          attachment_type:
            firstAttachment?.type || null,
          attachment_name:
            firstAttachment?.name || null,
        })
        .select("*")
        .single()

      if (error) throw error

      const message = data as Message

      addMessage(message)

      stopTyping()

      // Notification delivery is independent of
      // successful message creation.
      void fetch(
        "/api/notifications/send-to-user",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
  messageId: message.id,
}),
        }
      )
        .then((response) => {
          if (!response.ok) {
            console.warn(
              "Message saved, but push notification failed."
            )
          }
        })
        .catch((error) => {
          console.warn(
            "Message notification failed:",
            error
          )
        })
    },
    [
      currentUserId,
      recipientId,
      clientUserId,
      isCoach,
      addMessage,
      stopTyping,
    ]
  )

  const subtitle = otherUserTyping
    ? "Typing..."
    : connectionStatus === "connecting"
      ? "Connecting..."
      : connectionStatus === "disconnected"
        ? "Reconnecting..."
        : undefined

  return (
    <ChatShell
      name={otherUserName}
      subtitle={subtitle}
      avatarUrl={avatarUrl}
      backHref={backHref}
      headerActions={
        <>
          {headerActions}

          <button
            type="button"
            onClick={() => {
              void refreshLatestMessages()
            }}
            className="
              mt-2 w-full rounded-lg
              px-3 py-3 text-left text-sm
              text-white/70 hover:bg-white/5
            "
          >
            Refresh conversation
          </button>
        </>
      }
      composer={
        <ChatComposer
          currentUserId={currentUserId}
          clientUserId={clientUserId}
          onSend={handleSend}
          onTyping={startTyping}
          onStopTyping={stopTyping}
        />
      }
    >
      <ChatThread
        messages={messages}
        currentUserId={currentUserId}
        isCoach={isCoach}
        hasMore={hasMore}
        loadingOlder={loadingOlder}
        historyError={historyError}
        connectionStatus={connectionStatus}
        loadOlderMessages={loadOlderMessages}
        otherUserTyping={otherUserTyping}
        targetMessageId={targetMessageId}
      />
    </ChatShell>
  )
}
