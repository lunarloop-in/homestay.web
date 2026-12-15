import { Suspense } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { requireUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  DashboardClient,
  type DashboardBooking,
} from "@/components/dashboard/dashboard-client";

async function DashboardLoader({
  searchParams,
}: {
  searchParams: Promise<{ onboarded?: string }>;
}) {
  await io();
  const [headerStore, sp] = await Promise.all([headers(), searchParams]);
  const tenantSlug = headerStore.get("x-tenant-slug");
  const isWhiteLabel = Boolean(
    headerStore.get("x-custom-domain") ||
      headerStore.get("x-tenant-mode") === "subdomain"
  );

  const initialCtx = await requireUserContext();
  const matchedByHost = tenantSlug
    ? initialCtx.memberships.find((m) => m.property.slug === tenantSlug)
    : null;
  const ctx = matchedByHost
    ? { ...initialCtx, activeMembership: matchedByHost }
    : initialCtx;
  const active = ctx.activeMembership;
  const admin = createAdminClient();

  const baseDate = new Date();
  const todayStr = baseDate.toISOString().slice(0, 10);
  const calendarDays = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  if (!active) {
    return (
      <DashboardClient
        userEmail={ctx.email}
        isPlatformAdmin={ctx.isPlatformAdmin}
        memberships={[]}
        activeProperty={null}
        activeRole={null}
        rooms={[]}
        bookings={[]}
        blocks={[]}
        caretakers={[]}
        notifications={[]}
        todayStr={todayStr}
        calendarDays={calendarDays}
        isWhiteLabel={isWhiteLabel}
      />
    );
  }

  const propertyId = active.propertyId;
  const isOwner = ctx.isPlatformAdmin || active.role === "OWNER";

  const [
    { data: rooms },
    { data: rawBookings },
    { data: blocks },
    { data: caretakers },
    { data: notifications },
  ] = await Promise.all([
    admin
      .from("rooms")
      .select("*")
      .eq("property_id", propertyId)
      .order("sort_order", { ascending: true }),
    admin
      .from("bookings")
      .select(
        `
        *,
        booking_rooms(rooms(id, name, room_number)),
        booking_guests(*)
      `
      )
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("room_blocks")
      .select("*")
      .eq("property_id", propertyId)
      .order("start_date", { ascending: true }),
    isOwner
      ? admin
          .from("property_staff")
          .select("*")
          .eq("property_id", propertyId)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    isOwner
      ? admin
          .from("notification_logs")
          .select("*")
          .eq("property_id", propertyId)
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
  ]);

  // Strip financial columns for CARETAKER role per PRD §2.3
  const bookings: DashboardBooking[] = (rawBookings ?? []).map((b) => ({
    id: b.id,
    booking_code: b.booking_code,
    booking_source: b.booking_source === "OFFLINE" ? "OFFLINE" : "ONLINE",
    status: b.status,
    primary_guest_name: b.primary_guest_name,
    primary_guest_phone: b.primary_guest_phone,
    primary_guest_email: b.primary_guest_email,
    primary_guest_city: b.primary_guest_city,
    primary_guest_address: b.primary_guest_address,
    num_adults: b.num_adults,
    num_children: b.num_children,
    checkin_datetime: b.checkin_datetime,
    checkout_datetime: b.checkout_datetime,
    expected_arrival_time: b.expected_arrival_time,
    caretaker_note: b.caretaker_note,
    total_amount: isOwner ? Number(b.total_amount) : null,
    deposit_amount: isOwner ? Number(b.deposit_amount) : null,
    balance_amount: isOwner ? Number(b.balance_amount) : null,
    payment_method: b.payment_method,
    payment_status: b.payment_status,
    upi_transaction_ref: b.upi_transaction_ref,
    walkin_verified: b.walkin_verified,
    rooms: (b.booking_rooms ?? [])
      .map((br) => br.rooms)
      .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    guests: (b.booking_guests ?? []).map((g) => ({
      id: g.id,
      full_name: g.full_name,
      guest_type: g.guest_type,
      age: g.age,
      gender: g.gender,
      phone: g.phone,
      address: g.address,
      nationality: g.nationality,
      id_type: g.id_type,
      id_number: g.id_number,
      id_storage_path: g.id_storage_path,
      id_purged_at: g.id_purged_at,
      is_primary: g.is_primary,
    })),
  }));

  return (
    <DashboardClient
      userEmail={ctx.email}
      isPlatformAdmin={ctx.isPlatformAdmin}
      memberships={ctx.memberships.map((m) => ({
        propertyId: m.propertyId,
        role: m.role,
        propertyName: m.property.name,
        slug: m.property.slug,
      }))}
      activeProperty={active.property}
      activeRole={active.role}
      rooms={rooms ?? []}
      bookings={bookings}
      blocks={blocks ?? []}
      caretakers={caretakers ?? []}
      notifications={notifications ?? []}
      todayStr={todayStr}
      calendarDays={calendarDays}
      isWhiteLabel={isWhiteLabel}
      onboardedSlug={sp.onboarded ?? null}
    />
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ onboarded?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-6 space-y-4">
          <div className="h-14 rounded-2xl bg-secondary animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl bg-secondary animate-pulse"
              />
            ))}
          </div>
          <div className="h-96 rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <DashboardLoader searchParams={searchParams} />
    </Suspense>
  );
}
