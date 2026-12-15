import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPropertyBaseUrl } from "@/lib/tenant";
import { getTenantBranding } from "@/lib/tenant-server";

export async function POST(request: Request) {
  try {
    const { email } = (await request.json()) as { email?: string };
    if (!email?.trim()) {
      return NextResponse.json(
        { error: "Please enter your email address." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const admin = createAdminClient();
    const origin = new URL(request.url).origin;

    // Resolve branding from incoming custom domain / subdomain first, or user's staff property
    let branding = await getTenantBranding();

    const { data: usersList } = await admin.auth.admin.listUsers();
    const matchedUser = usersList?.users.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    if (!branding && matchedUser) {
      const { data: staff } = await admin
        .from("property_staff")
        .select(
          "properties(id, name, slug, logo_url, primary_color, support_email, custom_domain, location_label)"
        )
        .eq("user_id", matchedUser.id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();

      const prop = staff?.properties as unknown as {
        id: string;
        name: string;
        slug: string;
        logo_url: string | null;
        primary_color: string;
        support_email: string | null;
        custom_domain: string | null;
        location_label: string | null;
      } | null;

      if (prop) {
        branding = { ...prop, isWhiteLabel: true };
      }
    }

    if (matchedUser && branding) {
      await admin.auth.admin.updateUserById(matchedUser.id, {
        user_metadata: {
          ...matchedUser.user_metadata,
          property_name: branding.name,
          property_logo: branding.logo_url || "",
          support_email: branding.support_email || "",
        },
      });
    }

    const baseUrl = branding
      ? getPropertyBaseUrl(branding, origin)
      : origin;
    const redirectTo = `${baseUrl}/auth/callback?next=/login?reset=1`;

    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reset failed" },
      { status: 500 }
    );
  }
}
