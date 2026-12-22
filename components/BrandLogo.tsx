"use client"

import { useBrandName } from "@/components/providers/brand-provider"
import { useBrandTheme } from "@/components/providers/theme-provider"

export function BrandLogo({
  placement = "header",
  fallbackImage,
  className = "",
  textClassName = "",
}: {
  placement?: "header" | "footer" | "admin"
  fallbackImage?: string
  className?: string
  textClassName?: string
}) {
  const brandName = useBrandName()
  const theme = useBrandTheme()
  const specific = placement === "footer" ? theme.footerLogoUrl : placement === "admin" ? theme.adminLogoUrl : ""
  const image = specific || theme.logoUrl || fallbackImage || ""

  if (image) {
    return <img src={image} alt={brandName} className={className || "max-h-24 max-w-[240px] object-contain"} />
  }

  return (
    <span className={`font-logo ${textClassName}`} title={brandName}>
      {brandName}
    </span>
  )
}
