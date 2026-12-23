import { redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { OnboardingForm } from "@/components/auth/OnboardingForm";
import { getCurrentUserProfile } from "@/lib/security/auth";
import { isMockMode } from "@/lib/env";

export default async function OnboardingPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader displayName={profile.displayName} mockMode={isMockMode()} />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <OnboardingForm
          initialDisplayName={profile.displayName}
          mockMode={isMockMode()}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
