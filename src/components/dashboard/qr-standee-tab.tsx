"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { Check, Copy, ExternalLink, Printer, QrCode } from "lucide-react";
import { getPropertyCheckinUrl, getPropertyStayUrl } from "@/lib/tenant";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandMark } from "@/components/shared/brand-mark";

const subscribeNoop = () => () => {};

export function QrStandeeTab({
  propertyName,
  slug,
  locationLabel,
  customDomain,
  logoUrl,
  primaryColor,
}: {
  propertyName: string;
  slug: string;
  locationLabel: string | null;
  customDomain: string | null;
  logoUrl: string | null;
  primaryColor: string;
}) {
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => "https://staysync.in"
  );
  const [qrUrl, setQrUrl] = useState("");
  const [copiedKey, setCopiedKey] = useState<"stay" | "checkin" | null>(null);

  const stayLink = getPropertyStayUrl(
    { slug, custom_domain: customDomain },
    origin
  );
  const checkinLink = getPropertyCheckinUrl(
    { slug, custom_domain: customDomain },
    origin
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(checkinLink, {
      width: 320,
      margin: 2,
      color: {
        dark: /^#[0-9a-fA-F]{6}$/.test(primaryColor)
          ? primaryColor
          : "#1E3A2F",
        light: "#FFFFFF",
      },
    }).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [checkinLink, primaryColor]);

  function copyLink(type: "stay" | "checkin", value: string) {
    navigator.clipboard?.writeText(value);
    setCopiedKey(type);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {/* Printable Reception Tent Card */}
      <Card className="border-primary/20 bg-white">
        <CardHeader className="no-print flex flex-row items-center justify-between">
          <CardTitle>Printable Front-Desk QR Standee</CardTitle>
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Standee
          </Button>
        </CardHeader>
        <CardContent>
          <div className="mx-auto max-w-sm rounded-3xl border-2 border-primary/20 bg-gradient-to-b from-[#f8f6f1] to-white p-7 text-center space-y-4 shadow-sm">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
              <QrCode className="h-3.5 w-3.5" />
              EXPRESS DIGITAL CHECK-IN
            </div>

            <div className="flex flex-col items-center gap-2">
              <BrandMark name={propertyName} logoUrl={logoUrl} size="lg" />
              <div>
                <h3 className="font-serif text-2xl font-semibold text-foreground">
                  {propertyName}
                </h3>
                {locationLabel && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {locationLabel}
                  </p>
                )}
              </div>
            </div>

            <div className="mx-auto flex h-56 w-56 items-center justify-center rounded-2xl border border-border bg-white p-3 shadow-xs">
              {qrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrUrl}
                  alt={`QR Check-in for ${propertyName}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode className="h-12 w-12 text-muted-foreground animate-pulse" />
              )}
            </div>

            <div className="space-y-1 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground text-sm">
                Scan to Check In (No App Needed)
              </p>
              <p>
                Booked online? Pull up your reservation in seconds. Walk-in
                guest? Snap IDs and check in immediately.
              </p>
            </div>
            <div className="rounded-lg bg-secondary/70 px-3 py-1.5 font-mono text-[11px] text-foreground break-all">
              {checkinLink}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Shareable URLs */}
      <Card className="no-print">
        <CardHeader>
          <CardTitle>Your White-Label Links</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="rounded-xl border border-border p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Direct Booking Website (0% Commission)
            </div>
            <div className="font-mono text-xs break-all text-foreground">
              {stayLink}
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyLink("stay", stayLink)}
              >
                {copiedKey === "stay" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedKey === "stay" ? "Copied" : "Copy Link"}
              </Button>
              <Button asChild size="sm" variant="secondary">
                <a href={stayLink} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Page
                </a>
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Front-Desk QR Check-In URL
            </div>
            <div className="font-mono text-xs break-all text-foreground">
              {checkinLink}
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyLink("checkin", checkinLink)}
              >
                {copiedKey === "checkin" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedKey === "checkin" ? "Copied" : "Copy Link"}
              </Button>
              <Button asChild size="sm" variant="secondary">
                <a href={checkinLink} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Portal
                </a>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
