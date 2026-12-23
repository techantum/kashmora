"use client"

import Image from "next/image"
import Link from "next/link"
import { AnimatePresence, m, useReducedMotion } from "framer-motion"
import { displayPackSize } from "@/lib/product-display"

interface CartItem {
  id: string
  slug: string
  name: string
  quantity: number
  weight: string
  price: number
  image: string
}

interface CartDropdownProps {
  items: CartItem[]
  total: number
  open: boolean
  onIncrement: (id: string) => void
  onDecrement: (id: string) => void
}

export default function CartDropdown({ items, total, open, onIncrement, onDecrement }: CartDropdownProps) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <m.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.98 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
          transition={reduce ? { duration: 0.12 } : { duration: 0.22, ease: "easeOut" }}
          className="absolute right-0 top-full z-50 mt-2 w-[420px] rounded-sm border border-border bg-white shadow-[0_10px_30px_rgba(0,0,0,0.15)] will-change-transform"
        >

          <div className="px-6 py-6">

            {items.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">Your cart is empty.</div>
            ) : (
              <>
                {/* ITEMS */}
                <div className="space-y-6  max-h-[40vh] overflow-y-auto">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="relative h-16 w-16 shrink-0 rounded-lg">
                          <Image src={item.image || "/placeholder.svg"} alt={item.name} fill className="object-contain p-2" />
                        </div>

                        <div className="flex-1">
                          <p className="mb-1 font-heading text-xs font-medium text-black">{item.name}</p>
                          {displayPackSize(item.weight) && (
                          <p className="text-xs text-gray-500">
                            <span className="font-heading text-xs font-medium text-black">{displayPackSize(item.weight)}</span>
                          </p>
                          )}
                          <div className="mt-2 flex items-center gap-2">
                            <button
                              onClick={() => onDecrement(item.id)}
                              className="h-6 w-6 rounded border border-gray-300 text-sm font-bold text-foreground hover:bg-gray-100"
                            >
                              -
                            </button>
                            <span className="min-w-5 text-center text-xs font-semibold text-black">{item.quantity}</span>
                            <button
                              onClick={() => onIncrement(item.id)}
                              className="h-6 w-6 rounded border border-gray-300 text-sm font-bold text-foreground hover:bg-gray-100"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      <p className="font-heading text-lg font-medium text-primary">Rs.{(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                  ))}
                </div>

                <div className="my-6 border-t border-gray-200" />

                <div className="mb-6 flex items-center justify-between font-heading text-2xl font-medium text-foreground">
                  <span>Grand Total</span>
                  <span>{total.toFixed(2)}</span>
                </div>

                <Link
                  href="/checkout"
                  className="block w-full bg-primary py-4 text-center font-heading text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-secondary"
                >
                  Proceed to checkout →
                </Link>
              </>
            )}

          </div>
        </m.div>
      ) : null}
    </AnimatePresence>
  )
}