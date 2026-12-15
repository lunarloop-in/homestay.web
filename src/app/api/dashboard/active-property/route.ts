import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACTIVE_PROPERTY_COOKIE, getUserContext } from "@/lib/auth";

export async function POST(request: Request) {
  const { propertyId } = (await request.json()) as { propertyId?: string };
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowed = ctx.memberships.some((m) => m.propertyId === propertyId);
  if (!propertyId || (!allowed && !ctx.isPlatformAdmin)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_PROPERTY_COOKIE, propertyId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });

  return NextResponse.json({ ok: true });
}
