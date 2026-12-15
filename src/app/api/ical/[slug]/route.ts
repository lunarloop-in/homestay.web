import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateRoomIcs } from "@/lib/ical";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get("roomId");
  const token = searchParams.get("token");

  if (!roomId || !token) {
    return new NextResponse("Missing roomId or token", { status: 400 });
  }

  const admin = createAdminClient();
  const { data: property } = await admin
    .from("properties")
    .select("id, name, ical_export_token")
    .eq("slug", slug)
    .maybeSingle();

  if (!property) {
    return new NextResponse("Property not found", { status: 404 });
  }

  const { data: room } = await admin
    .from("rooms")
    .select("id, name, ical_export_token")
    .eq("id", roomId)
    .eq("property_id", property.id)
    .maybeSingle();

  if (
    !room ||
    (room.ical_export_token !== token && property.ical_export_token !== token)
  ) {
    return new NextResponse("Unauthorized iCal feed", { status: 403 });
  }

  const [{ data: bookingLinks }, { data: blocks }] = await Promise.all([
    admin
      .from("booking_rooms")
      .select(
        "bookings(id, booking_code, status, checkin_datetime, checkout_datetime, created_at)"
      )
      .eq("room_id", room.id),
    admin
      .from("room_blocks")
      .select("id, start_date, end_date, summary, created_at, source")
      .eq("room_id", room.id)
      .eq("source", "MANUAL"),
  ]);

  const activeBookings = (bookingLinks ?? [])
    .map((l) => l.bookings)
    .filter(
      (b): b is NonNullable<typeof b> =>
        Boolean(b) &&
        ["PENDING_VERIFICATION", "CONFIRMED", "CHECKED_IN"].includes(b!.status)
    );

  const ics = generateRoomIcs({
    propertyName: property.name,
    roomName: room.name,
    bookings: activeBookings,
    blocks: blocks ?? [],
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${slug}-${room.id.slice(0, 8)}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
