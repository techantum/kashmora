"use client"

import { useEffect } from "react"
import { FALLBACK_PRODUCT_IMAGE } from "@/lib/storefront-products"

function alreadyFallback(src: string) {
  return src === FALLBACK_PRODUCT_IMAGE || src.endsWith("/fallback-product.png")
}

function applyFallback(img: HTMLImageElement) {
  const current = img.getAttribute("src") ?? img.currentSrc ?? ""
  if (img.dataset.fallbackApplied === "true" || alreadyFallback(current)) return
  img.dataset.fallbackApplied = "true"
  img.removeAttribute("srcset")
  img.src = FALLBACK_PRODUCT_IMAGE
}

function scanBrokenImages(root: ParentNode = document) {
  root.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src") ?? ""
    if (!src.trim()) {
      applyFallback(img)
      return
    }
    if (img.complete && img.naturalWidth === 0) applyFallback(img)
  })
}

export function WebsiteImageFallbackHandler() {
  useEffect(() => {
    const onError = (event: Event) => {
      const target = event.target
      if (!(target instanceof HTMLImageElement)) return
      applyFallback(target)
    }
    document.addEventListener("error", onError, true)
    scanBrokenImages()
    const retry = window.setTimeout(() => scanBrokenImages(), 400)
    const retryLate = window.setTimeout(() => scanBrokenImages(), 1600)
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof HTMLImageElement) {
            if (!node.getAttribute("src")?.trim() || (node.complete && node.naturalWidth === 0)) applyFallback(node)
          } else if (node instanceof HTMLElement) {
            scanBrokenImages(node)
          }
        })
      }
    })
    observer.observe(document.documentElement, { childList: true, subtree: true })
    return () => {
      document.removeEventListener("error", onError, true)
      window.clearTimeout(retry)
      window.clearTimeout(retryLate)
      observer.disconnect()
    }
  }, [])
  return null
}

export default WebsiteImageFallbackHandler
