
import type { SupabaseClient } from "@supabase/supabase-js"

import { getMessagePage } from "./getMessagePage"

import type {
  ConversationIdentity,
  MessagePage,
} from "./types"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const MAX_INITIAL_PAGES = 5

type InitialConversation = {
  initialPage: MessagePage
  targetMessageId: string | null
}

export async function getInitialConversation(
  supabase: SupabaseClient,
  conversation: ConversationIdentity,
  requestedMessageId?: string | null
): Promise<InitialConversation> {
  const latestPage = await getMessagePage(
    supabase,
    conversation
  )

  const fallback: InitialConversation = {
    initialPage: latestPage,
    targetMessageId: null,
  }

  if (
    !requestedMessageId ||
    !UUID_PATTERN.test(requestedMessageId)
  ) {
    return fallback
  }

  const targetId =
    requestedMessageId.toLowerCase()

  if (
    latestPage.messages.some(
      (message) => message.id === targetId
    )
  ) {
    return {
      initialPage: latestPage,
      targetMessageId: targetId,
    }
  }

  try {
    const {
      clientUserId,
      currentUserId,
      recipientId,
    } = conversation

    const { data: target, error } =
      await supabase
        .from("messages")
        .select("id")
        .eq("id", targetId)
        .eq("client_user_id", clientUserId)
        .or(
          `and(sender_id.eq.${currentUserId},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${currentUserId})`
        )
        .maybeSingle()

    if (error || !target) {
      return fallback
    }

    let currentPage = latestPage
    let messages = [...latestPage.messages]

    for (
      let pageNumber = 1;
      pageNumber < MAX_INITIAL_PAGES;
      pageNumber++
    ) {
      if (
        !currentPage.hasMore ||
        !currentPage.nextCursor
      ) {
        break
      }

      currentPage = await getMessagePage(
        supabase,
        conversation,
        currentPage.nextCursor
      )

      messages = [
        ...currentPage.messages,
        ...messages,
      ]

      if (
        currentPage.messages.some(
          (message) => message.id === targetId
        )
      ) {
        return {
          initialPage: {
            messages,
            hasMore: currentPage.hasMore,
            nextCursor: currentPage.nextCursor,
          },
          targetMessageId: targetId,
        }
      }
    }

    return fallback
  } catch (error) {
    console.error(
      "Unable to locate notification message:",
      error
    )

    return fallback
  }
}
