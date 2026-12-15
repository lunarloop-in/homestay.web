import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
    };

    if (!body.email?.trim() || !body.password || body.password.length < 6) {
      return NextResponse.json(
        { error: "Valid email and password (min 6 characters) are required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const email = body.email.trim().toLowerCase();

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        full_name: body.fullName?.trim() || "Property Owner",
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Could not create account." },
        { status: 400 }
      );
    }

    // If no platform_admins exist yet, bootstrap the very first owner as platform admin too
    const { count } = await admin
      .from("platform_admins")
      .select("user_id", { count: "exact", head: true });

    if (count === 0) {
      await admin.from("platform_admins").insert({
        user_id: data.user.id,
        email,
      });
    }

    return NextResponse.json({ ok: true, userId: data.user.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signup failed" },
      { status: 500 }
    );
  }
}
