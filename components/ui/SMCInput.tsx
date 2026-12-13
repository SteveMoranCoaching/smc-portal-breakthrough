"use client"

import { useId, type InputHTMLAttributes } from "react"

type SMCInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
  hint?: string
}

export default function SMCInput({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: SMCInputProps) {
  const generatedId = useId()
  const inputId = id || generatedId
  const descriptionId = `${inputId}-description`

  return (
    <div className="w-full space-y-2">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-white"
      >
        {label}
      </label>

      <input
        {...props}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error || hint ? descriptionId : undefined
        }
        className={[
          "min-h-12 w-full rounded-smc-md border",
          "bg-smc-card px-4 py-3 text-base text-white",
          "placeholder:text-smc-muted-soft",
          "transition-colors duration-150",
          "focus:border-smc-gold",
          "disabled:cursor-not-allowed disabled:opacity-40",
          error ? "border-smc-danger" : "border-smc-border",
          className,
        ].join(" ")}
      />

      {(error || hint) && (
        <p
          id={descriptionId}
          role={error ? "alert" : undefined}
          className={`text-xs ${
            error ? "text-smc-danger" : "text-smc-muted"
          }`}
        >
          {error || hint}
        </p>
      )}
    </div>
  )
}