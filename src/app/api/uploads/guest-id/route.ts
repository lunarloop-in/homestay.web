import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      scopeKey?: string;
      fileName?: string;
      contentType?: string;
    };

    if (!body.propertyId || !body.fileName) {
      return NextResponse.json(
        { error: "Missing propertyId or fileName" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: property } = await admin
      .from("properties")
      .select("id, is_active")
      .eq("id", body.propertyId)
      .maybeSingle();

    if (!property || !property.is_active) {
      return NextResponse.json(
        { error: "Property is not active" },
        { status: 404 }
      );
    }

    const rawExt = body.fileName.split(".").pop()?.toLowerCase() || "jpg";
    const ext = ALLOWED_EXT.has(rawExt) ? rawExt : "jpg";
    const safeScope = (body.scopeKey || "pending").replace(/[^a-zA-Z0-9_-]/g, "");
    const objectPath = `${property.id}/${safeScope}/${crypto.randomUUID()}.${ext}`;

    const { data, error } = await admin.storage
      .from("guest-ids")
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Failed to generate upload URL" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      path: objectPath,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
