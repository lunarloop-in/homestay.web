import { NextResponse } from "next/server";
import { getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "svg"]);

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const propertyId = String(formData.get("propertyId") || "");
    const file = formData.get("file");

    if (!propertyId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "propertyId and logo file are required" },
        { status: 400 }
      );
    }

    const ctx = await getUserContext(
      propertyId === "onboarding" ? undefined : propertyId
    );
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isOnboarding = propertyId === "onboarding";
    if (!isOnboarding) {
      const membership = ctx.memberships.find(
        (m) => m.propertyId === propertyId
      );
      if (!ctx.isPlatformAdmin && membership?.role !== "OWNER") {
        return NextResponse.json(
          { error: "Only Property Owners can update brand logos" },
          { status: 403 }
        );
      }
    }

    const rawExt = file.name.split(".").pop()?.toLowerCase() || "png";
    const ext = ALLOWED_EXT.has(rawExt) ? rawExt : "png";
    const objectPath = isOnboarding
      ? `onboarding/${ctx.userId}/logo-${Date.now()}.${ext}`
      : `${propertyId}/logo-${Date.now()}.${ext}`;

    const admin = createAdminClient();
    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadErr } = await admin.storage
      .from("property-assets")
      .upload(objectPath, arrayBuffer, {
        contentType: file.type || "image/png",
        upsert: true,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const { data: pub } = admin.storage
      .from("property-assets")
      .getPublicUrl(objectPath);

    if (!isOnboarding) {
      await admin
        .from("properties")
        .update({ logo_url: pub.publicUrl })
        .eq("id", propertyId);
    }

    return NextResponse.json({ logoUrl: pub.publicUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Logo upload failed" },
      { status: 500 }
    );
  }
}
