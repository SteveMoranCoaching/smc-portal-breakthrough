import type { SupabaseClient } from "@supabase/supabase-js"

import {
  MESSAGE_PAGE_SIZE,
  type Message,
  type MessageCursor,
  type MessagePage,
  type ConversationIdentity,
} from "./types"

export async function getMessagePage(
  supabase: SupabaseClient,
  conversation: ConversationIdentity,
  cursor?: MessageCursor | null
): Promise<MessagePage> {
  const {
    clientUserId,
    currentUserId,
    recipientId,
  } = conversation

  let query = supabase
    .from("messages")
    .select("*")
    .eq("client_user_id", clientUserId)
    .or(
      `and(sender_id.eq.${currentUserId},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${currentUserId})`
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(MESSAGE_PAGE_SIZE + 1)

  if (cursor) {
    query = query.or(
      `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`
    )
  }

  const { data, error } = await query

  if (error) {
    throw new Error(error.message)
  }

  const rows = (data || []) as Message[]

  const hasMore = rows.length > MESSAGE_PAGE_SIZE

  const page = rows.slice(0, MESSAGE_PAGE_SIZE)

  const oldestMessage = page[page.length - 1]

  return {
    messages: [...page].reverse(),
    hasMore,
    nextCursor:
      hasMore && oldestMessage
        ? {
            created_at: oldestMessage.created_at,
            id: oldestMessage.id,
          }
        : null,
  }
}