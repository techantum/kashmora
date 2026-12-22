"use client"

import { Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { XCircle } from "lucide-react"

function PaymentFailedContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const orderId = searchParams.get("orderId")
  const reason = searchParams.get("reason")

  const handleRetry = () => {
    if (orderId) {
      router.push(`/payment?orderId=${orderId}`)
    } else {
      router.push("/checkout")
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-blush p-4">
      <div className="w-full max-w-md border border-border bg-white p-8 text-center">
        <div className="flex justify-center mb-6">
          <div className="bg-blush p-3">
            <XCircle className="text-destructive w-12 h-12" />
          </div>
        </div>
        <h1 className="font-heading text-2xl font-bold uppercase tracking-wide mb-2 text-foreground">Payment Failed</h1>
        <p className="text-muted-foreground mb-2 text-sm">
          We were unable to process your payment for order {orderId ? `#${orderId.slice(0, 8)}` : ""}.
        </p>
        
        {reason && (
          <div className="mb-6 bg-blush p-3 text-xs text-destructive border border-border">
            <strong>Reason:</strong> {decodeURIComponent(reason)}
          </div>
        )}

        <div className="space-y-4 mt-6">
          <div className="flex flex-col gap-3">
            <button
              onClick={handleRetry}
              className="w-full bg-primary text-white py-3 text-sm font-semibold uppercase tracking-wide hover:bg-secondary transition-all"
            >
              Retry Payment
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

export default function PaymentFailedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-blush">
          <div className="text-sm text-foreground font-medium">Loading...</div>
        </div>
      }
    >
      <PaymentFailedContent />
    </Suspense>
  )
}
