"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { AnimatePresence, m, useReducedMotion } from "framer-motion"

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const reduce = useReducedMotion()

  if (reduce) return <div className="site-page">{children}</div>

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={pathname}
        className="site-page"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
      >
        {children}
      </m.div>
    </AnimatePresence>
  )
}

