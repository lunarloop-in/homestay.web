"use client";

import React, { useState } from "react";
import imageCompression from "browser-image-compression";
import { Camera, CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

interface IdUploadFieldProps {
  propertyId: string;
  scopeKey: string;
  value: string | null;
  onUploaded: (storagePath: string) => void;
  label?: string;
}

export function IdUploadField({
  propertyId,
  scopeKey,
  value,
  onUploaded,
  label = "Government Photo ID (Aadhaar / Passport / DL)",
}: IdUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sizeInfo, setSizeInfo] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploading(true);

    try {
      let fileToUpload: File = file;

      if (file.type.startsWith("image/")) {
        const compressed = await imageCompression(file, {
          maxSizeMB: 0.25,
          maxWidthOrHeight: 1600,
          useWebWorker: true,
          fileType: "image/jpeg",
        });
        fileToUpload = new File(
          [compressed],
          file.name.replace(/\.[^.]+$/, ".jpg"),
          { type: "image/jpeg" }
        );
        setSizeInfo(
          `Compressed ${(file.size / 1024).toFixed(0)} KB -> ${(
            fileToUpload.size / 1024
          ).toFixed(0)} KB`
        );
      } else if (file.type !== "application/pdf") {
        throw new Error("Only JPG, PNG, WebP, or PDF files are accepted.");
      }

      const signRes = await fetch("/api/uploads/guest-id", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          scopeKey,
          fileName: fileToUpload.name,
          contentType: fileToUpload.type,
        }),
      });

      if (!signRes.ok) {
        const msg = await signRes.json().catch(() => ({}));
        throw new Error(msg.error || "Could not prepare secure ID upload.");
      }

      const { signedUrl, path } = (await signRes.json()) as {
        signedUrl: string;
        path: string;
      };

      const putRes = await fetch(signedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": fileToUpload.type,
          "x-upsert": "true",
        },
        body: fileToUpload,
      });

      if (!putRes.ok) {
        throw new Error("Upload failed. Please try again.");
      }

      onUploaded(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <label
        className={cn(
          "flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-2.5 text-sm transition-colors",
          value
            ? "border-emerald-300 bg-emerald-50/70 text-emerald-900"
            : "border-border bg-secondary/40 hover:bg-secondary/70"
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {uploading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
          ) : value ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <Camera className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <div className="truncate">
            <span className="font-medium">
              {uploading
                ? "Compressing & encrypting ID..."
                : value
                ? "ID proof uploaded securely"
                : "Tap to snap photo or upload PDF"}
            </span>
            {sizeInfo && (
              <span className="block text-[11px] text-emerald-700">
                {sizeInfo}
              </span>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs border border-border shrink-0">
          {value ? (
            <>
              <FileText className="h-3.5 w-3.5" />
              Replace
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              Upload
            </>
          )}
        </span>
        <input
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          className="sr-only"
          disabled={uploading}
          onChange={handleFileChange}
        />
      </label>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
