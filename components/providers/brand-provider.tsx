"use client"

import { createContext, useContext, useEffect, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { DEFAULT_BRAND_NAME } from "@/lib/brand"

const BrandContext = createContext(DEFAULT_BRAND_NAME)
const channelName = "storefront-settings"

export function BrandProvider({ name, children }: { name: string; children: ReactNode }) {
  const router = useRouter()
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return
    const channel = new BroadcastChannel(channelName)
    channel.onmessage = () => router.refresh()
    return () => channel.close()
  }, [router])

  return <BrandContext.Provider value={name}>{children}</BrandContext.Provider>
}

export const useBrandName = () => useContext(BrandContext)

export function useRefreshBrand() {
  const router = useRouter()
  return () => {
    if (typeof BroadcastChannel === "undefined") {
      router.refresh()
      return
    }
    // The provider also listens in the saving tab. Only signal; read the name from the server.
    const channel = new BroadcastChannel(channelName)
    channel.postMessage("refresh")
    channel.close()
  }
}
