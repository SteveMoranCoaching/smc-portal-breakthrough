import { redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabaseServer"

export const dynamic = "force-dynamic"

export default async function PostLoginPage() {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: isCoach, error: coachError } =
    await supabase.rpc("is_coaching_coach")

  if (!coachError && isCoach === true) {
    redirect("/coach")
  }

  const { data: isAthlete, error: athleteError } =
    await supabase.rpc("is_coaching_athlete")

  if (!athleteError && isAthlete === true) {
    redirect("/dashboard")
  }

  redirect("/account")
}