"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { BrandLogo } from "@/components/BrandLogo"

export const authField =
  "h-12 w-full border border-border bg-white pl-12 pr-4 text-sm text-foreground outline-none transition focus:border-primary"
export const authButton =
  "h-12 w-full bg-primary text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-secondary disabled:opacity-60"
export const authTab = (active: boolean) =>
  `flex-1 py-2.5 text-xs font-semibold uppercase tracking-wide transition ${
    active ? "bg-secondary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
  }`

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  fullPage = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  fullPage?: boolean
}) {
  return (
    <div className={`${fullPage ? "min-h-screen" : "min-h-[70vh]"} bg-blush px-4 py-12`}>
      <div className="mx-auto w-full max-w-[480px]">
        {fullPage && (
          <Link href="/" className="mb-8 flex justify-center">
            <BrandLogo placement="admin" className="max-h-16 max-w-[220px] object-contain" textClassName="text-4xl text-foreground" />
          </Link>
        )}
        <div className="border border-border bg-white p-6 shadow-[0_8px_30px_#26191912] md:p-10">
          {!fullPage && (
            <div className="mb-2 flex justify-center">
              <BrandLogo className="max-h-14 max-w-[220px] object-contain" textClassName="text-3xl text-foreground" />
            </div>
          )}
          <h1 className="text-center font-heading text-2xl font-bold uppercase tracking-wide text-foreground md:text-3xl">
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-center text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
        {fullPage && (
          <p className="mt-6 text-center text-sm">
            <Link href="/" className="underline underline-offset-4 hover:text-primary">
              Back to store
            </Link>
          </p>
        )}
      </div>
    </div>
  )
}
