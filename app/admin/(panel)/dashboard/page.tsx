"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"
import { Package, ShoppingCart, Users, IndianRupee } from "lucide-react"
import { FadeIn, ScaleHover } from "@/components/animations"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

type AdminSummary = {
  scope: string
  totalCustomers: number
  totalProducts: number
  totalOrders: number
  totalSales: number
  pendingOrders: number
  salesTrend: Array<{ month: string; currentYear: number; lastYear: number }>
  weeklyOrders: Array<{ day: string; thisWeek: number; lastWeek: number }>
  topSoldItems: Array<{ productId: string; name: string; percent: number; units: number }>
  recentOrders: Array<{ id: string; status: string; total: number; createdAt: string; customerName?: string }>
}

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format

const AnimatedNumber = ({
  value,
  isMoney = false,
}: {
  value: number
  isMoney?: boolean
}) => {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let frame = 0
    const duration = 1200
    const startTime = performance.now()

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)

      setCount(progress * value)

      if (progress < 1) {
        frame = requestAnimationFrame(animate)
      }
    }

    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <span>
      {isMoney ? money(count) : Math.floor(count).toLocaleString("en-IN")}
    </span>
  )
}

const StatCard = ({
  label,
  value,
  icon: Icon,
  iconTone,
  isMoney = false,
}: {
  label: string
  value: number
  icon: React.ComponentType<{ className?: string }>
  iconTone: "primary" | "accent" | "neutral"
  isMoney?: boolean
}) => {
  const tone =
    iconTone === "accent"
      ? { icon: "bg-blush text-primary-strong" }
      : iconTone === "neutral"
        ? { icon: "bg-blush text-foreground" }
        : { icon: "bg-primary/10 text-primary-strong" }

  return (
    <ScaleHover className="h-full">
      <div className="flex h-full items-center gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm transition-all duration-300 will-change-transform hover:shadow-md">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone.icon}`}
        >
          <Icon className="h-5 w-5" />
        </div>

        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {label}
          </p>

          <p className="mt-0.5 font-melon text-xl font-medium text-foreground">
            <AnimatedNumber
              value={value}
              isMoney={isMoney}
            />
          </p>
        </div>
      </div>
    </ScaleHover>
  )
}

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<AdminSummary | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    authedFetch<AdminSummary>("/api/v1/dashboard/summary")
      .then((data) => {
        if (cancelled) return
        if (data.scope !== "admin") {
          setError("This dashboard is for admin or super-admin accounts.")
          return
        }
        setSummary(data)
        setError("")
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const recentRows = useMemo(() => summary?.recentOrders ?? [], [summary])

  return (
    <section className="mx-auto max-w-7xl">
      <div className="rounded-3xl bg-transparent p-0 md:p-0">
        {error ? (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p className="font-semibold">Could not load dashboard</p>
            <p className="mt-1 font-mono text-xs opacity-90">{error}</p>
          </div>
        ) : null}

        {summary ? (
          <FadeIn>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <StatCard
                iconTone="neutral"
                icon={Users}
                label="Total Customers"
                value={summary.totalCustomers}
              />

              <StatCard
                iconTone="primary"
                icon={Package}
                label="Total Products"
                value={summary.totalProducts}
              />

              <StatCard
                iconTone="accent"
                icon={ShoppingCart}
                label="Total Orders"
                value={summary.totalOrders}
              />

              <StatCard
                iconTone="primary"
                icon={IndianRupee}
                label="Total Sales"
                value={summary.totalSales}
                isMoney
              />
            </div>
          </FadeIn>
        ) : loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-[74px] animate-pulse rounded-2xl border border-border bg-white p-4 shadow-sm" />
            ))}
          </div>
        ) : null}

        {summary ? (
          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-melon text-sm font-medium text-foreground">Sales Trend</p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />Current year</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-secondary" />Last year</span>
                </div>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.salesTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEE" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: any) => money(Number(v))} />
                    <Line type="monotone" dataKey="currentYear" name="Current year" stroke="var(--primary)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="lastYear" name="Last year" stroke="var(--foreground)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-heading text-sm font-medium text-foreground">Weekly Orders</p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />This Week</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-secondary" />Last Week</span>
                </div>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.weeklyOrders}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEE" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="thisWeek" name="This week" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="lastWeek" name="Last week" fill="var(--foreground)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            <div className="h-[280px] animate-pulse rounded-2xl border border-border bg-white shadow-sm lg:col-span-2" />
            <div className="h-[280px] animate-pulse rounded-2xl border border-border bg-white shadow-sm" />
          </div>
        ) : null}

        {summary ? (
          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-melon text-sm font-medium text-foreground">All Orders</p>
                <p className="text-xs text-muted-foreground">Latest {recentRows.length}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase text-[#8A8A8A]">
                      <th className="px-2 py-2">Orders ID</th>
                      <th className="px-2 py-2">Customer Name</th>
                      <th className="px-2 py-2">Date</th>
                      <th className="px-2 py-2">Price</th>
                      <th className="px-2 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRows.map((o) => {
                      const status = String(o.status ?? "").toLowerCase()
                      const badge =
                        status === "completed" || status === "delivered"
                          ? "bg-emerald-50 text-emerald-700"
                          : status === "pending"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-50 text-slate-700"
                      return (
                        <tr key={o.id} className="border-b">
                          <td className="px-2 py-2 font-mono text-xs">{String(o.id).slice(0, 8)}</td>
                          <td className="px-2 py-2">{o.customerName || "-"}</td>
                          <td className="px-2 py-2 text-xs text-muted-foreground">
                            {o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-GB") : "-"}
                          </td>
                          <td className="px-2 py-2">{money(Number(o.total ?? 0))}</td>
                          <td className="px-2 py-2">
                            <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${badge}`}>
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                    {!recentRows.length ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-sm text-muted-foreground">No orders yet.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <p className="font-melon text-sm font-medium text-foreground">Top Sold Items</p>
              <div className="mt-4 space-y-3">
                {summary.topSoldItems.map((row) => (
                  <div key={row.productId}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">{row.name}</span>
                      <span className="text-muted-foreground">{row.units} sold</span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-blush">
                      <div className="h-2 rounded-full bg-primary-strong" style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }} />
                    </div>
                  </div>
                ))}
                {!summary.topSoldItems.length ? <p className="text-xs text-muted-foreground">No sales data yet.</p> : null}
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            <div className="h-[320px] animate-pulse rounded-2xl border border-border bg-white shadow-sm lg:col-span-2" />
            <div className="h-[320px] animate-pulse rounded-2xl border border-border bg-white shadow-sm" />
          </div>
        ) : null}
      </div>
    </section>
  )
}
