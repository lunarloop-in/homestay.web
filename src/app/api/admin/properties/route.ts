import { NextResponse } from "next/server";
import { getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { RESERVED_SLUGS, slugify } from "@/lib/utils";
import {
  invalidateCustomDomainCache,
  isValidHexColor,
  normalizeCustomDomain,
} from "@/lib/tenant";

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx?.isPlatformAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    action?: "toggle_active" | "onboard_property";
    propertyId?: string;
    isActive?: boolean;
    name?: string;
    slug?: string;
    ownerEmail?: string;
    ownerPassword?: string;
    bookingMode?: "ROOM" | "VILLA";
    locationLabel?: string;
    upiId?: string;
    customDomain?: string;
    primaryColor?: string;
    supportEmail?: string;
  };

  const admin = createAdminClient();

  if (body.action === "toggle_active" && body.propertyId) {
    await admin
      .from("properties")
      .update({ is_active: Boolean(body.isActive) })
      .eq("id", body.propertyId);
    invalidateCustomDomainCache();
    return NextResponse.json({ ok: true });
  }

  if (body.action === "onboard_property") {
    if (!body.name?.trim() || !body.ownerEmail?.trim()) {
      return NextResponse.json(
        { error: "Property name and owner email are required." },
        { status: 400 }
      );
    }

    const cleanEmail = body.ownerEmail.trim().toLowerCase();
    const rawSlug = slugify(body.slug || body.name);
    if (!rawSlug || RESERVED_SLUGS.has(rawSlug)) {
      return NextResponse.json(
        { error: "Invalid or reserved slug." },
        { status: 400 }
      );
    }

    let ownerId: string | null = null;
    if (body.ownerPassword && body.ownerPassword.length >= 6) {
      const { data: created } = await admin.auth.admin.createUser({
        email: cleanEmail,
        password: body.ownerPassword,
        email_confirm: true,
      });
      ownerId = created.user?.id ?? null;
    }

    if (!ownerId) {
      const { data: list } = await admin.auth.admin.listUsers();
      ownerId =
        list?.users.find((u) => u.email?.toLowerCase() === cleanEmail)?.id ??
        null;
    }

    const { data: property, error } = await admin
      .from("properties")
      .insert({
        owner_id: ownerId,
        owner_email: cleanEmail,
        name: body.name.trim(),
        slug: rawSlug,
        location_label: body.locationLabel?.trim() || null,
        booking_mode: body.bookingMode === "VILLA" ? "VILLA" : "ROOM",
        upi_id: body.upiId?.trim() || null,
        upi_payee_name: body.name.trim(),
        custom_domain: body.customDomain
          ? normalizeCustomDomain(body.customDomain)
          : null,
        primary_color: isValidHexColor(body.primaryColor)
          ? body.primaryColor!.trim()
          : "#18181b",
        support_email: body.supportEmail?.trim() || cleanEmail,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ property });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
