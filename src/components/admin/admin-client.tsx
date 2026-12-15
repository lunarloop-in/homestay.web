"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Building2,
  ExternalLink,
  Loader2,
  Plus,
  Shield,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AdminPropertySummary {
  id: string;
  name: string;
  slug: string;
  owner_email: string | null;
  booking_mode: string;
  location_label: string | null;
  is_active: boolean;
  subscription_plan: string;
  roomsCount: number;
  bookingsCount: number;
  storedIdsCount: number;
}

export function AdminClient({
  properties,
}: {
  properties: AdminPropertySummary[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [mode, setMode] = useState<"ROOM" | "VILLA">("ROOM");
  const [locationLabel, setLocationLabel] = useState("");

  async function handleOnboard(e: React.FormEvent) {
    e.preventDefault();
    setBusy("onboard");
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "onboard_property",
          name,
          slug,
          ownerEmail,
          ownerPassword,
          bookingMode: mode,
          locationLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Onboarding failed");
      setName("");
      setSlug("");
      setOwnerEmail("");
      setOwnerPassword("");
      setLocationLabel("");
      setMessage(`Onboarded ${data.property.name}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  async function toggleProperty(propertyId: string, nextActive: boolean) {
    setBusy(propertyId);
    await fetch("/api/admin/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_active",
        propertyId,
        isActive: nextActive,
      }),
    });
    setBusy(null);
    router.refresh();
  }

  async function runMaintenanceJob(endpoint: string, label: string) {
    setBusy(endpoint);
    setMessage(null);
    setError(null);
    const res = await fetch(endpoint, { method: "POST" });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error || `${label} failed`);
      return;
    }
    setMessage(`${label}: ${JSON.stringify(data)}`);
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background pb-14">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-semibold">
                Platform Super-Admin Console
              </h1>
              <p className="text-xs text-muted-foreground">
                Multi-tenant onboarding, subscriptions & privacy cron controls
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/dashboard">
              <ArrowLeft className="h-3.5 w-3.5" />
              Property Dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {message}
          </div>
        )}

        {/* Automated Jobs Manual Controls */}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy === "/api/cron/purge-ids"}
            onClick={() =>
              runMaintenanceJob("/api/cron/purge-ids", "30-Day ID Purge")
            }
          >
            <Trash2 className="h-4 w-4 text-destructive" />
            Run 30-Day ID Purge Sweep
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy === "/api/cron/checkout-reminders"}
            onClick={() =>
              runMaintenanceJob(
                "/api/cron/checkout-reminders",
                "Checkout Reminder Sweep"
              )
            }
          >
            <Bell className="h-4 w-4 text-accent" />
            Run 30-Min Checkout Reminder Sweep
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Onboard New Tenant */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-primary" />
                Onboard Homestay / Villa
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleOnboard} className="space-y-3">
                <div className="space-y-1">
                  <Label>Property Name *</Label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Cloud Valley Retreat"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Slug</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="cloud-valley"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Location</Label>
                  <Input
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Munnar, Kerala"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Mode</Label>
                  <select
                    className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value as "ROOM" | "VILLA")
                    }
                  >
                    <option value="ROOM">Homestay (ROOM)</option>
                    <option value="VILLA">Entire Villa (VILLA)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Owner Email *</Label>
                  <Input
                    required
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="owner@cloudvalley.in"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Owner Password (if new user)</Label>
                  <Input
                    type="password"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="Min 6 chars"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={busy === "onboard"}
                >
                  {busy === "onboard" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Onboard Tenant
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Tenant Directory */}
          <div className="lg:col-span-2 space-y-3">
            <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Active & Suspended Tenants ({properties.length})
            </h2>

            {properties.map((p) => (
              <Card key={p.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-lg font-semibold">
                        {p.name}
                      </span>
                      <Badge variant={p.is_active ? "success" : "danger"}>
                        {p.is_active ? "ACTIVE" : "SUSPENDED"}
                      </Badge>
                      <Badge variant="secondary">{p.booking_mode}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      /{p.slug} • {p.location_label || "India"} • Owner:{" "}
                      {p.owner_email || "Seed / Unassigned"}
                    </div>
                    <div className="text-xs font-medium text-foreground">
                      {p.roomsCount} rooms • {p.bookingsCount} bookings •{" "}
                      {p.storedIdsCount} stored ID files
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/stay/${p.slug}`} target="_blank">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Stay
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={p.is_active ? "destructive" : "default"}
                      disabled={busy === p.id}
                      onClick={() => toggleProperty(p.id, !p.is_active)}
                    >
                      {p.is_active ? "Suspend" : "Activate"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
