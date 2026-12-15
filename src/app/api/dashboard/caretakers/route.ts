import { NextResponse } from "next/server";
import { getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyBaseUrl } from "@/lib/tenant";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      action?: "create" | "invite" | "toggle_active";
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      staffId?: string;
      isActive?: boolean;
    };

    if (!body.propertyId || !body.action) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const ctx = await getUserContext(body.propertyId);
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = ctx.memberships.find(
      (m) => m.propertyId === body.propertyId
    );
    if (!ctx.isPlatformAdmin && membership?.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only Property Owners can manage Caretaker credentials." },
        { status: 403 }
      );
    }

    const admin = createAdminClient();

    if (body.action === "toggle_active") {
      if (!body.staffId) {
        return NextResponse.json(
          { error: "staffId required" },
          { status: 400 }
        );
      }
      await admin
        .from("property_staff")
        .update({ is_active: Boolean(body.isActive) })
        .eq("id", body.staffId)
        .eq("property_id", body.propertyId)
        .eq("role", "CARETAKER");

      return NextResponse.json({ ok: true });
    }

    if (!body.email?.trim() || !body.fullName?.trim()) {
      return NextResponse.json(
        { error: "Full name and email are required." },
        { status: 400 }
      );
    }

    const { data: property } = await admin
      .from("properties")
      .select("name, slug, logo_url, support_email, custom_domain")
      .eq("id", body.propertyId)
      .single();

    const origin = new URL(request.url).origin;
    const baseUrl = property
      ? getPropertyBaseUrl(property, origin)
      : origin;
    const redirectTo = `${baseUrl}/auth/callback?next=/dashboard`;

    const brandedMetadata = {
      full_name: body.fullName.trim(),
      role: "CARETAKER",
      property_name: property?.name || "StaySync",
      property_logo: property?.logo_url || "",
      support_email: property?.support_email || "",
    };

    const cleanEmail = body.email.trim().toLowerCase();
    let userId: string | undefined;

    if (body.action === "invite" || !body.password) {
      const { data: invited, error: inviteErr } =
        await admin.auth.admin.inviteUserByEmail(cleanEmail, {
          data: brandedMetadata,
          redirectTo,
        });

      if (inviteErr && !invited.user) {
        const { data: usersList } = await admin.auth.admin.listUsers();
        const existing = usersList?.users.find(
          (u) => u.email?.toLowerCase() === cleanEmail
        );
        if (!existing) {
          return NextResponse.json(
            { error: inviteErr.message },
            { status: 400 }
          );
        }
        userId = existing.id;
        await admin.auth.admin.updateUserById(userId, {
          user_metadata: brandedMetadata,
        });
      } else {
        userId = invited.user?.id;
      }
    } else {
      const { data: createdUser, error: userErr } =
        await admin.auth.admin.createUser({
          email: cleanEmail,
          password: body.password,
          email_confirm: true,
          user_metadata: brandedMetadata,
        });

      userId = createdUser.user?.id;
      if (userErr && !userId) {
        const { data: usersList } = await admin.auth.admin.listUsers();
        const existing = usersList?.users.find(
          (u) => u.email?.toLowerCase() === cleanEmail
        );
        if (!existing) {
          return NextResponse.json({ error: userErr.message }, { status: 400 });
        }
        userId = existing.id;
        await admin.auth.admin.updateUserById(userId, {
          user_metadata: brandedMetadata,
        });
      }
    }

    const { data: staff, error: staffErr } = await admin
      .from("property_staff")
      .upsert(
        {
          property_id: body.propertyId,
          user_id: userId!,
          role: "CARETAKER",
          full_name: body.fullName.trim(),
          email: cleanEmail,
          phone: body.phone?.trim() || null,
          is_active: true,
        },
        { onConflict: "property_id,user_id" }
      )
      .select()
      .single();

    if (staffErr) {
      return NextResponse.json({ error: staffErr.message }, { status: 400 });
    }

    return NextResponse.json({
      staff,
      invited: body.action === "invite" || !body.password,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Staff error" },
      { status: 500 }
    );
  }
}
