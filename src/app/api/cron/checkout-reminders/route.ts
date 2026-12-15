import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserContext } from "@/lib/auth";
import {
  buildCheckoutReminderMessage,
  buildPostCheckoutMessage,
  dispatchNotification,
} from "@/lib/notifications";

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
  return runSweep(request);
}

export async function POST(request: Request) {
  return runSweep(request);
}

async function runSweep(request: Request) {
  if (!(await isAuthorizedCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();
  const in35Min = new Date(now.getTime() + 35 * 60 * 1000).toISOString();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

  // 1. 30-minute pre-checkout reminders
  const { data: dueCheckouts } = await admin
    .from("bookings")
    .select(
      "id, property_id, primary_guest_name, primary_guest_phone, checkout_datetime, properties(name)"
    )
    .eq("status", "CHECKED_IN")
    .eq("checkout_notified", false)
    .lte("checkout_datetime", in35Min);

  let reminderCount = 0;
  for (const b of dueCheckouts ?? []) {
    const prop = b.properties as unknown as { name: string } | null;
    await dispatchNotification({
      propertyId: b.property_id,
      bookingId: b.id,
      recipientRole: "GUEST",
      recipientPhone: b.primary_guest_phone,
      eventType: "CHECKOUT_REMINDER_30M",
      messageBody: buildCheckoutReminderMessage({
        guestName: b.primary_guest_name,
        propertyName: prop?.name || "your homestay",
        checkoutDatetime: b.checkout_datetime,
      }),
    });
    await admin
      .from("bookings")
      .update({ checkout_notified: true })
      .eq("id", b.id);
    reminderCount++;
  }

  // 2. Post-checkout thank you + Google Review link (1 hour after checkout)
  const { data: dueThanks } = await admin
    .from("bookings")
    .select(
      "id, property_id, primary_guest_name, primary_guest_phone, properties(name, google_review_url)"
    )
    .eq("status", "CHECKED_OUT")
    .eq("post_checkout_thanked", false)
    .lte("actual_checkout_at", oneHourAgo);

  let thankYouCount = 0;
  for (const b of dueThanks ?? []) {
    const prop = b.properties as unknown as {
      name: string;
      google_review_url: string | null;
    } | null;
    await dispatchNotification({
      propertyId: b.property_id,
      bookingId: b.id,
      recipientRole: "GUEST",
      recipientPhone: b.primary_guest_phone,
      eventType: "POST_CHECKOUT_THANKYOU",
      messageBody: buildPostCheckoutMessage({
        guestName: b.primary_guest_name,
        propertyName: prop?.name || "our property",
        reviewUrl: prop?.google_review_url,
      }),
    });
    await admin
      .from("bookings")
      .update({ post_checkout_thanked: true })
      .eq("id", b.id);
    thankYouCount++;
  }

  return NextResponse.json({
    ok: true,
    reminderCount,
    thankYouCount,
  });
}
