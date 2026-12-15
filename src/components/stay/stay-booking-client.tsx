"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BedDouble,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Home,
  Loader2,
  Mail,
  MapPin,
  MessageSquareHeart,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  calculateDepositSplit,
  calculateNights,
  combineDateAndTimeIST,
  formatINR,
} from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IdUploadField } from "@/components/shared/id-upload-field";
import { UpiQrCard } from "@/components/shared/upi-qr-card";
import { BrandMark } from "@/components/shared/brand-mark";
import { BrandWrapper } from "@/components/shared/brand-wrapper";

export interface PublicPropertyData {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  location_label: string | null;
  address: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  google_maps_url: string | null;
  booking_mode: "ROOM" | "VILLA";
  villa_base_price: number;
  villa_max_guests: number;
  amenities: string[];
  photos: string[];
  default_checkin_time: string;
  default_checkout_time: string;
  deposit_percent: number;
  payment_mode: "UPI_QR" | "RAZORPAY" | "BOTH";
  upi_id: string | null;
  upi_payee_name: string | null;
  require_id_online: boolean;
  logo_url: string | null;
  primary_color: string;
  support_email: string | null;
  custom_domain: string | null;
  isWhiteLabel: boolean;
}

export interface PublicRoomData {
  id: string;
  name: string;
  room_number: string | null;
  bed_type: string | null;
  view_type: string | null;
  description: string | null;
  base_price: number;
  max_guests: number;
  amenities: string[];
  photos: string[];
  status: string;
}

interface GuestDraft {
  key: string;
  full_name: string;
  guest_type: "ADULT" | "CHILD";
  age: string;
  gender: string;
  id_type: string;
  id_number: string;
  id_storage_path: string | null;
}

interface AvailabilityItem {
  room_id: string;
  is_available: boolean;
  unavailable_reason: string | null;
}

export function StayBookingClient({
  property,
  rooms,
  initialDates,
  initialHoldToken,
}: {
  property: PublicPropertyData;
  rooms: PublicRoomData[];
  initialDates: { minDate: string; checkinDate: string; checkoutDate: string };
  initialHoldToken: string;
}) {
  const [checkinDate, setCheckinDate] = useState(initialDates.checkinDate);
  const [checkoutDate, setCheckoutDate] = useState(initialDates.checkoutDate);
  const [arrivalTime, setArrivalTime] = useState(
    property.default_checkin_time.slice(0, 5) || "13:00"
  );

  const [availability, setAvailability] = useState<
    Record<string, AvailabilityItem>
  >({});
  const [loadedAvailKey, setLoadedAvailKey] = useState("");

  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(() =>
    property.booking_mode === "VILLA" && rooms[0] ? [rooms[0].id] : []
  );
  const [holdToken] = useState(initialHoldToken);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [step, setStep] = useState<"SELECT" | "CHECKOUT" | "CONFIRMED">(
    "SELECT"
  );

  // Guest form state
  const [primaryName, setPrimaryName] = useState("");
  const [primaryPhone, setPrimaryPhone] = useState("");
  const [primaryEmail, setPrimaryEmail] = useState("");
  const [primaryCity, setPrimaryCity] = useState("");
  const [primaryAddress, setPrimaryAddress] = useState("");
  const [caretakerNote, setCaretakerNote] = useState("");
  const [guests, setGuests] = useState<GuestDraft[]>([
    {
      key: "primary",
      full_name: "",
      guest_type: "ADULT",
      age: "",
      gender: "Prefer not to say",
      id_type: "AADHAAR",
      id_number: "",
      id_storage_path: null,
    },
  ]);

  const [paymentMethod, setPaymentMethod] = useState<"UPI_QR" | "RAZORPAY">(
    "UPI_QR"
  );
  const [upiTransactionRef, setUpiTransactionRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirmedResult, setConfirmedResult] = useState<{
    bookingCode: string;
    status: string;
    depositAmount: number;
    balanceAmount: number;
    totalAmount: number;
  } | null>(null);

  const checkinIso = useMemo(
    () => combineDateAndTimeIST(checkinDate, property.default_checkin_time),
    [checkinDate, property.default_checkin_time]
  );
  const checkoutIso = useMemo(
    () => combineDateAndTimeIST(checkoutDate, property.default_checkout_time),
    [checkoutDate, property.default_checkout_time]
  );
  const nights = useMemo(
    () => calculateNights(checkinIso, checkoutIso),
    [checkinIso, checkoutIso]
  );

  const currentAvailKey = `${property.id}:${checkinIso}:${checkoutIso}`;
  const checkingAvail =
    Boolean(checkinDate && checkoutDate && nights > 0) &&
    loadedAvailKey !== currentAvailKey;

  function handlePrimaryNameChange(value: string) {
    setPrimaryName(value);
    setGuests((prev) => {
      if (!prev[0]) return prev;
      return [{ ...prev[0], full_name: value }, ...prev.slice(1)];
    });
  }

  // Live availability polling whenever dates change
  useEffect(() => {
    if (!checkinDate || !checkoutDate || nights <= 0) return;
    let active = true;
    fetch("/api/public/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: property.id,
        checkin: checkinIso,
        checkout: checkoutIso,
        holdToken,
      }),
    })
      .then((res) => res.json())
      .then((data: { availability?: AvailabilityItem[] }) => {
        if (!active || !data.availability) return;
        const map: Record<string, AvailabilityItem> = {};
        for (const item of data.availability) {
          map[item.room_id] = item;
        }
        setAvailability(map);
        setSelectedRoomIds((prev) =>
          prev.filter((id) => map[id]?.is_available !== false)
        );
      })
      .finally(() => {
        if (active) setLoadedAvailKey(currentAvailKey);
      });

    return () => {
      active = false;
    };
  }, [
    property.id,
    checkinDate,
    checkoutDate,
    checkinIso,
    checkoutIso,
    nights,
    holdToken,
    currentAvailKey,
  ]);

  // 10-minute soft-lock countdown
  useEffect(() => {
    if (!holdExpiresAt) return;
    const timer = setInterval(() => {
      const diff = Math.max(
        0,
        Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
      if (diff === 0 && step === "CHECKOUT") {
        setError(
          "Your 10-minute room hold expired. Please re-verify availability."
        );
        setStep("SELECT");
        setHoldExpiresAt(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt, step]);

  const selectedRooms = useMemo(
    () => rooms.filter((r) => selectedRoomIds.includes(r.id)),
    [rooms, selectedRoomIds]
  );

  const pricing = useMemo(() => {
    const nightlyRate =
      property.booking_mode === "VILLA" && Number(property.villa_base_price) > 0
        ? Number(property.villa_base_price)
        : selectedRooms.reduce((sum, r) => sum + Number(r.base_price), 0);
    const total = nightlyRate * Math.max(1, nights);
    return {
      nightlyRate,
      ...calculateDepositSplit(total, property.deposit_percent || 20),
    };
  }, [property, selectedRooms, nights]);

  function toggleRoom(roomId: string) {
    const item = availability[roomId];
    if (item && !item.is_available) return;

    if (property.booking_mode === "VILLA") {
      setSelectedRoomIds([roomId]);
      return;
    }

    setSelectedRoomIds((prev) =>
      prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId]
    );
  }

  async function handleProceedToCheckout() {
    setError(null);
    if (nights <= 0) {
      setError("Check-out date must be after check-in date.");
      return;
    }
    if (selectedRoomIds.length === 0) {
      setError("Please select at least one available room to continue.");
      return;
    }

    setLocking(true);
    try {
      const res = await fetch("/api/public/holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          roomIds: selectedRoomIds,
          holdToken,
          checkin: checkinIso,
          checkout: checkoutIso,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not lock selected room(s).");
      }
      setHoldExpiresAt(data.expiresAt);
      setSecondsLeft(
        Math.max(
          0,
          Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000)
        )
      );
      setStep("CHECKOUT");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not hold room");
    } finally {
      setLocking(false);
    }
  }

  async function handleBackToRooms() {
    setStep("SELECT");
    setError(null);
    setHoldExpiresAt(null);
    setSecondsLeft(0);
    await fetch("/api/public/holds", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ holdToken }),
    }).catch(() => {});
  }

  function addCoTraveler() {
    setGuests((prev) => [
      ...prev,
      {
        key: `guest-${Date.now()}-${prev.length}`,
        full_name: "",
        guest_type: "ADULT",
        age: "",
        gender: "Prefer not to say",
        id_type: "AADHAAR",
        id_number: "",
        id_storage_path: null,
      },
    ]);
  }

  function updateGuest(index: number, patch: Partial<GuestDraft>) {
    setGuests((prev) =>
      prev.map((g, i) => (i === index ? { ...g, ...patch } : g))
    );
  }

  function removeGuest(index: number) {
    if (index === 0) return;
    setGuests((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!primaryName.trim() || !primaryPhone.trim()) {
      setError("Primary guest full name and WhatsApp phone are required.");
      return;
    }

    if (property.require_id_online) {
      const missingId = guests.some(
        (g) => g.guest_type === "ADULT" && !g.id_storage_path
      );
      if (missingId) {
        setError(
          "This property requires a Government ID upload for every adult guest during online booking."
        );
        return;
      }
    }

    if (paymentMethod === "UPI_QR" && upiTransactionRef.trim().length < 6) {
      setError(
        "Please complete the 20% UPI deposit and enter the UPI Transaction ID / UTR."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          roomIds: selectedRoomIds,
          holdToken,
          checkin: checkinIso,
          checkout: checkoutIso,
          expectedArrivalTime: arrivalTime,
          primaryGuestName: primaryName.trim(),
          primaryGuestPhone: primaryPhone.trim(),
          primaryGuestEmail: primaryEmail.trim(),
          primaryGuestCity: primaryCity.trim(),
          primaryGuestAddress: primaryAddress.trim(),
          caretakerNote: caretakerNote.trim(),
          paymentMethod,
          upiTransactionRef: upiTransactionRef.trim(),
          guests: guests
            .filter((g) => g.full_name.trim())
            .map((g, idx) => ({
              full_name: g.full_name.trim(),
              guest_type: g.guest_type,
              age: g.age ? Number(g.age) : null,
              gender: g.gender || null,
              phone: idx === 0 ? primaryPhone.trim() : null,
              address: primaryAddress.trim() || primaryCity.trim() || null,
              nationality: "Indian",
              id_type: g.id_type || null,
              id_number: g.id_number.trim() || null,
              id_storage_path: g.id_storage_path,
              is_primary: idx === 0,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not create booking.");
      }

      setConfirmedResult(data);
      setHoldExpiresAt(null);
      setStep("CONFIRMED");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setSubmitting(false);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const checkinHref = property.isWhiteLabel
    ? "/checkin"
    : `/checkin/${property.slug}`;
  const homeHref = property.isWhiteLabel ? "/" : `/stay/${property.slug}`;

  return (
    <BrandWrapper
      primaryColor={property.primary_color}
      className="min-h-screen bg-background pb-16 flex flex-col"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href={homeHref} className="flex items-center gap-3 min-w-0">
            <BrandMark
              name={property.name}
              logoUrl={property.logo_url}
              size="md"
            />
            <div className="min-w-0">
              <div className="truncate font-serif text-base font-semibold text-foreground sm:text-lg">
                {property.name}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                <MapPin className="h-3 w-3 shrink-0 text-accent" />
                <span className="truncate">
                  {property.location_label || property.address || "Direct Booking"}
                </span>
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {property.booking_mode === "VILLA"
                ? "Entire Villa"
                : "Room-by-Room"}
            </Badge>
            <Button asChild variant="outline" size="sm">
              <Link href={checkinHref}>
                <QrCode className="h-3.5 w-3.5" />
                Desk QR Check-in
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full flex-1 max-w-6xl px-4 pt-6 sm:px-6 space-y-8">
        {step === "CONFIRMED" && confirmedResult ? (
          <Card className="mx-auto max-w-2xl border-emerald-200 bg-white animate-fade-up">
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <Badge variant="online" className="mx-auto mb-2">
                ONLINE BOOKING •{" "}
                {confirmedResult.status === "CONFIRMED"
                  ? "CONFIRMED"
                  : "PENDING 20% UPI VERIFICATION"}
              </Badge>
              <CardTitle className="text-2xl sm:text-3xl">
                Reservation Received!
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Save your booking code below. Show it or scan the front-desk QR
                code when you arrive at {property.name}.
              </p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-2xl border border-border bg-secondary/40 p-4 text-center">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  Booking Code
                </div>
                <div className="font-mono text-3xl font-bold tracking-wider text-primary mt-1">
                  {confirmedResult.bookingCode}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl border border-border p-3">
                  <div className="text-xs text-muted-foreground">Total Stay</div>
                  <div className="font-semibold text-foreground mt-0.5">
                    {formatINR(confirmedResult.totalAmount)}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <div className="text-xs text-emerald-800">
                    20% Advance Submitted
                  </div>
                  <div className="font-semibold text-emerald-900 mt-0.5">
                    {formatINR(confirmedResult.depositAmount)}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                  <div className="text-xs text-amber-800">
                    80% Due at Property
                  </div>
                  <div className="font-semibold text-amber-900 mt-0.5">
                    {formatINR(confirmedResult.balanceAmount)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 text-sm space-y-2">
                <div className="font-semibold text-foreground">
                  Arrival & Caretaker Contact
                </div>
                <p className="text-muted-foreground">
                  {property.address || property.location_label}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {property.google_maps_url && (
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={property.google_maps_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        Open Google Maps
                      </a>
                    </Button>
                  )}
                  {(property.whatsapp_number || property.phone) && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`tel:${property.whatsapp_number || property.phone}`}>
                        <Phone className="h-3.5 w-3.5" />
                        Call Caretaker ({property.whatsapp_number || property.phone})
                      </a>
                    </Button>
                  )}
                  <Button asChild size="sm">
                    <Link href={checkinHref}>
                      <QrCode className="h-3.5 w-3.5" />
                      Preview Self Check-In Portal
                    </Link>
                  </Button>
                  {property.support_email && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`mailto:${property.support_email}`}>
                        <Mail className="h-3.5 w-3.5" />
                        {property.support_email}
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Property Photo Showcase */}
            {step === "SELECT" && (
              <section className="space-y-4 animate-fade-up">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="relative h-64 sm:h-80 md:col-span-2 overflow-hidden rounded-2xl border border-border bg-secondary">
                    <Image
                      src={
                        property.photos[0] ||
                        "https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1400&q=80"
                      }
                      alt={property.name}
                      fill
                      priority
                      sizes="(max-width: 768px) 100vw, 66vw"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <Badge className="mb-2 bg-white/90 text-primary border-0">
                        {property.booking_mode === "VILLA"
                          ? "Direct Entire-Villa Booking • 0% OTA Fee"
                          : "Direct Room Booking • 0% OTA Fee"}
                      </Badge>
                      <h1 className="font-serif text-2xl sm:text-4xl font-semibold">
                        {property.name}
                      </h1>
                      {property.tagline && (
                        <p className="text-sm text-white/90 mt-1">
                          {property.tagline}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
                    {[1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="relative h-32 md:h-[154px] overflow-hidden rounded-2xl border border-border bg-secondary"
                      >
                        <Image
                          src={
                            property.photos[idx] ||
                            property.photos[0] ||
                            "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80"
                          }
                          alt={`${property.name} gallery ${idx + 1}`}
                          fill
                          sizes="(max-width: 768px) 50vw, 33vw"
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Description & Amenities */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-3">
                    {property.description && (
                      <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                        {property.description}
                      </p>
                    )}
                    {property.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {property.amenities.map((amenity) => (
                          <span
                            key={amenity}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground"
                          >
                            <Sparkles className="h-3 w-3 text-accent" />
                            {amenity}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <Card className="bg-white/80">
                    <CardContent className="p-4 text-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Check-in</span>
                        <span className="font-semibold">
                          {property.default_checkin_time.slice(0, 5)} IST
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Check-out</span>
                        <span className="font-semibold">
                          {property.default_checkout_time.slice(0, 5)} IST
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Advance to Reserve
                        </span>
                        <span className="font-semibold text-accent">
                          {property.deposit_percent}% via UPI / Gateway
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </section>
            )}

            {/* 10-Min Hold Timer Banner during Checkout */}
            {step === "CHECKOUT" && holdExpiresAt && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 animate-pulse-ring">
                <div className="flex items-center gap-2.5 text-sm">
                  <Clock className="h-4 w-4 text-accent shrink-0" />
                  <span>
                    Room(s) held exclusively for you for{" "}
                    <strong className="font-mono text-base text-accent">
                      {mm}:{ss}
                    </strong>{" "}
                    to prevent double booking.
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleBackToRooms}
                >
                  Change Room / Dates
                </Button>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                {error}
              </div>
            )}

            {step === "SELECT" ? (
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Left: Date Picker + Room Selector */}
                <div className="lg:col-span-2 space-y-5">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Calendar className="h-4 w-4 text-primary" />
                        Select Stay Dates & Arrival Time
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="checkin-date">Check-in Date</Label>
                        <Input
                          id="checkin-date"
                          type="date"
                          value={checkinDate}
                          min={initialDates.minDate}
                          onChange={(e) => setCheckinDate(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="checkout-date">Check-out Date</Label>
                        <Input
                          id="checkout-date"
                          type="date"
                          value={checkoutDate}
                          min={checkinDate}
                          onChange={(e) => setCheckoutDate(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="arrival-time">
                          Expected Arrival Time
                        </Label>
                        <Input
                          id="arrival-time"
                          type="time"
                          value={arrivalTime}
                          onChange={(e) => setArrivalTime(e.target.value)}
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif text-xl font-semibold">
                        {property.booking_mode === "VILLA"
                          ? "Entire Private Villa"
                          : "Choose Available Room(s)"}
                      </h2>
                      {checkingAvail && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Checking live availability...
                        </span>
                      )}
                    </div>

                    {rooms.map((room) => {
                      const avail = availability[room.id];
                      const isAvailable = avail ? avail.is_available : true;
                      const isSelected = selectedRoomIds.includes(room.id);
                      const displayPrice =
                        property.booking_mode === "VILLA" &&
                        Number(property.villa_base_price) > 0
                          ? Number(property.villa_base_price)
                          : Number(room.base_price);

                      return (
                        <div
                          key={room.id}
                          onClick={() => isAvailable && toggleRoom(room.id)}
                          className={`group rounded-2xl border p-4 transition-all ${
                            !isAvailable
                              ? "border-border bg-muted/60 opacity-60 cursor-not-allowed"
                              : isSelected
                              ? "border-primary bg-primary/[0.04] ring-2 ring-primary/25 cursor-pointer"
                              : "border-border bg-card hover:border-primary/40 cursor-pointer"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row gap-4">
                            <div className="relative h-40 sm:h-32 sm:w-44 shrink-0 overflow-hidden rounded-xl bg-secondary">
                              <Image
                                src={
                                  room.photos[0] ||
                                  property.photos[0] ||
                                  "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80"
                                }
                                alt={room.name}
                                fill
                                sizes="(max-width: 640px) 100vw, 180px"
                                className="object-cover"
                              />
                            </div>

                            <div className="flex-1 flex flex-col justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <h3 className="font-serif text-lg font-semibold text-foreground">
                                      {room.name}
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                      {room.bed_type && (
                                        <span className="inline-flex items-center gap-1">
                                          <BedDouble className="h-3.5 w-3.5" />
                                          {room.bed_type}
                                        </span>
                                      )}
                                      {room.view_type && (
                                        <span className="inline-flex items-center gap-1">
                                          <Eye className="h-3.5 w-3.5" />
                                          {room.view_type}
                                        </span>
                                      )}
                                      <span className="inline-flex items-center gap-1">
                                        <Users className="h-3.5 w-3.5" />
                                        Up to{" "}
                                        {property.booking_mode === "VILLA"
                                          ? property.villa_max_guests
                                          : room.max_guests}{" "}
                                        guests
                                      </span>
                                    </div>
                                  </div>

                                  <div className="text-right">
                                    <div className="font-serif text-xl font-semibold text-primary">
                                      {formatINR(displayPrice)}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                      per night
                                    </div>
                                  </div>
                                </div>

                                {room.description && (
                                  <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                                    {room.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="flex flex-wrap gap-1.5">
                                  {room.amenities.slice(0, 4).map((am) => (
                                    <span
                                      key={am}
                                      className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
                                    >
                                      {am}
                                    </span>
                                  ))}
                                </div>

                                {!isAvailable ? (
                                  <Badge variant="danger">
                                    Unavailable ({avail?.unavailable_reason})
                                  </Badge>
                                ) : isSelected ? (
                                  <Badge variant="default">Selected</Badge>
                                ) : (
                                  <span className="text-xs font-semibold text-primary">
                                    Tap to select →
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Sticky Reservation Summary */}
                <Card className="lg:sticky lg:top-20">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Home className="h-4 w-4 text-primary" />
                      Booking Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="space-y-1.5 rounded-xl bg-secondary/50 p-3">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Nights</span>
                        <span className="font-semibold">
                          {nights > 0 ? `${nights} night(s)` : "Invalid dates"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Selected</span>
                        <span className="font-semibold text-right">
                          {selectedRooms.length > 0
                            ? selectedRooms.map((r) => r.name).join(", ")
                            : "None yet"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-border pt-3">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Total Stay Cost
                        </span>
                        <span className="font-semibold">
                          {formatINR(pricing.totalAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-accent font-semibold">
                        <span>
                          Mandatory {property.deposit_percent}% Advance Today
                        </span>
                        <span>{formatINR(pricing.depositAmount)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>80% Balance at Property</span>
                        <span>{formatINR(pricing.balanceAmount)}</span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="lg"
                      className="w-full"
                      disabled={
                        locking || selectedRoomIds.length === 0 || nights <= 0
                      }
                      onClick={handleProceedToCheckout}
                    >
                      {locking ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Locking room for 10 mins...
                        </>
                      ) : (
                        <>Reserve with {property.deposit_percent}% Advance →</>
                      )}
                    </Button>
                    <p className="text-[11px] text-center text-muted-foreground">
                      Locks selected room(s) for 10 minutes while you enter
                      guest details & UPI payment.
                    </p>
                  </CardContent>
                </Card>
              </section>
            ) : (
              /* STEP 2: Guest Details + Compressed ID Upload + Caretaker Note + 20% UPI Deposit */
              <form
                onSubmit={handleConfirmBooking}
                className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start animate-fade-up"
              >
                <div className="lg:col-span-2 space-y-6">
                  {/* Primary Guest */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Primary Guest Details</CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="p-name">Full Name *</Label>
                        <Input
                          id="p-name"
                          required
                          placeholder="e.g., Aarav Sharma"
                          value={primaryName}
                          onChange={(e) =>
                            handlePrimaryNameChange(e.target.value)
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="p-phone">
                          WhatsApp Phone Number *
                        </Label>
                        <Input
                          id="p-phone"
                          required
                          type="tel"
                          placeholder="+91 98765 43210"
                          value={primaryPhone}
                          onChange={(e) => setPrimaryPhone(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="p-email">Email (Optional)</Label>
                        <Input
                          id="p-email"
                          type="email"
                          placeholder="aarav@example.com"
                          value={primaryEmail}
                          onChange={(e) => setPrimaryEmail(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="p-city">Home City *</Label>
                        <Input
                          id="p-city"
                          required
                          placeholder="e.g., New Delhi"
                          value={primaryCity}
                          onChange={(e) => setPrimaryCity(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="p-address">
                          Residential Address (for Guest Register)
                        </Label>
                        <Input
                          id="p-address"
                          placeholder="House/Street, City, State"
                          value={primaryAddress}
                          onChange={(e) => setPrimaryAddress(e.target.value)}
                        />
                      </div>
                    </CardContent>
                  </Card>

                  {/* Co-Travelers & ID Upload */}
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle>Guests & Government ID Proofs</CardTitle>
                        <p className="text-xs text-muted-foreground mt-1">
                          {property.require_id_online
                            ? "Required for all adult guests before arrival."
                            : "Optional now (speeds up express QR check-in at arrival). Photos auto-compress to ~250 KB."}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addCoTraveler}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Guest
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {guests.map((guest, idx) => (
                        <div
                          key={guest.key}
                          className="rounded-xl border border-border bg-secondary/25 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                              {idx === 0
                                ? "Guest 1 (Primary)"
                                : `Guest ${idx + 1}`}
                            </span>
                            {idx > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => removeGuest(idx)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1 sm:col-span-2">
                              <Label>Full Name</Label>
                              <Input
                                value={guest.full_name}
                                readOnly={idx === 0}
                                placeholder="Co-traveler full name"
                                onChange={(e) =>
                                  updateGuest(idx, { full_name: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label>Guest Type</Label>
                              <select
                                className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                                value={guest.guest_type}
                                onChange={(e) =>
                                  updateGuest(idx, {
                                    guest_type: e.target.value as
                                      | "ADULT"
                                      | "CHILD",
                                  })
                                }
                              >
                                <option value="ADULT">Adult</option>
                                <option value="CHILD">Child</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <Label>Age</Label>
                              <Input
                                type="number"
                                min={0}
                                max={120}
                                placeholder="e.g., 29"
                                value={guest.age}
                                onChange={(e) =>
                                  updateGuest(idx, { age: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label>ID Type</Label>
                              <select
                                className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                                value={guest.id_type}
                                onChange={(e) =>
                                  updateGuest(idx, { id_type: e.target.value })
                                }
                              >
                                <option value="AADHAAR">Aadhaar Card</option>
                                <option value="PASSPORT">Passport</option>
                                <option value="DRIVING_LICENSE">
                                  Driving License
                                </option>
                                <option value="VOTER_ID">Voter ID</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <Label>ID Number</Label>
                              <Input
                                placeholder="Last 4 or ID number"
                                value={guest.id_number}
                                onChange={(e) =>
                                  updateGuest(idx, { id_number: e.target.value })
                                }
                              />
                            </div>
                          </div>

                          <IdUploadField
                            propertyId={property.id}
                            scopeKey={holdToken}
                            value={guest.id_storage_path}
                            onUploaded={(path) =>
                              updateGuest(idx, { id_storage_path: path })
                            }
                          />
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  {/* Caretaker Special Note */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <MessageSquareHeart className="h-4 w-4 text-accent" />
                        Special Note for Caretaker
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Textarea
                        placeholder="Any special requests or requirements for your room before arrival? (e.g., extra mattress, heater, baby crib, late check-in at 10 PM)"
                        value={caretakerNote}
                        onChange={(e) => setCaretakerNote(e.target.value)}
                      />
                    </CardContent>
                  </Card>

                  {/* 20% Mandatory Advance Payment */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        20% Advance Deposit to Lock Your Stay
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {property.payment_mode === "BOTH" && (
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              paymentMethod === "UPI_QR" ? "default" : "outline"
                            }
                            onClick={() => setPaymentMethod("UPI_QR")}
                          >
                            UPI QR (Instant)
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              paymentMethod === "RAZORPAY"
                                ? "default"
                                : "outline"
                            }
                            onClick={() => setPaymentMethod("RAZORPAY")}
                          >
                            Razorpay Gateway
                          </Button>
                        </div>
                      )}

                      {paymentMethod === "UPI_QR" ? (
                        <div className="space-y-4">
                          <UpiQrCard
                            propertyName={property.name}
                            logoUrl={property.logo_url}
                            primaryColor={property.primary_color}
                            upiId={property.upi_id || "staysync@okicici"}
                            payeeName={property.upi_payee_name || property.name}
                            depositAmount={pricing.depositAmount}
                            totalAmount={pricing.totalAmount}
                            balanceAmount={pricing.balanceAmount}
                            note={`${property.slug} ${property.deposit_percent}% advance`}
                          />
                          <div className="space-y-1.5">
                            <Label htmlFor="upi-ref">
                              UPI Transaction ID / 12-Digit UTR Number *
                            </Label>
                            <Input
                              id="upi-ref"
                              required
                              placeholder="e.g., 435109284712"
                              value={upiTransactionRef}
                              onChange={(e) =>
                                setUpiTransactionRef(e.target.value)
                              }
                            />
                            <p className="text-xs text-muted-foreground">
                              Your booking enters{" "}
                              <strong>Pending Verification</strong> and is
                              confirmed in one click by the owner/caretaker.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                          Razorpay live keys are not configured on this
                          deployment yet. Please switch to{" "}
                          <button
                            type="button"
                            className="font-semibold underline"
                            onClick={() => setPaymentMethod("UPI_QR")}
                          >
                            UPI QR
                          </button>{" "}
                          to pay the 20% advance now.
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Right Checkout Summary */}
                <Card className="lg:sticky lg:top-20">
                  <CardHeader>
                    <CardTitle>Price Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <div>
                        Check-in: <strong className="text-foreground">{checkinDate}</strong> ({arrivalTime})
                      </div>
                      <div>
                        Check-out: <strong className="text-foreground">{checkoutDate}</strong>
                      </div>
                      <div>
                        Rooms:{" "}
                        <strong className="text-foreground">
                          {selectedRooms.map((r) => r.name).join(", ")}
                        </strong>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-border pt-3">
                      <div className="flex justify-between">
                        <span>
                          {formatINR(pricing.nightlyRate)} × {nights} night(s)
                        </span>
                        <span className="font-semibold">
                          {formatINR(pricing.totalAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-accent font-semibold">
                        <span>20% Advance Deposit Now</span>
                        <span>{formatINR(pricing.depositAmount)}</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>80% Balance at Property</span>
                        <span>{formatINR(pricing.balanceAmount)}</span>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      variant="accent"
                      className="w-full"
                      disabled={submitting || paymentMethod === "RAZORPAY"}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Submitting Reservation...
                        </>
                      ) : (
                        `Submit 20% Deposit (${formatINR(pricing.depositAmount)})`
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </form>
            )}
          </>
        )}
      </main>
      <footer className="mx-auto mt-12 w-full max-w-6xl border-t border-border/70 px-4 pt-6 text-xs text-muted-foreground sm:px-6 flex flex-wrap items-center justify-between gap-2">
        <span>© {property.name}. Direct Reservations.</span>
        {property.support_email && (
          <a
            href={`mailto:${property.support_email}`}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <Mail className="h-3.5 w-3.5" />
            Support: {property.support_email}
          </a>
        )}
      </footer>
    </BrandWrapper>
  );
}
