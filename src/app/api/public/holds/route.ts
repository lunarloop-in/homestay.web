import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      roomIds?: string[];
      holdToken?: string;
      checkin?: string;
      checkout?: string;
    };

    if (
      !body.propertyId ||
      !body.roomIds?.length ||
      !body.holdToken ||
      !body.checkin ||
      !body.checkout
    ) {
      return NextResponse.json(
        { error: "Missing required lock parameters" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("acquire_room_hold", {
      p_property_id: body.propertyId,
      p_room_ids: body.roomIds,
      p_hold_token: body.holdToken,
      p_checkin: body.checkin,
      p_checkout: body.checkout,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    return NextResponse.json({ expiresAt: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lock failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { holdToken } = (await request.json()) as { holdToken?: string };
    if (!holdToken) {
      return NextResponse.json({ ok: true });
    }
    const admin = createAdminClient();
    await admin.from("room_holds").delete().eq("hold_token", holdToken);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
