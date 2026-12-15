import { Suspense } from "react";
import { io } from "next/cache";
import { getTenantBranding } from "@/lib/tenant-server";
import { LoginClient } from "@/components/auth/login-client";

async function LoginLoader({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; next?: string; redirectTo?: string }>;
}) {
  await io();
  const [branding, sp] = await Promise.all([
    getTenantBranding(),
    searchParams,
  ]);
  const rawNext = sp.next || sp.redirectTo || "/dashboard";
  const nextPath = rawNext.startsWith("/") ? rawNext : "/dashboard";

  return (
    <LoginClient
      branding={branding}
      isResetMode={sp.reset === "1"}
      nextPath={nextPath}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; next?: string; redirectTo?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background px-4">
          <div className="h-96 w-full max-w-md rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <LoginLoader searchParams={searchParams} />
    </Suspense>
  );
}
