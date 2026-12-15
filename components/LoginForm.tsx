"use client"

import { useState, type FormEvent } from "react"
import { supabase } from "@/lib/supabase"

import SMCLogo from "@/components/brand/SMCLogo"
import SMCButton from "@/components/ui/SMCButton"
import SMCInput from "@/components/ui/SMCInput"

export default function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (loading) return

    setError("")
    setLoading(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }

      window.location.href = "/post-login"
    } catch {
      setError("Unable to sign in. Please try again.")
      setLoading(false)
    }
  }

  return (
    <main className="smc-competition flex min-h-dvh flex-col items-center justify-center bg-black px-6 py-12 text-white">
      <div className="w-full max-w-sm">

        {/* BRAND IDENTITY */}

        <header className="mb-12 flex flex-col items-center text-center">
          <SMCLogo size={180} />

          <div className="mt-6">
            <p className="text-2xl font-bold tracking-tight sm:text-3xl">
              STEVE<span className="text-smc-gold"> MORAN</span>
            </p>

            <p className="mt-2 text-xs font-semibold tracking-[0.45em] text-smc-gold">
              COACHING
            </p>
          </div>
        </header>

        {/* LOGIN HEADING */}

        <div className="mb-8 space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back.
          </h1>

          <p className="text-sm leading-relaxed text-smc-muted">
            Sign in to your coaching portal.
          </p>
        </div>

        {/* LOGIN FORM */}

        <form
  method="post"
  onSubmit={login}
  className="space-y-5"
>
          <SMCInput
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            required
          />

          <div className="space-y-2">
            <SMCInput
              label="Password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
            />

            <div className="flex justify-end">
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword(!showPassword)}
                className="rounded-smc-sm px-1 py-1 text-xs font-medium text-smc-muted transition-colors hover:text-smc-gold"
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-smc-md border border-smc-danger/30 bg-smc-danger/10 px-4 py-3 text-sm text-smc-danger"
            >
              {error}
            </div>
          )}

          <SMCButton
            type="submit"
            size="lg"
            fullWidth
            loading={loading}
          >
            {loading ? "Signing in..." : "Sign in"}
          </SMCButton>
        </form>

        {/* BRAND FOOTER */}

        <footer className="mt-12 border-t border-smc-border pt-6 text-center">
          <p className="text-[10px] font-medium tracking-[0.15em] text-smc-muted">
            PERFORMANCE · STRENGTH · POWERLIFTING
          </p>

          <p className="mt-3 text-xs text-smc-muted-soft">
            Steve Moran Coaching
          </p>
        </footer>
      </div>
    </main>
  )
}