type SMCLogoProps = {
  variant?: "gold" | "white"
  size?: number
  className?: string
  decorative?: boolean
}

export default function SMCLogo({
  variant = "gold",
  size = 120,
  className = "",
  decorative = false,
}: SMCLogoProps) {
  const src =
    variant === "white"
      ? "/brand/smc-emblem-white.svg"
      : "/brand/smc-emblem.svg"

  return (
    <img
      src={src}
      alt={decorative ? "" : "SMC"}
      aria-hidden={decorative || undefined}
      draggable={false}
      style={{
        width: size,
        maxWidth: "100%",
        height: "auto",
      }}
      className={`block shrink-0 select-none object-contain ${className}`}
    />
  )
}