import type React from "react"
import type { Metadata } from "next"
import Script from "next/script"
import { Montserrat, Open_Sans, Great_Vibes } from "next/font/google"
import "./globals.css"
import { AppProvider } from "@/components/providers/app-provider"
import { BrandProvider } from "@/components/providers/brand-provider"
import { ThemeProvider } from "@/components/providers/theme-provider"
import { getBrandName, getBrandTheme, getRootLayoutMetadata } from "@/src/server/modules/site/site-settings"
import { brandThemeCss, brandThemeFontHref } from "@/lib/brand-theme"
import WebsiteImageFallbackHandler from "@/components/website/WebsiteImageFallbackHandler"

const body = Open_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
})

const heading = Montserrat({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
})

const logo = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-logo",
  display: "swap",
})

export async function generateMetadata(): Promise<Metadata> {
  return getRootLayoutMetadata()
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [brandName, theme] = await Promise.all([getBrandName(), getBrandTheme()])
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${logo.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={brandThemeFontHref(theme)} />
        <style id="brand-theme" dangerouslySetInnerHTML={{ __html: brandThemeCss(theme) }} />
        {process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ? (
          <Script
            src={`https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY)}`}
            strategy="afterInteractive"
          />
        ) : null}
      </head>
      <body className="font-sans antialiased flex flex-col">
        <BrandProvider name={brandName}>
          <ThemeProvider theme={theme}>
            <AppProvider>
              <WebsiteImageFallbackHandler />
              {children}
            </AppProvider>
          </ThemeProvider>
        </BrandProvider>
      </body>
    </html>
  )
}
