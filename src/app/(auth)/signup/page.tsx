import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AuthForm } from "@/components/auth/AuthForm";
import { isMockMode } from "@/lib/env";

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-6 py-12"
      >
        <AuthForm mode="signup" mockMode={isMockMode()} />
      </main>
      <SiteFooter />
    </div>
  );
}
