import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";
import {
  getRootDomain,
  lookupCustomDomainTenant,
  normalizeHostname,
} from "@/lib/tenant";

const RESERVED_SUBDOMAINS = new Set(["www", "app", "admin", "api"]);

function isPlatformHost(host: string, rootDomain: string): boolean {
  if (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".vercel.app")
  ) {
    return true;
  }
  if (rootDomain && host === rootDomain) {
    return true;
  }
  return false;
}

export async function proxy(request: NextRequest) {
  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const host = normalizeHostname(rawHost);
  const rootDomain = getRootDomain();
  const path = request.nextUrl.pathname;

  // Determine white-label tenant context from subdomain or custom_domain
  let tenantSlug: string | null = null;
  let tenantMode: "root" | "subdomain" | "custom" = "root";
  let unknownCustomDomain = false;

  if (!isPlatformHost(host, rootDomain)) {
    if (rootDomain && host.endsWith(`.${rootDomain}`)) {
      const sub = host.slice(0, -(rootDomain.length + 1));
      if (sub && !sub.includes(".") && !RESERVED_SUBDOMAINS.has(sub)) {
        tenantSlug = sub;
        tenantMode = "subdomain";
      }
    } else {
      const customTenant = await lookupCustomDomainTenant(host);
      if (customTenant) {
        tenantSlug = customTenant.slug;
        tenantMode = "custom";
      } else {
        unknownCustomDomain = true;
      }
    }
  }

  // Forward tenant headers on the incoming request so Server Components can read them
  const requestHeaders = new Headers(request.headers);
  if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
    requestHeaders.set("x-tenant-mode", tenantMode);
    if (tenantMode === "custom") {
      requestHeaders.set("x-custom-domain", host);
    }
  }

  // Refresh Supabase SSR auth session
  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const supabase = createServerClient<Database>(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request: { headers: requestHeaders },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Unknown custom domain -> clean 404 screen (skip for /api/health or static)
  if (unknownCustomDomain && !path.startsWith("/api/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/domain-unconfigured";
    url.searchParams.set("host", host);
    const rewriteRes = NextResponse.rewrite(url, {
      status: 404,
      request: { headers: requestHeaders },
    });
    supabaseResponse.cookies.getAll().forEach((c) => {
      rewriteRes.cookies.set(c);
    });
    return rewriteRes;
  }

  // Auth protection for /dashboard, /admin, and /onboarding
  const isProtected =
    path.startsWith("/dashboard") ||
    path.startsWith("/admin") ||
    path.startsWith("/onboarding");

  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", path);
    return NextResponse.redirect(loginUrl);
  }

  if (path === "/login" && user) {
    const nextTarget =
      request.nextUrl.searchParams.get("next") ||
      request.nextUrl.searchParams.get("redirectTo") ||
      "/dashboard";
    const safeTarget = nextTarget.startsWith("/") ? nextTarget : "/dashboard";
    return NextResponse.redirect(new URL(safeTarget, request.url));
  }

  // Transparent white-label rewrites keeping the browser URL clean
  if (tenantSlug && !path.startsWith("/api/") && !path.startsWith("/auth/")) {
    let rewritePath: string | null = null;
    if (path === "/") {
      rewritePath = `/stay/${tenantSlug}`;
    } else if (path === "/checkin" || path === "/checkin/") {
      rewritePath = `/checkin/${tenantSlug}`;
    }

    if (rewritePath) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = rewritePath;
      const rewriteRes = NextResponse.rewrite(targetUrl, {
        request: { headers: requestHeaders },
      });
      supabaseResponse.cookies.getAll().forEach((c) => {
        rewriteRes.cookies.set(c);
      });
      return rewriteRes;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
