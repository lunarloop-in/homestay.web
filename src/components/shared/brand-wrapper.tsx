import React from "react";
import { buildBrandCssVars } from "@/lib/tenant";

export function BrandWrapper({
  primaryColor,
  className,
  children,
}: {
  primaryColor?: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={buildBrandCssVars(primaryColor)} className={className}>
      {children}
    </div>
  );
}
