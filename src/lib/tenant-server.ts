import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_PRIMARY_COLOR,
  isValidHexColor,
  type TenantBranding,
} from "@/lib/tenant";

/**
 * Server-only helper to load active property branding from explicit slug/propertyId
 * or incoming white-label proxy headers (`x-tenant-slug`, `x-custom-domain`).
 */
export async function getTenantBranding(options?: {
  slug?: string | null;
  propertyId?: string | null;
}): Promise<TenantBranding | null> {
  const headerStore = await headers();
  const headerSlug = headerStore.get("x-tenant-slug");
  const headerCustomDomain = headerStore.get("x-custom-domain");
  const headerMode = headerStore.get("x-tenant-mode");

  const resolvedSlug = options?.slug || headerSlug || null;
  const resolvedPropertyId = options?.propertyId || null;

  if (!resolvedSlug && !resolvedPropertyId) {
    return null;
  }

  const admin = createAdminClient();
  let query = admin
    .from("properties")
    .select(
      "id, name, slug, logo_url, primary_color, support_email, custom_domain, location_label, is_active"
    )
    .eq("is_active", true);

  if (resolvedPropertyId) {
    query = query.eq("id", resolvedPropertyId);
  } else if (resolvedSlug) {
    query = query.eq("slug", resolvedSlug);
  }

  const { data } = await query.maybeSingle();
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    logo_url: data.logo_url,
    primary_color: isValidHexColor(data.primary_color)
      ? data.primary_color
      : DEFAULT_PRIMARY_COLOR,
    support_email: data.support_email,
    custom_domain: data.custom_domain,
    location_label: data.location_label,
    isWhiteLabel: Boolean(
      headerCustomDomain || headerMode === "subdomain" || headerSlug
    ),
  };
}
