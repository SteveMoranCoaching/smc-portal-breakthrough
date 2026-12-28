import "server-only"

import { requireCoach } from "@/lib/authGuards"
import { createSupabaseAdminClient } from "@/lib/supabaseAdmin"

export async function requireAssignedClient(clientId: string) {
  const { user, supabase } = await requireCoach()

  if (!clientId) {
    throw new Error("Client not found or access denied.")
  }

  const { data: client, error } = await supabase
    .from("clients")
    .select("id, user_id, coach_id")
    .eq("id", clientId)
    .eq("coach_id", user.id)
    .single()

  if (error || !client?.user_id) {
    throw new Error("Client not found or access denied.")
  }

  const admin = createSupabaseAdminClient()

  return {
    user,
    client,
    supabase,
    admin,
  }
}

export async function requireAssignedProgramme(
  clientId: string,
  programmeId: string
) {
  const context = await requireAssignedClient(clientId)

  const { data: programme, error } = await context.supabase
    .from("programmes")
    .select("id, user_id")
    .eq("id", programmeId)
    .eq("user_id", context.client.user_id)
    .single()

  if (error || !programme) {
    throw new Error("Programme not found or access denied.")
  }

  return {
    ...context,
    programme,
  }
}

export async function requireAssignedSession(
  clientId: string,
  programmeId: string,
  sessionId: string
) {
  const context = await requireAssignedProgramme(
    clientId,
    programmeId
  )

  const { data: session, error } = await context.supabase
    .from("programme_sessions")
    .select("id, programme_id")
    .eq("id", sessionId)
    .eq("programme_id", programmeId)
    .single()

  if (error || !session) {
    throw new Error("Session not found or access denied.")
  }

  return {
    ...context,
    session,
  }
}