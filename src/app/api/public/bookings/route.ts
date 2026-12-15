import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildBookingReceivedMessage,
  buildCaretakerAlertMessage,
  dispatchNotification,
} from "@/lib/notifications";
import { razorpayAdapter } from "@/lib/payments";
import {
  calculateDepositSplit,
  calculateNights,
  normalizePhone,
} from "@/lib/utils";
import type { Json } from "@/types/database";

interface GuestInput {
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
      propertyId?: string;
      roomIds?: string[];
      holdToken?: string;
      checkin?: string;
      checkout?: string;
      expectedArrivalTime?: string;
      primaryGuestName?: string;
      primaryGuestPhone?: string;
      primaryGuestEmail?: string;
      primaryGuestCity?: string;
      primaryGuestAddress?: string;
      caretakerNote?: string;
      paymentMethod?: "UPI_QR" | "RAZORPAY";
      upiTransactionRef?: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
      guests?: GuestInput[];
    };

    if (
      !body.propertyId ||
      !body.roomIds?.length ||
      !body.checkin ||
      !body.checkout ||
      !body.primaryGuestName?.trim() ||
      !body.primaryGuestPhone?.trim()
    ) {
      return NextResponse.json(
        { error: "Please fill all required booking and guest fields." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: property, error: propError } = await admin
      .from("properties")
      .select("*")
      .eq("id", body.propertyId)
      .eq("is_active", true)
      .maybeSingle();

    if (propError || !property) {
      return NextResponse.json(
        { error: "Property not found or inactive." },
        { status: 404 }
      );
    }

    const { data: selectedRooms } = await admin
      .from("rooms")
      .select("id, name, base_price")
      .eq("property_id", property.id)
      .in("id", body.roomIds);

    if (!selectedRooms || selectedRooms.length !== body.roomIds.length) {
      return NextResponse.json(
        { error: "Invalid room selection." },
        { status: 400 }
      );
    }

    const nights = calculateNights(body.checkin, body.checkout);
    if (nights <= 0) {
      return NextResponse.json(
        { error: "Check-out must be after check-in." },
        { status: 400 }
      );
    }

    const nightlyTotal =
      property.booking_mode === "VILLA" && Number(property.villa_base_price) > 0
        ? Number(property.villa_base_price)
        : selectedRooms.reduce((sum, r) => sum + Number(r.base_price), 0);

    const { totalAmount, depositAmount, balanceAmount } = calculateDepositSplit(
      nightlyTotal * nights,
      property.deposit_percent || 20
    );

    const paymentMethod = body.paymentMethod === "RAZORPAY" ? "RAZORPAY" : "UPI_QR";
    let bookingStatus: "PENDING_VERIFICATION" | "CONFIRMED" =
      "PENDING_VERIFICATION";
    let paymentStatus: "PENDING_VERIFICATION" | "DEPOSIT_PAID" =
      "PENDING_VERIFICATION";

    if (paymentMethod === "UPI_QR") {
      if (!body.upiTransactionRef || body.upiTransactionRef.trim().length < 6) {
        return NextResponse.json(
          {
            error:
              "Please pay the 20% advance deposit via UPI QR and enter the UPI Transaction / UTR Reference (min 6 characters).",
          },
          { status: 400 }
        );
      }
    } else {
      const verified =
        body.razorpayOrderId &&
        body.razorpayPaymentId &&
        body.razorpaySignature &&
        razorpayAdapter.verifySignature({
          orderId: body.razorpayOrderId,
          paymentId: body.razorpayPaymentId,
          signature: body.razorpaySignature,
        });

      if (!verified) {
        return NextResponse.json(
          { error: "Razorpay signature verification failed." },
          { status: 400 }
        );
      }
      bookingStatus = "CONFIRMED";
      paymentStatus = "DEPOSIT_PAID";
    }

    const guestsPayload = (
      body.guests?.length
        ? body.guests
        : [
            {
              full_name: body.primaryGuestName.trim(),
              guest_type: "ADULT" as const,
              phone: normalizePhone(body.primaryGuestPhone),
              address: body.primaryGuestAddress || body.primaryGuestCity || "",
              is_primary: true,
            },
          ]
    ).map((g, idx) => ({
      ...g,
      is_primary: idx === 0 ? true : Boolean(g.is_primary),
    }));

    const numAdults = Math.max(
      1,
      guestsPayload.filter((g) => g.guest_type !== "CHILD").length
    );
    const numChildren = guestsPayload.filter(
      (g) => g.guest_type === "CHILD"
    ).length;

    const { data: created, error: createError } = await admin.rpc(
      "create_booking_atomic",
      {
        p_property_id: property.id,
        p_room_ids: body.roomIds,
        p_hold_token: body.holdToken || "",
        p_booking_source: "ONLINE",
        p_status: bookingStatus,
        p_primary_guest_name: body.primaryGuestName.trim(),
        p_primary_guest_phone: normalizePhone(body.primaryGuestPhone),
        p_primary_guest_email: body.primaryGuestEmail?.trim() || "",
        p_primary_guest_city: body.primaryGuestCity?.trim() || "",
        p_primary_guest_address: body.primaryGuestAddress?.trim() || "",
        p_num_adults: numAdults,
        p_num_children: numChildren,
        p_checkin: body.checkin,
        p_checkout: body.checkout,
        p_expected_arrival_time: body.expectedArrivalTime || "",
        p_caretaker_note: body.caretakerNote?.trim() || "",
        p_total_amount: totalAmount,
        p_deposit_amount: depositAmount,
        p_balance_amount: balanceAmount,
        p_payment_method: paymentMethod,
        p_payment_status: paymentStatus,
        p_upi_transaction_ref: body.upiTransactionRef?.trim() || "",
        p_guests: guestsPayload as unknown as Json,
      }
    );

    if (createError || !created?.[0]) {
      return NextResponse.json(
        { error: createError?.message || "Could not complete reservation." },
        { status: 409 }
      );
    }

    const { booking_id: bookingId, booking_code: bookingCode } = created[0];
    const roomSummary = selectedRooms.map((r) => r.name).join(", ");
    const guestPhone = normalizePhone(body.primaryGuestPhone);

    // Notify guest & caretaker (logged to notification_logs outbox)
    await Promise.all([
      dispatchNotification({
        propertyId: property.id,
        bookingId,
        recipientRole: "GUEST",
        recipientPhone: guestPhone,
        eventType: "BOOKING_CONFIRMED",
        messageBody: buildBookingReceivedMessage({
          guestName: body.primaryGuestName.trim(),
          bookingCode,
          propertyName: property.name,
          roomSummary,
          depositAmount,
          balanceAmount,
          mapsUrl: property.google_maps_url,
          caretakerPhone: property.whatsapp_number || property.phone,
          isVerified: bookingStatus === "CONFIRMED",
        }),
      }),
      ...(property.whatsapp_number || property.phone
        ? [
            dispatchNotification({
              propertyId: property.id,
              bookingId,
              recipientRole: "CARETAKER",
              recipientPhone: (property.whatsapp_number || property.phone)!,
              eventType: "CARETAKER_NEW_BOOKING",
              messageBody: buildCaretakerAlertMessage({
                propertyName: property.name,
                bookingCode,
                guestName: body.primaryGuestName.trim(),
                roomSummary,
                source: "ONLINE",
                caretakerNote: body.caretakerNote?.trim() || null,
              }),
            }),
          ]
        : []),
    ]);

    return NextResponse.json({
      bookingId,
      bookingCode,
      status: bookingStatus,
      paymentStatus,
      totalAmount,
      depositAmount,
      balanceAmount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Booking failed" },
      { status: 500 }
    );
  }
}
