"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, ExternalLink, QrCode, ShieldCheck } from "lucide-react";
import { buildUpiDeepLink, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/shared/brand-mark";

interface UpiQrCardProps {
  propertyName: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  upiId: string;
  payeeName: string;
  depositAmount: number;
  totalAmount: number;
  balanceAmount: number;
  note: string;
}

export function UpiQrCard({
  propertyName,
  logoUrl,
  primaryColor,
  upiId,
  payeeName,
  depositAmount,
  totalAmount,
  balanceAmount,
  note,
}: UpiQrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const deepLink = buildUpiDeepLink({
    upiId,
    payeeName,
    amount: depositAmount,
    note,
  });

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(deepLink, {
      width: 240,
      margin: 2,
      color: {
        dark: primaryColor && /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#1E3A2F",
        light: "#FFFFFF",
      },
    }).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [deepLink, primaryColor]);

  function handleCopy() {
    navigator.clipboard?.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-white to-accent/[0.06] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <BrandMark name={propertyName} logoUrl={logoUrl} size="md" />
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
              <ShieldCheck className="h-3.5 w-3.5" />
              {propertyName} • 20% Advance Deposit
            </span>
            <h4 className="font-serif text-xl font-semibold text-foreground mt-0.5">
              Pay {formatINR(depositAmount)} via UPI
            </h4>
          </div>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <div>Total Stay: {formatINR(totalAmount)}</div>
          <div className="font-semibold text-foreground">
            80% at Property: {formatINR(balanceAmount)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-4 items-center">
        <div className="mx-auto sm:mx-0 flex h-[190px] w-[190px] items-center justify-center rounded-2xl border border-border bg-white p-2.5 shadow-sm">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`UPI QR code to pay ${formatINR(depositAmount)}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <QrCode className="h-10 w-10 text-muted-foreground animate-pulse" />
          )}
        </div>

        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground leading-relaxed">
            Scan with <strong className="text-foreground">GPay, PhonePe, Paytm, or BHIM</strong>.
            The exact 20% advance (<strong className="text-foreground">{formatINR(depositAmount)}</strong>)
            is pre-filled automatically.
          </p>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                UPI ID
              </div>
              <div className="font-mono text-xs font-semibold truncate text-foreground">
                {upiId}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>
          </div>

          <Button asChild variant="accent" className="w-full sm:w-auto">
            <a href={deepLink}>
              <ExternalLink className="h-4 w-4" />
              Open UPI App ({formatINR(depositAmount)})
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
