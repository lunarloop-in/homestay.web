import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserContext } from "@/lib/auth";

async function isAuthorizedCronOrAdmin(request: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const ctx = await getUserContext();
  return Boolean(ctx?.isPlatformAdmin);
}

export async function GET(request: Request) {
  return handlePurge(request);
}

export async function POST(request: Request) {
  return handlePurge(request);
}

async function handlePurge(request: Request) {
  if (!(await isAuthorizedCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: candidates, error } = await admin
    .from("booking_guests")
    .select(
      "id, id_storage_path, bookings!inner(status, checkout_datetime, actual_checkout_at), properties!inner(id_retention_days)"
    )
    .not("id_storage_path", "is", null)
    .eq("bookings.status", "CHECKED_OUT");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const now = Date.now();
  const expired = (candidates ?? []).filter((row) => {
    const booking = row.bookings as unknown as {
      checkout_datetime: string;
      actual_checkout_at: string | null;
    };
    const prop = row.properties as unknown as { id_retention_days: number };
    const checkoutRef = new Date(
      booking.actual_checkout_at || booking.checkout_datetime
    ).getTime();
    const retentionMs = (prop.id_retention_days || 30) * 24 * 60 * 60 * 1000;
    return now > checkoutRef + retentionMs;
  });

  const paths = expired
    .map((e) => e.id_storage_path)
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    await admin.storage.from("guest-ids").remove(paths);
    await admin
      .from("booking_guests")
      .update({
        id_storage_path: null,
        id_purged_at: new Date().toISOString(),
      })
      .in(
        "id",
        expired.map((e) => e.id)
      );
  }

  return NextResponse.json({
    ok: true,
    checked: candidates?.length ?? 0,
    purgedCount: paths.length,
  });
}
