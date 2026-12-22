"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { useBrandTheme } from "@/components/providers/theme-provider"
import { SiteLoader } from "@/components/website/SiteLoader"

const REVEAL = "main section, main article, main .shop-product, .shop-home > div, .shop-footer"

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function isHydrated(el: Element) {
  return Object.getOwnPropertyNames(el).some(
    (key) => key.startsWith("__reactFiber$") || key.startsWith("__reactProps$"),
  )
}

function revealNodes() {
  return [...document.querySelectorAll<HTMLElement>(REVEAL)].filter((el) => {
    if (el.closest(".site-loader")) return false
    if (el.closest(".shop-hero")) return false
    const parentBlock = el.parentElement?.closest("section, article")
    return !parentBlock || el.matches("article, .shop-product")
  })
}

export function SiteMotion() {
  const pathname = usePathname()
  const theme = useBrandTheme()
  const [loading, setLoading] = useState(false)
  const firstPath = useRef(true)

  useEffect(() => {
    const boot = document.getElementById("site-boot-loader")
    const hideBoot = () => boot?.setAttribute("hidden", "")
    if (reduceMotion()) {
      hideBoot()
      return
    }
    const started = performance.now()
    const finish = () => {
      const wait = Math.max(0, 1500 - (performance.now() - started))
      window.setTimeout(hideBoot, wait)
    }
    if (document.readyState === "complete") finish()
    else window.addEventListener("load", finish, { once: true })
    const failSafe = window.setTimeout(hideBoot, 2800)
    return () => {
      window.removeEventListener("load", finish)
      window.clearTimeout(failSafe)
    }
  }, [])

  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false
      return
    }
    if (reduceMotion()) {
      setLoading(false)
      return
    }
    setLoading(true)
    const timer = window.setTimeout(() => setLoading(false), 1100)
    return () => window.clearTimeout(timer)
  }, [pathname])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (reduceMotion() || event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as HTMLElement | null)?.closest("a")
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      setLoading(true)
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (reduceMotion()) {
      root.classList.remove("site-motion-ready")
      return
    }

    const seen = new WeakSet<HTMLElement>()
    const tracked: HTMLElement[] = []
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const el = entry.target as HTMLElement
          el.setAttribute("data-reveal", "visible")
          observer.unobserve(el)
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -10% 0px" },
    )

    const scan = () => {
      let waiting = false
      for (const el of revealNodes()) {
        if (seen.has(el)) continue
        if (!isHydrated(el)) {
          waiting = true
          continue
        }
        seen.add(el)
        tracked.push(el)
        const rect = el.getBoundingClientRect()
        const inView = rect.top < window.innerHeight * 0.88 && rect.bottom > 48
        el.setAttribute("data-reveal", inView ? "visible" : "pending")
        if (!inView) observer.observe(el)
      }
      if (tracked.length) root.classList.add("site-motion-ready")
      return waiting
    }

    scan()
    const mutations = new MutationObserver(() => {
      scan()
    })
    mutations.observe(document.body, { childList: true, subtree: true })

    let frames = 0
    let raf = 0
    const tick = () => {
      const waiting = scan()
      frames += 1
      if (waiting && frames < 90) raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    const retries = [50, 160, 400].map((ms) => window.setTimeout(scan, ms))

    return () => {
      mutations.disconnect()
      observer.disconnect()
      window.cancelAnimationFrame(raf)
      for (const id of retries) window.clearTimeout(id)
      root.classList.remove("site-motion-ready")
      for (const el of tracked) el.removeAttribute("data-reveal")
    }
  }, [pathname])

  if (!loading) return null
  return <SiteLoader imageUrl={theme.loaderImageUrl} fallbackImage={theme.logoUrl} />
}
