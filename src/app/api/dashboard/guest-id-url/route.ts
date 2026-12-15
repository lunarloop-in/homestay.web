import { NextResponse } from "next/server";
import { getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");
  const propertyId = searchParams.get("propertyId");

  if (!path || !propertyId) {
    return NextResponse.json(
      { error: "Missing path or propertyId" },
      { status: 400 }
    );
  }

  const ctx = await getUserContext(propertyId);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const hasAccess =
    ctx.isPlatformAdmin ||
    ctx.memberships.some((m) => m.propertyId === propertyId);

  if (!hasAccess || !path.startsWith(`${propertyId}/`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("guest-ids")
    .createSignedUrl(path, 60);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "File not found or already purged" },
      { status: 404 }
    );
  }

  return NextResponse.json({ signedUrl: data.signedUrl });
}
