import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

export type PropertyRow = Database["public"]["Tables"]["properties"]["Row"];
export type StaffRole = "OWNER" | "CARETAKER";

export interface StaffMembership {
  id: string;
  propertyId: string;
  role: StaffRole;
  fullName: string;
  phone: string | null;
  property: PropertyRow;
}

export interface UserContext {
  userId: string;
  email: string | null;
  isPlatformAdmin: boolean;
  memberships: StaffMembership[];
  activeMembership: StaffMembership | null;
}

export const ACTIVE_PROPERTY_COOKIE = "staysync_active_property";

export async function getUserContext(
  requestedPropertyId?: string | null
): Promise<UserContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = createAdminClient();

  const [{ data: adminRow }, { data: staffRows }] = await Promise.all([
    admin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("property_staff")
      .select("id, property_id, role, full_name, phone, is_active, properties(*)")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
  ]);

  const memberships: StaffMembership[] = (staffRows ?? [])
    .filter((row) => row.properties !== null)
    .map((row) => ({
      id: row.id,
      propertyId: row.property_id,
      role: (row.role === "OWNER" ? "OWNER" : "CARETAKER") as StaffRole,
      fullName: row.full_name,
      phone: row.phone,
      property: row.properties as PropertyRow,
    }));

  const cookieStore = await cookies();
  const cookiePropertyId = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value ?? null;
  const preferredId = requestedPropertyId || cookiePropertyId;

  const activeMembership =
    memberships.find((m) => m.propertyId === preferredId) ??
    memberships[0] ??
    null;

  return {
    userId: user.id,
    email: user.email ?? null,
    isPlatformAdmin: Boolean(adminRow),
    memberships,
    activeMembership,
  };
}

export async function requireUserContext(
  requestedPropertyId?: string | null
): Promise<UserContext> {
  const ctx = await getUserContext(requestedPropertyId);
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}
