import React from "react";
import { cn } from "@/lib/utils";

export function BrandMark({
  name,
  logoUrl,
  size = "md",
  className,
}: {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-sm rounded-lg"
      : size === "lg"
      ? "h-12 w-12 text-xl rounded-2xl"
      : "h-9 w-9 text-base rounded-xl";

  const initial = (name.trim().charAt(0) || "S").toUpperCase();

  if (logoUrl) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden border border-border bg-white flex items-center justify-center",
          sizeClass,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt={`${name} logo`}
          className="h-full w-full object-contain p-0.5"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center bg-primary text-primary-foreground font-serif font-bold shadow-xs",
        sizeClass,
        className
      )}
    >
      {initial}
    </div>
  );
}
