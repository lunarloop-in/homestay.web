import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACTIVE_PROPERTY_COOKIE, getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { RESERVED_SLUGS, slugify } from "@/lib/utils";
import {
  invalidateCustomDomainCache,
  isValidHexColor,
  normalizeCustomDomain,
} from "@/lib/tenant";
import type { Database } from "@/types/database";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "create" | "update";
      propertyId?: string;
      name?: string;
      slug?: string;
      tagline?: string;
      description?: string;
      locationLabel?: string;
      address?: string;
      phone?: string;
      whatsappNumber?: string;
      googleMapsUrl?: string;
      googleReviewUrl?: string;
      bookingMode?: "ROOM" | "VILLA";
      villaBasePrice?: number;
      villaMaxGuests?: number;
      defaultCheckinTime?: string;
      defaultCheckoutTime?: string;
      depositPercent?: number;
      paymentMode?: "UPI_QR" | "RAZORPAY" | "BOTH";
      upiId?: string;
      upiPayeeName?: string;
      requireIdOnline?: boolean;
      idRetentionDays?: number;
      customDomain?: string | null;
      logoUrl?: string | null;
      primaryColor?: string;
      supportEmail?: string | null;
    };

    const ctx = await getUserContext(body.propertyId);
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();

    if (body.action === "create") {
      if (!body.name?.trim()) {
        return NextResponse.json(
          { error: "Property name is required." },
          { status: 400 }
        );
      }

      const rawSlug = slugify(body.slug || body.name);
      if (!rawSlug || RESERVED_SLUGS.has(rawSlug)) {
        return NextResponse.json(
          { error: "Please choose a valid, non-reserved property URL slug." },
          { status: 400 }
        );
      }

      const primaryColor = isValidHexColor(body.primaryColor)
        ? body.primaryColor!.trim()
        : "#18181b";
      const customDomain = body.customDomain
        ? normalizeCustomDomain(body.customDomain)
        : null;

      const { data: property, error } = await admin
        .from("properties")
        .insert({
          owner_id: ctx.userId,
          owner_email: ctx.email,
          name: body.name.trim(),
          slug: rawSlug,
          tagline: body.tagline?.trim() || null,
          description: body.description?.trim() || null,
          location_label: body.locationLabel?.trim() || null,
          address: body.address?.trim() || null,
          phone: body.phone?.trim() || null,
          whatsapp_number: body.whatsappNumber?.trim() || body.phone?.trim() || null,
          google_maps_url: body.googleMapsUrl?.trim() || null,
          google_review_url: body.googleReviewUrl?.trim() || null,
          booking_mode: body.bookingMode === "VILLA" ? "VILLA" : "ROOM",
          villa_base_price: Number(body.villaBasePrice || 0),
          villa_max_guests: Number(body.villaMaxGuests || 8),
          deposit_percent: Number(body.depositPercent || 20),
          payment_mode: body.paymentMode || "UPI_QR",
          upi_id: body.upiId?.trim() || null,
          upi_payee_name: body.upiPayeeName?.trim() || body.name.trim(),
          require_id_online: Boolean(body.requireIdOnline),
          id_retention_days: Number(body.idRetentionDays || 30),
          custom_domain: customDomain,
          logo_url: body.logoUrl || null,
          primary_color: primaryColor,
          support_email: body.supportEmail?.trim() || ctx.email || null,
        })
        .select()
        .single();

      if (error || !property) {
        return NextResponse.json(
          { error: error?.message || "Could not create property." },
          { status: 400 }
        );
      }

      // Create starter room so booking works immediately
      await admin.from("rooms").insert({
        property_id: property.id,
        name:
          property.booking_mode === "VILLA"
            ? `Entire ${property.name}`
            : "Deluxe Room 101",
        room_number: property.booking_mode === "VILLA" ? "VILLA" : "101",
        bed_type: property.booking_mode === "VILLA" ? "Entire Villa" : "King Bed",
        base_price:
          property.booking_mode === "VILLA"
            ? Number(property.villa_base_price || 15000)
            : 4500,
        max_guests:
          property.booking_mode === "VILLA" ? property.villa_max_guests : 2,
      });

      const cookieStore = await cookies();
      cookieStore.set(ACTIVE_PROPERTY_COOKIE, property.id, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
      });

      return NextResponse.json({ property });
    }

    // Update existing property (Owner or Platform Admin only)
    if (!body.propertyId) {
      return NextResponse.json(
        { error: "propertyId required" },
        { status: 400 }
      );
    }

    const membership = ctx.memberships.find(
      (m) => m.propertyId === body.propertyId
    );
    if (!ctx.isPlatformAdmin && membership?.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only Property Owners can modify property settings." },
        { status: 403 }
      );
    }

    const patch: Database["public"]["Tables"]["properties"]["Update"] = {};
    if (body.name !== undefined) patch.name = body.name.trim();
    if (body.tagline !== undefined) patch.tagline = body.tagline.trim() || null;
    if (body.description !== undefined)
      patch.description = body.description.trim() || null;
    if (body.locationLabel !== undefined)
      patch.location_label = body.locationLabel.trim() || null;
    if (body.address !== undefined) patch.address = body.address.trim() || null;
    if (body.phone !== undefined) patch.phone = body.phone.trim() || null;
    if (body.whatsappNumber !== undefined)
      patch.whatsapp_number = body.whatsappNumber.trim() || null;
    if (body.googleMapsUrl !== undefined)
      patch.google_maps_url = body.googleMapsUrl.trim() || null;
    if (body.googleReviewUrl !== undefined)
      patch.google_review_url = body.googleReviewUrl.trim() || null;
    if (body.bookingMode !== undefined) patch.booking_mode = body.bookingMode;
    if (body.villaBasePrice !== undefined)
      patch.villa_base_price = Number(body.villaBasePrice);
    if (body.villaMaxGuests !== undefined)
      patch.villa_max_guests = Number(body.villaMaxGuests);
    if (body.defaultCheckinTime !== undefined)
      patch.default_checkin_time = body.defaultCheckinTime;
    if (body.defaultCheckoutTime !== undefined)
      patch.default_checkout_time = body.defaultCheckoutTime;
    if (body.depositPercent !== undefined)
      patch.deposit_percent = Number(body.depositPercent);
    if (body.paymentMode !== undefined) patch.payment_mode = body.paymentMode;
    if (body.upiId !== undefined) patch.upi_id = body.upiId.trim() || null;
    if (body.upiPayeeName !== undefined)
      patch.upi_payee_name = body.upiPayeeName.trim() || null;
    if (body.requireIdOnline !== undefined)
      patch.require_id_online = Boolean(body.requireIdOnline);
    if (body.idRetentionDays !== undefined)
      patch.id_retention_days = Math.max(1, Number(body.idRetentionDays));
    if (body.logoUrl !== undefined) patch.logo_url = body.logoUrl || null;
    if (body.supportEmail !== undefined)
      patch.support_email = body.supportEmail?.trim() || null;
    if (body.primaryColor !== undefined) {
      if (!isValidHexColor(body.primaryColor)) {
        return NextResponse.json(
          { error: "Primary color must be a valid 6-digit hex (e.g., #1E3A2F)." },
          { status: 400 }
        );
      }
      patch.primary_color = body.primaryColor.trim();
    }
    if (body.customDomain !== undefined) {
      if (!body.customDomain || !body.customDomain.trim()) {
        patch.custom_domain = null;
      } else {
        const normalized = normalizeCustomDomain(body.customDomain);
        if (!normalized) {
          return NextResponse.json(
            {
              error:
                "Invalid custom domain. Enter a domain like pinevalleyvilla.in without https://",
            },
            { status: 400 }
          );
        }
        patch.custom_domain = normalized;
      }
      patch.domain_verified = false;
      patch.domain_verified_at = null;
    }

    const { error } = await admin
      .from("properties")
      .update(patch)
      .eq("id", body.propertyId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidateCustomDomainCache();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save property" },
      { status: 500 }
    );
  }
}
