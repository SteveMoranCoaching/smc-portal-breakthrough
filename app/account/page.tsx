import { redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabaseServer"

export const dynamic = "force-dynamic"

export default async function AccountPage() {
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  async function signOut() {
    "use server"

    const supabase = await createSupabaseServerClient()

    await supabase.auth.signOut()

    redirect("/login")
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-black p-6 text-white">
      <section className="w-full max-w-md rounded-3xl border border-smc-gold/20 bg-white/[0.04] p-8 text-center">

        <p className="text-xs font-black uppercase tracking-[0.25em] text-smc-gold">
          SMC
        </p>

        <h1 className="mt-4 text-3xl font-black">
          Your SMC Account
        </h1>

        <p className="mt-3 text-sm leading-6 text-white/60">
          Your account is active, but you do not currently
          have access to the private coaching portal.
        </p>

        <form action={signOut} className="mt-6">
          <button
            type="submit"
            className="w-full rounded-xl bg-smc-gold px-4 py-3 text-sm font-bold text-black"
          >
            Sign out
          </button>
        </form>

      </section>
    </main>
  )
}