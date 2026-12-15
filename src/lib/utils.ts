import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateIST(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeIST(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatTimeIST(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function calculateNights(checkinIso: string, checkoutIso: string): number {
  const start = new Date(checkinIso);
  const end = new Date(checkoutIso);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return 0;
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function combineDateAndTimeIST(dateStr: string, timeStr: string): string {
  const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr.slice(0, 8);
  return `${dateStr}T${cleanTime}+05:30`;
}

export function calculateDepositSplit(totalAmount: number, depositPercent = 20) {
  const safeTotal = Math.max(0, Math.round(totalAmount));
  const depositAmount = Math.max(1, Math.round((safeTotal * depositPercent) / 100));
  const balanceAmount = Math.max(0, safeTotal - depositAmount);
  return {
    totalAmount: safeTotal,
    depositAmount: safeTotal === 0 ? 0 : depositAmount,
    balanceAmount,
  };
}

export function buildUpiDeepLink(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  note: string;
}): string {
  const url = new URL("upi://pay");
  url.searchParams.set("pa", params.upiId);
  url.searchParams.set("pn", params.payeeName);
  url.searchParams.set("am", params.amount.toFixed(2));
  url.searchParams.set("cu", "INR");
  url.searchParams.set("tn", params.note);
  return url.toString();
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  return phone.trim();
}

export function phoneMatches(a: string, b: string): boolean {
  const digitsA = a.replace(/\D/g, "").slice(-10);
  const digitsB = b.replace(/\D/g, "").slice(-10);
  return digitsA.length >= 6 && digitsA === digitsB;
}

export const RESERVED_SLUGS = new Set([
  "login",
  "signup",
  "dashboard",
  "admin",
  "api",
  "stay",
  "checkin",
  "auth",
  "privacy",
  "terms",
]);

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
