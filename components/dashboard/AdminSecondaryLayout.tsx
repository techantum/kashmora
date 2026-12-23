"use client"

import type { ReactNode } from "react"

export type AdminSecondaryItem = {
  id: string
  label: string
}

type AdminSecondaryLayoutProps = {
  items: readonly AdminSecondaryItem[]
  activeId: string
  onChange: (id: string) => void
  children: ReactNode
  menuLabel?: string
}

export function AdminSecondaryLayout({
  items,
  activeId,
  onChange,
  children,
  menuLabel = "Section menu",
}: AdminSecondaryLayoutProps) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:w-56">
        <nav
          aria-label={menuLabel}
          className="rounded-2xl border border-border bg-white p-2 shadow-sm"
        >
          <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {menuLabel}
          </p>
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => {
              const active = item.id === activeId
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onChange(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary-strong text-white"
                        : "text-foreground hover:bg-blush"
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0 flex-1 space-y-4">{children}</div>
    </div>
  )
}
