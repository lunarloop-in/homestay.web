import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { phoneMatches } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      bookingCode?: string;
      phone?: string;
    };

    if (!body.propertyId || !body.phone?.trim()) {
      return NextResponse.json(
        { error: "Please enter your registered phone number." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    let query = admin
      .from("bookings")
      .select(
        `
        id, booking_code, status, payment_status, primary_guest_name, primary_guest_phone,
        primary_guest_city, primary_guest_address, checkin_datetime, checkout_datetime,
        caretaker_note, total_amount, deposit_amount, balance_amount,
        booking_rooms(rooms(id, name, room_number)),
        booking_guests(id, full_name, guest_type, age, id_type, id_number, id_storage_path, is_primary)
      `
      )
      .eq("property_id", body.propertyId)
      .in("status", ["PENDING_VERIFICATION", "CONFIRMED", "CHECKED_IN"])
      .order("created_at", { ascending: false });

    if (body.bookingCode?.trim()) {
      query = query.eq("booking_code", body.bookingCode.trim().toUpperCase());
    }

    const { data: candidates, error } = await query.limit(20);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const matched = (candidates ?? []).find((b) =>
      phoneMatches(b.primary_guest_phone, body.phone!)
    );

    if (!matched) {
      return NextResponse.json(
        {
          error:
            "No active booking matched that phone number and booking ID. Try Walk-in Check-in instead.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      booking: {
        id: matched.id,
        bookingCode: matched.booking_code,
        status: matched.status,
        paymentStatus: matched.payment_status,
        primaryGuestName: matched.primary_guest_name,
        primaryGuestPhone: matched.primary_guest_phone,
        primaryGuestAddress: matched.primary_guest_address,
        checkinDatetime: matched.checkin_datetime,
        checkoutDatetime: matched.checkout_datetime,
        caretakerNote: matched.caretaker_note,
        totalAmount: matched.total_amount,
        depositAmount: matched.deposit_amount,
        balanceAmount: matched.balance_amount,
        rooms: (matched.booking_rooms ?? [])
          .map((br) => br.rooms)
          .filter(Boolean),
        guests: (matched.booking_guests ?? []).map((g) => ({
          id: g.id,
          fullName: g.full_name,
          guestType: g.guest_type,
          age: g.age,
          idType: g.id_type,
          idNumber: g.id_number,
          hasIdUploaded: Boolean(g.id_storage_path),
          isPrimary: g.is_primary,
        })),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lookup failed" },
      { status: 500 }
    );
  }
}
