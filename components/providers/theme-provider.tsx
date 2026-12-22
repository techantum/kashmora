"use client"

import { createContext, useContext, type ReactNode } from "react"
import { DEFAULT_BRAND_THEME, type BrandTheme } from "@/lib/brand-theme"

const ThemeContext = createContext<BrandTheme>(DEFAULT_BRAND_THEME)

export function ThemeProvider({ theme, children }: { theme: BrandTheme; children: ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export const useBrandTheme = () => useContext(ThemeContext)
