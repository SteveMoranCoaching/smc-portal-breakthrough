"use client"

import { useState, type ReactNode } from "react"

import SMCLogo from "@/components/brand/SMCLogo"
import SMCButton from "@/components/ui/SMCButton"
import SMCInput from "@/components/ui/SMCInput"
import SMCCard from "@/components/ui/SMCCard"

const colours = [
  { name: "Signature Gold", value: "#C9A45C" },
  { name: "Pure Black", value: "#000000" },
  { name: "Pure White", value: "#FFFFFF" },
  { name: "Panel", value: "#050505" },
  { name: "Card", value: "#0A0A0A" },
  { name: "Raised", value: "#111111" },
  { name: "Border", value: "#242424" },
  { name: "Muted", value: "#A3A3A3" },
]

function Section({
  number,
  title,
  description,
  children,
}: {
  number: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="space-y-6 border-t border-smc-border pt-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.2em] text-smc-gold">
          {number}
        </p>

        <h2 className="text-2xl font-semibold tracking-tight">
          {title}
        </h2>

        <p className="text-sm leading-relaxed text-smc-muted">
          {description}
        </p>
      </div>

      {children}
    </section>
  )
}

export default function DesignSystemShowroom() {
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState("")
  const [weight, setWeight] = useState("257.5")
  const [votes, setVotes] = useState<
    ("white" | "red" | null)[]
  >([null, null, null])

  const allVotesSubmitted = votes.every(
    (vote) => vote !== null
  )

  const successful =
    votes.filter((vote) => vote === "white").length >= 2

  function submitVote(index: number) {
    setVotes((previous) =>
      previous.map((vote, i) =>
        i === index
          ? vote === null
            ? "white"
            : vote === "white"
              ? "red"
              : null
          : vote
      )
    )
  }

  return (
    <main className="smc-competition min-h-screen bg-black text-white">
      <div className="mx-auto max-w-6xl space-y-12 px-5 py-10 sm:px-8 sm:py-16">

        {/* HEADER */}

        <header className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <SMCLogo size={100} />

            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-smc-gold">
                SMC DEVELOPMENT
              </p>

              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                Design System
              </h1>

              <p className="mt-1 text-sm text-smc-muted">
                Coaching & Powerlifting
              </p>
            </div>
          </div>

          <span className="rounded-smc-sm border border-smc-border px-3 py-2 text-xs text-smc-muted">
            VERSION 0.1
          </span>
        </header>

        {/* BRANDING */}

        <Section
          number="01"
          title="Brand identity"
          description="One emblem. Consistent proportions. Shared across the entire SMC platform."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <SMCCard padding="lg">
              <div className="flex min-h-48 items-center justify-center">
                <SMCLogo size={240} />
              </div>

              <p className="text-center text-xs text-smc-muted">
                Signature Gold
              </p>
            </SMCCard>

            <SMCCard padding="lg">
              <div className="flex min-h-48 items-center justify-center">
                <SMCLogo variant="white" size={240} />
              </div>

              <p className="text-center text-xs text-smc-muted">
                Monochrome White
              </p>
            </SMCCard>
          </div>

          <SMCCard padding="lg">
            <div className="flex flex-wrap items-end justify-around gap-8">
              {[32, 48, 64, 96, 128].map((size) => (
                <div
                  key={size}
                  className="flex flex-col items-center gap-3"
                >
                  <SMCLogo size={size} />

                  <span className="text-xs text-smc-muted">
                    {size}px
                  </span>
                </div>
              ))}
            </div>
          </SMCCard>
        </Section>

        {/* COLOURS */}

        <Section
          number="02"
          title="Colour palette"
          description="Signature Gold provides emphasis. Black, white and neutral surfaces establish hierarchy."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {colours.map((colour) => (
              <SMCCard key={colour.name} padding="sm">
                <div
                  className="h-20 rounded-smc-sm border border-white/10"
                  style={{ backgroundColor: colour.value }}
                />

                <p className="mt-3 text-sm font-medium">
                  {colour.name}
                </p>

                <p className="mt-1 font-mono text-xs text-smc-muted">
                  {colour.value}
                </p>
              </SMCCard>
            ))}
          </div>
        </Section>

        {/* TYPOGRAPHY */}

        <Section
          number="03"
          title="Typography"
          description="Geist typography with clear hierarchy and stable numerical alignment."
        >
          <SMCCard padding="lg">
            <div className="space-y-6">
              <div>
                <p className="mb-2 text-xs text-smc-muted">
                  DISPLAY HEADING
                </p>

                <p className="text-4xl font-bold tracking-tight sm:text-5xl">
                  SMC POWERLIFTING
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-smc-muted">
                  PAGE HEADING
                </p>

                <p className="text-3xl font-semibold tracking-tight">
                  Competition Series 2027
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-smc-muted">
                  SECTION HEADING
                </p>

                <p className="text-xl font-semibold">
                  Current standings
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-smc-muted">
                  BODY TEXT
                </p>

                <p className="text-base leading-relaxed">
                  Follow every attempt, track your favourite
                  athletes and view live competition results.
                </p>
              </div>

              <div className="border-t border-smc-border pt-6">
                <p className="text-xs font-semibold tracking-[0.18em] text-smc-gold">
                  COMPETITION NUMERICS
                </p>

                <div className="mt-2 flex items-baseline gap-3">
                  <span className="smc-numeric text-6xl font-bold tracking-tight sm:text-8xl">
                    257.5
                  </span>

                  <span className="text-xl font-semibold text-smc-gold">
                    KG
                  </span>
                </div>

                <p className="mt-2 text-sm text-smc-muted">
                  Deadlift · Third attempt
                </p>
              </div>
            </div>
          </SMCCard>
        </Section>

        {/* BUTTONS */}

        <Section
          number="04"
          title="Buttons"
          description="Consistent actions, sizing and interaction states."
        >
          <SMCCard padding="lg">
            <div className="space-y-6">
              <div className="flex flex-wrap gap-3">
                <SMCButton>Primary action</SMCButton>

                <SMCButton variant="secondary">
                  Secondary action
                </SMCButton>

                <SMCButton variant="ghost">
                  Ghost action
                </SMCButton>

                <SMCButton variant="danger">
                  Delete
                </SMCButton>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <SMCButton size="sm">Small</SMCButton>
                <SMCButton size="md">Medium</SMCButton>
                <SMCButton size="lg">Large</SMCButton>
              </div>

              <div className="flex flex-wrap gap-3">
                <SMCButton disabled>Disabled</SMCButton>

                <SMCButton loading={loading}>
                  {loading ? "Processing..." : "Ready"}
                </SMCButton>

                <SMCButton
                  variant="secondary"
                  onClick={() => setLoading(!loading)}
                >
                  Toggle loading
                </SMCButton>
              </div>

              <SMCButton fullWidth size="lg">
                Full-width action
              </SMCButton>
            </div>
          </SMCCard>
        </Section>

        {/* INPUTS */}

        <Section
          number="05"
          title="Form elements"
          description="Accessible labels, clear validation and mobile-friendly input sizes."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <SMCCard padding="lg">
              <div className="space-y-5">
                <SMCInput
                  label="Email address"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  hint="Enter your registered email address."
                />

                <SMCInput
                  label="Password"
                  type="password"
                  placeholder="Enter password"
                />

                <SMCButton fullWidth size="lg">
                  Sign in
                </SMCButton>
              </div>
            </SMCCard>

            <SMCCard padding="lg">
              <div className="space-y-5">
                <SMCInput
                  label="Attempt weight (kg)"
                  inputMode="decimal"
                  value={weight}
                  onChange={(event) =>
                    setWeight(event.target.value)
                  }
                />

                <SMCInput
                  label="Validation example"
                  defaultValue="252.3"
                  error="Enter a valid attempt increment."
                />

                <SMCInput
                  label="Locked attempt"
                  defaultValue="250"
                  disabled
                />
              </div>
            </SMCCard>
          </div>
        </Section>

        {/* CARDS */}

        <Section
          number="06"
          title="Cards and metrics"
          description="Restrained surfaces with emphasis reserved for important information."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <SMCCard padding="lg">
              <p className="text-sm text-smc-muted">
                Competition total
              </p>

              <p className="smc-numeric mt-3 text-4xl font-bold">
                650.0
              </p>

              <p className="mt-1 text-xs text-smc-muted">
                KG
              </p>
            </SMCCard>

            <SMCCard variant="raised" padding="lg">
              <p className="text-sm text-smc-muted">
                DOTS score
              </p>

              <p className="smc-numeric mt-3 text-4xl font-bold">
                412.68
              </p>

              <p className="mt-1 text-xs text-smc-muted">
                POINTS
              </p>
            </SMCCard>

            <SMCCard variant="outlined" padding="lg">
              <p className="text-sm text-smc-gold">
                Personal best
              </p>

              <p className="smc-numeric mt-3 text-4xl font-bold text-smc-gold">
                260.0
              </p>

              <p className="mt-1 text-xs text-smc-gold">
                KG
              </p>
            </SMCCard>
          </div>
        </Section>

        {/* REFEREE LIGHTS */}

        <Section
          number="07"
          title="Referee lights"
          description="Visual prototype of simultaneous decision reveal."
        >
          <SMCCard padding="lg">
            <div className="flex flex-col items-center gap-6 py-4">
              <div className="flex items-center gap-5 sm:gap-8">
                {votes.map((vote, index) => (
                  <div
                    key={index}
                    className="flex flex-col items-center gap-3"
                  >
                    <div
                      aria-label={
                        allVotesSubmitted
                          ? vote === "white"
                            ? "Good lift"
                            : "No lift"
                          : "Awaiting decision"
                      }
                      className={[
                        "h-14 w-14 rounded-full border sm:h-20 sm:w-20",
                        "transition-colors duration-200",
                        !allVotesSubmitted
                          ? "border-smc-border bg-smc-card-soft"
                          : vote === "white"
                            ? "border-white bg-white"
                            : "border-red-500 bg-red-600",
                      ].join(" ")}
                    />

                    <span className="text-xs text-smc-muted">
                      REF {index + 1}
                    </span>
                  </div>
                ))}
              </div>

              <p
                aria-live="polite"
                className={[
                  "text-lg font-bold tracking-wider",
                  !allVotesSubmitted
                    ? "text-smc-muted"
                    : successful
                      ? "text-white"
                      : "text-smc-danger",
                ].join(" ")}
              >
                {!allVotesSubmitted
                  ? "AWAITING DECISION"
                  : successful
                    ? "GOOD LIFT"
                    : "NO LIFT"}
              </p>

              <div className="flex flex-wrap justify-center gap-2">
                {votes.map((vote, index) => (
                  <SMCButton
                    key={index}
                    size="sm"
                    variant="secondary"
                    onClick={() => submitVote(index)}
                  >
                    Ref {index + 1}: {vote ?? "Pending"}
                  </SMCButton>
                ))}
              </div>

              <SMCButton
                variant="ghost"
                onClick={() => setVotes([null, null, null])}
              >
                Reset lights
              </SMCButton>

              <p className="text-center text-xs text-smc-muted">
                Click each referee button to cycle between
                pending, white and red.
              </p>
            </div>
          </SMCCard>
        </Section>

        {/* COMPETITION TABLE */}

        <Section
          number="08"
          title="Competition standings"
          description="Compact numerical data with clear attempt and personal best indicators."
        >
          <SMCCard padding="none">
            <div className="overflow-x-auto">
              <table className="smc-numeric w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-smc-border bg-smc-card-soft text-xs uppercase tracking-wider text-smc-muted">
                  <tr>
                    <th className="px-4 py-4">Pos</th>
                    <th className="px-4 py-4">Lifter</th>
                    <th className="px-4 py-4 text-right">S</th>
                    <th className="px-4 py-4 text-right">B</th>
                    <th className="px-4 py-4 text-right">D</th>
                    <th className="px-4 py-4 text-right">
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {[
                    {
                      name: "Demo Athlete A",
                      squat: 260,
                      bench: 145,
                      deadlift: 257.5,
                      pb: true,
                    },
                    {
                      name: "Demo Athlete B",
                      squat: 250,
                      bench: 140,
                      deadlift: 255,
                      pb: false,
                    },
                    {
                      name: "Demo Athlete C",
                      squat: 240,
                      bench: 150,
                      deadlift: 250,
                      pb: false,
                    },
                  ].map((lifter, index) => (
                    <tr
                      key={lifter.name}
                      className="border-b border-smc-border last:border-b-0"
                    >
                      <td className="px-4 py-4 font-semibold text-smc-gold">
                        {index + 1}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 font-medium">
                        {lifter.name}

                        {lifter.pb && (
                          <span className="ml-2 rounded-smc-sm bg-smc-gold/10 px-2 py-1 text-[10px] font-bold text-smc-gold">
                            PB
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right">
                        {lifter.squat.toFixed(1)}
                      </td>

                      <td className="px-4 py-4 text-right">
                        {lifter.bench.toFixed(1)}
                      </td>

                      <td className="px-4 py-4 text-right">
                        {lifter.deadlift.toFixed(1)}
                      </td>

                      <td className="px-4 py-4 text-right font-bold">
                        {(
                          lifter.squat +
                          lifter.bench +
                          lifter.deadlift
                        ).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SMCCard>
        </Section>

        {/* FOOTER */}

        <footer className="flex flex-col items-center gap-4 border-t border-smc-border pt-10">
          <SMCLogo size={64} />

          <p className="text-center text-xs tracking-[0.15em] text-smc-muted">
            PERFORMANCE · STRENGTH · POWERLIFTING
          </p>

          <p className="text-xs text-smc-muted">
            Internal development environment
          </p>
        </footer>
      </div>
    </main>
  )
}