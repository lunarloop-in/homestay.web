"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  combineDateAndTimeIST,
  formatDateTimeIST,
  formatINR,
} from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { IdUploadField } from "@/components/shared/id-upload-field";
import { BrandMark } from "@/components/shared/brand-mark";
import { BrandWrapper } from "@/components/shared/brand-wrapper";

interface CheckinProperty {
  id: string;
  name: string;
  slug: string;
  location_label: string | null;
  booking_mode: "ROOM" | "VILLA";
  default_checkout_time: string;
  logo_url: string | null;
  primary_color: string;
  support_email: string | null;
  isWhiteLabel: boolean;
}

interface CheckinRoom {
  id: string;
  name: string;
  room_number: string | null;
  base_price: number;
  max_guests: number;
}

interface LookupGuest {
  id: string;
  fullName: string;
  guestType: string;
  age: number | null;
  idType: string | null;
  idNumber: string | null;
  hasIdUploaded: boolean;
  isPrimary: boolean;
  newIdPath?: string | null;
  newIdType?: string;
  newIdNumber?: string;
}

interface MatchedBooking {
  id: string;
  bookingCode: string;
  status: string;
  paymentStatus: string;
  primaryGuestName: string;
  primaryGuestPhone: string;
  primaryGuestAddress: string | null;
  checkinDatetime: string;
  checkoutDatetime: string;
  caretakerNote: string | null;
  totalAmount: number;
  depositAmount: number;
  balanceAmount: number;
  rooms: Array<{ id: string; name: string; room_number: string | null }>;
  guests: LookupGuest[];
}

interface WalkinGuestDraft {
  key: string;
  full_name: string;
  guest_type: "ADULT" | "CHILD";
  age: string;
  id_type: string;
  id_number: string;
  id_storage_path: string | null;
}

export function CheckinPortalClient({
  property,
  rooms,
  initialDates,
  initialScopeKey,
}: {
  property: CheckinProperty;
  rooms: CheckinRoom[];
  initialDates: { today: string; tomorrow: string };
  initialScopeKey: string;
}) {
  const [scopeKey] = useState(initialScopeKey);
  const [tab, setTab] = useState<"online" | "walkin">("online");
  const [error, setError] = useState<string | null>(null);
  const [doneCode, setDoneCode] = useState<string | null>(null);

  // Path 1: Online Lookup state
  const [lookupCode, setLookupCode] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [searching, setSearching] = useState(false);
  const [matchedBooking, setMatchedBooking] = useState<MatchedBooking | null>(
    null
  );
  const [completingOnline, setCompletingOnline] = useState(false);

  // Path 2: Walk-in state
  const [walkinCheckinDate, setWalkinCheckinDate] = useState(
    initialDates.today
  );
  const [walkinCheckinTime, setWalkinCheckinTime] = useState("13:00");
  const [walkinCheckoutDate, setWalkinCheckoutDate] = useState(
    initialDates.tomorrow
  );
  const [walkinCheckoutTime, setWalkinCheckoutTime] = useState(
    property.default_checkout_time.slice(0, 5) || "11:00"
  );
  const [availMap, setAvailMap] = useState<Record<string, boolean>>({});
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(() =>
    property.booking_mode === "VILLA" && rooms[0] ? [rooms[0].id] : []
  );
  const [walkinName, setWalkinName] = useState("");
  const [walkinPhone, setWalkinPhone] = useState("");
  const [walkinAddress, setWalkinAddress] = useState("");
  const [walkinNote, setWalkinNote] = useState("");
  const [walkinGuests, setWalkinGuests] = useState<WalkinGuestDraft[]>([
    {
      key: "w-primary",
      full_name: "",
      guest_type: "ADULT",
      age: "",
      id_type: "AADHAAR",
      id_number: "",
      id_storage_path: null,
    },
  ]);
  const [submittingWalkin, setSubmittingWalkin] = useState(false);

  function handleWalkinNameChange(value: string) {
    setWalkinName(value);
    setWalkinGuests((prev) =>
      prev[0] ? [{ ...prev[0], full_name: value }, ...prev.slice(1)] : prev
    );
  }

  useEffect(() => {
    if (tab !== "walkin") return;
    const checkin = combineDateAndTimeIST(walkinCheckinDate, walkinCheckinTime);
    const checkout = combineDateAndTimeIST(
      walkinCheckoutDate,
      walkinCheckoutTime
    );
    fetch("/api/public/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: property.id,
        checkin,
        checkout,
      }),
    })
      .then((res) => res.json())
      .then((data: { availability?: Array<{ room_id: string; is_available: boolean }> }) => {
        if (!data.availability) return;
        const map: Record<string, boolean> = {};
        for (const row of data.availability) map[row.room_id] = row.is_available;
        setAvailMap(map);
      })
      .catch(() => {});
  }, [
    tab,
    property.id,
    walkinCheckinDate,
    walkinCheckinTime,
    walkinCheckoutDate,
    walkinCheckoutTime,
  ]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSearching(true);
    try {
      const res = await fetch("/api/checkin/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          bookingCode: lookupCode.trim(),
          phone: lookupPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Booking not found");
      setMatchedBooking(data.booking);
    } catch (err) {
      setMatchedBooking(null);
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setSearching(false);
    }
  }

  async function handleCompleteOnlineCheckin() {
    if (!matchedBooking) return;
    setError(null);
    setCompletingOnline(true);
    try {
      const res = await fetch("/api/checkin/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ONLINE_CHECKIN",
          propertyId: property.id,
          bookingId: matchedBooking.id,
          phone: lookupPhone.trim(),
          guests: matchedBooking.guests.map((g) => ({
            id: g.id,
            full_name: g.fullName,
            guest_type: g.guestType,
            id_type: g.newIdType || g.idType,
            id_number: g.newIdNumber || g.idNumber,
            id_storage_path: g.newIdPath || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check-in failed");
      setDoneCode(data.bookingCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed");
    } finally {
      setCompletingOnline(false);
    }
  }

  function toggleWalkinRoom(roomId: string) {
    if (availMap[roomId] === false) return;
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

  async function handleWalkinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (selectedRoomIds.length === 0) {
      setError("Please select at least one available room.");
      return;
    }

    setSubmittingWalkin(true);
    try {
      const res = await fetch("/api/checkin/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "WALKIN_CHECKIN",
          propertyId: property.id,
          roomIds: selectedRoomIds,
          checkin: combineDateAndTimeIST(walkinCheckinDate, walkinCheckinTime),
          checkout: combineDateAndTimeIST(
            walkinCheckoutDate,
            walkinCheckoutTime
          ),
          primaryGuestName: walkinName.trim(),
          primaryGuestPhone: walkinPhone.trim(),
          primaryGuestAddress: walkinAddress.trim(),
          caretakerNote: walkinNote.trim(),
          paymentMethod: "PAY_AT_PROPERTY",
          guests: walkinGuests
            .filter((g) => g.full_name.trim())
            .map((g, idx) => ({
              full_name: g.full_name.trim(),
              guest_type: g.guest_type,
              age: g.age ? Number(g.age) : null,
              phone: idx === 0 ? walkinPhone.trim() : null,
              address: walkinAddress.trim(),
              id_type: g.id_type,
              id_number: g.id_number.trim() || null,
              id_storage_path: g.id_storage_path,
              is_primary: idx === 0,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Walk-in check-in failed");
      setDoneCode(data.bookingCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Walk-in failed");
    } finally {
      setSubmittingWalkin(false);
    }
  }

  const stayHref = property.isWhiteLabel ? "/" : `/stay/${property.slug}`;

  return (
    <BrandWrapper
      primaryColor={property.primary_color}
      className="min-h-screen bg-background pb-14 flex flex-col"
    >
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark
              name={property.name}
              logoUrl={property.logo_url}
              size="md"
            />
            <div className="min-w-0">
              <div className="font-serif text-base font-semibold truncate">
                {property.name}
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                <MapPin className="h-3 w-3 text-accent shrink-0" />
                Front-Desk Digital Check-in
              </div>
            </div>
          </div>
          <Button asChild size="sm" variant="ghost">
            <Link href={stayHref}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Stay Page
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full flex-1 max-w-2xl px-4 pt-6 space-y-5">
        {doneCode ? (
          <Card className="border-emerald-200 bg-white text-center animate-fade-up">
            <CardContent className="p-7 space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="font-serif text-2xl font-semibold">
                You&apos;re Checked In!
              </h1>
              <p className="text-sm text-muted-foreground">
                Welcome to {property.name}. Please show this confirmation at
                reception so our caretaker can hand over your room key.
              </p>
              <div className="rounded-xl bg-secondary/50 p-4">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  Check-in Code
                </div>
                <div className="font-mono text-2xl font-bold text-primary mt-1">
                  {doneCode}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDoneCode(null);
                  setMatchedBooking(null);
                }}
              >
                Start Another Check-in
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                {error}
              </div>
            )}

            <Tabs
              value={tab}
              onValueChange={(v) => {
                setError(null);
                setTab(v as "online" | "walkin");
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="online">I Already Booked Online</TabsTrigger>
                <TabsTrigger value="walkin">
                  Walk-in / Offline Check-in
                </TabsTrigger>
              </TabsList>

              {/* PATH 1: ONLINE BOOKING CHECK-IN */}
              <TabsContent value="online" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      Find Your Online Reservation
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleLookup} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="lookup-phone">
                            Registered Phone Number *
                          </Label>
                          <Input
                            id="lookup-phone"
                            required
                            placeholder="+91 98765 43210"
                            value={lookupPhone}
                            onChange={(e) => setLookupPhone(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="lookup-code">
                            Booking ID (Optional)
                          </Label>
                          <Input
                            id="lookup-code"
                            placeholder="STY-XXXXXX"
                            value={lookupCode}
                            onChange={(e) => setLookupCode(e.target.value)}
                          />
                        </div>
                      </div>
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={searching}
                      >
                        {searching ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Search className="h-4 w-4" />
                        )}
                        Pull Up My Booking
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                {matchedBooking && (
                  <Card className="border-primary/25 animate-fade-up">
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Badge variant="online">
                            {matchedBooking.bookingCode}
                          </Badge>
                          <CardTitle className="mt-1.5">
                            Welcome, {matchedBooking.primaryGuestName}
                          </CardTitle>
                        </div>
                        <Badge
                          variant={
                            matchedBooking.paymentStatus === "DEPOSIT_PAID" ||
                            matchedBooking.paymentStatus === "FULLY_PAID"
                              ? "success"
                              : "warning"
                          }
                        >
                          {matchedBooking.paymentStatus.replace(/_/g, " ")}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm">
                      <div className="rounded-xl bg-secondary/40 p-3.5 space-y-1">
                        <div>
                          Rooms:{" "}
                          <strong>
                            {matchedBooking.rooms
                              .map((r) => r.name)
                              .join(", ")}
                          </strong>
                        </div>
                        <div>
                          Check-out:{" "}
                          <strong>
                            {formatDateTimeIST(matchedBooking.checkoutDatetime)}
                          </strong>
                        </div>
                        <div>
                          80% Balance Due at Property:{" "}
                          <strong className="text-accent">
                            {formatINR(matchedBooking.balanceAmount)}
                          </strong>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="font-semibold">
                          Verify Guests & Upload Any Missing IDs
                        </div>
                        {matchedBooking.guests.map((guest, idx) => (
                          <div
                            key={guest.id}
                            className="rounded-xl border border-border p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium">
                                {guest.fullName} ({guest.guestType})
                              </span>
                              {guest.hasIdUploaded || guest.newIdPath ? (
                                <Badge variant="success">ID On File</Badge>
                              ) : (
                                <Badge variant="warning">ID Needed</Badge>
                              )}
                            </div>
                            {!guest.hasIdUploaded && (
                              <IdUploadField
                                propertyId={property.id}
                                scopeKey={matchedBooking.id}
                                value={guest.newIdPath ?? null}
                                onUploaded={(path) => {
                                  setMatchedBooking((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          guests: prev.guests.map((g, i) =>
                                            i === idx
                                              ? { ...g, newIdPath: path }
                                              : g
                                          ),
                                        }
                                      : null
                                  );
                                }}
                              />
                            )}
                          </div>
                        ))}
                      </div>

                      <Button
                        type="button"
                        size="lg"
                        className="w-full"
                        disabled={completingOnline}
                        onClick={handleCompleteOnlineCheckin}
                      >
                        {completingOnline ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserCheck className="h-4 w-4" />
                        )}
                        Complete Check-in
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* PATH 2: WALK-IN / OFFLINE CHECK-IN */}
              <TabsContent value="walkin">
                <form onSubmit={handleWalkinSubmit} className="space-y-4">
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Walk-in QR check-ins immediately alert the on-site
                      caretaker to confirm your presence at reception and hand
                      over keys.
                    </span>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        1. Stay Window & Room Selection
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Check-in Date</Label>
                          <Input
                            type="date"
                            value={walkinCheckinDate}
                            onChange={(e) =>
                              setWalkinCheckinDate(e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Check-in Time</Label>
                          <Input
                            type="time"
                            value={walkinCheckinTime}
                            onChange={(e) =>
                              setWalkinCheckinTime(e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Checkout Date</Label>
                          <Input
                            type="date"
                            value={walkinCheckoutDate}
                            min={walkinCheckinDate}
                            onChange={(e) =>
                              setWalkinCheckoutDate(e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Checkout Time</Label>
                          <Input
                            type="time"
                            value={walkinCheckoutTime}
                            onChange={(e) =>
                              setWalkinCheckoutTime(e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Select Available Room(s) *</Label>
                        <div className="grid grid-cols-1 gap-2">
                          {rooms.map((room) => {
                            const available = availMap[room.id] !== false;
                            const selected = selectedRoomIds.includes(room.id);
                            return (
                              <button
                                key={room.id}
                                type="button"
                                disabled={!available}
                                onClick={() => toggleWalkinRoom(room.id)}
                                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                                  !available
                                    ? "bg-muted opacity-55 cursor-not-allowed"
                                    : selected
                                    ? "border-primary bg-primary/[0.06] ring-1 ring-primary"
                                    : "bg-white hover:border-primary/40"
                                }`}
                              >
                                <div>
                                  <div className="font-semibold">
                                    {room.name}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {formatINR(room.base_price)} / night
                                  </div>
                                </div>
                                <Badge
                                  variant={
                                    !available
                                      ? "danger"
                                      : selected
                                      ? "default"
                                      : "secondary"
                                  }
                                >
                                  {!available
                                    ? "Occupied"
                                    : selected
                                    ? "Selected"
                                    : "Available"}
                                </Badge>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        2. Primary Guest & Co-Traveler IDs
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Full Name *</Label>
                          <Input
                            required
                            placeholder="Primary guest name"
                            value={walkinName}
                            onChange={(e) =>
                              handleWalkinNameChange(e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>WhatsApp Phone *</Label>
                          <Input
                            required
                            type="tel"
                            placeholder="+91 98765 43210"
                            value={walkinPhone}
                            onChange={(e) => setWalkinPhone(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label>Residential Address *</Label>
                          <Input
                            required
                            placeholder="Full street & city address"
                            value={walkinAddress}
                            onChange={(e) => setWalkinAddress(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          All Guests & Photo IDs
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setWalkinGuests((prev) => [
                              ...prev,
                              {
                                key: `wg-${Date.now()}-${prev.length}`,
                                full_name: "",
                                guest_type: "ADULT",
                                age: "",
                                id_type: "AADHAAR",
                                id_number: "",
                                id_storage_path: null,
                              },
                            ])
                          }
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Guest
                        </Button>
                      </div>

                      {walkinGuests.map((guest, idx) => (
                        <div
                          key={guest.key}
                          className="rounded-xl border border-border bg-secondary/25 p-3.5 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-primary">
                              {idx === 0
                                ? "Primary Guest"
                                : `Guest ${idx + 1}`}
                            </span>
                            {idx > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setWalkinGuests((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <Input
                              placeholder="Guest full name"
                              readOnly={idx === 0}
                              value={guest.full_name}
                              onChange={(e) =>
                                setWalkinGuests((prev) =>
                                  prev.map((g, i) =>
                                    i === idx
                                      ? { ...g, full_name: e.target.value }
                                      : g
                                  )
                                )
                              }
                            />
                            <select
                              className="h-10 rounded-xl border border-border bg-white px-3 text-sm"
                              value={guest.id_type}
                              onChange={(e) =>
                                setWalkinGuests((prev) =>
                                  prev.map((g, i) =>
                                    i === idx
                                      ? { ...g, id_type: e.target.value }
                                      : g
                                  )
                                )
                              }
                            >
                              <option value="AADHAAR">Aadhaar</option>
                              <option value="PASSPORT">Passport</option>
                              <option value="DRIVING_LICENSE">
                                Driving License
                              </option>
                              <option value="VOTER_ID">Voter ID</option>
                            </select>
                            <Input
                              placeholder="ID number"
                              value={guest.id_number}
                              onChange={(e) =>
                                setWalkinGuests((prev) =>
                                  prev.map((g, i) =>
                                    i === idx
                                      ? { ...g, id_number: e.target.value }
                                      : g
                                  )
                                )
                              }
                            />
                          </div>

                          <IdUploadField
                            propertyId={property.id}
                            scopeKey={scopeKey}
                            value={guest.id_storage_path}
                            onUploaded={(path) =>
                              setWalkinGuests((prev) =>
                                prev.map((g, i) =>
                                  i === idx
                                    ? { ...g, id_storage_path: path }
                                    : g
                                )
                              )
                            }
                          />
                        </div>
                      ))}

                      <div className="space-y-1">
                        <Label>Notes for Caretaker (Optional)</Label>
                        <Textarea
                          placeholder="Extra mattress, parking, dietary requests..."
                          value={walkinNote}
                          onChange={(e) => setWalkinNote(e.target.value)}
                        />
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={submittingWalkin}
                      >
                        {submittingWalkin ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserCheck className="h-4 w-4" />
                        )}
                        Submit Walk-in Check-in
                      </Button>
                    </CardContent>
                  </Card>
                </form>
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>
      {property.support_email && (
        <footer className="mx-auto mt-10 w-full max-w-2xl px-4 text-center text-xs text-muted-foreground">
          <a
            href={`mailto:${property.support_email}`}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <Mail className="h-3.5 w-3.5" />
            Need help? {property.support_email}
          </a>
        </footer>
      )}
    </BrandWrapper>
  );
}
