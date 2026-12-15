"use server";

import dns from "dns";
import { requireUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRootDomain, invalidateCustomDomainCache } from "@/lib/tenant";

export interface VerifyDomainResult {
  ok: boolean;
  verified: boolean;
  domain: string | null;
  method: "CNAME" | "A" | "NONE";
  records: string[];
  message: string;
}

export async function verifyCustomDomain(
  propertyId: string
): Promise<VerifyDomainResult> {
  const ctx = await requireUserContext(propertyId);
  const membership = ctx.memberships.find((m) => m.propertyId === propertyId);
  if (!ctx.isPlatformAdmin && membership?.role !== "OWNER") {
    return {
      ok: false,
      verified: false,
      domain: null,
      method: "NONE",
      records: [],
      message: "Only Property Owners can verify custom domains.",
    };
  }

  const admin = createAdminClient();
  const { data: property } = await admin
    .from("properties")
    .select("id, custom_domain")
    .eq("id", propertyId)
    .maybeSingle();

  const domain = property?.custom_domain?.trim().toLowerCase() || null;
  if (!domain) {
    return {
      ok: false,
      verified: false,
      domain: null,
      method: "NONE",
      records: [],
      message: "Save a custom domain first before verifying DNS.",
    };
  }

  const rootDomain = getRootDomain();
  const expectedCnameTarget = (
    process.env.CUSTOM_DOMAIN_CNAME_TARGET || "cname.vercel-dns.com"
  ).toLowerCase();
  const expectedIp = process.env.CUSTOM_DOMAIN_TARGET_IP || "76.76.21.21";

  let cnameRecords: string[] = [];
  let aRecords: string[] = [];

  try {
    cnameRecords = (await dns.promises.resolveCname(domain)).map((r) =>
      r.toLowerCase().replace(/\.$/, "")
    );
  } catch {
    cnameRecords = [];
  }

  try {
    aRecords = await dns.promises.resolve4(domain);
  } catch {
    aRecords = [];
  }

  const cnameMatched = cnameRecords.some(
    (c) =>
      c === expectedCnameTarget ||
      c.endsWith(".vercel-dns.com") ||
      (rootDomain && c === rootDomain)
  );
  const aMatched = aRecords.includes(expectedIp);

  const verified = cnameMatched || aMatched;
  const method: "CNAME" | "A" | "NONE" = cnameMatched
    ? "CNAME"
    : aMatched
    ? "A"
    : "NONE";
  const records = [...cnameRecords, ...aRecords];

  await admin
    .from("properties")
    .update({
      domain_verified: verified,
      domain_verified_at: verified ? new Date().toISOString() : null,
    })
    .eq("id", propertyId);

  invalidateCustomDomainCache(domain);

  return {
    ok: true,
    verified,
    domain,
    method,
    records,
    message: verified
      ? `DNS verified via ${method} (${records.join(", ")}). ${domain} is ready.`
      : records.length > 0
      ? `Found DNS records [${records.join(", ")}], expected CNAME ${expectedCnameTarget} or A ${expectedIp}. DNS may still be propagating.`
      : `No CNAME or A records found for ${domain} yet. Add CNAME -> ${expectedCnameTarget} or A -> ${expectedIp} and retry.`,
  };
}
