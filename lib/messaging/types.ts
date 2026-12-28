export const MESSAGE_PAGE_SIZE = 20

export type Message = {
  id: string
  created_at: string
  sender_id: string
  recipient_id: string
  client_user_id: string
  body: string | null
  read_by_client: boolean
  read_by_coach: boolean
  attachment_path?: string | null
  attachment_type?: string | null
  attachment_name?: string | null
attachments?: MessageAttachment[] | null
}

export type MessageCursor = {
  created_at: string
  id: string
}

export type MessagePage = {
  messages: Message[]
  hasMore: boolean
  nextCursor: MessageCursor | null
}

export type MessageAttachment = {
  path: string
  name: string
  type: "image" | "video" | "file"
  size: number
}

export type ConversationIdentity = {
  clientUserId: string
  currentUserId: string
  recipientId: string
}