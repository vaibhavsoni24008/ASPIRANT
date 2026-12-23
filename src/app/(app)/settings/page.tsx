import { isAiEnabled } from "@/lib/env";
import { getCurrentUserProfile } from "@/lib/security/auth";
import { SettingsForm } from "@/components/settings/SettingsForm";

export default async function SettingsPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Manage your profile, 18+ AI eligibility, and account data.
        </p>
      </div>

      <SettingsForm
        initialProfile={profile}
        aiEnabledServer={isAiEnabled()}
      />
    </div>
  );
}
