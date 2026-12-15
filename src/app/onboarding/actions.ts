"use server";

import { cookies } from "next/headers";
import { ACTIVE_PROPERTY_COOKIE, requireUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getRootDomain,
  invalidateCustomDomainCache,
  isValidHexColor,
  normalizeCustomDomain,
} from "@/lib/tenant";
import { RESERVED_SLUGS, slugify } from "@/lib/utils";
import type { Json } from "@/types/database";

export interface OnboardingRoomInput {
  name: string;
  room_number: string;
  bed_type: string;
  base_price: number;
  max_guests: number;
  ical_import_url?: string;
}

export interface CreatePropertyWithOwnerInput {
  name: string;
  slug: string;
  locationLabel: string;
  bookingMode: "ROOM" | "VILLA";
  description: string;
  phone: string;
  whatsappNumber: string;
  supportEmail: string;
  villaBasePrice: number;
  villaMaxGuests: number;
  upiId: string;
  upiPayeeName: string;
  logoUrl: string | null;
  primaryColor: string;
  customDomain: string;
  rooms: OnboardingRoomInput[];
}

export async function createPropertyWithOwner(
  input: CreatePropertyWithOwnerInput
): Promise<
  | { ok: true; propertyId: string; slug: string; customDomain: string | null }
  | { ok: false; error: string }
> {
  const ctx = await requireUserContext();

  const name = input.name.trim();
  if (!name) {
    return { ok: false, error: "Property name is required." };
  }

  const cleanSlug = slugify(input.slug || name);
  if (!cleanSlug || cleanSlug.length < 2 || RESERVED_SLUGS.has(cleanSlug)) {
    return {
      ok: false,
      error: "Please enter a valid, non-reserved property URL slug.",
    };
  }

  const rootDomain = getRootDomain();
  let normalizedDomain: string | null = null;
  if (input.customDomain.trim()) {
    normalizedDomain = normalizeCustomDomain(input.customDomain);
    if (!normalizedDomain) {
      return {
        ok: false,
        error:
          "Enter a valid custom domain like pinevalleyvilla.in (without https://).",
      };
    }

    if (
      normalizedDomain === "localhost" ||
      normalizedDomain.endsWith(".localhost") ||
      normalizedDomain.endsWith(".vercel.app") ||
      normalizedDomain === "staysync.in" ||
      (rootDomain &&
        (normalizedDomain === rootDomain ||
          normalizedDomain.endsWith(`.${rootDomain}`)))
    ) {
      return {
        ok: false,
        error:
          "Reserved platform domains cannot be used as a custom domain. Leave blank to use your instant fallback subdomain.",
      };
    }
  }

  const primaryColor = isValidHexColor(input.primaryColor)
    ? input.primaryColor.trim()
    : "#1E3A2F";

  const admin = createAdminClient();

  const { data: existingSlug } = await admin
    .from("properties")
    .select("id")
    .eq("slug", cleanSlug)
    .maybeSingle();
  if (existingSlug) {
    return {
      ok: false,
      error: `The slug "${cleanSlug}" is already taken. Please choose another.`,
    };
  }

  if (normalizedDomain) {
    const { data: existingDomain } = await admin
      .from("properties")
      .select("id")
      .eq("custom_domain", normalizedDomain)
      .maybeSingle();
    if (existingDomain) {
      return {
        ok: false,
        error: `Custom domain "${normalizedDomain}" is already registered to another property.`,
      };
    }
  }

  const { data, error } = await admin.rpc("create_property_with_owner", {
    p_owner_id: ctx.userId,
    p_owner_email: ctx.email || input.supportEmail.trim(),
    p_name: name,
    p_slug: cleanSlug,
    p_location_label: input.locationLabel.trim(),
    p_booking_mode: input.bookingMode === "VILLA" ? "VILLA" : "ROOM",
    p_description: input.description.trim(),
    p_phone: input.phone.trim(),
    p_whatsapp_number: input.whatsappNumber.trim() || input.phone.trim(),
    p_support_email: input.supportEmail.trim() || ctx.email || "",
    p_villa_base_price: Number(input.villaBasePrice || 0),
    p_villa_max_guests: Number(input.villaMaxGuests || 8),
    p_upi_id: input.upiId.trim(),
    p_upi_payee_name: input.upiPayeeName.trim() || name,
    p_logo_url: input.logoUrl || "",
    p_primary_color: primaryColor,
    p_custom_domain: normalizedDomain || "",
    p_rooms: input.rooms as unknown as Json,
  });

  if (error || !data?.[0]) {
    return {
      ok: false,
      error: error?.message || "Failed to provision property.",
    };
  }

  const created = data[0];

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_PROPERTY_COOKIE, created.property_id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });

  invalidateCustomDomainCache(normalizedDomain);

  return {
    ok: true,
    propertyId: created.property_id,
    slug: created.slug,
    customDomain: created.custom_domain,
  };
}
