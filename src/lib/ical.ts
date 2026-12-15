export interface ParsedIcsEvent {
  uid: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (exclusive)
  summary: string;
}

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = normalized.split("\n");
  const lines: string[] = [];

  for (const line of rawLines) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function parseIcsDateToIsoDate(value: string): string | null {
  const cleaned = value.trim();
  const match = cleaned.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function parseIcsEvents(icsText: string): ParsedIcsEvent[] {
  const lines = unfoldIcsLines(icsText);
  const events: ParsedIcsEvent[] = [];

  let inEvent = false;
  let uid = "";
  let dtStart = "";
  let dtEnd = "";
  let summary = "Blocked (OTA iCal)";

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "BEGIN:VEVENT") {
      inEvent = true;
      uid = "";
      dtStart = "";
      dtEnd = "";
      summary = "Blocked (OTA iCal)";
      continue;
    }

    if (trimmed === "END:VEVENT") {
      if (inEvent && dtStart) {
        const end = dtEnd || dtStart;
        events.push({
          uid: uid || `${dtStart}_${end}`,
          startDate: dtStart,
          endDate: end,
          summary,
        });
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    const colonIndex = trimmed.indexOf(":");
    if (colonIndex === -1) continue;

    const keyPart = trimmed.slice(0, colonIndex).toUpperCase();
    const valPart = trimmed.slice(colonIndex + 1).trim();
    const keyName = keyPart.split(";")[0];

    if (keyName === "UID") uid = valPart;
    else if (keyName === "SUMMARY") summary = valPart || summary;
    else if (keyName === "DTSTART") {
      const parsed = parseIcsDateToIsoDate(valPart);
      if (parsed) dtStart = parsed;
    } else if (keyName === "DTEND") {
      const parsed = parseIcsDateToIsoDate(valPart);
      if (parsed) dtEnd = parsed;
    }
  }

  return events;
}

function toIcsDate(iso: string): string {
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function toIcsTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function generateRoomIcs(params: {
  propertyName: string;
  roomName: string;
  bookings: Array<{
    id: string;
    booking_code: string;
    checkin_datetime: string;
    checkout_datetime: string;
    created_at: string;
  }>;
  blocks: Array<{
    id: string;
    start_date: string;
    end_date: string;
    summary: string | null;
    created_at: string;
  }>;
}): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//StaySync//Homestay & Villa Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`${params.propertyName} - ${params.roomName}`)}`,
  ];

  for (const b of params.bookings) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:booking-${b.id}@staysync.in`,
      `DTSTAMP:${toIcsTimestamp(b.created_at)}`,
      `DTSTART;VALUE=DATE:${toIcsDate(b.checkin_datetime)}`,
      `DTEND;VALUE=DATE:${toIcsDate(b.checkout_datetime)}`,
      `SUMMARY:${escapeIcsText(`Reserved (${b.booking_code})`)}`,
      "STATUS:CONFIRMED",
      "END:VEVENT"
    );
  }

  for (const blk of params.blocks) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:block-${blk.id}@staysync.in`,
      `DTSTAMP:${toIcsTimestamp(blk.created_at)}`,
      `DTSTART;VALUE=DATE:${blk.start_date.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${blk.end_date.replace(/-/g, "")}`,
      `SUMMARY:${escapeIcsText(blk.summary || "Unavailable")}`,
      "STATUS:CONFIRMED",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
