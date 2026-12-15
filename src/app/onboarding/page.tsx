import { Suspense } from "react";
import { io } from "next/cache";
import { requireUserContext } from "@/lib/auth";
import { getRootDomain } from "@/lib/tenant";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

async function OnboardingLoader() {
  await io();
  const ctx = await requireUserContext();
  const rootDomain = getRootDomain() || "staysync.in";

  return (
    <OnboardingWizard userEmail={ctx.email} rootDomain={rootDomain} />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl p-6 space-y-4">
          <div className="h-14 rounded-2xl bg-secondary animate-pulse" />
          <div className="h-80 rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <OnboardingLoader />
    </Suspense>
  );
}
