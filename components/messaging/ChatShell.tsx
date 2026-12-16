
"use client"

import Link from "next/link"
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react"

type ChatShellProps = {
  name: string
  subtitle?: string
  backHref: string
  avatarUrl?: string | null
  headerActions?: ReactNode
  children: ReactNode
  composer: ReactNode
}

export default function ChatShell({
  name,
  subtitle,
  backHref,
  avatarUrl,
  headerActions,
  children,
  composer,
}: ChatShellProps) {
  const shellRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("")

  useEffect(() => {
    const viewport = window.visualViewport
    let frame = 0

    function updateViewport() {
      cancelAnimationFrame(frame)

      frame = requestAnimationFrame(() => {
        const shell = shellRef.current

        if (!shell) return

        shell.style.setProperty(
          "--chat-height",
          `${viewport?.height ?? window.innerHeight}px`
        )

        shell.style.setProperty(
          "--chat-top",
          `${viewport?.offsetTop ?? 0}px`
        )
      })
    }

    updateViewport()

    viewport?.addEventListener("resize", updateViewport)
    viewport?.addEventListener("scroll", updateViewport)
    window.addEventListener("resize", updateViewport)

    return () => {
      cancelAnimationFrame(frame)

      viewport?.removeEventListener(
        "resize",
        updateViewport
      )

      viewport?.removeEventListener(
        "scroll",
        updateViewport
      )

      window.removeEventListener(
        "resize",
        updateViewport
      )
    }
  }, [])

  return (
    <div
      ref={shellRef}
      className="
        fixed inset-x-0 z-[100] flex min-h-0
        flex-col overflow-hidden bg-black text-white
        top-[var(--chat-top,0px)]
        h-[var(--chat-height,100dvh)]
        lg:relative lg:inset-auto lg:z-auto
        lg:h-[calc(100dvh-3rem)]
        lg:rounded-2xl lg:border
        lg:border-white/[0.08]
      "
    >
      <header
        className="
          relative z-20 shrink-0
          border-b border-white/[0.08]
          bg-[#090909]
          pt-[env(safe-area-inset-top)]
          lg:pt-0
        "
      >
        <div className="flex min-h-[64px] items-center gap-3 px-3">
          <Link
            href={backHref}
            aria-label="Back"
            className="
              flex h-11 w-9 shrink-0 items-center
              justify-center text-smc-gold
            "
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </Link>

          <div
            className="
              flex h-10 w-10 shrink-0 items-center
              justify-center overflow-hidden
              rounded-full border
              border-smc-gold/20 bg-smc-gold/10
              text-sm font-bold text-smc-gold
            "
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold">
              {name}
            </h1>

            {subtitle && (
              <p className="truncate text-xs text-white/40">
                {subtitle}
              </p>
            )}
          </div>

          {headerActions && (
            <button
              type="button"
              aria-label="Conversation options"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
              className="
                flex h-11 w-11 shrink-0
                items-center justify-center
                text-smc-gold
              "
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <circle cx="12" cy="5" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="12" cy="19" r="1.8" />
              </svg>
            </button>
          )}
        </div>

        {menuOpen && headerActions && (
          <>
            <button
              type="button"
              aria-label="Close conversation options"
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-20 cursor-default"
            />

            <div
              className="
                absolute right-3 top-full z-30
                mt-2 w-[280px] max-w-[90vw]
                rounded-xl border border-white/10
                bg-[#111111] p-3 shadow-2xl
              "
            >
              {headerActions}
            </div>
          </>
        )}
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {children}
      </div>

      <footer
        className="
          shrink-0 border-t border-white/[0.08]
          bg-[#090909]
          pb-[env(safe-area-inset-bottom)]
        "
      >
        {composer}
      </footer>
    </div>
  )
}
