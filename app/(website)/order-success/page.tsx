"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"

function OrderSuccessContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const orderId = searchParams.get("orderId")
  const [countdown, setCountdown] = useState(5)

  useEffect(() => {
    if (countdown !== 0) return
    router.push("/profile?tab=orders")
  }, [countdown, router])

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [router])

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-blush p-4">
      <div className="w-full max-w-md border border-border bg-white p-8 text-center">
        <div className="flex justify-center mb-6">
          <div className="bg-blush p-3">
            <CheckCircle2 className="text-primary w-12 h-12" />
          </div>
        </div>
        <h1 className="font-heading text-2xl font-bold uppercase tracking-wide mb-2 text-foreground">Order Successful</h1>
        <p className="text-muted-foreground mb-6 text-sm">
          Thank you for your order. Your order {orderId ? `#${orderId.slice(0, 8)}` : ""} has been placed successfully and will be processed soon.
        </p>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Redirecting to your order history in <span className="font-bold text-primary">{countdown}</span> seconds...
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => router.push("/profile?tab=orders")}
              className="w-full bg-primary text-white py-3 text-sm font-semibold uppercase tracking-wide hover:bg-secondary transition-all"
            >
              View Order History
            </button>
            <Link
              href="/"
              className="text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function OrderSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-blush">
          <div className="text-sm text-foreground font-medium">Loading...</div>
        </div>
      }
    >
      <OrderSuccessContent />
    </Suspense>
  )
}
