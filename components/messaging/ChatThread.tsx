
"use client"

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import MessageBubble from "./MessageBubble"

import {
  formatMessageDate,
  getMessageDateKey,
} from "@/lib/messaging/messageUtils"

import type { Message } from "@/lib/messaging/types"

type ChatThreadProps = {
  messages: Message[]
  currentUserId: string
  isCoach: boolean
  hasMore: boolean
  loadingOlder: boolean
  historyError: string
  connectionStatus:
    | "connecting"
    | "connected"
    | "disconnected"
  loadOlderMessages: () => Promise<boolean>
  otherUserTyping?: boolean
  targetMessageId?: string | null
}

const BOTTOM_THRESHOLD = 100
const TOP_THRESHOLD = 120

export default function ChatThread({
  messages,
  currentUserId,
  isCoach,
  hasMore,
  loadingOlder,
  historyError,
  connectionStatus,
  loadOlderMessages,
  otherUserTyping = false,
  targetMessageId,
}: ChatThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  const initialScrollRef = useRef(false)
  const nearBottomRef = useRef(true)
  const loadingRef = useRef(false)

  const previousLastIdRef = useRef<string | null>(null)

  const pendingAnchorRef = useRef<{
    id: string
    offset: number
  } | null>(null)

  const handledTargetRef = useRef<string | null>(null)

  const [showJumpButton, setShowJumpButton] =
    useState(false)

  const [newMessageCount, setNewMessageCount] =
    useState(0)

  const [highlightedId, setHighlightedId] =
    useState<string | null>(null)

  const scrollToBottom = useCallback(() => {
    const container = scrollRef.current

    if (!container) return

    container.scrollTop = container.scrollHeight

    nearBottomRef.current = true

    setShowJumpButton(false)
    setNewMessageCount(0)
  }, [])

  const loadOlder = useCallback(async () => {
    const container = scrollRef.current

    if (
      !container ||
      !hasMore ||
      loadingOlder ||
      loadingRef.current
    ) {
      return
    }

    loadingRef.current = true

    const containerTop =
      container.getBoundingClientRect().top

    const visibleMessage = Array.from(
      container.querySelectorAll<HTMLElement>(
        '[id^="message-"]'
      )
    ).find(
      (element) =>
        element.getBoundingClientRect().bottom >
        containerTop
    )

    if (visibleMessage) {
      pendingAnchorRef.current = {
        id: visibleMessage.id,
        offset:
          visibleMessage.getBoundingClientRect().top -
          containerTop,
      }
    }

    try {
      const loaded = await loadOlderMessages()

      if (!loaded) {
        pendingAnchorRef.current = null
      }
    } finally {
      loadingRef.current = false
    }
  }, [
    hasMore,
    loadingOlder,
    loadOlderMessages,
  ])

  const handleScroll = useCallback(() => {
    const container = scrollRef.current

    if (!container) return

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight

    const nearBottom =
      distanceFromBottom <= BOTTOM_THRESHOLD

    nearBottomRef.current = nearBottom

    setShowJumpButton(!nearBottom)

    if (nearBottom) {
      setNewMessageCount(0)
    }

    if (
      initialScrollRef.current &&
      container.scrollTop <= TOP_THRESHOLD &&
      !nearBottom &&
      !historyError
    ) {
      void loadOlder()
    }
  }, [loadOlder, historyError])

  useLayoutEffect(() => {
    const container = scrollRef.current

    if (!container) return

    const lastMessage =
      messages[messages.length - 1]

    const previousLastId =
      previousLastIdRef.current

    const anchor = pendingAnchorRef.current

    if (anchor) {
      const element =
        document.getElementById(anchor.id)

      if (element && container.contains(element)) {
        const newOffset =
          element.getBoundingClientRect().top -
          container.getBoundingClientRect().top

        container.scrollTop +=
          newOffset - anchor.offset
      }

      pendingAnchorRef.current = null

      previousLastIdRef.current =
        lastMessage?.id || null

      return
    }

    if (!initialScrollRef.current) {
      scrollToBottom()

      initialScrollRef.current = true

      previousLastIdRef.current =
        lastMessage?.id || null

      return
    }

    if (
      lastMessage &&
      lastMessage.id !== previousLastId
    ) {
      const previousIndex = messages.findIndex(
        (message) =>
          message.id === previousLastId
      )

      const addedMessages =
        previousIndex >= 0
          ? messages.slice(previousIndex + 1)
          : [lastMessage]

      const sentByMe = addedMessages.some(
        (message) =>
          message.sender_id === currentUserId
      )

      if (nearBottomRef.current || sentByMe) {
        scrollToBottom()
      } else {
        setNewMessageCount(
          (count) =>
            count + addedMessages.length
        )

        setShowJumpButton(true)
      }
    }

    previousLastIdRef.current =
      lastMessage?.id || null
  }, [
    messages,
    currentUserId,
    scrollToBottom,
  ])

  useLayoutEffect(() => {
    if (
      !targetMessageId ||
      handledTargetRef.current === targetMessageId
    ) {
      return
    }

    const container = scrollRef.current

    const element = document.getElementById(
      `message-${targetMessageId}`
    )

    if (
      !container ||
      !element ||
      !container.contains(element)
    ) {
      return
    }

    const containerRect =
      container.getBoundingClientRect()

    const elementRect =
      element.getBoundingClientRect()

    container.scrollTop +=
  elementRect.top -
  containerRect.top -
  container.clientHeight / 3

const distanceFromBottom =
  container.scrollHeight -
  container.scrollTop -
  container.clientHeight

const nearBottom =
  distanceFromBottom <= BOTTOM_THRESHOLD

nearBottomRef.current = nearBottom

setShowJumpButton(!nearBottom)
setNewMessageCount(0)

handledTargetRef.current = targetMessageId

setHighlightedId(targetMessageId)
  }, [targetMessageId, messages])

  useEffect(() => {
    if (!highlightedId) return

    const timer = window.setTimeout(() => {
      setHighlightedId(null)
    }, 2500)

    return () => window.clearTimeout(timer)
  }, [highlightedId])

  useEffect(() => {
    const container = scrollRef.current
    const content = contentRef.current

    if (
      !container ||
      !content ||
      typeof ResizeObserver === "undefined"
    ) {
      return
    }

    let frame = 0

    const observer = new ResizeObserver(() => {
      if (
        !nearBottomRef.current ||
        pendingAnchorRef.current
      ) {
        return
      }

      cancelAnimationFrame(frame)

      frame = requestAnimationFrame(() => {
        if (nearBottomRef.current) {
          scrollToBottom()
        }
      })
    })

    observer.observe(container)
    observer.observe(content)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [scrollToBottom])

  return (
    <div className="relative h-full min-h-0">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="
          h-full overflow-y-auto
          overscroll-contain
          [overflow-anchor:none]
          [scrollbar-width:none]
          [&::-webkit-scrollbar]:hidden
        "
      >
        <div
          ref={contentRef}
          className="
            flex min-h-full flex-col
            justify-end gap-2 px-3 py-3
          "
        >
          {connectionStatus === "disconnected" && (
            <div
              className="
                mx-auto rounded-lg bg-orange-500/10
                px-3 py-2 text-center text-xs
                text-orange-300
              "
            >
              Connection interrupted. Reconnecting...
            </div>
          )}

          {hasMore && (
            <button
              type="button"
              disabled={loadingOlder}
              onClick={() => void loadOlder()}
              className="
                mx-auto px-3 py-2 text-xs
                text-smc-gold disabled:opacity-50
              "
            >
              {loadingOlder
                ? "Loading messages..."
                : "Load older messages"}
            </button>
          )}

          {historyError && (
            <div className="text-center text-xs text-red-300">
              {historyError}
            </div>
          )}

          {messages.length === 0 && (
            <div
              className="
                py-8 text-center text-sm
                text-white/35
              "
            >
              No messages yet. Start a conversation.
            </div>
          )}

          {messages.map((message, index) => {
            const previousMessage =
              messages[index - 1]

            const showDate =
              !previousMessage ||
              getMessageDateKey(
                previousMessage.created_at
              ) !==
                getMessageDateKey(
                  message.created_at
                )

            return (
              <Fragment key={message.id}>
                {showDate && (
                  <div
                    className="
                      py-3 text-center text-[11px]
                      font-medium text-white/35
                    "
                    suppressHydrationWarning
                  >
                    {formatMessageDate(
                      message.created_at
                    )}
                  </div>
                )}

                <MessageBubble
                  message={message}
                  currentUserId={currentUserId}
                  isCoach={isCoach}
                  highlighted={
                    highlightedId === message.id
                  }
                />
              </Fragment>
            )
          })}

          {otherUserTyping && (
            <div className="flex justify-start">
              <div
                aria-label="Typing"
                className="
                  flex items-center gap-1
                  rounded-2xl bg-[#202020]
                  px-4 py-3
                "
              >
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="
                      h-1.5 w-1.5 animate-bounce
                      rounded-full bg-white/45
                      motion-reduce:animate-none
                    "
                    style={{
                      animationDelay:
                        `${dot * 150}ms`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showJumpButton && (
        <button
          type="button"
          aria-label="Jump to latest message"
          onClick={scrollToBottom}
          className="
            absolute bottom-4 right-4
            flex min-h-11 min-w-11
            items-center justify-center gap-2
            rounded-full border border-smc-gold/25
            bg-[#171717] px-3
            text-smc-gold shadow-xl
          "
        >
          {newMessageCount > 0 && (
            <span className="text-xs font-bold">
              {newMessageCount} new
            </span>
          )}

          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 5v14" />
            <path d="m6 13 6 6 6-6" />
          </svg>
        </button>
      )}
    </div>
  )
}
