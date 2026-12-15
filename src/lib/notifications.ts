import { createAdminClient } from "@/lib/supabase/admin";
import { formatTimeIST } from "@/lib/utils";
import type { Json } from "@/types/database";

export type NotificationEventType =
  | "BOOKING_CONFIRMED"
  | "DEPOSIT_VERIFIED"
  | "CARETAKER_NEW_BOOKING"
  | "CARETAKER_WALKIN_VERIFY"
  | "CHECKOUT_REMINDER_30M"
  | "POST_CHECKOUT_THANKYOU";

export type NotificationChannel = "WHATSAPP" | "SMS" | "WEB_PUSH";

interface DispatchParams {
  propertyId: string;
  bookingId?: string | null;
  recipientRole: "GUEST" | "CARETAKER" | "OWNER";
  recipientPhone: string;
  channel?: NotificationChannel;
  eventType: NotificationEventType;
  messageBody: string;
}

/**
 * Logs every notification into `notification_logs`.
 * When live WhatsApp/SMS credentials (Interakt, AiSensy, Twilio, MSG91) are added
 * in env vars, this adapter can also fire the external HTTP call and store the response.
 */
export async function dispatchNotification(params: DispatchParams) {
  const admin = createAdminClient();
  const channel = params.channel ?? "WHATSAPP";

  let status: "LOGGED" | "SENT" | "FAILED" = "LOGGED";
  let providerResponse: Json = {
    mode: "OUTBOX_LOG",
    note: "Saved to notification_logs (connect Interakt/AiSensy/MSG91 keys to send live)",
  };

  const interaktKey = process.env.INTERAKT_API_KEY;
  if (interaktKey && channel === "WHATSAPP" && params.recipientPhone) {
    try {
      const res = await fetch("https://api.interakt.ai/v1/public/message/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${interaktKey}`,
        },
        body: JSON.stringify({
          fullPhoneNumber: params.recipientPhone,
          type: "Text",
          data: { message: params.messageBody },
        }),
      });
      status = res.ok ? "SENT" : "FAILED";
      providerResponse = { statusCode: res.status };
    } catch (error) {
      status = "FAILED";
      providerResponse = {
        error: error instanceof Error ? error.message : "Network error",
      };
    }
  }

  await admin.from("notification_logs").insert({
    property_id: params.propertyId,
    booking_id: params.bookingId ?? null,
    recipient_role: params.recipientRole,
    recipient_phone: params.recipientPhone,
    channel,
    event_type: params.eventType,
    message_body: params.messageBody,
    status,
    provider_response: providerResponse,
  });
}

export function buildBookingReceivedMessage(opts: {
  guestName: string;
  bookingCode: string;
  propertyName: string;
  roomSummary: string;
  depositAmount: number;
  balanceAmount: number;
  mapsUrl?: string | null;
  caretakerPhone?: string | null;
  isVerified: boolean;
}) {
  const statusLine = opts.isVerified
    ? `Your booking (${opts.bookingCode}) at ${opts.propertyName} is CONFIRMED.`
    : `Your booking request (${opts.bookingCode}) at ${opts.propertyName} is awaiting 20% advance verification (Rs.${opts.depositAmount}).`;

  const lines = [
    `Hello ${opts.guestName},`,
    statusLine,
    `Stay: ${opts.roomSummary}`,
    `20% Advance: Rs.${opts.depositAmount} | Balance due at property: Rs.${opts.balanceAmount}`,
  ];
  if (opts.mapsUrl) lines.push(`Location: ${opts.mapsUrl}`);
  if (opts.caretakerPhone) lines.push(`Caretaker: ${opts.caretakerPhone}`);
  return lines.join("\n");
}

export function buildCaretakerAlertMessage(opts: {
  propertyName: string;
  bookingCode: string;
  guestName: string;
  roomSummary: string;
  source: "ONLINE" | "OFFLINE";
  caretakerNote?: string | null;
  needsPhysicalVerification?: boolean;
}) {
  const lines = [
    `[${opts.source}] ${opts.propertyName} — ${opts.bookingCode}`,
    `Guest: ${opts.guestName} | Rooms: ${opts.roomSummary}`,
  ];
  if (opts.needsPhysicalVerification) {
    lines.push(
      `ACTION REQUIRED: Walk-in QR check-in submitted. Please verify the guest is physically at reception.`
    );
  }
  if (opts.caretakerNote) {
    lines.push(`Special Note: "${opts.caretakerNote}"`);
  }
  return lines.join("\n");
}

export function buildCheckoutReminderMessage(opts: {
  guestName: string;
  propertyName: string;
  checkoutDatetime: string;
}) {
  const formattedTime = formatTimeIST(opts.checkoutDatetime);
  return `Hello ${opts.guestName}, gentle reminder that your checkout time at ${opts.propertyName} is ${formattedTime}. Please reach out to the caretaker if you need assistance with luggage or late checkout!`;
}

export function buildPostCheckoutMessage(opts: {
  guestName: string;
  propertyName: string;
  reviewUrl?: string | null;
}) {
  const base = `Thank you for staying with us at ${opts.propertyName}, ${opts.guestName}! We hope you had a memorable trip.`;
  return opts.reviewUrl
    ? `${base} If you enjoyed your stay, we'd love a quick review: ${opts.reviewUrl}`
    : base;
}
