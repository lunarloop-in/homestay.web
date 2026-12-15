import type React from "react";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";

export interface TenantBranding {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  support_email: string | null;
  custom_domain: string | null;
  location_label: string | null;
  isWhiteLabel: boolean;
}

export const DEFAULT_PRIMARY_COLOR = "#1E3A2F";

/**
 * Strips protocol, port, www., path, and trailing slash; normalizes lowercase.
 */
export function normalizeHostname(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0]
    .replace(/^www\./, "")
    .replace(/\.+$/, "");
}

export function normalizeCustomDomain(
  raw: string | null | undefined
): string | null {
  const cleaned = normalizeHostname(raw);
  if (!cleaned || !cleaned.includes(".") || /\s/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function isValidHexColor(hex: string | null | undefined): boolean {
  return Boolean(hex && /^#[0-9a-fA-F]{6}$/.test(hex.trim()));
}

export function getContrastForeground(hex: string): string {
  const clean = isValidHexColor(hex) ? hex.replace("#", "") : "1E3A2F";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.45 ? "#18181b" : "#ffffff";
}

export function buildBrandCssVars(
  primaryColor?: string | null
): React.CSSProperties {
  const brand = isValidHexColor(primaryColor)
    ? primaryColor!.trim()
    : DEFAULT_PRIMARY_COLOR;
  const fg = getContrastForeground(brand);
  return {
    "--brand-primary": brand,
    "--brand-primary-foreground": fg,
    "--primary": brand,
    "--primary-foreground": fg,
    "--ring": brand,
  } as React.CSSProperties;
}

export function getRootDomain(): string {
  return normalizeHostname(process.env.NEXT_PUBLIC_ROOT_DOMAIN || "");
}

export function getPropertyBaseUrl(
  property: { slug: string; custom_domain?: string | null },
  fallbackOrigin?: string
): string {
  if (property.custom_domain) {
    return `https://${property.custom_domain}`;
  }
  const rootDomain = getRootDomain();
  if (rootDomain && rootDomain !== "localhost" && rootDomain !== "127.0.0.1") {
    return `https://${property.slug}.${rootDomain}`;
  }
  return fallbackOrigin || "http://localhost:3000";
}

export function getPropertyCheckinUrl(
  property: { slug: string; custom_domain?: string | null },
  fallbackOrigin?: string
): string {
  if (property.custom_domain) {
    return `https://${property.custom_domain}/checkin`;
  }
  const rootDomain = getRootDomain();
  if (rootDomain && rootDomain !== "localhost" && rootDomain !== "127.0.0.1") {
    return `https://${property.slug}.${rootDomain}/checkin`;
  }
  const origin = fallbackOrigin || "http://localhost:3000";
  return `${origin}/checkin/${property.slug}`;
}

export function getPropertyStayUrl(
  property: { slug: string; custom_domain?: string | null },
  fallbackOrigin?: string
): string {
  if (property.custom_domain) {
    return `https://${property.custom_domain}`;
  }
  const rootDomain = getRootDomain();
  if (rootDomain && rootDomain !== "localhost" && rootDomain !== "127.0.0.1") {
    return `https://${property.slug}.${rootDomain}`;
  }
  const origin = fallbackOrigin || "http://localhost:3000";
  return `${origin}/stay/${property.slug}`;
}

// Short-lived in-memory custom_domain -> slug cache for fast proxy lookups
const domainCache = new Map<
  string,
  { slug: string | null; isActive: boolean; expiresAt: number }
>();

export async function lookupCustomDomainTenant(
  domain: string
): Promise<{ slug: string; isActive: boolean } | null> {
  const normalized = normalizeHostname(domain);
  if (!normalized) return null;

  const now = Date.now();
  const cached = domainCache.get(normalized);
  if (cached && cached.expiresAt > now) {
    return cached.slug ? { slug: cached.slug, isActive: cached.isActive } : null;
  }

  try {
    const supabaseUrl = getSupabaseUrl();
    const key = getSupabasePublishableKey();
    const res = await fetch(
      `${supabaseUrl}/rest/v1/properties?custom_domain=eq.${encodeURIComponent(
        normalized
      )}&select=slug,is_active&limit=1`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );

    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      slug: string;
      is_active: boolean;
    }>;
    const match = rows[0];

    domainCache.set(normalized, {
      slug: match?.slug ?? null,
      isActive: Boolean(match?.is_active),
      expiresAt: now + 30_000,
    });

    if (!match || !match.is_active) return null;
    return { slug: match.slug, isActive: match.is_active };
  } catch {
    return null;
  }
}

export function invalidateCustomDomainCache(domain?: string | null) {
  if (domain) {
    domainCache.delete(normalizeHostname(domain));
  } else {
    domainCache.clear();
  }
}
