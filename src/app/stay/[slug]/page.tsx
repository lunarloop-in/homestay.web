import { Suspense } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  StayBookingClient,
  type PublicPropertyData,
  type PublicRoomData,
} from "@/components/stay/stay-booking-client";

async function StayContent({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  const admin = createAdminClient();

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const dayAfter = new Date(today);
  dayAfter.setDate(today.getDate() + 3);
  const initialDates = {
    minDate: today.toISOString().slice(0, 10),
    checkinDate: tomorrow.toISOString().slice(0, 10),
    checkoutDate: dayAfter.toISOString().slice(0, 10),
  };
  const initialHoldToken = crypto.randomUUID();

  const headerStore = await headers();
  const isWhiteLabel = Boolean(
    headerStore.get("x-custom-domain") ||
      headerStore.get("x-tenant-mode") === "subdomain"
  );

  const { data: property } = await admin
    .from("properties")
    .select(
      "id, name, slug, tagline, description, location_label, address, phone, whatsapp_number, google_maps_url, booking_mode, villa_base_price, villa_max_guests, amenities, photos, default_checkin_time, default_checkout_time, deposit_percent, payment_mode, upi_id, upi_payee_name, require_id_online, is_active, logo_url, primary_color, support_email, custom_domain"
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!property) {
    notFound();
  }

  const { data: rooms } = await admin
    .from("rooms")
    .select(
      "id, name, room_number, bed_type, view_type, description, base_price, max_guests, amenities, photos, status"
    )
    .eq("property_id", property.id)
    .order("sort_order", { ascending: true });

  const normalizedProperty: PublicPropertyData = {
    id: property.id,
    name: property.name,
    slug: property.slug,
    tagline: property.tagline,
    description: property.description,
    location_label: property.location_label,
    address: property.address,
    phone: property.phone,
    whatsapp_number: property.whatsapp_number,
    google_maps_url: property.google_maps_url,
    booking_mode: property.booking_mode === "VILLA" ? "VILLA" : "ROOM",
    villa_base_price: Number(property.villa_base_price),
    villa_max_guests: property.villa_max_guests,
    amenities: Array.isArray(property.amenities)
      ? (property.amenities as string[])
      : [],
    photos: Array.isArray(property.photos) ? (property.photos as string[]) : [],
    default_checkin_time: property.default_checkin_time,
    default_checkout_time: property.default_checkout_time,
    deposit_percent: property.deposit_percent,
    payment_mode:
      property.payment_mode === "BOTH" || property.payment_mode === "RAZORPAY"
        ? property.payment_mode
        : "UPI_QR",
    upi_id: property.upi_id,
    upi_payee_name: property.upi_payee_name,
    require_id_online: property.require_id_online,
    logo_url: property.logo_url,
    primary_color: property.primary_color,
    support_email: property.support_email,
    custom_domain: property.custom_domain,
    isWhiteLabel,
  };

  const normalizedRooms: PublicRoomData[] = (rooms ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    room_number: r.room_number,
    bed_type: r.bed_type,
    view_type: r.view_type,
    description: r.description,
    base_price: Number(r.base_price),
    max_guests: r.max_guests,
    amenities: Array.isArray(r.amenities) ? (r.amenities as string[]) : [],
    photos: Array.isArray(r.photos) ? (r.photos as string[]) : [],
    status: r.status,
  }));

  return (
    <StayBookingClient
      property={normalizedProperty}
      rooms={normalizedRooms}
      initialDates={initialDates}
      initialHoldToken={initialHoldToken}
    />
  );
}

export default function StayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl p-6 space-y-4">
          <div className="h-72 rounded-2xl bg-secondary animate-pulse" />
          <div className="h-40 rounded-2xl bg-secondary animate-pulse" />
        </div>
      }
    >
      <StayContent params={params} />
    </Suspense>
  );
}
