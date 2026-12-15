import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { requireUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  AdminClient,
  type AdminPropertySummary,
} from "@/components/admin/admin-client";

async function AdminLoader() {
  await io();
  const ctx = await requireUserContext();
  if (!ctx.isPlatformAdmin) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();
  const [{ data: properties }, { data: rooms }, { data: bookings }, { data: guests }] =
    await Promise.all([
      admin
        .from("properties")
        .select("*")
        .order("created_at", { ascending: false }),
      admin.from("rooms").select("id, property_id"),
      admin.from("bookings").select("id, property_id"),
      admin
        .from("booking_guests")
        .select("id, property_id, id_storage_path")
        .not("id_storage_path", "is", null),
    ]);

  const summaries: AdminPropertySummary[] = (properties ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    owner_email: p.owner_email,
    booking_mode: p.booking_mode,
    location_label: p.location_label,
    is_active: p.is_active,
    subscription_plan: p.subscription_plan,
    roomsCount: (rooms ?? []).filter((r) => r.property_id === p.id).length,
    bookingsCount: (bookings ?? []).filter((b) => b.property_id === p.id).length,
    storedIdsCount: (guests ?? []).filter((g) => g.property_id === p.id).length,
  }));

  return <AdminClient properties={summaries} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl p-6 space-y-4">
          <div className="h-16 rounded-2xl bg-secondary animate-pulse" />
          <div className="h-72 rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <AdminLoader />
    </Suspense>
  );
}
