"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { supabase } from "@/lib/supabase"

export type PortalNotification = {
  id: string
  category: string
  title: string
  body: string
  url: string | null
  created_at: string
  read_at: string | null
}

type NotificationFilter = "all" | "unread"

type NotificationContextValue = {
  notifications: PortalNotification[]
  unreadCount: number
  open: boolean
  loading: boolean
  saving: boolean
  error: string
  filter: NotificationFilter
  hasMore: boolean
  setOpen: (value: boolean) => void
  setFilter: (value: NotificationFilter) => void
  refresh: () => Promise<void>
  loadMore: () => void
  markRead: (id: string) => Promise<boolean>
  markAllRead: () => Promise<boolean>
}

const NotificationContext =
  createContext<NotificationContextValue | null>(null)

const PAGE_SIZE = 30

export function useNotifications() {
  const context = useContext(NotificationContext)

  if (!context) {
    throw new Error(
      "NotificationProvider is missing."
    )
  }

  return context
}

export default function NotificationProvider({
  currentUserId,
  children,
}: {
  currentUserId: string
  children: ReactNode
}) {
  const [notifications, setNotifications] =
    useState<PortalNotification[]>([])

  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [filter, setFilterState] =
    useState<NotificationFilter>("all")

  const [limit, setLimit] = useState(PAGE_SIZE)
  const [hasMore, setHasMore] = useState(false)

  const requestId = useRef(0)
  const savingRef = useRef(false)

  const refresh = useCallback(async () => {
    const currentRequest = ++requestId.current

        let historyQuery = supabase
      .from("notifications")
      .select(
        "id,category,title,body,url,created_at,read_at"
      )
      .eq("user_id", currentUserId)
      .neq("category", "message")

    if (filter === "unread") {
      historyQuery = historyQuery.is("read_at", null)
    }

    try {
      const [historyResult, countResult] =
        await Promise.all([
          historyQuery
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(limit + 1),

                    supabase
            .from("notifications")
            .select("id", {
              count: "exact",
              head: true,
            })
            .eq("user_id", currentUserId)
            .neq("category", "message")
            .is("read_at", null),
        ])

      if (currentRequest !== requestId.current) {
        return
      }

      if (historyResult.error || countResult.error) {
        throw new Error("Unable to load notifications.")
      }

      const rows = historyResult.data || []

      setNotifications(rows.slice(0, limit))
      setHasMore(rows.length > limit)
      setUnreadCount(countResult.count || 0)
      setError("")
    } catch {
      if (currentRequest === requestId.current) {
        setError("Unable to load notifications. Please retry.")
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false)
      }
    }
  }, [currentUserId, filter, limit])

  useEffect(() => {
    setLoading(true)
    void refresh()

    return () => {
      requestId.current++
    }
  }, [refresh])

  const refreshRef = useRef(refresh)

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null =
      null

    function scheduleRefresh() {
      if (timer) clearTimeout(timer)

      timer = setTimeout(() => {
        void refreshRef.current()
      }, 250)
    }

    function refreshOnReturn() {
      if (document.visibilityState === "visible") {
        scheduleRefresh()
      }
    }

    const channel = supabase
      .channel(`portal-notifications-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${currentUserId}`,
        },
        scheduleRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${currentUserId}`,
        },
        scheduleRefresh
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          scheduleRefresh()
        }
      })

    window.addEventListener("focus", refreshOnReturn)
    window.addEventListener("online", refreshOnReturn)

    document.addEventListener(
      "visibilitychange",
      refreshOnReturn
    )

    const fallbackInterval = setInterval(
      refreshOnReturn,
      60000
    )

    return () => {
      if (timer) clearTimeout(timer)

      clearInterval(fallbackInterval)

      window.removeEventListener(
        "focus",
        refreshOnReturn
      )

      window.removeEventListener(
        "online",
        refreshOnReturn
      )

      document.removeEventListener(
        "visibilitychange",
        refreshOnReturn
      )

      void supabase.removeChannel(channel)
    }
  }, [currentUserId])

  function setFilter(value: NotificationFilter) {
    if (value === filter) return

    requestId.current++
    setNotifications([])
    setHasMore(false)
    setLoading(true)
    setLimit(PAGE_SIZE)
    setFilterState(value)
  }

  function loadMore() {
    if (loading || !hasMore) return

    setLoading(true)
    setLimit((previous) => previous + PAGE_SIZE)
  }

  async function updateReadStatus(
    notificationId: string | null
  ): Promise<boolean> {
    if (savingRef.current) return false

    savingRef.current = true
    setSaving(true)
    setError("")

    try {
      const { error: rpcError } = await supabase.rpc(
        "mark_notifications_read",
        {
          p_notification_id: notificationId,
        }
      )

      if (rpcError) throw rpcError

      await refreshRef.current()

      return true
    } catch {
      setError(
        "Unable to update notifications. Please retry."
      )

      return false
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        open,
        loading,
        saving,
        error,
        filter,
        hasMore,
        setOpen,
        setFilter,
        refresh,
        loadMore,
        markRead: (id) => updateReadStatus(id),
        markAllRead: () => updateReadStatus(null),
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}