"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { authedFetch, authedPatch, authedPost } from "@/lib/dashboard-fetch"
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AdminSecondaryLayout } from "@/components/dashboard/AdminSecondaryLayout"

type Batch = {
  id: string
  productId: string
  variantId: string | null
  productName?: string
  variantName?: string | null
  sku: string | null
  batchNo: string
  supplier: string | null
  purchaseReference: string | null
  mfgDate: string | null
  expiryDate: string | null
  receivedAt: string
  qtyReceived: number
  qtyAvailable: number
  qtyReserved: number
  qtySold: number
  qtyDamaged: number
  qtyQuarantined: number
  qtyWrittenOff: number
  costPerUnit: number | null
  status: string
  remarks: string | null
  storageLocation: string | null
  needsVerification: boolean
  isNonExpiring: boolean
  warehouseName?: string | null
}

type Overview = {
  settings: {
    minRemainingShelfLifeDays: number
    nearExpiryDays: number
    reservationTtlMinutes: number
    lowStockDefault: number
  }
  totals: Record<string, number>
  products: Array<{ id: string; name: string; sku: string; totalStock: number; stockStatus: string; lowStockThreshold: number | null; shelfLife: string | null }>
  variants: Array<{ id: string; productId: string; name: string; sku: string; stock: number; lowStockThreshold: number | null }>
  batches: Batch[]
}

type Alerts = {
  lowStock: Overview["products"]
  outOfStock: Overview["products"]
  nearExpiry: Batch[]
  expired: Batch[]
  damaged: Batch[]
  quarantined: Batch[]
  pendingVerification: Batch[]
}

const TABS = [
  ["overview", "Overview"],
  ["products", "Product-wise"],
  ["variants", "Variant-wise"],
  ["batches", "Batches"],
  ["pending", "Pending verification"],
  ["inward", "Stock inward"],
  ["outward", "Stock outward"],
  ["adjust", "Adjustments"],
  ["low", "Low stock"],
  ["oos", "Out of stock"],
  ["near", "Near expiry"],
  ["expired", "Expired"],
  ["damaged", "Damaged"],
  ["quarantine", "Quarantine"],
  ["movements", "Movements"],
  ["returns", "Returns and recalls"],
  ["reports", "Reports"],
  ["settings", "Settings"],
] as const

const formatDate = (value: string | null | undefined) => (value ? String(value).slice(0, 10) : "—")

export function InventoryManagementPage() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview")
  const [overview, setOverview] = useState<Overview | null>(null)
  const [alerts, setAlerts] = useState<Alerts | null>(null)
  const [movements, setMovements] = useState<Array<Record<string, unknown>>>([])
  const [reports, setReports] = useState<Record<string, unknown> | null>(null)
  const [recalls, setRecalls] = useState<Array<Record<string, unknown>>>([])
  const [inspections, setInspections] = useState<Array<Record<string, unknown>>>([])
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(true)
  const [batchForm, setBatchForm] = useState({
    productId: "",
    variantId: "",
    batchNo: "",
    sku: "",
    supplier: "",
    purchaseReference: "",
    mfgDate: "",
    expiryDate: "",
    receivedQuantity: "1",
    purchasePrice: "",
    storageLocation: "",
    remarks: "",
    isNonExpiring: false,
  })
  const [actionLotId, setActionLotId] = useState("")
  const [actionQty, setActionQty] = useState("1")
  const [actionReason, setActionReason] = useState("")
  const [recallForm, setRecallForm] = useState({ productId: "", lotId: "", batchNo: "", reason: "" })
  const [inspectForm, setInspectForm] = useState({
    orderId: "",
    productId: "",
    quantity: "1",
    conditionStatus: "unopened",
    notes: "",
  })
  const [settings, setSettings] = useState({
    minRemainingShelfLifeDays: "30",
    nearExpiryDays: "60",
    reservationTtlMinutes: "30",
    lowStockDefault: "5",
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [nextOverview, nextAlerts, nextMovements, nextReports, nextRecalls, nextInspections] = await Promise.all([
        authedFetch<Overview>("/api/v1/inventory/overview"),
        authedFetch<Alerts>("/api/v1/inventory/overview?view=alerts"),
        authedFetch<Array<Record<string, unknown>>>("/api/v1/inventory/movements"),
        authedFetch<Record<string, unknown>>("/api/v1/inventory/reports"),
        authedFetch<Array<Record<string, unknown>>>("/api/v1/inventory/recalls"),
        authedFetch<Array<Record<string, unknown>>>("/api/v1/inventory/returns"),
      ])
      setOverview(nextOverview)
      setAlerts(nextAlerts)
      setMovements(nextMovements)
      setReports(nextReports)
      setRecalls(nextRecalls)
      setInspections(nextInspections)
      setSettings({
        minRemainingShelfLifeDays: String(nextOverview.settings.minRemainingShelfLifeDays),
        nearExpiryDays: String(nextOverview.settings.nearExpiryDays),
        reservationTtlMinutes: String(nextOverview.settings.reservationTtlMinutes),
        lowStockDefault: String(nextOverview.settings.lowStockDefault),
      })
      if (!batchForm.productId && nextOverview.products[0]) {
        setBatchForm((current) => ({ ...current, productId: nextOverview.products[0].id }))
      }
      if (!actionLotId && nextOverview.batches[0]) setActionLotId(nextOverview.batches[0].id)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inventory")
    } finally {
      setLoading(false)
    }
  }, [actionLotId, batchForm.productId])

  useEffect(() => {
    void load()
  }, [load])

  const products = overview?.products ?? []
  const batches = overview?.batches ?? []
  const selectedProductVariants = useMemo(
    () => (overview?.variants ?? []).filter((variant) => variant.productId === batchForm.productId),
    [overview?.variants, batchForm.productId],
  )

  const run = async (work: () => Promise<void>, success: string) => {
    setError("")
    setMessage("")
    try {
      await work()
      setMessage(success)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed")
    }
  }

  const pendingBatches = alerts?.pendingVerification ?? batches.filter((batch) => batch.needsVerification)

  const verifyBatch = (lotId: string) =>
    run(
      () => authedPatch(`/api/v1/inventory/batches/${lotId}`, { action: "verify" }).then(() => undefined),
      "Batch verified",
    )

  const verifyAllBatches = () =>
    run(
      () => authedPost("/api/v1/inventory/batches/verify-all", {}).then(() => undefined),
      "All unverified batches verified",
    )

  const batchRows = (rows: Batch[]) => (
    <ConsoleTable headers={["Product", "Batch", "SKU", "Available", "Reserved", "Sold", "Expiry", "Status", "Verify", "Actions"]}>
      {rows.length === 0 ? (
        <tr><ConsoleTd colSpan={10} className="py-8 text-center text-muted-foreground">No batches in this view.</ConsoleTd></tr>
      ) : rows.map((batch) => (
        <tr key={batch.id}>
          <ConsoleTd>
            <div className="font-medium">{batch.productName}</div>
            <div className="text-[11px] text-muted-foreground">{batch.variantName || "Simple product"}</div>
          </ConsoleTd>
          <ConsoleTd>{batch.batchNo}</ConsoleTd>
          <ConsoleTd>{batch.sku || "—"}</ConsoleTd>
          <ConsoleTd>{batch.qtyAvailable}</ConsoleTd>
          <ConsoleTd>{batch.qtyReserved}</ConsoleTd>
          <ConsoleTd>{batch.qtySold}</ConsoleTd>
          <ConsoleTd>{batch.isNonExpiring ? "Non-expiring" : formatDate(batch.expiryDate)}</ConsoleTd>
          <ConsoleTd>{batch.status}</ConsoleTd>
          <ConsoleTd>{batch.needsVerification ? "Needs verification" : "Verified"}</ConsoleTd>
          <ConsoleTd>
            {batch.needsVerification ? (
              <Button type="button" size="sm" onClick={() => void verifyBatch(batch.id)}>Verify</Button>
            ) : (
              <span className="text-xs text-muted-foreground">Verified</span>
            )}
          </ConsoleTd>
        </tr>
      ))}
    </ConsoleTable>
  )

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-melon text-2xl font-bold text-foreground">Inventory</h1>
          <p className="text-sm text-muted-foreground">Batch, expiry, FEFO allocation and stock movement control.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()}>Refresh</Button>
      </div>

      <AdminSecondaryLayout
        menuLabel="Inventory"
        activeId={tab}
        onChange={(id) => setTab(id as typeof tab)}
        items={TABS.map(([id, label]) => ({ id, label }))}
      >
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading inventory…</p>}

      {!loading && overview && tab === "overview" && (
        <div className="grid gap-3 md:grid-cols-4">
          {Object.entries(overview.totals).map(([key, value]) => (
            <div key={key} className="rounded-2xl border border-border bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{key}</p>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
      )}

      {!loading && overview && tab === "products" && (
        <ConsoleTable headers={["Product", "SKU", "Available", "Status", "Shelf life", "Low-stock threshold", "Verification", "Actions"]}>
          {products.map((product) => {
            const pendingCount = batches.filter((batch) => batch.productId === product.id && batch.needsVerification).length
            return (
              <tr key={product.id}>
                <ConsoleTd>{product.name}</ConsoleTd>
                <ConsoleTd>{product.sku}</ConsoleTd>
                <ConsoleTd>{product.totalStock}</ConsoleTd>
                <ConsoleTd>{product.stockStatus}</ConsoleTd>
                <ConsoleTd>{product.shelfLife || "—"}</ConsoleTd>
                <ConsoleTd>{product.lowStockThreshold ?? overview.settings.lowStockDefault}</ConsoleTd>
                <ConsoleTd>{pendingCount ? `${pendingCount} unverified` : "Verified"}</ConsoleTd>
                <ConsoleTd>
                  {pendingCount ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        void run(async () => {
                          const pending = batches.filter((batch) => batch.productId === product.id && batch.needsVerification)
                          for (const batch of pending) {
                            await authedPatch(`/api/v1/inventory/batches/${batch.id}`, { action: "verify" })
                          }
                        }, `${product.name} verified`)
                      }
                    >
                      Verify
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">Verified</span>
                  )}
                </ConsoleTd>
              </tr>
            )
          })}
        </ConsoleTable>
      )}

      {!loading && overview && tab === "variants" && (
        <ConsoleTable headers={["Variant", "SKU", "Available", "Low-stock threshold"]}>
          {overview.variants.length === 0 ? (
            <tr><ConsoleTd colSpan={4} className="py-8 text-center text-muted-foreground">No variant rows. Simple products appear in product-wise inventory.</ConsoleTd></tr>
          ) : overview.variants.map((variant) => (
            <tr key={variant.id}>
              <ConsoleTd>{variant.name}</ConsoleTd>
              <ConsoleTd>{variant.sku}</ConsoleTd>
              <ConsoleTd>{variant.stock}</ConsoleTd>
              <ConsoleTd>{variant.lowStockThreshold ?? "—"}</ConsoleTd>
            </tr>
          ))}
        </ConsoleTable>
      )}

      {!loading && tab === "batches" && (
        <div className="space-y-3">
          {pendingBatches.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4">
              <p className="text-sm text-muted-foreground">{pendingBatches.length} batch{pendingBatches.length === 1 ? "" : "es"} still need verification.</p>
              <Button type="button" onClick={() => void verifyAllBatches()}>Verify all unverified</Button>
            </div>
          ) : null}
          {batchRows(batches)}
        </div>
      )}
      {!loading && tab === "pending" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4">
            <p className="text-sm text-muted-foreground">
              {pendingBatches.length
                ? `${pendingBatches.length} unverified batch${pendingBatches.length === 1 ? "" : "es"} can be verified here. Dates stay empty unless they were already recorded.`
                : "All batches are verified."}
            </p>
            {pendingBatches.length > 0 ? (
              <Button type="button" onClick={() => void verifyAllBatches()}>Verify all unverified</Button>
            ) : null}
          </div>
          {batchRows(pendingBatches)}
        </div>
      )}
      {!loading && alerts && tab === "low" && (
        <ConsoleTable headers={["Product", "Available", "Threshold"]}>
          {alerts.lowStock.map((product) => (
            <tr key={product.id}><ConsoleTd>{product.name}</ConsoleTd><ConsoleTd>{product.totalStock}</ConsoleTd><ConsoleTd>{product.lowStockThreshold ?? overview?.settings.lowStockDefault}</ConsoleTd></tr>
          ))}
        </ConsoleTable>
      )}
      {!loading && alerts && tab === "oos" && (
        <ConsoleTable headers={["Product", "SKU", "Status"]}>
          {alerts.outOfStock.map((product) => (
            <tr key={product.id}><ConsoleTd>{product.name}</ConsoleTd><ConsoleTd>{product.sku}</ConsoleTd><ConsoleTd>{product.stockStatus}</ConsoleTd></tr>
          ))}
        </ConsoleTable>
      )}
      {!loading && alerts && tab === "near" && batchRows(alerts.nearExpiry)}
      {!loading && alerts && tab === "expired" && batchRows(alerts.expired)}
      {!loading && alerts && tab === "damaged" && batchRows(alerts.damaged)}
      {!loading && alerts && tab === "quarantine" && batchRows(alerts.quarantined)}

      {!loading && tab === "inward" && (
        <form
          className="grid gap-3 rounded-2xl border border-border bg-white p-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            void run(async () => {
              await authedPost("/api/v1/inventory/batches", {
                productId: batchForm.productId,
                variantId: batchForm.variantId || null,
                sku: batchForm.sku || null,
                batchNo: batchForm.batchNo,
                supplier: batchForm.supplier || null,
                purchaseReference: batchForm.purchaseReference || null,
                mfgDate: batchForm.mfgDate || null,
                expiryDate: batchForm.isNonExpiring ? null : batchForm.expiryDate || null,
                receivedQuantity: Number(batchForm.receivedQuantity),
                purchasePrice: batchForm.purchasePrice ? Number(batchForm.purchasePrice) : null,
                storageLocation: batchForm.storageLocation || null,
                remarks: batchForm.remarks || null,
                isNonExpiring: batchForm.isNonExpiring,
              })
            }, "Stock inward recorded")
          }}
        >
          <label className="text-sm">Product
            <select className="mt-1 h-12 w-full rounded-md border px-3" value={batchForm.productId} onChange={(e) => setBatchForm((current) => ({ ...current, productId: e.target.value, variantId: "" }))}>
              {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Variant
            <select className="mt-1 h-12 w-full rounded-md border px-3" value={batchForm.variantId} onChange={(e) => setBatchForm((current) => ({ ...current, variantId: e.target.value }))}>
              <option value="">Simple product / no variant</option>
              {selectedProductVariants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Batch number<Input value={batchForm.batchNo} onChange={(e) => setBatchForm((current) => ({ ...current, batchNo: e.target.value }))} /></label>
          <label className="text-sm">SKU<Input value={batchForm.sku} onChange={(e) => setBatchForm((current) => ({ ...current, sku: e.target.value }))} /></label>
          <label className="text-sm">Supplier<Input value={batchForm.supplier} onChange={(e) => setBatchForm((current) => ({ ...current, supplier: e.target.value }))} /></label>
          <label className="text-sm">Purchase reference<Input value={batchForm.purchaseReference} onChange={(e) => setBatchForm((current) => ({ ...current, purchaseReference: e.target.value }))} /></label>
          <label className="text-sm">Manufacturing date<Input type="date" value={batchForm.mfgDate} onChange={(e) => setBatchForm((current) => ({ ...current, mfgDate: e.target.value }))} /></label>
          <label className="text-sm">Expiry date<Input type="date" value={batchForm.expiryDate} onChange={(e) => setBatchForm((current) => ({ ...current, expiryDate: e.target.value }))} disabled={batchForm.isNonExpiring} /></label>
          <label className="text-sm">Received quantity<Input value={batchForm.receivedQuantity} onChange={(e) => setBatchForm((current) => ({ ...current, receivedQuantity: e.target.value }))} /></label>
          <label className="text-sm">Purchase price<Input value={batchForm.purchasePrice} onChange={(e) => setBatchForm((current) => ({ ...current, purchasePrice: e.target.value }))} /></label>
          <label className="text-sm">Storage location<Input value={batchForm.storageLocation} onChange={(e) => setBatchForm((current) => ({ ...current, storageLocation: e.target.value }))} /></label>
          <label className="text-sm">Remarks<Input value={batchForm.remarks} onChange={(e) => setBatchForm((current) => ({ ...current, remarks: e.target.value }))} /></label>
          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input type="checkbox" checked={batchForm.isNonExpiring} onChange={(e) => setBatchForm((current) => ({ ...current, isNonExpiring: e.target.checked }))} />
            Non-expiring product such as a tool or accessory
          </label>
          <div className="md:col-span-2"><Button type="submit">Record stock inward</Button></div>
        </form>
      )}

      {!loading && (tab === "outward" || tab === "adjust") && (
        <form
          className="grid gap-3 rounded-2xl border border-border bg-white p-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            void run(async () => {
              if (tab === "adjust") {
                await authedPatch(`/api/v1/inventory/batches/${actionLotId}`, {
                  action: "adjust",
                  quantityDelta: Number(actionQty),
                  reason: actionReason || "Stock adjustment",
                })
              } else {
                await authedPatch(`/api/v1/inventory/batches/${actionLotId}`, {
                  action: "outward",
                  quantity: Number(actionQty),
                  reason: actionReason || "Stock outward",
                })
              }
            }, tab === "adjust" ? "Adjustment saved" : "Stock outward recorded")
          }}
        >
          <label className="text-sm">Batch
            <select className="mt-1 h-12 w-full rounded-md border px-3" value={actionLotId} onChange={(e) => setActionLotId(e.target.value)}>
              {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.productName} · {batch.batchNo}</option>)}
            </select>
          </label>
          <label className="text-sm">{tab === "adjust" ? "Quantity change (+/-)" : "Outward quantity"}<Input value={actionQty} onChange={(e) => setActionQty(e.target.value)} /></label>
          <label className="text-sm md:col-span-2">Reason<Input value={actionReason} onChange={(e) => setActionReason(e.target.value)} /></label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="submit">{tab === "adjust" ? "Save adjustment" : "Record outward"}</Button>
            <Button type="button" variant="outline" onClick={() => void run(() => authedPatch(`/api/v1/inventory/batches/${actionLotId}`, { action: "damage", quantity: Number(actionQty), reason: actionReason || "Damaged" }).then(() => undefined), "Damaged stock recorded")}>Mark damaged</Button>
            <Button type="button" variant="outline" onClick={() => void run(() => authedPatch(`/api/v1/inventory/batches/${actionLotId}`, { action: "quarantine", quantity: Number(actionQty), reason: actionReason || "Quarantine" }).then(() => undefined), "Stock quarantined")}>Quarantine</Button>
            <Button type="button" variant="outline" onClick={() => void run(() => authedPatch(`/api/v1/inventory/batches/${actionLotId}`, { action: "writeoff", quantity: Number(actionQty), reason: actionReason || "Expired write-off" }).then(() => undefined), "Expired stock written off")}>Write off expired</Button>
          </div>
        </form>
      )}

      {!loading && tab === "movements" && (
        <ConsoleTable headers={["When", "Product", "Batch", "Type", "Qty", "Reference", "Notes"]}>
          {movements.map((row) => (
            <tr key={String(row.id)}>
              <ConsoleTd>{formatDate(String(row.occurredAt ?? row.createdAt ?? ""))}</ConsoleTd>
              <ConsoleTd>{String(row.productName ?? "—")}</ConsoleTd>
              <ConsoleTd>{String(row.batchNo ?? "—")}</ConsoleTd>
              <ConsoleTd>{String(row.movementType ?? "")}</ConsoleTd>
              <ConsoleTd>{String(row.quantity ?? "")}</ConsoleTd>
              <ConsoleTd>{String(row.referenceType ?? "")} {String(row.referenceId ?? "")}</ConsoleTd>
              <ConsoleTd>{String(row.notes ?? "—")}</ConsoleTd>
            </tr>
          ))}
        </ConsoleTable>
      )}

      {!loading && tab === "returns" && (
        <div className="space-y-4">
          <form
            className="grid gap-3 rounded-2xl border border-border bg-white p-4 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              void run(async () => {
                await authedPost("/api/v1/inventory/recalls", recallForm)
              }, "Recall created")
            }}
          >
            <label className="text-sm">Product
              <select className="mt-1 h-12 w-full rounded-md border px-3" value={recallForm.productId} onChange={(e) => setRecallForm((current) => ({ ...current, productId: e.target.value }))}>
                <option value="">Any / batch-led</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </label>
            <label className="text-sm">Batch
              <select className="mt-1 h-12 w-full rounded-md border px-3" value={recallForm.lotId} onChange={(e) => setRecallForm((current) => ({ ...current, lotId: e.target.value }))}>
                <option value="">Select batch</option>
                {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.batchNo}</option>)}
              </select>
            </label>
            <label className="text-sm">Batch number<Input value={recallForm.batchNo} onChange={(e) => setRecallForm((current) => ({ ...current, batchNo: e.target.value }))} /></label>
            <label className="text-sm">Reason<Input value={recallForm.reason} onChange={(e) => setRecallForm((current) => ({ ...current, reason: e.target.value }))} /></label>
            <div className="md:col-span-2"><Button type="submit">Create recall</Button></div>
          </form>
          <ConsoleTable headers={["Recall", "Product", "Batch", "Status", "Reason"]}>
            {recalls.map((row) => (
              <tr key={String(row.id)}>
                <ConsoleTd>{String(row.id).slice(0, 8)}</ConsoleTd>
                <ConsoleTd>{String(row.productName ?? "—")}</ConsoleTd>
                <ConsoleTd>{String(row.batchNo ?? row.lotId ?? "—")}</ConsoleTd>
                <ConsoleTd>{String(row.status ?? "")}</ConsoleTd>
                <ConsoleTd>{String(row.reason ?? "")}</ConsoleTd>
              </tr>
            ))}
          </ConsoleTable>
          <form
            className="grid gap-3 rounded-2xl border border-border bg-white p-4 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              void run(async () => {
                await authedPost("/api/v1/inventory/returns", {
                  action: "inspect",
                  orderId: inspectForm.orderId,
                  productId: inspectForm.productId,
                  quantity: Number(inspectForm.quantity),
                  conditionStatus: inspectForm.conditionStatus,
                  notes: inspectForm.notes,
                })
              }, "Return inspected")
            }}
          >
            <label className="text-sm">Order ID<Input value={inspectForm.orderId} onChange={(e) => setInspectForm((current) => ({ ...current, orderId: e.target.value }))} /></label>
            <label className="text-sm">Product
              <select className="mt-1 h-12 w-full rounded-md border px-3" value={inspectForm.productId} onChange={(e) => setInspectForm((current) => ({ ...current, productId: e.target.value }))}>
                <option value="">Select product</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </label>
            <label className="text-sm">Quantity<Input value={inspectForm.quantity} onChange={(e) => setInspectForm((current) => ({ ...current, quantity: e.target.value }))} /></label>
            <label className="text-sm">Condition
              <select className="mt-1 h-12 w-full rounded-md border px-3" value={inspectForm.conditionStatus} onChange={(e) => setInspectForm((current) => ({ ...current, conditionStatus: e.target.value }))}>
                <option value="unopened">Unopened</option>
                <option value="opened">Opened</option>
                <option value="damaged">Damaged</option>
                <option value="expired">Expired</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="text-sm md:col-span-2">Notes<Input value={inspectForm.notes} onChange={(e) => setInspectForm((current) => ({ ...current, notes: e.target.value }))} /></label>
            <div className="md:col-span-2"><Button type="submit">Record inspection</Button></div>
          </form>
          <ConsoleTable headers={["Order", "Product", "Batch", "Condition", "Disposition", ""]}>
            {inspections.map((row) => (
              <tr key={String(row.id)}>
                <ConsoleTd>{String(row.orderId ?? "")}</ConsoleTd>
                <ConsoleTd>{String(row.productName ?? "")}</ConsoleTd>
                <ConsoleTd>{String(row.batchNo ?? "Unidentified")}</ConsoleTd>
                <ConsoleTd>{String(row.conditionStatus ?? "")}</ConsoleTd>
                <ConsoleTd>{String(row.disposition ?? "")}</ConsoleTd>
                <ConsoleTd>
                  {row.disposition === "pending_approval" && (
                    <Button type="button" size="sm" onClick={() => void run(() => authedPost("/api/v1/inventory/returns", { action: "approve", inspectionId: row.id }).then(() => undefined), "Returned stock approved")}>
                      Approve to available
                    </Button>
                  )}
                </ConsoleTd>
              </tr>
            ))}
          </ConsoleTable>
        </div>
      )}

      {!loading && tab === "reports" && reports && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-sm text-muted-foreground">Inventory valuation</p>
            <p className="text-2xl font-semibold">₹{Number((reports.inventoryValuation as { value?: number } | undefined)?.value ?? 0).toFixed(2)}</p>
          </div>
          {batchRows(batches)}
        </div>
      )}

      {!loading && tab === "settings" && (
        <form
          className="grid gap-3 rounded-2xl border border-border bg-white p-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            void run(async () => {
              await authedPatch("/api/v1/inventory/settings", {
                minRemainingShelfLifeDays: Number(settings.minRemainingShelfLifeDays),
                nearExpiryDays: Number(settings.nearExpiryDays),
                reservationTtlMinutes: Number(settings.reservationTtlMinutes),
                lowStockDefault: Number(settings.lowStockDefault),
              })
            }, "Inventory settings saved")
          }}
        >
          <label className="text-sm">Minimum remaining shelf life (days)<Input value={settings.minRemainingShelfLifeDays} onChange={(e) => setSettings((current) => ({ ...current, minRemainingShelfLifeDays: e.target.value }))} /></label>
          <label className="text-sm">Near-expiry threshold (days)<Input value={settings.nearExpiryDays} onChange={(e) => setSettings((current) => ({ ...current, nearExpiryDays: e.target.value }))} /></label>
          <label className="text-sm">Reservation expiry (minutes)<Input value={settings.reservationTtlMinutes} onChange={(e) => setSettings((current) => ({ ...current, reservationTtlMinutes: e.target.value }))} /></label>
          <label className="text-sm">Default low-stock threshold<Input value={settings.lowStockDefault} onChange={(e) => setSettings((current) => ({ ...current, lowStockDefault: e.target.value }))} /></label>
          <div className="md:col-span-2"><Button type="submit">Save settings</Button></div>
        </form>
      )}
      </AdminSecondaryLayout>
    </section>
  )
}
