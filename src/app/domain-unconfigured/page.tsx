import { Suspense } from "react";
import Link from "next/link";
import { Globe, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function DomainUnconfiguredContent({
  searchParams,
}: {
  searchParams: Promise<{ host?: string }>;
}) {
  const { host } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="max-w-md w-full text-center">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Domain Not Configured</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            The domain{" "}
            <span className="font-mono font-semibold text-foreground">
              {host || "this hostname"}
            </span>{" "}
            is not linked to an active property yet.
          </p>
          <div className="rounded-xl bg-secondary/60 p-3.5 text-left text-xs space-y-1.5">
            <div className="font-semibold text-foreground flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" />
              Property Owners:
            </div>
            <p>
              Point your CNAME record to your deployment host and enter this
              domain under{" "}
              <strong>Dashboard → Settings → Custom Domain</strong>.
            </p>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Owner Console Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function DomainUnconfiguredPage({
  searchParams,
}: {
  searchParams: Promise<{ host?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background px-4">
          <div className="h-64 w-full max-w-md rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <DomainUnconfiguredContent searchParams={searchParams} />
    </Suspense>
  );
}
