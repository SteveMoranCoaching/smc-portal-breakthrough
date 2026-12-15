"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import SMCLogo from "@/components/brand/SMCLogo"
import SMCNavIcon, {
  type SMCNavIconName,
} from "@/components/ui/SMCNavIcon"

export type CoachNavItem = {
  label: string
  href: string
  icon: SMCNavIconName | "smc"
  badge?: number
  mutedBadge?: boolean
}

export default function SMCCoachNavItem({
  item,
  onClick,
  compact = false,
}: {
  item: CoachNavItem
  onClick?: () => void
  compact?: boolean
}) {
  const pathname = usePathname()

  const active =
    pathname === item.href ||
    (item.href !== "/coach" &&
      pathname.startsWith(`${item.href}/`))

  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`group relative flex items-center rounded-smc-md border font-medium transition-colors duration-200 ${
        compact
          ? "min-h-10 gap-2.5 px-2.5 py-1.5 text-[13px]"
          : "min-h-12 gap-3 px-3 py-2.5 text-sm"
      } ${
        active
          ? "border-smc-gold/20 bg-smc-gold/10 text-smc-gold"
          : "border-transparent text-smc-muted hover:bg-smc-card-soft hover:text-white"
      }`}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-smc-gold"
        />
      )}

      <span
        className={`flex shrink-0 items-center justify-center ${
          compact ? "h-6 w-6" : "h-7 w-7"
        }`}
      >
        {item.icon === "smc" ? (
          <SMCLogo
            size={compact ? 24 : 28}
            decorative
          />
        ) : (
          <SMCNavIcon
            name={item.icon}
            size={compact ? 18 : 20}
          />
        )}
      </span>

      <span className="min-w-0 flex-1">
        {item.label}
      </span>

      {typeof item.badge === "number" && (
        <span
          className={`smc-numeric ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            item.mutedBadge || item.badge === 0
              ? "border-smc-border bg-smc-card-soft text-smc-muted"
              : "border-smc-gold/20 bg-smc-gold/15 text-smc-gold"
          }`}
        >
          {item.badge}
        </span>
      )}
    </Link>
  )
}