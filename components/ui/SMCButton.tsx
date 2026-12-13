import type { ButtonHTMLAttributes } from "react"

type SMCButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: "sm" | "md" | "lg"
  loading?: boolean
  fullWidth?: boolean
}

const variants = {
  primary:
    "bg-smc-gold text-black hover:bg-smc-gold-soft active:bg-smc-gold-dark",
  secondary:
    "border border-smc-border bg-smc-card text-white hover:border-smc-gold/50",
  ghost:
    "bg-transparent text-smc-muted hover:bg-white/5 hover:text-white",
  danger:
    "border border-smc-danger/30 bg-smc-danger/10 text-smc-danger hover:bg-smc-danger/20",
}

const sizes = {
  sm: "min-h-9 px-3 text-xs",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-6 text-sm",
}

export default function SMCButton({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}: SMCButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={[
        "inline-flex items-center justify-center gap-2",
        "rounded-smc-md font-semibold",
        "transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-40",
        variants[variant],
        sizes[size],
        fullWidth ? "w-full" : "",
        className,
      ].join(" ")}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
        />
      )}

      {children}
    </button>
  )
}