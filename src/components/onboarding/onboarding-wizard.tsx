"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Globe,
  Loader2,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { createPropertyWithOwner } from "@/app/onboarding/actions";
import { slugify } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LogoUploadField } from "@/components/shared/logo-upload-field";

interface RoomDraft {
  key: string;
  name: string;
  room_number: string;
  bed_type: string;
  base_price: string;
  max_guests: string;
  ical_import_url: string;
}

export function OnboardingWizard({
  userEmail,
  rootDomain,
}: {
  userEmail: string | null;
  rootDomain: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Basics & Mode
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [locationLabel, setLocationLabel] = useState("");
  const [bookingMode, setBookingMode] = useState<"ROOM" | "VILLA">("ROOM");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [supportEmail, setSupportEmail] = useState(userEmail || "");

  // Step 2: Rooms / Villa & 20% UPI Deposit
  const [villaBasePrice, setVillaBasePrice] = useState("18000");
  const [villaMaxGuests, setVillaMaxGuests] = useState("8");
  const [upiId, setUpiId] = useState("");
  const [upiPayeeName, setUpiPayeeName] = useState("");
  const [rooms, setRooms] = useState<RoomDraft[]>([
    {
      key: "r-1",
      name: "Mountain View Suite",
      room_number: "101",
      bed_type: "King Bed",
      base_price: "4800",
      max_guests: "3",
      ical_import_url: "",
    },
  ]);

  // Step 3: White-Label & Custom Domain
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [primaryColor, setPrimaryColor] = useState("#1E3A2F");
  const [customDomain, setCustomDomain] = useState("");

  function handleNameChange(val: string) {
    setName(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
    if (!upiPayeeName) {
      setUpiPayeeName(val);
    }
  }

  function addRoom() {
    setRooms((prev) => [
      ...prev,
      {
        key: `r-${prev.length + 1}-${prev.map((r) => r.room_number).join("")}`,
        name: `Room ${101 + prev.length}`,
        room_number: String(101 + prev.length),
        bed_type: "Queen Bed",
        base_price: "4000",
        max_guests: "2",
        ical_import_url: "",
      },
    ]);
  }

  function updateRoom(idx: number, patch: Partial<RoomDraft>) {
    setRooms((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  }

  function removeRoom(idx: number) {
    if (rooms.length <= 1) return;
    setRooms((prev) => prev.filter((_, i) => i !== idx));
  }

  function goStep(next: 1 | 2 | 3) {
    setError(null);
    if (next > 1 && !name.trim()) {
      setError("Please enter your property name first.");
      return;
    }
    if (next > 1 && !slugify(slug || name)) {
      setError("Please enter a valid URL slug.");
      return;
    }
    setStep(next);
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result = await createPropertyWithOwner({
        name,
        slug: slug || name,
        locationLabel,
        bookingMode,
        description,
        phone,
        whatsappNumber,
        supportEmail,
        villaBasePrice: Number(villaBasePrice || 0),
        villaMaxGuests: Number(villaMaxGuests || 8),
        upiId,
        upiPayeeName: upiPayeeName || name,
        logoUrl,
        primaryColor,
        customDomain,
        rooms: rooms.map((r) => ({
          name: r.name,
          room_number: r.room_number,
          bed_type: r.bed_type,
          base_price: Number(r.base_price || 0),
          max_guests: Number(r.max_guests || 2),
          ical_import_url: r.ical_import_url.trim() || undefined,
        })),
      });

      if (!result.ok) {
        setError(result.error);
        setSubmitting(false);
        return;
      }

      router.push(`/dashboard?onboarded=${encodeURIComponent(result.slug)}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onboarding failed");
      setSubmitting(false);
    }
  }

  const effectiveSlug = slugify(slug || name) || "your-property";
  const displayDomain = rootDomain || "staysync.in";

  return (
    <div className="min-h-screen bg-background pb-16">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-serif text-lg font-bold"
            >
              S
            </Link>
            <div>
              <div className="font-serif text-lg font-semibold">
                Property Onboarding
              </div>
              <div className="text-xs text-muted-foreground">
                Signed in as {userEmail}
              </div>
            </div>
          </div>
          <Button asChild size="sm" variant="ghost">
            <Link href="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 space-y-6">
        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1 as const, label: "Basics & Mode", icon: Building2 },
            { num: 2 as const, label: "Rooms & 20% UPI", icon: Wallet },
            { num: 3 as const, label: "White-Label & DNS", icon: Globe },
          ].map((item) => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => goStep(item.num)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                {done ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <item.icon className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">
                  {item.num}. {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleFinish}>
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Step 1 — Property Basics & Mode</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-name">Property Name *</Label>
                    <Input
                      id="ob-name"
                      required
                      placeholder="Pine Valley Villa"
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-slug">Unique URL Slug *</Label>
                    <Input
                      id="ob-slug"
                      required
                      placeholder="pine-valley-villa"
                      value={slug}
                      onChange={(e) => {
                        setSlugEdited(true);
                        setSlug(slugify(e.target.value));
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-location">Location (City, State)</Label>
                    <Input
                      id="ob-location"
                      placeholder="Manali, Himachal Pradesh"
                      value={locationLabel}
                      onChange={(e) => setLocationLabel(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-mode">Booking Mode</Label>
                    <select
                      id="ob-mode"
                      className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                      value={bookingMode}
                      onChange={(e) =>
                        setBookingMode(e.target.value as "ROOM" | "VILLA")
                      }
                    >
                      <option value="ROOM">Room-by-Room (Homestay)</option>
                      <option value="VILLA">Entire Property (Villa)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-phone">Contact / Caretaker Phone</Label>
                    <Input
                      id="ob-phone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-whatsapp">WhatsApp Alert Number</Label>
                    <Input
                      id="ob-whatsapp"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ob-support">
                      Guest Support Email (shown on booking page & receipts)
                    </Label>
                    <Input
                      id="ob-support"
                      type="email"
                      placeholder="concierge@pinevalleyvilla.in"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ob-desc">Property Description</Label>
                    <Textarea
                      id="ob-desc"
                      placeholder="Describe your property, views, meals, and check-in atmosphere..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="button" onClick={() => goStep(2)}>
                    Next: Rooms & 20% Deposit
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  Step 2 — Rooms / Villa & 20% Advance Setup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="rounded-xl border border-border bg-secondary/35 p-4 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Mandatory 20% Advance Deposit (80% Due at Property)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="ob-upi">UPI ID (for 20% QR) *</Label>
                      <Input
                        id="ob-upi"
                        placeholder="pinevalley@okicici"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ob-payee">UPI Payee Name</Label>
                      <Input
                        id="ob-payee"
                        placeholder={name || "Property Payee Name"}
                        value={upiPayeeName}
                        onChange={(e) => setUpiPayeeName(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {bookingMode === "VILLA" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Whole-Villa Nightly Rate (INR) *</Label>
                      <Input
                        type="number"
                        min={500}
                        value={villaBasePrice}
                        onChange={(e) => setVillaBasePrice(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Villa Guests</Label>
                      <Input
                        type="number"
                        min={1}
                        value={villaMaxGuests}
                        onChange={(e) => setVillaMaxGuests(e.target.value)}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Initial Rooms</Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addRoom}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Room
                      </Button>
                    </div>

                    {rooms.map((room, idx) => (
                      <div
                        key={room.key}
                        className="rounded-xl border border-border p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <Badge variant="secondary">Room {idx + 1}</Badge>
                          {rooms.length > 1 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => removeRoom(idx)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <Input
                            placeholder="Room name"
                            value={room.name}
                            onChange={(e) =>
                              updateRoom(idx, { name: e.target.value })
                            }
                          />
                          <Input
                            placeholder="Room #"
                            value={room.room_number}
                            onChange={(e) =>
                              updateRoom(idx, { room_number: e.target.value })
                            }
                          />
                          <Input
                            type="number"
                            placeholder="Nightly INR"
                            value={room.base_price}
                            onChange={(e) =>
                              updateRoom(idx, { base_price: e.target.value })
                            }
                          />
                          <Input
                            type="number"
                            placeholder="Max guests"
                            value={room.max_guests}
                            onChange={(e) =>
                              updateRoom(idx, { max_guests: e.target.value })
                            }
                          />
                        </div>
                        <Input
                          placeholder="Optional Airbnb / Booking.com iCal import URL (.ics)"
                          value={room.ical_import_url}
                          onChange={(e) =>
                            updateRoom(idx, { ical_import_url: e.target.value })
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => goStep(1)}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button type="button" onClick={() => goStep(3)}>
                    Next: White-Label & Custom Domain
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  Step 3 — White-Label & Custom Domain Setup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Property Brand Logo (Optional)</Label>
                  <LogoUploadField
                    propertyId="onboarding"
                    propertyName={name || "StaySync"}
                    value={logoUrl}
                    onChange={setLogoUrl}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Primary Brand Color (Hex)</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        className="h-10 w-12 rounded-xl border border-border bg-white p-1"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(primaryColor)
                            ? primaryColor
                            : "#1E3A2F"
                        }
                        onChange={(e) => setPrimaryColor(e.target.value)}
                      />
                      <Input
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-domain">
                      Custom Domain (Optional, e.g., pinevalleyvilla.in)
                    </Label>
                    <Input
                      id="ob-domain"
                      placeholder="pinevalleyvilla.in"
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-secondary/40 p-4 text-xs space-y-2">
                  <div className="font-semibold text-foreground">
                    Instant Fallback Access + Custom Domain DNS Guide
                  </div>
                  <p className="text-muted-foreground">
                    Your booking page & QR check-in work immediately at{" "}
                    <span className="font-mono font-semibold text-foreground">
                      https://{effectiveSlug}.{displayDomain}
                    </span>{" "}
                    and{" "}
                    <span className="font-mono font-semibold text-foreground">
                      /stay/{effectiveSlug}
                    </span>
                    .
                  </p>
                  <p className="text-muted-foreground">
                    To connect a custom domain, add a{" "}
                    <strong>CNAME</strong> record pointing to{" "}
                    <code className="font-mono font-semibold text-foreground">
                      cname.vercel-dns.com
                    </code>{" "}
                    (or an <strong>A</strong> record to{" "}
                    <code className="font-mono font-semibold text-foreground">
                      76.76.21.21
                    </code>
                    ), then verify DNS anytime in Dashboard → Settings.
                  </p>
                </div>

                <div className="flex justify-between pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => goStep(2)}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button type="submit" size="lg" disabled={submitting}>
                    {submitting && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Launch Property & Open Dashboard
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </form>
      </main>
    </div>
  );
}
