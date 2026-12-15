import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      checkin?: string;
      checkout?: string;
      holdToken?: string | null;
    };

    if (!body.propertyId || !body.checkin || !body.checkout) {
      return NextResponse.json(
        { error: "propertyId, checkin, and checkout are required" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("check_room_availability", {
      p_property_id: body.propertyId,
      p_checkin: body.checkin,
      p_checkout: body.checkout,
      p_exclude_hold_token: body.holdToken ?? undefined,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ availability: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
