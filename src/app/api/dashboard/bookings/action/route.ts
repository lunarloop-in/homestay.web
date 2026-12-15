import { NextResponse } from "next/server";
import { getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildBookingReceivedMessage,
  buildPostCheckoutMessage,
  dispatchNotification,
} from "@/lib/notifications";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      bookingId?: string;
      action?:
        | "verify_deposit"
        | "mark_fully_paid"
        | "verify_walkin"
        | "checkin"
        | "checkout"
        | "cancel"
        | "extend_stay"
        | "delete_booking";
      newCheckoutDatetime?: string;
    };

    if (!body.propertyId || !body.bookingId || !body.action) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const ctx = await getUserContext(body.propertyId);
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = ctx.memberships.find(
      (m) => m.propertyId === body.propertyId
    );
    if (!membership && !ctx.isPlatformAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const isOwnerOrAdmin =
      ctx.isPlatformAdmin || membership?.role === "OWNER";

    if (
      (body.action === "delete_booking" || body.action === "cancel") &&
      !isOwnerOrAdmin
    ) {
      return NextResponse.json(
        { error: "Only Property Owners can cancel or delete booking records." },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const { data: booking } = await admin
      .from("bookings")
      .select("*, booking_rooms(room_id, rooms(name))")
      .eq("id", body.bookingId)
      .eq("property_id", body.propertyId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const property = membership?.property;
    const roomIds = (booking.booking_rooms ?? []).map((br) => br.room_id);
    const roomSummary = (booking.booking_rooms ?? [])
      .map((br) => br.rooms?.name)
      .filter(Boolean)
      .join(", ");

    if (body.action === "verify_deposit") {
      await admin
        .from("bookings")
        .update({
          status:
            booking.status === "PENDING_VERIFICATION"
              ? "CONFIRMED"
              : booking.status,
          payment_status: "DEPOSIT_PAID",
          deposit_verified_at: new Date().toISOString(),
          deposit_verified_by: ctx.userId,
        })
        .eq("id", booking.id);

      if (property) {
        await dispatchNotification({
          propertyId: property.id,
          bookingId: booking.id,
          recipientRole: "GUEST",
          recipientPhone: booking.primary_guest_phone,
          eventType: "DEPOSIT_VERIFIED",
          messageBody: buildBookingReceivedMessage({
            guestName: booking.primary_guest_name,
            bookingCode: booking.booking_code,
            propertyName: property.name,
            roomSummary,
            depositAmount: Number(booking.deposit_amount),
            balanceAmount: Number(booking.balance_amount),
            mapsUrl: property.google_maps_url,
            caretakerPhone: property.whatsapp_number || property.phone,
            isVerified: true,
          }),
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "mark_fully_paid") {
      await admin
        .from("bookings")
        .update({
          payment_status: "FULLY_PAID",
          deposit_verified_at:
            booking.deposit_verified_at || new Date().toISOString(),
          deposit_verified_by: booking.deposit_verified_by || ctx.userId,
        })
        .eq("id", booking.id);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "verify_walkin") {
      await admin
        .from("bookings")
        .update({
          walkin_verified: true,
          walkin_verified_at: new Date().toISOString(),
        })
        .eq("id", booking.id);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "checkin") {
      await admin
        .from("bookings")
        .update({
          status: "CHECKED_IN",
          actual_checkin_at: new Date().toISOString(),
        })
        .eq("id", booking.id);
      if (roomIds.length > 0) {
        await admin
          .from("rooms")
          .update({ status: "OCCUPIED" })
          .in("id", roomIds);
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "checkout") {
      await admin
        .from("bookings")
        .update({
          status: "CHECKED_OUT",
          actual_checkout_at: new Date().toISOString(),
        })
        .eq("id", booking.id);
      if (roomIds.length > 0) {
        await admin
          .from("rooms")
          .update({ status: "CLEANING" })
          .in("id", roomIds);
      }
      if (property) {
        await dispatchNotification({
          propertyId: property.id,
          bookingId: booking.id,
          recipientRole: "GUEST",
          recipientPhone: booking.primary_guest_phone,
          eventType: "POST_CHECKOUT_THANKYOU",
          messageBody: buildPostCheckoutMessage({
            guestName: booking.primary_guest_name,
            propertyName: property.name,
            reviewUrl: property.google_review_url,
          }),
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "cancel") {
      await admin
        .from("bookings")
        .update({ status: "CANCELLED" })
        .eq("id", booking.id);
      if (roomIds.length > 0 && booking.status === "CHECKED_IN") {
        await admin
          .from("rooms")
          .update({ status: "AVAILABLE" })
          .in("id", roomIds);
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "extend_stay") {
      if (!body.newCheckoutDatetime) {
        return NextResponse.json(
          { error: "newCheckoutDatetime is required" },
          { status: 400 }
        );
      }
      const { error } = await admin.rpc("extend_booking_checkout", {
        p_booking_id: booking.id,
        p_new_checkout: body.newCheckoutDatetime,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete_booking") {
      await admin.from("bookings").delete().eq("id", booking.id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 500 }
    );
  }
}
