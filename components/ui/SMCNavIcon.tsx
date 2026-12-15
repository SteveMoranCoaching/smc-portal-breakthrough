import type { ReactNode } from "react"

const icons = {
  home: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v12h14V9" />
      <path d="M9 21v-7h6v7" />
    </>
  ),

  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),

  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="M8 15h2m4 0h2" />
    </>
  ),

  workout: (
    <>
      <path d="M6 12h12" />
      <rect x="3" y="7" width="3" height="10" rx="1" />
      <rect x="18" y="7" width="3" height="10" rx="1" />
      <path d="M1 10v4m22-4v4" />
    </>
  ),

  history: (
    <>
      <path d="M3 12a9 9 0 1 1 3 6.7" />
      <path d="M3 4v8h8" />
      <path d="M12 7v5l3 2" />
    </>
  ),

  messages: (
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l2.5-4A8.5 8.5 0 1 1 21 11.5Z" />
  ),

  users: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v3" />
    </>
  ),

  review: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <rect x="9" y="2" width="6" height="4" rx="1" />
      <path d="m8 13 3 3 5-6" />
    </>
  ),

  trophy: (
    <>
      <path d="M8 3h8v7a4 4 0 0 1-8 0V3Z" />
      <path d="M8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4" />
      <path d="M12 14v5m-5 2h10" />
    </>
  ),

  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),

  play: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8 6 4-6 4Z" />
    </>
  ),

  media: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8" cy="8" r="2" />
      <path d="m3 17 5-5 4 4 4-6 5 7" />
    </>
  ),

  menu: (
    <path d="M4 6h16M4 12h16M4 18h16" />
  ),

  close: (
    <path d="m6 6 12 12M18 6 6 18" />
  ),

  chevron: (
    <path d="m9 18 6-6-6-6" />
  ),

  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3" />
    </>
  ),

  logout: (
    <>
      <path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5" />
      <path d="M9 12h12m-5-5 5 5-5 5" />
    </>
  ),

  live: (
    <>
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8" />
      <path d="M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" />
    </>
  ),

  standings: (
    <>
      <path d="M3 21h18" />
      <rect x="4" y="12" width="4" height="9" rx="1" />
      <rect x="10" y="4" width="4" height="17" rx="1" />
      <rect x="16" y="8" width="4" height="13" rx="1" />
    </>
  ),

  check: (
    <path d="m5 12 4 4L19 6" />
  ),
} satisfies Record<string, ReactNode>

export type SMCNavIconName = keyof typeof icons

type SMCNavIconProps = {
  name: SMCNavIconName
  size?: number
  className?: string
}

export default function SMCNavIcon({
  name,
  size = 22,
  className = "",
}: SMCNavIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      {icons[name]}
    </svg>
  )
}