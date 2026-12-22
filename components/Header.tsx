"use client"

import { usePathname, useRouter } from "next/navigation"
import { useState, useRef, useEffect } from "react"
import { getCartItems, setCartItems, type CartItem } from "@/lib/cart"
import { clearSession } from "@/lib/auth-session"
import { getFavoriteSlugs } from "@/lib/favorites"
import type { ShopSections, ShopCategory } from "@/lib/shop-content"
import { ShopNav } from "./shop/ShopNav"

export default function Header({ sections, categories }: { sections: ShopSections; categories: ShopCategory[] }) {
  const pathname = usePathname()
  const router = useRouter()
  const [cartItems, setLocalCartItems] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [profileHref, setProfileHref] = useState("/login")
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const closeCartTimeoutRef = useRef<number | null>(null)
  const [wishlistCount, setWishlistCount] = useState(0)

  useEffect(() => {
    if (!pathname) return

    const excludedPaths = [
      "/login",
      "/signup",
      "/forgotPassword",
      "/reset-password",
      "/resetPassword",
    ]

    const isExcluded = excludedPaths.some((p) => pathname.startsWith(p)) || pathname.startsWith("/api")

    if (!isExcluded) {
      const fullPath = pathname + window.location.search
      window.sessionStorage.setItem("storefront_last_visited", fullPath)
    }
  }, [pathname])

  const persistCart = (next: CartItem[]) => {
    setLocalCartItems(next)
    setCartItems(next)
  }

  const updateCartQuantity = (id: string, delta: number) => {
    const current = cartItems.find((item) => item.id === id)
    if (!current) return

    if (delta > 0 && current.stock != null && current.quantity >= current.stock) return
    const nextQty = current.quantity + delta
    const next =
      nextQty <= 0
        ? cartItems.filter((item) => item.id !== id)
        : cartItems.map((item) => (item.id === id ? { ...item, quantity: nextQty } : item))

    persistCart(next)
  }

  const openCart = () => {
    if (closeCartTimeoutRef.current) {
      window.clearTimeout(closeCartTimeoutRef.current)
      closeCartTimeoutRef.current = null
    }
    setCartOpen(true)
  }

  const closeCartWithDelay = () => {
    if (closeCartTimeoutRef.current) {
      window.clearTimeout(closeCartTimeoutRef.current)
    }
    closeCartTimeoutRef.current = window.setTimeout(() => {
      setCartOpen(false)
    }, 180)
  }

  const handleLogout = async () => {
    const refreshToken = window.localStorage.getItem("storefront_refresh_token")

    try {
      if (refreshToken) {
        await fetch("/api/v1/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        })
      }
    } catch {
      // Ignore network/logout API errors and continue local logout.
    } finally {
      clearSession({ silent: true })
      setIsLoggedIn(false)
      setProfileHref("/login")

      // Notify other components/tabs
      window.dispatchEvent(new Event("storage"))

      router.push("/login")
    }
  }

  useEffect(() => {
    const syncCart = () => setLocalCartItems(getCartItems())
    const syncWishlist = () => setWishlistCount(getFavoriteSlugs().length)
    const syncProfileHref = () => {
      const token = window.localStorage.getItem("storefront_access_token")
      const role = window.localStorage.getItem("storefront_user_role")
      setIsLoggedIn(Boolean(token))
      if (!token || role === "admin" || role === "super_admin") {
        setProfileHref("/login")
        return
      }
      setProfileHref("/profile")
    }

    syncCart()
    syncWishlist()
    syncProfileHref()

    window.addEventListener("storefront:cart-updated", syncCart)
    window.addEventListener("storefront:favorites-updated", syncWishlist)
    window.addEventListener("storage", syncProfileHref)
    window.addEventListener("storage", syncCart)
    window.addEventListener("storage", syncWishlist)
    return () => {
      if (closeCartTimeoutRef.current) {
        window.clearTimeout(closeCartTimeoutRef.current)
      }
      window.removeEventListener("storefront:cart-updated", syncCart)
      window.removeEventListener("storefront:favorites-updated", syncWishlist)
      window.removeEventListener("storage", syncProfileHref)
      window.removeEventListener("storage", syncCart)
      window.removeEventListener("storage", syncWishlist)
    }
  }, [])

  // Sync cart for logged-in users only (avoids post-logout sync clearing abandon state / reminders).
  useEffect(() => {
    const hasSession =
      typeof window !== "undefined" ? !!window.localStorage.getItem("storefront_refresh_token") : false;
    let sessionKey = typeof window !== "undefined" ? window.localStorage.getItem("storefront_session_key") : null;

    if (!sessionKey && typeof window !== "undefined") {
      sessionKey = "sess_" + Math.random().toString(36).substring(2, 15);
      window.localStorage.setItem("storefront_session_key", sessionKey);
    }

    if (!hasSession || !sessionKey || cartItems.length === 0) return;

    const subTotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

    // Let the global interceptor automatically inject the fresh Bearer token (handles silent refresh if expired)
    void fetch("/api/checkout/start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sessionKey,
        items: cartItems,
        total: subTotal,
        eventType: "cart_updated",
        meta: {
          checkoutStage: "CART_ACTIVE",
          lastVisitedPage: pathname || "/",
        },
      }),
    }).catch(() => null);
  }, [cartItems, pathname]);

  return (
    <ShopNav sections={sections} categories={categories} cart={cartItems} cartOpen={cartOpen}
      openCart={openCart} closeCart={closeCartWithDelay} changeQty={updateCartQuantity}
      wishlist={wishlistCount} loggedIn={isLoggedIn} profileHref={profileHref} logout={handleLogout} />
  )
}
