# Product Requirements Document (PRD): StaySync (Homestay & Villa Direct Booking + QR Check-in Web App)

**Document Version:** 1.1 (Final Multi-Tenant Architecture)

**Target Market:** India (Homestays, Boutiques, Vacation Villas)

**Platform:** Mobile-First Progressive Web App (PWA) / Responsive Web Application

**Primary Objective:** Enable property owners to accept direct room/villa bookings without OTA commissions and replace manual paper guest registers with a unified QR-based digital check-in system—powered by a cost-efficient, multi-tenant backend that runs dozens of properties under one subscription.

## 1. Executive Summary & Vision

Independent homestays and vacation villas across India face two major operational hurdles:

1. **Heavy OTA Dependence:** Paying 15–25% commission to platforms like Airbnb and MakeMyTrip due to the lack of a direct, visual booking website with live availability.

2. **Manual Bookkeeping & Compliance Friction:** Relying on physical paper registers or disorganized personal WhatsApp messages to collect mandatory government photo IDs for every adult guest, while remote owners struggle to track walk-in guests managed by local caretakers.

**The Solution:** A single, lightweight, multi-tenant web application that combines a **Direct Booking Website** (with room/villa selection and caretaker notes) and a **Front-Desk QR Check-in Portal** that feeds both **Online** and **Offline (Walk-in)** bookings into one unified, easy-to-manage dashboard.

## 2. User Roles & Permissions

To keep the system simple and prevent accidental data loss, access is divided into four clear roles:

### 2.1 Platform Super-Admin (You / SaaS Owner)

* **Access:** Platform-level management console.

* **Capabilities:**

  * Onboard new homestays and villas onto the shared multi-tenant platform.

  * Activate/suspend property subscriptions and monitor storage usage across tenants.

### 2.2 Property Owner (Tenant Admin)

* **Access:** Full property dashboard (mobile & desktop), strictly isolated to their own `property_id`.

* **Capabilities:**

  * Configure property details (Homestay Room Mode vs. Entire Villa Mode), pricing, photos, and check-in/out rules.

  * View all bookings (`Online` and `Offline`), revenue summaries, and analytics.

  * Manage iCal sync links (Airbnb/Booking.com).

  * Download police verification guest registers (PDF/CSV) and configure ID auto-deletion policies.

  * Create/manage Caretaker login credentials.

### 2.3 Caretaker / Front-Desk Staff (Restricted Mobile View)

* **Access:** Simplified, mobile-first operational dashboard tied to their assigned `property_id`.

* **Capabilities:**

  * View **Today's Arrivals**, **Current In-House Guests**, and **Today's Checkouts**.

  * Read guest special notes/requests (e.g., *"Extra mattress needed"*, *"Arriving at 10 PM"*).

  * Update room status (`Available`, `Occupied`, `Needs Cleaning`).

  * Assist walk-in guests with the Front-Desk QR code and verify uploaded ID proofs.

* **Restrictions:** Cannot view total monthly revenue, change room pricing, or delete past booking records.

### 2.4 Guest (Customer)

* **Access:** Public booking website & Front-Desk QR Check-in web link (no app download or account creation required).

* **Capabilities:**

  * Browse property photos, amenities, and live room availability.

  * Book specific rooms or the entire villa online, add multiple guests, upload IDs, and leave notes for the caretaker.

  * Scan the front-desk QR code upon arrival to complete self-check-in (either linking to an existing online booking or creating a new walk-in check-in).

  * Receive automated WhatsApp/SMS booking confirmations and checkout reminders.

## 3. Core Functional Requirements

### Module A: Public Booking Website (Direct Online Booking)

1. **Property & Room Showcase:**

   * Hosted per property via unique slug or custom domain (e.g., `staysync.in/{property-slug}`).

   * High-resolution photo gallery for the property and individual rooms (view, bed type, bathroom, balcony, amenities).

   * Toggleable booking mode configured by Owner:

     * **Room-by-Room Mode (Homestays):** Guests select one or multiple specific available rooms (e.g., *Room 101: Mountain View*, *Room 102: Garden Suite*).

     * **Whole-Property Mode (Villas):** Guests book the entire villa as a single unit.

2. **Live Availability & Room Selector:**

   * Date picker (`Check-in Date`, `Check-out Date`) and expected `Arrival Time`.

   * Real-time availability check: Rooms booked online, checked in offline, or blocked via external iCal are disabled/greyed out.

   * Guests explicitly select which available room(s) they want before proceeding.

3. **Multi-Guest Details & ID Upload (Online Flow):**

   * Primary guest enters Full Name, Phone Number (WhatsApp enabled), Email, and City.

   * **`+ Add Guest` Button:** Allows adding co-travelers (Adult/Child).

   * Optional or mandatory Government ID upload (Aadhaar, Passport, Driving License, Voter ID) during online booking so check-in at the property takes zero time.

4. **Caretaker Special Note Box:**

   * Free-text input field: *"Any special requests or requirements for your room before arrival?"* (e.g., dietary needs, heater, baby crib, late check-in).

   * Flagged prominently on the Caretaker's view.

5. **Booking Confirmation & Payment Options:**

   * Configurable by Owner: **Pay at Property**, **UPI QR / Payment Link**, or **Razorpay/Gateway Advance**.

   * Marks the booking source as **`ONLINE`** in the database.

### Module B: Front-Desk QR Check-in System (Offline & Fast-Track Check-in)

1. **Static Front-Desk QR Code:**

   * Unique URL per property (e.g., `staysync.in/checkin/{property-slug}`).

   * Displayed on a tent card/standee at the reception desk or villa entrance.

2. **Dual-Path Check-in Flow upon Scanning:**

   * **Path 1: "I Already Booked Online"**

     * Guest enters their Booking ID or registered Phone Number.

     * System pulls up their pre-filled booking, room number, and co-travelers.

     * Guest verifies details, uploads any missing co-traveler IDs, confirms actual `Check-in Time`, and taps **Complete Check-in**.

   * **Path 2: "Walk-in / Offline Check-in"**

     * For guests who arrive without an online booking or booked via phone call/OTA.

     * Guest selects available room(s) (or Caretaker assigns room), enters `Check-in Date & Time` and `Expected Checkout Date & Time`.

     * Primary guest fills in Name, Phone, Address, and uses **`+ Add Guest`** to add all accompanying members.

     * Camera-integrated file uploader lets guests snap a photo or upload a PDF of each member's Government ID.

     * Submits form $\rightarrow$ Automatically creates a record tagged as **`OFFLINE`** in the unified dashboard and marks the selected room(s) as `Occupied`.

### Module C: Unified Management Dashboard

1. **Master Bookings Table (Single Source of Truth):**

   * Displays all `ONLINE` and `OFFLINE` bookings for that property in one unified list and visual room calendar.

   * **Mandatory Columns:**

     * Booking ID

     * **Source Badge:** `ONLINE` (e.g., Blue pill) vs. `OFFLINE` (e.g., Amber/Green pill)

     * Primary Guest Name & Phone

     * Total Guests Count (with expandable drawer showing all member names & ID attachments)

     * Assigned Room(s) / Villa

     * Check-in Date & Time

     * Check-out Date & Time

     * Caretaker Note Indicator (Icon/Preview)

     * Status (`Confirmed`, `Checked-In`, `Checked-Out`, `Cancelled`)

2. **Filters & Search:**

   * Filter by Source (`All`, `Online Only`, `Offline Only`), Status, Room, or Date Range.

   * Search by Guest Name, Phone Number, or Booking ID.

3. **Compliance & Police Register Export:**

   * One-click **"Export Guest Register (PDF / CSV)"** formatted for local police verification standards (Guest Names, Addresses, ID Types, ID Numbers, Check-in/out Timestamps).

   * **Privacy & Storage Auto-Wipe Setting:** Automated cron job to purge raw ID card image files $X$ days (default: 30 days) after checkout while retaining text logs.

### Module D: Automated Notifications (Checkout & Alerts)

*Note: Relying strictly on web browser push notifications fails reliably on iOS/Safari for one-time travelers. The system will use **WhatsApp Business API / SMS** as the primary delivery channel, with optional Web Push fallback.*

1. **Booking Confirmation Alert:** Sent immediately upon online booking with property Google Maps link, room name, and caretaker contact.

2. **Caretaker New Booking / Special Note Alert:** Instant WhatsApp/SMS notification to the caretaker when a new online booking arrives or when a guest leaves a special room note.

3. **Checkout Reminder Notification:**

   * Triggered automatically **30 minutes before** the scheduled `Check-out Time` (and optionally at the exact checkout time).

   * Message template: *"Hello {Guest_Name}, gentle reminder that your checkout time at {Property_Name} is {Checkout_Time}. Please reach out to the caretaker if you need assistance with luggage or late checkout!"*

4. **Post-Checkout Thank You:** Sent 1 hour after status changes to `Checked-Out` with an optional Google Review link.

## 4. Multi-Tenant Architecture & Cost Optimization

To keep infrastructure costs near zero while serving multiple homestays and villas simultaneously, the entire platform runs on **one shared Supabase project** using strict tenant isolation rather than creating separate databases per client.

### 4.1 Tech Stack

* **Frontend:** Next.js (React) + Tailwind CSS (Deployed on Vercel; mobile-first, fast loading on 4G networks in hill/remote areas).

* **Backend, Auth & Database:** **Single Supabase Project** (PostgreSQL + Supabase Auth + Row-Level Security).

* **File Storage (ID Proofs):** Private Supabase Storage bucket (`guest-ids/{property_id}/{booking_id}/...`) accessed exclusively via time-limited Signed URLs.

* **Client-Side Image Compression:** Browser-based compression (`browser-image-compression`) converts 4 MB camera photos into crisp \~250 KB JPEGs before upload—saving 90% storage space and speeding up check-in on weak mobile networks.

* **Notifications:** Interakt / AiSensy / Twilio (WhatsApp API) + MSG91 (Indian SMS fallback).

* **Calendar Sync:** Standard `.ics` (iCal) parser and generator for two-way sync with Airbnb/Booking.com.

### 4.2 Multi-Tenant Database Schema (PostgreSQL + RLS)

Every operational table includes `property_id` indexed for fast queries and locked down via Supabase Row-Level Security (RLS) so Property Owner A can never read or modify Property Owner B's records.

```
-- 1. Properties Table (Each Homestay or Villa is a Tenant)
CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES auth.users(id) NOT NULL,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL, -- Used for Public & QR URLs
    booking_mode VARCHAR(20) CHECK (booking_mode IN ('ROOM', 'VILLA')) DEFAULT 'ROOM',
    address TEXT,
    default_checkin_time TIME DEFAULT '13:00:00',
    default_checkout_time TIME DEFAULT '11:00:00',
    id_retention_days INT DEFAULT 30,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Property Staff / Caretakers Mapping (Links Caretakers to a Property)
CREATE TABLE property_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role VARCHAR(20) CHECK (role IN ('OWNER', 'CARETAKER')) NOT NULL,
    UNIQUE(property_id, user_id)
);

-- 3. Rooms Table
CREATE TABLE rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(100) NOT NULL, -- e.g., "Pine View Room 1"
    description TEXT,
    base_price DECIMAL(10, 2) NOT NULL,
    max_guests INT DEFAULT 2,
    status VARCHAR(20) CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE')) DEFAULT 'AVAILABLE',
    photos JSONB, -- Array of public image URLs
    ical_import_url TEXT
);

-- 4. Bookings Table (Unified Online & Offline)
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_code VARCHAR(20) UNIQUE NOT NULL, -- e.g., "STY-1042"
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
    booking_source VARCHAR(10) CHECK (booking_source IN ('ONLINE', 'OFFLINE')) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED')) DEFAULT 'CONFIRMED',
    primary_guest_name VARCHAR(150) NOT NULL,
    primary_guest_phone VARCHAR(20) NOT NULL,
    primary_guest_email VARCHAR(150),
    checkin_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
    checkout_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
    caretaker_note TEXT,
    total_amount DECIMAL(10, 2),
    payment_status VARCHAR(20) DEFAULT 'PENDING',
    checkout_notified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Booking Rooms Junction (Supports booking multiple rooms in one reservation)
CREATE TABLE booking_rooms (
    booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
    room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
    PRIMARY KEY (booking_id, room_id)
);

-- 6. Booking Guests & ID Documents (Supports Multi-Person Bookings)
CREATE TABLE booking_guests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
    booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    age INT,
    gender VARCHAR(20),
    id_type VARCHAR(50), -- e.g., 'AADHAAR', 'PASSPORT', 'DRIVING_LICENSE'
    id_number VARCHAR(100),
    id_storage_path TEXT, -- Path inside private bucket, auto-purged after retention period
    is_primary BOOLEAN DEFAULT FALSE
);

-- Performance Indexes for Multi-Tenant Queries
CREATE INDEX idx_rooms_property ON rooms(property_id);
CREATE INDEX idx_bookings_property_dates ON bookings(property_id, checkin_datetime, checkout_datetime);
CREATE INDEX idx_booking_guests_booking ON booking_guests(booking_id);

-- Enable Row-Level Security (RLS) on all tenant tables
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_guests ENABLE ROW LEVEL SECURITY;

-- Example RLS Policy: Only assigned Owners & Caretakers can view bookings for their property
CREATE POLICY "Tenant staff can view own property bookings"
ON bookings FOR SELECT
USING (
    property_id IN (
        SELECT property_id FROM property_staff WHERE user_id = auth.uid()
    )
);

```

## 5. Edge Cases & Safeguards

1. **Double-Booking Prevention (Concurrency Lock):**

   * When an online guest selects a room and enters checkout, place a temporary **10-minute soft lock** on that room so two guests (or a walk-in QR guest) cannot book the exact same room simultaneously.

2. **Storage Bloat & Privacy Protection:**

   * Client-side image compression caps every ID upload at \~250 KB.

   * A daily scheduled Edge Function / Cron job deletes files in `id_storage_path` once `NOW() > checkout_datetime + id_retention_days`, keeping storage usage flat forever even as bookings grow to tens of thousands.

3. **Editing / Extending Stay:**

   * Caretaker or Owner can extend a guest's `checkout_datetime` directly from the dashboard; doing so automatically resets `checkout_notified = FALSE` so the checkout alert triggers at the new time.

4. **QR Code Security:**

   * Walk-in QR check-ins trigger an immediate notification to the caretaker to visually confirm the guest is physically at the property (preventing fake walk-in submissions if the QR URL is shared externally).

## 6. Phased Development Roadmap

### Phase 1: MVP (Core Launch - Weeks 1 to 4)

* Multi-tenant Property & Room setup (`ROOM` vs `VILLA` toggle) with RLS data isolation.

* Public booking website with live room selection, multi-guest addition, compressed ID upload, and caretaker notes.

* Property-specific QR code generator + Mobile QR Check-in page (Walk-in & Online lookup).

* Unified Dashboard showing `ONLINE` and `OFFLINE` bookings in separate badges/columns.

* Automated WhatsApp/SMS checkout notifications.

### Phase 2: Operational Polish (Weeks 5 to 6)

* Role-based login (Owner vs. Caretaker restricted view via `property_staff`).

* One-click Police Verification Register export (PDF/CSV).

* Automated 30-day ID document storage purge cron job.

### Phase 3: Growth & OTA Sync (Weeks 7+)

* Two-way iCal sync with Airbnb, Booking.com, and MakeMyTrip.

* UPI / Razorpay advance payment integration.

* Multi-property switcher for owners who manage multiple villas or homestays under one login.