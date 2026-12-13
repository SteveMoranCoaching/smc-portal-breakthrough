import type { HTMLAttributes } from "react"

type SMCCardProps = HTMLAttributes<HTMLDivElement> & {
  variant?: "default" | "raised" | "outlined"
  padding?: "none" | "sm" | "md" | "lg"
}

const variants = {
  default: "border-smc-border bg-smc-card",
  raised: "border-smc-border bg-smc-card-soft",
  outlined: "border-smc-gold/30 bg-transparent",
}

const paddings = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-6",
}

export default function SMCCard({
  variant = "default",
  padding = "md",
  className = "",
  children,
  ...props
}: SMCCardProps) {
  return (
    <div
      {...props}
      className={[
        "rounded-smc-lg border",
        variants[variant],
        paddings[padding],
        className,
      ].join(" ")}
    >
      {children}
    </div>
  )
}