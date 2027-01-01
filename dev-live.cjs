const { spawnSync } = require("node:child_process")

const expectedUrl =
  "https://kxnjumpwcnktpqtunndh.supabase.co"

if (process.env.NEXT_PUBLIC_SUPABASE_URL !== expectedUrl) {
  console.error("STOP: Incorrect production Supabase URL")
  process.exit(1)
}

if (
  !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.startsWith(
    "sb_publishable_"
  )
) {
  console.error("STOP: Production publishable key missing or invalid")
  process.exit(1)
}

console.log("")
console.log("WARNING: CONNECTED TO LIVE SMC DATA")
console.log("Local URL: http://localhost:3001")
console.log("")

const result = spawnSync(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3001",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      SUPABASE_SERVICE_ROLE_KEY: "",
      CRON_SECRET: "",
      VAPID_PRIVATE_KEY: "",
      VAPID_PUBLIC_KEY: "",
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: "",
    },
  }
)

if (result.error) {
  console.error(result.error.message)
}

process.exit(result.status ?? 1)