"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  downloadPoliceRegisterCsv,
  downloadPoliceRegisterPdf,
  type PoliceRegisterRow,
} from "@/lib/export-register";
import { formatDateIST, formatDateTimeIST, formatINR } from "@/lib/utils";
import type { Database } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { QrStandeeTab } from "@/components/dashboard/qr-standee-tab";
import { BrandMark } from "@/components/shared/brand-mark";
import { BrandWrapper } from "@/components/shared/brand-wrapper";
import { LogoUploadField } from "@/components/shared/logo-upload-field";
import { verifyCustomDomain } from "@/app/dashboard/actions";

type PropertyRow = Database["public"]["Tables"]["properties"]["Row"];
type RoomRow = Database["public"]["Tables"]["rooms"]["Row"];
type RoomBlockRow = Database["public"]["Tables"]["room_blocks"]["Row"];
type NotificationRow = Database["public"]["Tables"]["notification_logs"]["Row"];
type StaffRow = Database["public"]["Tables"]["property_staff"]["Row"];

export interface DashboardBooking {
  id: string;
  booking_code: string;
  booking_source: "ONLINE" | "OFFLINE";
  status: string;
  primary_guest_name: string;
  primary_guest_phone: string;
  primary_guest_email: string | null;
  primary_guest_city: string | null;
  primary_guest_address: string | null;
  num_adults: number;
  num_children: number;
  checkin_datetime: string;
  checkout_datetime: string;
  expected_arrival_time: string | null;
  caretaker_note: string | null;
  total_amount: number | null;
  deposit_amount: number | null;
  balance_amount: number | null;
  payment_method: string;
  payment_status: string;
  upi_transaction_ref: string | null;
  walkin_verified: boolean;
  rooms: Array<{ id: string; name: string; room_number: string | null }>;
  guests: Array<{
    id: string;
    full_name: string;
    guest_type: string;
    age: number | null;
    gender: string | null;
    phone: string | null;
    address: string | null;
    nationality: string | null;
    id_type: string | null;
    id_number: string | null;
    id_storage_path: string | null;
    id_purged_at: string | null;
    is_primary: boolean;
  }>;
}

export interface MembershipOption {
  propertyId: string;
  role: "OWNER" | "CARETAKER";
  propertyName: string;
  slug: string;
}

export function DashboardClient({
  userEmail,
  isPlatformAdmin,
  memberships,
  activeProperty,
  activeRole,
  rooms,
  bookings,
  blocks,
  caretakers,
  notifications,
  todayStr,
  calendarDays,
  isWhiteLabel = false,
  onboardedSlug = null,
}: {
  userEmail: string | null;
  isPlatformAdmin: boolean;
  memberships: MembershipOption[];
  activeProperty: PropertyRow | null;
  activeRole: "OWNER" | "CARETAKER" | null;
  rooms: RoomRow[];
  bookings: DashboardBooking[];
  blocks: RoomBlockRow[];
  caretakers: StaffRow[];
  notifications: NotificationRow[];
  todayStr: string;
  calendarDays: string[];
  isWhiteLabel?: boolean;
  onboardedSlug?: string | null;
}) {
  const router = useRouter();
  const isOwner = isPlatformAdmin || activeRole === "OWNER";

  const [busyId, setBusyId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerOk, setBannerOk] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "ONLINE" | "OFFLINE">(
    "ALL"
  );
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(
    null
  );

  // Modals
  const [showNewPropertyModal, setShowNewPropertyModal] = useState(
    !activeProperty
  );
  const [showNewRoomModal, setShowNewRoomModal] = useState(false);
  const [extendTarget, setExtendTarget] = useState<DashboardBooking | null>(
    null
  );
  const [extendDatetime, setExtendDatetime] = useState("");
  const [idPreviewUrl, setIdPreviewUrl] = useState<string | null>(null);
  const [domainCheckMsg, setDomainCheckMsg] = useState<string | null>(null);
  const [domainVerified, setDomainVerified] = useState<boolean>(
    Boolean(activeProperty?.domain_verified)
  );

  // New Property Form
  const [newPropName, setNewPropName] = useState("");
  const [newPropSlug, setNewPropSlug] = useState("");
  const [newPropMode, setNewPropMode] = useState<"ROOM" | "VILLA">("ROOM");
  const [newPropLocation, setNewPropLocation] = useState("");
  const [newPropUpi, setNewPropUpi] = useState("");
  const [newPropVillaPrice, setNewPropVillaPrice] = useState("18000");

  // New Room Form
  const [roomName, setRoomName] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [roomBed, setRoomBed] = useState("King Bed");
  const [roomView, setRoomView] = useState("");
  const [roomPrice, setRoomPrice] = useState("4500");
  const [roomMaxGuests, setRoomMaxGuests] = useState("2");

  // iCal inline edits
  const [icalInputs, setIcalInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const r of rooms) init[r.id] = r.ical_import_url ?? "";
    return init;
  });
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const r of rooms) init[r.id] = String(r.base_price);
    return init;
  });

  // Manual block form
  const [blockRoomId, setBlockRoomId] = useState(rooms[0]?.id ?? "");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockSummary, setBlockSummary] = useState("Owner Maintenance Block");

  // Caretaker creation form
  const [ctName, setCtName] = useState("");
  const [ctEmail, setCtEmail] = useState("");
  const [ctPhone, setCtPhone] = useState("");
  const [ctPassword, setCtPassword] = useState("");

  // Settings form
  const [settingsForm, setSettingsForm] = useState(() => ({
    name: activeProperty?.name ?? "",
    tagline: activeProperty?.tagline ?? "",
    description: activeProperty?.description ?? "",
    locationLabel: activeProperty?.location_label ?? "",
    address: activeProperty?.address ?? "",
    phone: activeProperty?.phone ?? "",
    whatsappNumber: activeProperty?.whatsapp_number ?? "",
    googleMapsUrl: activeProperty?.google_maps_url ?? "",
    googleReviewUrl: activeProperty?.google_review_url ?? "",
    bookingMode: (activeProperty?.booking_mode === "VILLA"
      ? "VILLA"
      : "ROOM") as "ROOM" | "VILLA",
    villaBasePrice: String(activeProperty?.villa_base_price ?? 0),
    villaMaxGuests: String(activeProperty?.villa_max_guests ?? 8),
    depositPercent: String(activeProperty?.deposit_percent ?? 20),
    paymentMode: (activeProperty?.payment_mode ?? "UPI_QR") as
      | "UPI_QR"
      | "RAZORPAY"
      | "BOTH",
    upiId: activeProperty?.upi_id ?? "",
    upiPayeeName: activeProperty?.upi_payee_name ?? "",
    requireIdOnline: Boolean(activeProperty?.require_id_online),
    idRetentionDays: String(activeProperty?.id_retention_days ?? 30),
    customDomain: activeProperty?.custom_domain ?? "",
    logoUrl: activeProperty?.logo_url ?? null,
    primaryColor: activeProperty?.primary_color ?? "#1E3A2F",
    supportEmail: activeProperty?.support_email ?? "",
  }));

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function switchProperty(propertyId: string) {
    await fetch("/api/dashboard/active-property", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId }),
    });
    router.refresh();
  }

  async function handleCreateProperty(e: React.FormEvent) {
    e.preventDefault();
    setBannerError(null);
    setBusyId("create-prop");
    try {
      const res = await fetch("/api/dashboard/property", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: newPropName,
          slug: newPropSlug || newPropName,
          bookingMode: newPropMode,
          locationLabel: newPropLocation,
          upiId: newPropUpi,
          villaBasePrice: Number(newPropVillaPrice || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create property");
      setShowNewPropertyModal(false);
      setBannerOk("Property created and active!");
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function runBookingAction(
    bookingId: string,
    action: string,
    extra?: Record<string, unknown>
  ) {
    if (!activeProperty) return;
    setBannerError(null);
    setBannerOk(null);
    setBusyId(`${bookingId}-${action}`);
    try {
      const res = await fetch("/api/dashboard/bookings/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activeProperty.id,
          bookingId,
          action,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setBannerOk(`Updated booking (${action.replace(/_/g, " ")}).`);
      setExtendTarget(null);
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  async function openGuestIdPreview(storagePath: string) {
    if (!activeProperty) return;
    setBannerError(null);
    const res = await fetch(
      `/api/dashboard/guest-id-url?propertyId=${encodeURIComponent(
        activeProperty.id
      )}&path=${encodeURIComponent(storagePath)}`
    );
    const data = await res.json();
    if (!res.ok) {
      setBannerError(data.error || "Could not load ID document");
      return;
    }
    setIdPreviewUrl(data.signedUrl);
  }

  async function handleRoomStatusChange(roomId: string, status: string) {
    if (!activeProperty) return;
    setBusyId(`room-${roomId}`);
    await fetch("/api/dashboard/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: activeProperty.id,
        action: "update_status",
        roomId,
        status,
      }),
    });
    setBusyId(null);
    router.refresh();
  }

  async function handleSaveRoomSettings(roomId: string) {
    if (!activeProperty) return;
    setBusyId(`save-room-${roomId}`);
    setBannerError(null);
    try {
      const res = await fetch("/api/dashboard/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activeProperty.id,
          action: "update_room",
          roomId,
          basePrice: Number(priceInputs[roomId] || 0),
          icalImportUrl: icalInputs[roomId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setBannerOk("Room pricing & iCal URL saved.");
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSyncIcal(roomId: string) {
    if (!activeProperty) return;
    setBusyId(`sync-${roomId}`);
    setBannerError(null);
    try {
      const res = await fetch("/api/dashboard/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activeProperty.id,
          action: "sync_ical",
          roomId,
          icalImportUrl: icalInputs[roomId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "iCal sync failed");
      setBannerOk(`Synced ${data.importedCount ?? 0} external OTA block(s).`);
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty) return;
    setBusyId("create-room");
    try {
      const res = await fetch("/api/dashboard/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activeProperty.id,
          action: "create_room",
          name: roomName,
          roomNumber,
          bedType: roomBed,
          viewType: roomView,
          basePrice: Number(roomPrice),
          maxGuests: Number(roomMaxGuests),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add room");
      setShowNewRoomModal(false);
      setRoomName("");
      setRoomNumber("");
      setBannerOk("Room added.");
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty || !blockRoomId) return;
    setBusyId("add-block");
    await fetch("/api/dashboard/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: activeProperty.id,
        action: "add_block",
        roomId: blockRoomId,
        startDate: blockStart,
        endDate: blockEnd,
        summary: blockSummary,
      }),
    });
    setBusyId(null);
    setBannerOk("Dates blocked.");
    router.refresh();
  }

  async function handleCreateCaretaker(
    e: React.FormEvent,
    mode: "create" | "invite" = "create"
  ) {
    e.preventDefault();
    if (!activeProperty) return;
    setBusyId(mode === "invite" ? "invite-ct" : "create-ct");
    setBannerError(null);
    setBannerOk(null);
    try {
      const res = await fetch("/api/dashboard/caretakers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: activeProperty.id,
          action: mode,
          fullName: ctName,
          email: ctEmail,
          phone: ctPhone,
          password: mode === "create" ? ctPassword : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add caretaker");
      setCtName("");
      setCtEmail("");
      setCtPhone("");
      setCtPassword("");
      setBannerOk(
        data.invited
          ? "Branded email invitation sent to caretaker!"
          : "Caretaker login created!"
      );
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProperty) return;
    setBusyId("save-settings");
    setBannerError(null);
    try {
      const res = await fetch("/api/dashboard/property", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          propertyId: activeProperty.id,
          ...settingsForm,
          villaBasePrice: Number(settingsForm.villaBasePrice || 0),
          villaMaxGuests: Number(settingsForm.villaMaxGuests || 8),
          depositPercent: Number(settingsForm.depositPercent || 20),
          idRetentionDays: Number(settingsForm.idRetentionDays || 30),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      if (settingsForm.customDomain !== (activeProperty.custom_domain ?? "")) {
        setDomainVerified(false);
        setDomainCheckMsg(null);
      }
      setBannerOk("Property settings saved.");
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyDomain() {
    if (!activeProperty) return;
    setBusyId("verify-domain");
    setDomainCheckMsg(null);
    try {
      const res = await verifyCustomDomain(activeProperty.id);
      setDomainVerified(res.verified);
      setDomainCheckMsg(res.message);
      router.refresh();
    } catch (err) {
      setDomainCheckMsg(
        err instanceof Error ? err.message : "DNS check failed"
      );
    } finally {
      setBusyId(null);
    }
  }

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (sourceFilter !== "ALL" && b.booking_source !== sourceFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && b.status !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          b.booking_code.toLowerCase().includes(q) ||
          b.primary_guest_name.toLowerCase().includes(q) ||
          b.primary_guest_phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, sourceFilter, statusFilter, search]);

  const registerRows: PoliceRegisterRow[] = useMemo(() => {
    const rows: PoliceRegisterRow[] = [];
    for (const b of filteredBookings) {
      const roomNames = b.rooms.map((r) => r.name).join(", ");
      const guests = b.guests.length
        ? b.guests
        : [
            {
              full_name: b.primary_guest_name,
              guest_type: "ADULT",
              age: null,
              gender: null,
              phone: b.primary_guest_phone,
              address: b.primary_guest_address || b.primary_guest_city,
              nationality: "Indian",
              id_type: null,
              id_number: null,
            },
          ];
      for (const g of guests) {
        rows.push({
          bookingCode: b.booking_code,
          source: b.booking_source,
          status: b.status,
          rooms: roomNames,
          guestName: g.full_name,
          guestType: g.guest_type,
          age: g.age,
          gender: g.gender,
          phone: g.phone || b.primary_guest_phone,
          address: g.address || b.primary_guest_address || b.primary_guest_city,
          nationality: g.nationality,
          idType: g.id_type,
          idNumber: g.id_number,
          checkinDatetime: b.checkin_datetime,
          checkoutDatetime: b.checkout_datetime,
        });
      }
    }
    return rows;
  }, [filteredBookings]);

  const stats = useMemo(() => {
    const activeStays = bookings.filter((b) => b.status === "CHECKED_IN");
    const todayArrivals = bookings.filter(
      (b) =>
        (b.status === "CONFIRMED" || b.status === "PENDING_VERIFICATION") &&
        b.checkin_datetime.slice(0, 10) === todayStr
    );
    const todayCheckouts = bookings.filter(
      (b) =>
        b.status === "CHECKED_IN" &&
        b.checkout_datetime.slice(0, 10) === todayStr
    );
    const pendingVerify = bookings.filter(
      (b) =>
        b.status === "PENDING_VERIFICATION" ||
        (b.booking_source === "OFFLINE" && !b.walkin_verified)
    );
    const confirmedRevenue = bookings
      .filter((b) => b.status !== "CANCELLED")
      .reduce((sum, b) => sum + Number(b.total_amount ?? 0), 0);
    const advancesCollected = bookings
      .filter(
        (b) =>
          b.payment_status === "DEPOSIT_PAID" ||
          b.payment_status === "FULLY_PAID"
      )
      .reduce((sum, b) => sum + Number(b.deposit_amount ?? 0), 0);
    const balanceReceivable = bookings
      .filter(
        (b) =>
          b.status !== "CANCELLED" && b.payment_status !== "FULLY_PAID"
      )
      .reduce((sum, b) => sum + Number(b.balance_amount ?? 0), 0);

    return {
      activeStays: activeStays.length,
      todayArrivals: todayArrivals.length,
      todayCheckouts: todayCheckouts.length,
      pendingVerify: pendingVerify.length,
      confirmedRevenue,
      advancesCollected,
      balanceReceivable,
    };
  }, [bookings, todayStr]);

  return (
    <BrandWrapper
      primaryColor={activeProperty?.primary_color}
      className="min-h-screen bg-background pb-16"
    >
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {isWhiteLabel && activeProperty ? (
              <div className="flex items-center gap-2.5">
                <BrandMark
                  name={activeProperty.name}
                  logoUrl={activeProperty.logo_url}
                  size="md"
                />
                <span className="font-serif text-lg font-semibold">
                  {activeProperty.name}
                </span>
              </div>
            ) : (
              <Link href="/" className="flex items-center gap-2.5">
                <BrandMark
                  name={activeProperty?.name || "StaySync"}
                  logoUrl={activeProperty?.logo_url}
                  size="md"
                />
              </Link>
            )}

            {memberships.length > 0 ? (
              <div className="flex items-center gap-2">
                {!isWhiteLabel && (
                  <select
                    aria-label="Switch active property"
                    className="h-9 rounded-xl border border-border bg-secondary/50 px-3 text-sm font-semibold text-foreground"
                    value={activeProperty?.id ?? ""}
                    onChange={(e) => switchProperty(e.target.value)}
                  >
                    {memberships.map((m) => (
                      <option key={m.propertyId} value={m.propertyId}>
                        {m.propertyName} ({m.role})
                      </option>
                    ))}
                  </select>
                )}
                {isOwner && !isWhiteLabel && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowNewPropertyModal(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Add Property</span>
                  </Button>
                )}
              </div>
            ) : (
              <span className="font-serif text-lg font-semibold">
                Property Console
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeRole && (
              <Badge variant={isOwner ? "default" : "secondary"}>
                {activeRole}
              </Badge>
            )}
            {activeProperty && (
              <>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={isWhiteLabel ? "/" : `/stay/${activeProperty.slug}`}
                    target="_blank"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Booking Site</span>
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={
                      isWhiteLabel
                        ? "/checkin"
                        : `/checkin/${activeProperty.slug}`
                    }
                    target="_blank"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">QR Portal</span>
                  </Link>
                </Button>
              </>
            )}
            {isPlatformAdmin && !isWhiteLabel && (
              <Button asChild size="sm" variant="secondary">
                <Link href="/admin">
                  <Shield className="h-3.5 w-3.5" />
                  Super-Admin
                </Link>
              </Button>
            )}
            <span className="hidden lg:inline text-xs text-muted-foreground">
              {userEmail}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 space-y-6">
        {onboardedSlug && activeProperty && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-950 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold">
                {activeProperty.name} is live!
              </div>
              <div className="text-xs text-emerald-800 mt-0.5">
                Booking link:{" "}
                <span className="font-mono font-semibold">
                  /stay/{activeProperty.slug}
                </span>{" "}
                • Desk QR Check-in:{" "}
                <span className="font-mono font-semibold">
                  /checkin/{activeProperty.slug}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={`/stay/${activeProperty.slug}`} target="_blank">
                  Open Booking Page
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href={`/checkin/${activeProperty.slug}`} target="_blank">
                  Open QR Check-in
                </Link>
              </Button>
            </div>
          </div>
        )}
        {bannerError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {bannerError}
          </div>
        )}
        {bannerOk && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {bannerOk}
          </div>
        )}

        {!activeProperty ? (
          <Card className="mx-auto max-w-xl">
            <CardHeader>
              <CardTitle>Launch Your First Homestay or Villa</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateProperty} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Property Name *</Label>
                  <Input
                    required
                    placeholder="e.g., Cedar Mist Homestay"
                    value={newPropName}
                    onChange={(e) => setNewPropName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>URL Slug</Label>
                    <Input
                      placeholder="cedar-mist"
                      value={newPropSlug}
                      onChange={(e) => setNewPropSlug(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Booking Mode</Label>
                    <select
                      className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                      value={newPropMode}
                      onChange={(e) =>
                        setNewPropMode(e.target.value as "ROOM" | "VILLA")
                      }
                    >
                      <option value="ROOM">Room-by-Room (Homestay)</option>
                      <option value="VILLA">Entire Villa</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Location</Label>
                    <Input
                      placeholder="Manali, HP"
                      value={newPropLocation}
                      onChange={(e) => setNewPropLocation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>UPI ID (for 20% Deposit)</Label>
                    <Input
                      placeholder="yourstay@okicici"
                      value={newPropUpi}
                      onChange={(e) => setNewPropUpi(e.target.value)}
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={busyId === "create-prop"}
                >
                  {busyId === "create-prop" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Create Property & Open Dashboard
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Top Role-Aware Metrics */}
            <section className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4">
              {isOwner ? (
                <>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        Gross Bookings
                      </div>
                      <div className="font-serif text-2xl font-semibold mt-1">
                        {formatINR(stats.confirmedRevenue)}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        20% Advances Verified
                      </div>
                      <div className="font-serif text-2xl font-semibold text-emerald-700 mt-1">
                        {formatINR(stats.advancesCollected)}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        80% Balance Receivable
                      </div>
                      <div className="font-serif text-2xl font-semibold text-accent mt-1">
                        {formatINR(stats.balanceReceivable)}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        In-House / Action Needed
                      </div>
                      <div className="font-serif text-2xl font-semibold mt-1">
                        {stats.activeStays} stays • {stats.pendingVerify} alerts
                      </div>
                    </CardContent>
                  </Card>
                </>
              ) : (
                /* Caretaker Restricted Mobile-First KPIs (NO Revenue!) */
                <>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        Today&apos;s Arrivals
                      </div>
                      <div className="font-serif text-2xl font-semibold mt-1">
                        {stats.todayArrivals}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        In-House Guests
                      </div>
                      <div className="font-serif text-2xl font-semibold text-primary mt-1">
                        {stats.activeStays}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        Today&apos;s Checkouts
                      </div>
                      <div className="font-serif text-2xl font-semibold mt-1">
                        {stats.todayCheckouts}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">
                        Walk-in / UPI Alerts
                      </div>
                      <div className="font-serif text-2xl font-semibold text-accent mt-1">
                        {stats.pendingVerify}
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </section>

            {/* Quick Housekeeping Room Status Bar */}
            <section className="no-print space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live Room Housekeeping Status
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {rooms.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {room.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {room.room_number ? `#${room.room_number}` : "Unit"}
                        {isOwner && ` • ${formatINR(room.base_price)}`}
                      </div>
                    </div>
                    <select
                      aria-label={`Status for ${room.name}`}
                      className="h-8 rounded-lg border border-border bg-secondary/50 px-2 text-xs font-semibold"
                      value={room.status}
                      disabled={busyId === `room-${room.id}`}
                      onChange={(e) =>
                        handleRoomStatusChange(room.id, e.target.value)
                      }
                    >
                      <option value="AVAILABLE">Available</option>
                      <option value="OCCUPIED">Occupied</option>
                      <option value="CLEANING">Needs Cleaning</option>
                      <option value="MAINTENANCE">Maintenance</option>
                    </select>
                  </div>
                ))}
              </div>
            </section>

            <Tabs defaultValue="bookings" className="space-y-4">
              <TabsList className="no-print flex flex-wrap h-auto">
                <TabsTrigger value="bookings">
                  <Users className="h-4 w-4" />
                  Bookings & Operations
                </TabsTrigger>
                <TabsTrigger value="calendar">
                  <CalendarDays className="h-4 w-4" />
                  14-Day Calendar
                </TabsTrigger>
                {isOwner && (
                  <>
                    <TabsTrigger value="rooms">
                      <Building2 className="h-4 w-4" />
                      Rooms & iCal Sync
                    </TabsTrigger>
                    <TabsTrigger value="qr">
                      <Sparkles className="h-4 w-4" />
                      QR Standee
                    </TabsTrigger>
                    <TabsTrigger value="team">
                      <Bell className="h-4 w-4" />
                      Caretakers & Alerts
                    </TabsTrigger>
                    <TabsTrigger value="settings">
                      <Settings className="h-4 w-4" />
                      Settings
                    </TabsTrigger>
                  </>
                )}
              </TabsList>

              {/* TAB 1: MASTER BOOKINGS TABLE */}
              <TabsContent value="bookings" className="space-y-4">
                <Card>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                      <div className="relative flex-1 min-w-[180px] max-w-xs">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          className="pl-9"
                          placeholder="Search name, phone, STY-..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                      <select
                        className="h-10 rounded-xl border border-border bg-white px-3 text-sm"
                        value={sourceFilter}
                        onChange={(e) =>
                          setSourceFilter(
                            e.target.value as "ALL" | "ONLINE" | "OFFLINE"
                          )
                        }
                      >
                        <option value="ALL">All Sources</option>
                        <option value="ONLINE">Online Only</option>
                        <option value="OFFLINE">Offline / Walk-in</option>
                      </select>
                      <select
                        className="h-10 rounded-xl border border-border bg-white px-3 text-sm"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="PENDING_VERIFICATION">
                          Pending UPI Verify
                        </option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="CHECKED_IN">Checked-In</option>
                        <option value="CHECKED_OUT">Checked-Out</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>

                    {isOwner && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadPoliceRegisterCsv(
                              activeProperty.name,
                              registerRows
                            )
                          }
                        >
                          <FileSpreadsheet className="h-4 w-4" />
                          Police Register CSV
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() =>
                            downloadPoliceRegisterPdf(
                              activeProperty.name,
                              activeProperty.address,
                              registerRows
                            )
                          }
                        >
                          <Download className="h-4 w-4" />
                          Police Register PDF
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {filteredBookings.length === 0 ? (
                  <Card>
                    <CardContent className="p-10 text-center text-sm text-muted-foreground">
                      No bookings match your filters yet. Share{" "}
                      <span className="font-mono font-semibold text-foreground">
                        /stay/{activeProperty.slug}
                      </span>{" "}
                      or{" "}
                      <span className="font-mono font-semibold text-foreground">
                        /checkin/{activeProperty.slug}
                      </span>{" "}
                      to start receiving guests.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {filteredBookings.map((b) => {
                      const isExpanded = expandedBookingId === b.id;
                      return (
                        <Card key={b.id} className="overflow-hidden">
                          <div className="p-4 sm:p-5 space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-sm font-bold text-primary">
                                    {b.booking_code}
                                  </span>
                                  <Badge
                                    variant={
                                      b.booking_source === "ONLINE"
                                        ? "online"
                                        : "offline"
                                    }
                                  >
                                    {b.booking_source}
                                  </Badge>
                                  <Badge
                                    variant={
                                      b.status === "CHECKED_IN"
                                        ? "success"
                                        : b.status === "PENDING_VERIFICATION"
                                        ? "warning"
                                        : b.status === "CANCELLED"
                                        ? "danger"
                                        : "secondary"
                                    }
                                  >
                                    {b.status.replace(/_/g, " ")}
                                  </Badge>
                                  {b.booking_source === "OFFLINE" &&
                                    !b.walkin_verified && (
                                      <Badge variant="danger">
                                        <AlertTriangle className="h-3 w-3" />
                                        Confirm Physical Presence
                                      </Badge>
                                    )}
                                </div>

                                <div className="text-base font-semibold text-foreground">
                                  {b.primary_guest_name}{" "}
                                  <span className="text-sm font-normal text-muted-foreground">
                                    • {b.primary_guest_phone}
                                  </span>
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  Rooms:{" "}
                                  <strong className="text-foreground">
                                    {b.rooms.map((r) => r.name).join(", ") ||
                                      "Unassigned"}
                                  </strong>{" "}
                                  • {b.num_adults}A
                                  {b.num_children > 0
                                    ? ` ${b.num_children}C`
                                    : ""}{" "}
                                  • {formatDateTimeIST(b.checkin_datetime)} →{" "}
                                  {formatDateTimeIST(b.checkout_datetime)}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {b.upi_transaction_ref &&
                                  b.payment_status === "PENDING_VERIFICATION" && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="accent"
                                      disabled={
                                        busyId === `${b.id}-verify_deposit`
                                      }
                                      onClick={() =>
                                        runBookingAction(b.id, "verify_deposit")
                                      }
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Confirm UPI ({b.upi_transaction_ref})
                                    </Button>
                                  )}

                                {b.booking_source === "OFFLINE" &&
                                  !b.walkin_verified && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="accent"
                                      onClick={() =>
                                        runBookingAction(b.id, "verify_walkin")
                                      }
                                    >
                                      Verify Walk-in Guest
                                    </Button>
                                  )}

                                {(b.status === "CONFIRMED" ||
                                  b.status === "PENDING_VERIFICATION") && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      runBookingAction(b.id, "checkin")
                                    }
                                  >
                                    Check In
                                  </Button>
                                )}

                                {b.status === "CHECKED_IN" && (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setExtendTarget(b);
                                        setExtendDatetime(
                                          b.checkout_datetime.slice(0, 16)
                                        );
                                      }}
                                    >
                                      <CalendarClock className="h-3.5 w-3.5" />
                                      Extend
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() =>
                                        runBookingAction(b.id, "checkout")
                                      }
                                    >
                                      Check Out
                                    </Button>
                                  </>
                                )}

                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setExpandedBookingId(
                                      isExpanded ? null : b.id
                                    )
                                  }
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                  Details ({b.guests.length})
                                </Button>
                              </div>
                            </div>

                            {b.caretaker_note && (
                              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                                <MessageSquare className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
                                <span>
                                  <strong>Caretaker Note:</strong>{" "}
                                  {b.caretaker_note}
                                </span>
                              </div>
                            )}

                            {isExpanded && (
                              <div className="border-t border-border pt-3 space-y-3 text-xs">
                                {isOwner && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3.5 py-2.5">
                                    <div className="flex flex-wrap gap-4">
                                      <span>
                                        Total:{" "}
                                        <strong>
                                          {formatINR(b.total_amount)}
                                        </strong>
                                      </span>
                                      <span>
                                        20% Deposit:{" "}
                                        <strong>
                                          {formatINR(b.deposit_amount)}
                                        </strong>
                                      </span>
                                      <span>
                                        80% Balance:{" "}
                                        <strong>
                                          {formatINR(b.balance_amount)}
                                        </strong>
                                      </span>
                                      <span>
                                        Payment:{" "}
                                        <strong>
                                          {b.payment_status.replace(/_/g, " ")}
                                        </strong>
                                      </span>
                                    </div>
                                    <div className="flex gap-2">
                                      {b.payment_status !== "FULLY_PAID" && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          onClick={() =>
                                            runBookingAction(
                                              b.id,
                                              "mark_fully_paid"
                                            )
                                          }
                                        >
                                          Mark 100% Paid
                                        </Button>
                                      )}
                                      {b.status !== "CANCELLED" &&
                                        b.status !== "CHECKED_OUT" && (
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                              runBookingAction(b.id, "cancel")
                                            }
                                          >
                                            Cancel
                                          </Button>
                                        )}
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        onClick={() =>
                                          runBookingAction(
                                            b.id,
                                            "delete_booking"
                                          )
                                        }
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {b.guests.map((g) => (
                                    <div
                                      key={g.id}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-border p-3"
                                    >
                                      <div>
                                        <div className="font-semibold text-foreground">
                                          {g.full_name} ({g.guest_type}
                                          {g.age ? `, ${g.age}` : ""})
                                        </div>
                                        <div className="text-muted-foreground">
                                          {g.id_type || "ID"}:{" "}
                                          {g.id_number || "Not entered"}
                                        </div>
                                      </div>
                                      {g.id_storage_path ? (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          onClick={() =>
                                            openGuestIdPreview(
                                              g.id_storage_path!
                                            )
                                          }
                                        >
                                          <Eye className="h-3.5 w-3.5" />
                                          View ID
                                        </Button>
                                      ) : g.id_purged_at ? (
                                        <Badge variant="secondary">
                                          Purged (30d policy)
                                        </Badge>
                                      ) : (
                                        <Badge variant="warning">No File</Badge>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* TAB 2: 14-DAY VISUAL ROOM CALENDAR */}
              <TabsContent value="calendar">
                <Card>
                  <CardHeader>
                    <CardTitle>14-Day Occupancy & iCal Block Matrix</CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr>
                          <th className="border border-border bg-secondary/50 p-2 text-left min-w-[150px]">
                            Room / Unit
                          </th>
                          {calendarDays.map((day) => (
                            <th
                              key={day}
                              className="border border-border bg-secondary/50 p-2 text-center min-w-[54px]"
                            >
                              {day.slice(5)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rooms.map((room) => (
                          <tr key={room.id}>
                            <td className="border border-border p-2 font-semibold">
                              {room.name}
                            </td>
                            {calendarDays.map((day) => {
                              const dayBooking = bookings.find(
                                (b) =>
                                  b.status !== "CANCELLED" &&
                                  b.rooms.some((r) => r.id === room.id) &&
                                  b.checkin_datetime.slice(0, 10) <= day &&
                                  b.checkout_datetime.slice(0, 10) > day
                              );
                              const dayBlock = blocks.find(
                                (blk) =>
                                  blk.room_id === room.id &&
                                  blk.start_date <= day &&
                                  blk.end_date > day
                              );

                              return (
                                <td
                                  key={day}
                                  title={
                                    dayBooking
                                      ? `${dayBooking.booking_code} (${dayBooking.primary_guest_name})`
                                      : dayBlock
                                      ? dayBlock.summary || "Blocked"
                                      : "Available"
                                  }
                                  className={`border border-border p-1.5 text-center font-mono text-[10px] ${
                                    dayBooking
                                      ? dayBooking.booking_source === "ONLINE"
                                        ? "bg-sky-100 text-sky-900 font-semibold"
                                        : "bg-amber-100 text-amber-900 font-semibold"
                                      : dayBlock
                                      ? "bg-stone-200 text-stone-800"
                                      : "bg-emerald-50/40 text-emerald-700"
                                  }`}
                                >
                                  {dayBooking
                                    ? dayBooking.booking_source === "ONLINE"
                                      ? "ON"
                                      : "OFF"
                                    : dayBlock
                                    ? "BLK"
                                    : "·"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* TAB 3: ROOMS & TWO-WAY ICAL SYNC (Owner Only) */}
              {isOwner && (
                <TabsContent value="rooms" className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl font-semibold">
                      Rooms & Two-Way OTA iCal Sync
                    </h2>
                    <Button
                      type="button"
                      onClick={() => setShowNewRoomModal(true)}
                    >
                      <Plus className="h-4 w-4" />
                      Add Room
                    </Button>
                  </div>

                  <div className="space-y-4">
                    {rooms.map((room) => {
                      const exportPath = `/api/ical/${activeProperty.slug}?roomId=${room.id}&token=${room.ical_export_token}`;
                      return (
                        <Card key={room.id}>
                          <CardContent className="p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h3 className="font-serif text-lg font-semibold">
                                  {room.name}{" "}
                                  {room.room_number && (
                                    <span className="text-sm font-normal text-muted-foreground">
                                      (#{room.room_number})
                                    </span>
                                  )}
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                  {room.bed_type} • Max {room.max_guests} guests
                                  {room.ical_last_synced_at &&
                                    ` • Last iCal sync: ${formatDateTimeIST(
                                      room.ical_last_synced_at
                                    )}`}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                              <div className="space-y-1">
                                <Label>Nightly Rate (INR)</Label>
                                <Input
                                  type="number"
                                  value={priceInputs[room.id] ?? ""}
                                  onChange={(e) =>
                                    setPriceInputs((prev) => ({
                                      ...prev,
                                      [room.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                              <div className="space-y-1 md:col-span-2">
                                <Label>
                                  Airbnb / Booking.com / MMT iCal Import URL
                                  (.ics)
                                </Label>
                                <div className="flex gap-2">
                                  <Input
                                    placeholder="https://www.airbnb.com/calendar/ical/..."
                                    value={icalInputs[room.id] ?? ""}
                                    onChange={(e) =>
                                      setIcalInputs((prev) => ({
                                        ...prev,
                                        [room.id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={
                                      busyId === `save-room-${room.id}`
                                    }
                                    onClick={() =>
                                      handleSaveRoomSettings(room.id)
                                    }
                                  >
                                    Save
                                  </Button>
                                  <Button
                                    type="button"
                                    disabled={busyId === `sync-${room.id}`}
                                    onClick={() => handleSyncIcal(room.id)}
                                  >
                                    {busyId === `sync-${room.id}` ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <RefreshCw className="h-4 w-4" />
                                    )}
                                    Sync
                                  </Button>
                                </div>
                              </div>
                            </div>

                            <div className="rounded-xl bg-secondary/40 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                              <span className="text-muted-foreground">
                                StaySync Export Feed (paste into Airbnb/MMT):
                              </span>
                              <code className="font-mono text-[11px] break-all text-foreground">
                                {exportPath}
                              </code>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>

                  {/* Manual Block Dates */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Manual Maintenance / Owner Block Dates
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <form
                        onSubmit={handleAddBlock}
                        className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                      >
                        <div className="space-y-1">
                          <Label>Room</Label>
                          <select
                            className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                            value={blockRoomId}
                            onChange={(e) => setBlockRoomId(e.target.value)}
                          >
                            {rooms.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label>Start Date</Label>
                          <Input
                            type="date"
                            required
                            value={blockStart}
                            onChange={(e) => setBlockStart(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>End Date</Label>
                          <Input
                            type="date"
                            required
                            value={blockEnd}
                            onChange={(e) => setBlockEnd(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Reason</Label>
                          <Input
                            value={blockSummary}
                            onChange={(e) => setBlockSummary(e.target.value)}
                            placeholder="Maintenance"
                          />
                        </div>
                        <Button type="submit" disabled={busyId === "add-block"}>
                          Block Dates
                        </Button>
                      </form>

                      {blocks.length > 0 && (
                        <div className="space-y-2 pt-2">
                          {blocks.map((blk) => (
                            <div
                              key={blk.id}
                              className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2 text-xs"
                            >
                              <div>
                                <Badge variant="secondary" className="mr-2">
                                  {blk.source}
                                </Badge>
                                <span className="font-semibold">
                                  {formatDateIST(blk.start_date)} →{" "}
                                  {formatDateIST(blk.end_date)}
                                </span>
                                <span className="text-muted-foreground ml-2">
                                  ({blk.summary})
                                </span>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await fetch("/api/dashboard/rooms", {
                                    method: "POST",
                                    headers: {
                                      "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                      propertyId: activeProperty.id,
                                      action: "remove_block",
                                      blockId: blk.id,
                                    }),
                                  });
                                  router.refresh();
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              )}

              {/* TAB 4: QR STANDEE */}
              {isOwner && (
                <TabsContent value="qr">
                  <QrStandeeTab
                    propertyName={activeProperty.name}
                    slug={activeProperty.slug}
                    locationLabel={activeProperty.location_label}
                    customDomain={activeProperty.custom_domain}
                    logoUrl={activeProperty.logo_url}
                    primaryColor={activeProperty.primary_color}
                  />
                </TabsContent>
              )}

              {/* TAB 5: CARETAKERS & NOTIFICATIONS OUTBOX */}
              {isOwner && (
                <TabsContent
                  value="team"
                  className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"
                >
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <UserPlus className="h-4 w-4 text-primary" />
                        Caretaker Logins (Restricted Access)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <form
                        onSubmit={(e) => handleCreateCaretaker(e, "create")}
                        className="space-y-3 rounded-xl border border-border bg-secondary/30 p-4"
                      >
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Invite or Create Caretaker Credentials
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Input
                            required
                            placeholder="Caretaker full name"
                            value={ctName}
                            onChange={(e) => setCtName(e.target.value)}
                          />
                          <Input
                            placeholder="WhatsApp phone"
                            value={ctPhone}
                            onChange={(e) => setCtPhone(e.target.value)}
                          />
                          <Input
                            required
                            type="email"
                            placeholder="caretaker@property.in"
                            value={ctEmail}
                            onChange={(e) => setCtEmail(e.target.value)}
                          />
                          <Input
                            type="password"
                            minLength={6}
                            placeholder="Password (optional if inviting)"
                            value={ctPassword}
                            onChange={(e) => setCtPassword(e.target.value)}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="accent"
                            disabled={
                              busyId === "invite-ct" || !ctName || !ctEmail
                            }
                            onClick={(e) => handleCreateCaretaker(e, "invite")}
                          >
                            {busyId === "invite-ct" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserPlus className="h-3.5 w-3.5" />
                            )}
                            Send Branded Email Invite
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            variant="outline"
                            disabled={
                              busyId === "create-ct" || ctPassword.length < 6
                            }
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Create With Password
                          </Button>
                        </div>
                      </form>

                      <div className="space-y-2">
                        {caretakers.map((staff) => (
                          <div
                            key={staff.id}
                            className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm"
                          >
                            <div>
                              <div className="font-semibold">
                                {staff.full_name}{" "}
                                <Badge variant="secondary" className="ml-1">
                                  {staff.role}
                                </Badge>
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {staff.email} {staff.phone && `• ${staff.phone}`}
                              </div>
                            </div>
                            {staff.role === "CARETAKER" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  await fetch("/api/dashboard/caretakers", {
                                    method: "POST",
                                    headers: {
                                      "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                      propertyId: activeProperty.id,
                                      action: "toggle_active",
                                      staffId: staff.id,
                                      isActive: !staff.is_active,
                                    }),
                                  });
                                  router.refresh();
                                }}
                              >
                                {staff.is_active ? "Disable" : "Enable"}
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-accent" />
                        WhatsApp / SMS Notification Outbox
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 max-h-[540px] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          No notifications logged yet. Booking alerts, walk-in
                          verifications, 30-min checkout reminders, and review
                          prompts appear here.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl border border-border p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Badge variant="secondary">{n.event_type}</Badge>
                              <span className="text-muted-foreground">
                                {n.recipient_role} ({n.recipient_phone}) •{" "}
                                {n.status}
                              </span>
                            </div>
                            <p className="whitespace-pre-line text-foreground pt-1">
                              {n.message_body}
                            </p>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              )}

              {/* TAB 6: PROPERTY SETTINGS */}
              {isOwner && (
                <TabsContent value="settings">
                  <Card>
                    <CardHeader>
                      <CardTitle>
                        Property Configuration, 20% UPI Deposit & ID Auto-Purge
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <form
                        onSubmit={handleSaveSettings}
                        className="grid grid-cols-1 md:grid-cols-2 gap-4"
                      >
                        <div className="space-y-1.5">
                          <Label>Property Name</Label>
                          <Input
                            value={settingsForm.name}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                name: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Booking Mode</Label>
                          <select
                            className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                            value={settingsForm.bookingMode}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                bookingMode: e.target.value as
                                  | "ROOM"
                                  | "VILLA",
                              }))
                            }
                          >
                            <option value="ROOM">
                              Homestay Room-by-Room Mode
                            </option>
                            <option value="VILLA">Entire Villa Mode</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <Label>Location Label</Label>
                          <Input
                            value={settingsForm.locationLabel}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                locationLabel: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Villa Base Nightly Price (INR)</Label>
                          <Input
                            type="number"
                            value={settingsForm.villaBasePrice}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                villaBasePrice: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>UPI ID for 20% Advance QR</Label>
                          <Input
                            value={settingsForm.upiId}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                upiId: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Advance Deposit % (Default 20%)</Label>
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            value={settingsForm.depositPercent}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                depositPercent: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Caretaker WhatsApp Number</Label>
                          <Input
                            value={settingsForm.whatsappNumber}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                whatsappNumber: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>
                            Auto-Purge Raw ID Files After Checkout (Days)
                          </Label>
                          <Input
                            type="number"
                            min={1}
                            value={settingsForm.idRetentionDays}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                idRetentionDays: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Google Maps Link</Label>
                          <Input
                            value={settingsForm.googleMapsUrl}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                googleMapsUrl: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Google Review Link (Post-Checkout)</Label>
                          <Input
                            value={settingsForm.googleReviewUrl}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                googleReviewUrl: e.target.value,
                              }))
                            }
                          />
                        </div>

                        {/* White-Label Branding & Custom Domain */}
                        <div className="md:col-span-2 rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 space-y-4">
                          <div>
                            <div className="text-sm font-semibold text-foreground">
                              White-Label Brand & Custom Domain
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Customize your logo, brand color, guest support
                              email, and standalone domain.
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <Label>Property Brand Logo</Label>
                            <LogoUploadField
                              propertyId={activeProperty.id}
                              propertyName={
                                settingsForm.name || activeProperty.name
                              }
                              value={settingsForm.logoUrl}
                              onChange={(nextUrl) =>
                                setSettingsForm((s) => ({
                                  ...s,
                                  logoUrl: nextUrl,
                                }))
                              }
                            />
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                              <Label>Primary Brand Color (Hex)</Label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  aria-label="Brand primary color picker"
                                  className="h-10 w-12 cursor-pointer rounded-xl border border-border bg-white p-1"
                                  value={
                                    /^#[0-9a-fA-F]{6}$/.test(
                                      settingsForm.primaryColor
                                    )
                                      ? settingsForm.primaryColor
                                      : "#1E3A2F"
                                  }
                                  onChange={(e) =>
                                    setSettingsForm((s) => ({
                                      ...s,
                                      primaryColor: e.target.value,
                                    }))
                                  }
                                />
                                <Input
                                  placeholder="#1E3A2F"
                                  value={settingsForm.primaryColor}
                                  onChange={(e) =>
                                    setSettingsForm((s) => ({
                                      ...s,
                                      primaryColor: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <Label>Guest Support Email</Label>
                              <Input
                                type="email"
                                placeholder="concierge@pinevalleyvilla.in"
                                value={settingsForm.supportEmail}
                                onChange={(e) =>
                                  setSettingsForm((s) => ({
                                    ...s,
                                    supportEmail: e.target.value,
                                  }))
                                }
                              />
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <Label>Custom Domain (No https://)</Label>
                                {activeProperty.custom_domain && (
                                  <Badge
                                    variant={
                                      domainVerified ? "success" : "warning"
                                    }
                                  >
                                    {domainVerified
                                      ? "Verified & Live"
                                      : "DNS Unverified"}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  placeholder="pinevalleyvilla.in"
                                  value={settingsForm.customDomain}
                                  onChange={(e) =>
                                    setSettingsForm((s) => ({
                                      ...s,
                                      customDomain: e.target.value,
                                    }))
                                  }
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={
                                    busyId === "verify-domain" ||
                                    !activeProperty.custom_domain
                                  }
                                  onClick={handleVerifyDomain}
                                >
                                  {busyId === "verify-domain" ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    "Verify DNS"
                                  )}
                                </Button>
                              </div>
                            </div>
                          </div>
                          {domainCheckMsg && (
                            <div
                              className={`rounded-xl border px-3 py-2 text-xs ${
                                domainVerified
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                  : "border-amber-200 bg-amber-50 text-amber-900"
                              }`}
                            >
                              {domainCheckMsg}
                            </div>
                          )}
                          <p className="text-[11px] text-muted-foreground">
                            Fallback subdomain:{" "}
                            <span className="font-mono font-semibold text-foreground">
                              {activeProperty.slug}.
                              {process.env.NEXT_PUBLIC_ROOT_DOMAIN ||
                                "staysync.in"}
                            </span>{" "}
                            works immediately before DNS CNAME propagates.
                          </p>
                        </div>
                        <div className="space-y-1.5 md:col-span-2">
                          <Label>Property Description</Label>
                          <Textarea
                            value={settingsForm.description}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                description: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-border p-3.5 md:col-span-2">
                          <div>
                            <div className="text-sm font-semibold">
                              Require Government ID Upload During Online Booking
                            </div>
                            <div className="text-xs text-muted-foreground">
                              When off, guests can upload IDs online or later at
                              QR check-in.
                            </div>
                          </div>
                          <Switch
                            checked={settingsForm.requireIdOnline}
                            onCheckedChange={(checked) =>
                              setSettingsForm((s) => ({
                                ...s,
                                requireIdOnline: checked,
                              }))
                            }
                          />
                        </div>

                        <div className="md:col-span-2">
                          <Button
                            type="submit"
                            size="lg"
                            disabled={busyId === "save-settings"}
                          >
                            {busyId === "save-settings" && (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            )}
                            Save Property Settings
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>
                </TabsContent>
              )}
            </Tabs>
          </>
        )}
      </main>

      {/* Modals */}
      <Dialog
        open={showNewPropertyModal}
        onOpenChange={setShowNewPropertyModal}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Another Homestay or Villa</DialogTitle>
            <DialogDescription>
              Manage multiple properties under one owner login.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProperty} className="space-y-3">
            <Input
              required
              placeholder="Property name"
              value={newPropName}
              onChange={(e) => setNewPropName(e.target.value)}
            />
            <Input
              placeholder="URL slug (e.g., mist-ridge-villa)"
              value={newPropSlug}
              onChange={(e) => setNewPropSlug(e.target.value)}
            />
            <select
              className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
              value={newPropMode}
              onChange={(e) =>
                setNewPropMode(e.target.value as "ROOM" | "VILLA")
              }
            >
              <option value="ROOM">Room-by-Room Mode</option>
              <option value="VILLA">Entire Villa Mode</option>
            </select>
            {newPropMode === "VILLA" && (
              <Input
                type="number"
                placeholder="Villa nightly price (INR)"
                value={newPropVillaPrice}
                onChange={(e) => setNewPropVillaPrice(e.target.value)}
              />
            )}
            <Input
              placeholder="Location (e.g., Coorg, Karnataka)"
              value={newPropLocation}
              onChange={(e) => setNewPropLocation(e.target.value)}
            />
            <Input
              placeholder="UPI ID (e.g., property@okicici)"
              value={newPropUpi}
              onChange={(e) => setNewPropUpi(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Create Property
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showNewRoomModal} onOpenChange={setShowNewRoomModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Room / Unit</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateRoom} className="space-y-3">
            <Input
              required
              placeholder="Room name (e.g., Cedar Balcony Suite)"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                placeholder="Room # (e.g., 104)"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
              />
              <Input
                placeholder="Bed type"
                value={roomBed}
                onChange={(e) => setRoomBed(e.target.value)}
              />
              <Input
                placeholder="View (e.g., Valley View)"
                value={roomView}
                onChange={(e) => setRoomView(e.target.value)}
              />
              <Input
                type="number"
                required
                placeholder="Nightly price (INR)"
                value={roomPrice}
                onChange={(e) => setRoomPrice(e.target.value)}
              />
            </div>
            <Input
              type="number"
              min={1}
              placeholder="Max guests"
              value={roomMaxGuests}
              onChange={(e) => setRoomMaxGuests(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Create Room
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(extendTarget)}
        onOpenChange={(open) => !open && setExtendTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Extend Stay ({extendTarget?.booking_code})
            </DialogTitle>
            <DialogDescription>
              Extending checkout automatically resets the 30-min pre-checkout
              alert so it fires at the new departure time.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              type="datetime-local"
              value={extendDatetime}
              onChange={(e) => setExtendDatetime(e.target.value)}
            />
            <Button
              type="button"
              className="w-full"
              onClick={() =>
                extendTarget &&
                runBookingAction(extendTarget.id, "extend_stay", {
                  newCheckoutDatetime: `${extendDatetime}:00+05:30`,
                })
              }
            >
              Confirm New Checkout Time
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(idPreviewUrl)}
        onOpenChange={(open) => !open && setIdPreviewUrl(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Guest Government ID Proof</DialogTitle>
            <DialogDescription>
              Private signed URL (expires in 60 seconds).
            </DialogDescription>
          </DialogHeader>
          {idPreviewUrl && (
            <div className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={idPreviewUrl}
                alt="Guest Government ID"
                className="max-h-[65vh] w-full rounded-xl object-contain border border-border bg-secondary/30"
              />
              <Button asChild size="sm" variant="outline" className="w-full">
                <a href={idPreviewUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Original (PDF / High-Res)
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </BrandWrapper>
  );
}
