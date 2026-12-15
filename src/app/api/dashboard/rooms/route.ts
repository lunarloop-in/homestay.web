import { NextResponse } from "next/server";
import { getUserContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseIcsEvents } from "@/lib/ical";
import type { Database } from "@/types/database";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      propertyId?: string;
      action?:
        | "update_status"
        | "create_room"
        | "update_room"
        | "delete_room"
        | "sync_ical"
        | "add_block"
        | "remove_block";
      roomId?: string;
      status?: "AVAILABLE" | "OCCUPIED" | "CLEANING" | "MAINTENANCE";
      name?: string;
      roomNumber?: string;
      bedType?: string;
      viewType?: string;
      description?: string;
      basePrice?: number;
      maxGuests?: number;
      icalImportUrl?: string;
      photos?: string[];
      amenities?: string[];
      startDate?: string;
      endDate?: string;
      summary?: string;
      blockId?: string;
    };

    if (!body.propertyId || !body.action) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const ctx = await getUserContext(body.propertyId);
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = ctx.memberships.find(
      (m) => m.propertyId === body.propertyId
    );
    if (!membership && !ctx.isPlatformAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const isOwnerOrAdmin =
      ctx.isPlatformAdmin || membership?.role === "OWNER";
    const admin = createAdminClient();

    if (body.action === "update_status") {
      if (!body.roomId || !body.status) {
        return NextResponse.json(
          { error: "roomId and status required" },
          { status: 400 }
        );
      }
      await admin
        .from("rooms")
        .update({ status: body.status })
        .eq("id", body.roomId)
        .eq("property_id", body.propertyId);
      return NextResponse.json({ ok: true });
    }

    if (!isOwnerOrAdmin) {
      return NextResponse.json(
        { error: "Only Property Owners can manage rooms, pricing, or iCal sync." },
        { status: 403 }
      );
    }

    if (body.action === "create_room") {
      if (!body.name?.trim()) {
        return NextResponse.json(
          { error: "Room name is required" },
          { status: 400 }
        );
      }
      const { data, error } = await admin
        .from("rooms")
        .insert({
          property_id: body.propertyId,
          name: body.name.trim(),
          room_number: body.roomNumber?.trim() || null,
          bed_type: body.bedType?.trim() || "Queen Bed",
          view_type: body.viewType?.trim() || null,
          description: body.description?.trim() || null,
          base_price: Number(body.basePrice || 0),
          max_guests: Number(body.maxGuests || 2),
          ical_import_url: body.icalImportUrl?.trim() || null,
          photos: body.photos ?? [],
          amenities: body.amenities ?? [],
        })
        .select()
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ room: data });
    }

    if (body.action === "update_room") {
      if (!body.roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      const patch: Database["public"]["Tables"]["rooms"]["Update"] = {};
      if (body.name !== undefined) patch.name = body.name.trim();
      if (body.roomNumber !== undefined) patch.room_number = body.roomNumber;
      if (body.bedType !== undefined) patch.bed_type = body.bedType;
      if (body.viewType !== undefined) patch.view_type = body.viewType;
      if (body.description !== undefined) patch.description = body.description;
      if (body.basePrice !== undefined)
        patch.base_price = Number(body.basePrice);
      if (body.maxGuests !== undefined) patch.max_guests = Number(body.maxGuests);
      if (body.icalImportUrl !== undefined)
        patch.ical_import_url = body.icalImportUrl.trim() || null;

      await admin
        .from("rooms")
        .update(patch)
        .eq("id", body.roomId)
        .eq("property_id", body.propertyId);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete_room") {
      if (!body.roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      await admin
        .from("rooms")
        .delete()
        .eq("id", body.roomId)
        .eq("property_id", body.propertyId);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "sync_ical") {
      if (!body.roomId) {
        return NextResponse.json({ error: "roomId required" }, { status: 400 });
      }
      const { data: room } = await admin
        .from("rooms")
        .select("id, ical_import_url")
        .eq("id", body.roomId)
        .eq("property_id", body.propertyId)
        .maybeSingle();

      const importUrl = body.icalImportUrl?.trim() || room?.ical_import_url;
      if (!importUrl) {
        return NextResponse.json(
          { error: "No iCal import URL configured for this room." },
          { status: 400 }
        );
      }

      const res = await fetch(importUrl, { cache: "no-store" });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Failed to fetch iCal feed (${res.status})` },
          { status: 502 }
        );
      }
      const icsText = await res.text();
      const events = parseIcsEvents(icsText);

      // Replace existing ICAL blocks for this room
      await admin
        .from("room_blocks")
        .delete()
        .eq("room_id", body.roomId)
        .eq("source", "ICAL");

      if (events.length > 0) {
        await admin.from("room_blocks").insert(
          events.map((ev) => ({
            property_id: body.propertyId!,
            room_id: body.roomId!,
            source: "ICAL",
            external_uid: ev.uid,
            summary: ev.summary,
            start_date: ev.startDate,
            end_date: ev.endDate,
          }))
        );
      }

      await admin
        .from("rooms")
        .update({
          ical_import_url: importUrl,
          ical_last_synced_at: new Date().toISOString(),
        })
        .eq("id", body.roomId);

      return NextResponse.json({ ok: true, importedCount: events.length });
    }

    if (body.action === "add_block") {
      if (!body.roomId || !body.startDate || !body.endDate) {
        return NextResponse.json(
          { error: "roomId, startDate, and endDate required" },
          { status: 400 }
        );
      }
      await admin.from("room_blocks").insert({
        property_id: body.propertyId,
        room_id: body.roomId,
        source: "MANUAL",
        external_uid: `manual-${Date.now()}`,
        summary: body.summary?.trim() || "Owner Block",
        start_date: body.startDate,
        end_date: body.endDate,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "remove_block") {
      if (!body.blockId) {
        return NextResponse.json(
          { error: "blockId required" },
          { status: 400 }
        );
      }
      await admin
        .from("room_blocks")
        .delete()
        .eq("id", body.blockId)
        .eq("property_id", body.propertyId);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Room update failed" },
      { status: 500 }
    );
  }
}
