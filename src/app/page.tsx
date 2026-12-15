import { Suspense } from "react";
import { io } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarSync,
  FileCheck2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

async function getLandingSessionState() {
  await io();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isLoggedIn: false, isPlatformAdmin: false };
  }

  const admin = createAdminClient();
  const { data: adminRow } = await admin
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return {
    isLoggedIn: true,
    isPlatformAdmin: Boolean(adminRow),
  };
}

async function TopNavAuthControl() {
  const { isLoggedIn, isPlatformAdmin } = await getLandingSessionState();

  if (isLoggedIn) {
    return (
      <Button asChild size="sm">
        <Link href={isPlatformAdmin ? "/admin" : "/dashboard"}>Dashboard</Link>
      </Button>
    );
  }

  return (
    <Button asChild size="sm" variant="outline">
      <Link href="/login">Sign In</Link>
    </Button>
  );
}

async function HeroLaunchButton() {
  const { isLoggedIn } = await getLandingSessionState();
  const href = isLoggedIn ? "/onboarding" : "/login?next=/onboarding";

  return (
    <Button asChild size="lg">
      <Link href={href}>
        Launch Your Property Online
        <ArrowRight className="h-4 w-4" />
      </Link>
    </Button>
  );
}

async function LiveDemoProperties() {
  await io();
  const admin = createAdminClient();
  const { data: properties } = await admin
    .from("properties")
    .select(
      "id, name, slug, tagline, location_label, booking_mode, villa_base_price, photos, deposit_percent"
    )
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(6);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {(properties ?? []).map((p) => {
        const photos = Array.isArray(p.photos) ? (p.photos as string[]) : [];
        return (
          <Card
            key={p.id}
            className="overflow-hidden group hover:border-primary/40 transition-all"
          >
            <div className="relative h-56 bg-secondary">
              <Image
                src={
                  photos[0] ||
                  "https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=80"
                }
                alt={p.name}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
              <div className="absolute top-3 left-3">
                <Badge className="bg-white/95 text-primary border-0">
                  {p.booking_mode === "VILLA"
                    ? "Entire Villa Mode"
                    : "Room-by-Room Mode"}
                </Badge>
              </div>
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <div className="text-xs text-white/85">{p.location_label}</div>
                <h3 className="font-serif text-2xl font-semibold">{p.name}</h3>
              </div>
            </div>
            <CardContent className="p-5 space-y-4">
              {p.tagline && (
                <p className="text-sm text-muted-foreground">{p.tagline}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-xs text-muted-foreground">
                  {p.booking_mode === "VILLA" && Number(p.villa_base_price) > 0
                    ? `${formatINR(p.villa_base_price)} / night • `
                    : ""}
                  {p.deposit_percent}% UPI Advance
                </div>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/checkin/${p.slug}`}>
                      <QrCode className="h-3.5 w-3.5" />
                      QR Check-in
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href={`/stay/${p.slug}`}>
                      Book Direct
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/80 bg-background/90 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-serif text-lg font-bold">
              S
            </div>
            <span className="font-serif text-xl font-semibold tracking-tight">
              StaySync
            </span>
          </Link>

          <Suspense
            fallback={
              <div className="h-8 w-24 rounded-lg bg-secondary animate-pulse" />
            }
          >
            <TopNavAuthControl />
          </Suspense>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-14 sm:px-6 lg:pt-16">
        <div className="max-w-3xl space-y-5 animate-fade-up">
          <Badge variant="secondary" className="px-3 py-1 text-xs">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Built for Indian Homestays & Vacation Villas
          </Badge>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-tight text-foreground">
            Direct bookings without OTA fees. Digital QR check-in at your desk.
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl">
            Launch your own white-label booking website with mandatory{" "}
            <strong className="text-foreground">20% UPI advance deposits</strong>
            , verify walk-in guests via front-desk QR standees, sync Airbnb &
            Booking.com iCal calendars, and export police verification registers
            in one click.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Suspense
              fallback={
                <Button size="lg" disabled>
                  Launch Your Property Online
                  <ArrowRight className="h-4 w-4" />
                </Button>
              }
            >
              <HeroLaunchButton />
            </Suspense>
            <Button asChild size="lg" variant="outline">
              <a href="#showcase">Explore Live Demo</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section id="features" className="border-y border-border bg-white/60 py-12">
        <div className="mx-auto grid max-w-6xl grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 px-4 sm:px-6">
          {[
            {
              icon: Wallet,
              title: "20% UPI Advance Lock",
              desc: "Auto-calculates 20% deposit + UPI QR deep link, holds rooms for 10 minutes, and tracks the 80% balance due on arrival.",
            },
            {
              icon: QrCode,
              title: "Dual-Path QR Desk",
              desc: "Included with every property: online guests pull up bookings in seconds; walk-in guests snap compressed ~250 KB IDs and alert caretakers.",
            },
            {
              icon: FileCheck2,
              title: "Police Register & 30d Purge",
              desc: "Export formatted CSV & PDF guest registers anytime while raw ID images automatically purge 30 days after checkout.",
            },
            {
              icon: CalendarSync,
              title: "Two-Way OTA iCal Sync",
              desc: "Import and export .ics feeds for Airbnb, Booking.com, and MakeMyTrip with custom domains and multi-property switching.",
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="rounded-2xl border border-border bg-card p-5 space-y-2.5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <feat.icon className="h-5 w-5" />
              </div>
              <h2 className="font-serif text-lg font-semibold">{feat.title}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Demo Properties */}
      <section
        id="showcase"
        className="mx-auto max-w-6xl px-4 py-14 sm:px-6 space-y-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold">
              Live Showcase Properties
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Explore both Room-by-Room Homestay mode and Entire-Villa mode.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
            <ShieldCheck className="h-4 w-4" />
            Multi-tenant RLS active
          </div>
        </div>

        <Suspense
          fallback={
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="h-80 rounded-2xl bg-secondary animate-pulse" />
              <div className="h-80 rounded-2xl bg-secondary animate-pulse" />
            </div>
          }
        >
          <LiveDemoProperties />
        </Suspense>
      </section>
    </div>
  );
}
