
import NotificationSettings from
  "@/components/NotificationSettings"

export default function CoachSettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">

      <header className="
        rounded-2xl border border-smc-border
        bg-smc-panel p-5
      ">
        <p className="
          text-[10px] font-semibold uppercase
          tracking-[0.2em] text-smc-gold
        ">
          Account
        </p>

        <h1 className="
          mt-2 text-2xl font-semibold
          tracking-tight text-white
        ">
          Settings
        </h1>

        <p className="
          mt-2 text-sm leading-6
          text-smc-muted
        ">
          Manage your notification preferences
          and SMC experience.
        </p>
      </header>

      <NotificationSettings />

    </div>
  )
}
