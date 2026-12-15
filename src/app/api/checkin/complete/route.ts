import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildCaretakerAlertMessage,
  dispatchNotification,
} from "@/lib/notifications";
import { calculateNights, normalizePhone, phoneMatches } from "@/lib/utils";
import type { Database, Json } from "@/types/database";

interface GuestSubmission {
  id?: string;
  full_name: string;
  guest_type: "ADULT" | "CHILD";
  age?: number | null;
  gender?: string | null;
  phone?: string | null;
  address?: string | null;
  nationality?: string | null;
  id_type?: string | null;
  id_number?: string | null;
  id_storage_path?: string | null;
  is_primary?: boolean;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      mode?: "ONLINE_CHECKIN" | "WALKIN_CHECKIN";
      propertyId?: string;
      bookingId?: string;
      phone?: string;
      roomIds?: string[];
      checkin?: string;
      checkout?: string;
      primaryGuestName?: string;
      primaryGuestPhone?: string;
      primaryGuestAddress?: string;
      caretakerNote?: string;
      paymentMethod?: "PAY_AT_PROPERTY" | "UPI_QR" | "CASH" | "CARD";
      upiTransactionRef?: string;
      guests?: GuestSubmission[];
    };

    if (!body.propertyId || !body.mode) {
      return NextResponse.json(
        { error: "Invalid check-in payload." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: property } = await admin
      .from("properties")
      .select("*")
      .eq("id", body.propertyId)
      .eq("is_active", true)
      .maybeSingle();

    if (!property) {
      return NextResponse.json(
        { error: "Property not found or inactive." },
        { status: 404 }
      );
    }

    if (body.mode === "ONLINE_CHECKIN") {
      if (!body.bookingId || !body.phone) {
        return NextResponse.json(
          { error: "Booking verification details are missing." },
          { status: 400 }
        );
      }

      const { data: booking } = await admin
        .from("bookings")
        .select("*, booking_rooms(room_id)")
        .eq("id", body.bookingId)
        .eq("property_id", property.id)
        .maybeSingle();

      if (!booking || !phoneMatches(booking.primary_guest_phone, body.phone)) {
        return NextResponse.json(
          { error: "Could not verify booking ownership." },
          { status: 403 }
        );
      }

      // Update existing guest ID docs or insert new co-travelers
      for (const guest of body.guests ?? []) {
        if (guest.id) {
          const patch: Database["public"]["Tables"]["booking_guests"]["Update"] =
            {};
          if (guest.id_type) patch.id_type = guest.id_type;
          if (guest.id_number) patch.id_number = guest.id_number;
          if (guest.id_storage_path) patch.id_storage_path = guest.id_storage_path;
          if (guest.address) patch.address = guest.address;
          if (Object.keys(patch).length > 0) {
            await admin
              .from("booking_guests")
              .update(patch)
              .eq("id", guest.id)
              .eq("booking_id", booking.id);
          }
        } else if (guest.full_name?.trim()) {
          await admin.from("booking_guests").insert({
            property_id: property.id,
            booking_id: booking.id,
            full_name: guest.full_name.trim(),
            guest_type: guest.guest_type || "ADULT",
            age: guest.age ?? null,
            gender: guest.gender ?? null,
            phone: guest.phone ?? null,
            address: guest.address ?? booking.primary_guest_address,
            nationality: guest.nationality || "Indian",
            id_type: guest.id_type ?? null,
            id_number: guest.id_number ?? null,
            id_storage_path: guest.id_storage_path ?? null,
            is_primary: false,
          });
        }
      }

      await admin
        .from("bookings")
        .update({
          status: "CHECKED_IN",
          actual_checkin_at: new Date().toISOString(),
        })
        .eq("id", booking.id);

      const roomIds = (booking.booking_rooms ?? []).map((r) => r.room_id);
      if (roomIds.length > 0) {
        await admin
          .from("rooms")
          .update({ status: "OCCUPIED" })
          .in("id", roomIds);
      }

      return NextResponse.json({
        ok: true,
        bookingCode: booking.booking_code,
        status: "CHECKED_IN",
      });
    }

    // WALKIN_CHECKIN (Path 2: creates OFFLINE booking, marks rooms OCCUPIED, flags caretaker verification)
    if (
      !body.roomIds?.length ||
      !body.checkin ||
      !body.checkout ||
      !body.primaryGuestName?.trim() ||
      !body.primaryGuestPhone?.trim()
    ) {
      return NextResponse.json(
        { error: "Please select room(s) and enter primary guest details." },
        { status: 400 }
      );
    }

    const { data: selectedRooms } = await admin
      .from("rooms")
      .select("id, name, base_price")
      .eq("property_id", property.id)
      .in("id", body.roomIds);

    if (!selectedRooms?.length) {
      return NextResponse.json(
        { error: "Selected room(s) not found." },
        { status: 400 }
      );
    }

    const nights = calculateNights(body.checkin, body.checkout);
    const nightlyTotal =
      property.booking_mode === "VILLA" && Number(property.villa_base_price) > 0
        ? Number(property.villa_base_price)
        : selectedRooms.reduce((sum, r) => sum + Number(r.base_price), 0);
    const totalAmount = Math.round(nightlyTotal * nights);

    const guestsPayload = (
      body.guests?.length
        ? body.guests
        : [
            {
              full_name: body.primaryGuestName.trim(),
              guest_type: "ADULT" as const,
              phone: normalizePhone(body.primaryGuestPhone),
              address: body.primaryGuestAddress || "",
              is_primary: true,
            },
          ]
    ).map((g, idx) => ({
      ...g,
      is_primary: idx === 0 ? true : Boolean(g.is_primary),
    }));

    const { data: created, error: createError } = await admin.rpc(
      "create_booking_atomic",
      {
        p_property_id: property.id,
        p_room_ids: body.roomIds,
        p_hold_token: "",
        p_booking_source: "OFFLINE",
        p_status: "CHECKED_IN",
        p_primary_guest_name: body.primaryGuestName.trim(),
        p_primary_guest_phone: normalizePhone(body.primaryGuestPhone),
        p_primary_guest_email: "",
        p_primary_guest_city: "",
        p_primary_guest_address: body.primaryGuestAddress?.trim() || "",
        p_num_adults: Math.max(
          1,
          guestsPayload.filter((g) => g.guest_type !== "CHILD").length
        ),
        p_num_children: guestsPayload.filter((g) => g.guest_type === "CHILD")
          .length,
        p_checkin: body.checkin,
        p_checkout: body.checkout,
        p_expected_arrival_time: "",
        p_caretaker_note: body.caretakerNote?.trim() || "",
        p_total_amount: totalAmount,
        p_deposit_amount: 0,
        p_balance_amount: totalAmount,
        p_payment_method: body.paymentMethod || "PAY_AT_PROPERTY",
        p_payment_status: body.upiTransactionRef
          ? "PENDING_VERIFICATION"
          : "PENDING_VERIFICATION",
        p_upi_transaction_ref: body.upiTransactionRef?.trim() || "",
        p_guests: guestsPayload as unknown as Json,
      }
    );

    if (createError || !created?.[0]) {
      return NextResponse.json(
        { error: createError?.message || "Walk-in check-in failed." },
        { status: 409 }
      );
    }

    const { booking_id: bookingId, booking_code: bookingCode } = created[0];
    const roomSummary = selectedRooms.map((r) => r.name).join(", ");

    if (property.whatsapp_number || property.phone) {
      await dispatchNotification({
        propertyId: property.id,
        bookingId,
        recipientRole: "CARETAKER",
        recipientPhone: (property.whatsapp_number || property.phone)!,
        eventType: "CARETAKER_WALKIN_VERIFY",
        messageBody: buildCaretakerAlertMessage({
          propertyName: property.name,
          bookingCode,
          guestName: body.primaryGuestName.trim(),
          roomSummary,
          source: "OFFLINE",
          caretakerNote: body.caretakerNote?.trim() || null,
          needsPhysicalVerification: true,
        }),
      });
    }

    return NextResponse.json({
      ok: true,
      bookingId,
      bookingCode,
      status: "CHECKED_IN",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Check-in failed" },
      { status: 500 }
    );
  }
}
