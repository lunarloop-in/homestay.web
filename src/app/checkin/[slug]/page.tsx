import { Suspense } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { CheckinPortalClient } from "@/components/checkin/checkin-portal-client";

async function CheckinContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await io();
  const { slug } = await params;
  const admin = createAdminClient();
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const initialDates = {
    today: now.toISOString().slice(0, 10),
    tomorrow: tomorrow.toISOString().slice(0, 10),
  };
  const initialScopeKey = crypto.randomUUID();

  const headerStore = await headers();
  const isWhiteLabel = Boolean(
    headerStore.get("x-custom-domain") ||
      headerStore.get("x-tenant-mode") === "subdomain"
  );

  const { data: property } = await admin
    .from("properties")
    .select(
      "id, name, slug, location_label, booking_mode, default_checkout_time, is_active, logo_url, primary_color, support_email"
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!property) {
    notFound();
  }

  const { data: rooms } = await admin
    .from("rooms")
    .select("id, name, room_number, base_price, max_guests")
    .eq("property_id", property.id)
    .order("sort_order", { ascending: true });

  return (
    <CheckinPortalClient
      property={{
        id: property.id,
        name: property.name,
        slug: property.slug,
        location_label: property.location_label,
        booking_mode: property.booking_mode === "VILLA" ? "VILLA" : "ROOM",
        default_checkout_time: property.default_checkout_time,
        logo_url: property.logo_url,
        primary_color: property.primary_color,
        support_email: property.support_email,
        isWhiteLabel,
      }}
      rooms={(rooms ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        room_number: r.room_number,
        base_price: Number(r.base_price),
        max_guests: r.max_guests,
      }))}
      initialDates={initialDates}
      initialScopeKey={initialScopeKey}
    />
  );
}

export default function CheckinPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl p-6 space-y-4">
          <div className="h-24 rounded-2xl bg-secondary animate-pulse" />
          <div className="h-72 rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <CheckinContent params={params} />
    </Suspense>
  );
}
