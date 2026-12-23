import { BLOCKED_BATCH_STATUSES, type BatchRecord, type FefoAllocation, type InventorySettings } from "./inventory.types"

const asDate = (value: string | Date | null | undefined) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export const remainingShelfLifeDays = (expiryDate: string | Date | null | undefined, now = new Date()) => {
  const expiry = asDate(expiryDate)
  if (!expiry) return null
  return Math.floor((expiry.getTime() - now.getTime()) / 86_400_000)
}

export const isBatchExpired = (batch: Pick<BatchRecord, "expiryDate" | "isNonExpiring">, now = new Date()) => {
  if (batch.isNonExpiring) return false
  const remaining = remainingShelfLifeDays(batch.expiryDate, now)
  return remaining != null && remaining < 0
}

export const isBatchNearExpiry = (
  batch: Pick<BatchRecord, "expiryDate" | "isNonExpiring">,
  nearExpiryDays: number,
  now = new Date(),
) => {
  if (batch.isNonExpiring) return false
  const remaining = remainingShelfLifeDays(batch.expiryDate, now)
  return remaining != null && remaining >= 0 && remaining <= nearExpiryDays
}

export const isBatchEligibleForSale = (
  batch: Pick<
    BatchRecord,
    "qtyAvailable" | "status" | "recalled" | "expiryDate" | "isNonExpiring" | "needsVerification"
  >,
  settings: Pick<InventorySettings, "minRemainingShelfLifeDays">,
  productMinShelfLifeDays?: number | null,
  now = new Date(),
) => {
  if (Number(batch.qtyAvailable ?? 0) <= 0) return false
  if (batch.recalled) return false
  if (BLOCKED_BATCH_STATUSES.has(String(batch.status ?? ""))) return false
  if (isBatchExpired(batch, now)) return false
  if (batch.isNonExpiring) return true
  const remaining = remainingShelfLifeDays(batch.expiryDate, now)
  if (remaining == null) return true
  const minimum = productMinShelfLifeDays ?? settings.minRemainingShelfLifeDays
  return remaining >= minimum
}

export const sortBatchesFefo = <T extends Pick<BatchRecord, "expiryDate" | "receivedAt" | "isNonExpiring">>(batches: T[]) =>
  [...batches].sort((left, right) => {
    const leftExpiry = asDate(left.expiryDate)
    const rightExpiry = asDate(right.expiryDate)
    if (leftExpiry && rightExpiry && leftExpiry.getTime() !== rightExpiry.getTime()) {
      return leftExpiry.getTime() - rightExpiry.getTime()
    }
    if (leftExpiry && !rightExpiry) return -1
    if (!leftExpiry && rightExpiry) return 1
    const leftReceived = asDate(left.receivedAt)?.getTime() ?? 0
    const rightReceived = asDate(right.receivedAt)?.getTime() ?? 0
    return leftReceived - rightReceived
  })

export const allocateFefo = (
  batches: BatchRecord[],
  requiredQty: number,
  settings: Pick<InventorySettings, "minRemainingShelfLifeDays">,
  productMinShelfLifeDays?: number | null,
  now = new Date(),
) => {
  const eligible = sortBatchesFefo(batches.filter((batch) => isBatchEligibleForSale(batch, settings, productMinShelfLifeDays, now)))
  let remaining = Math.max(0, requiredQty)
  const allocations: FefoAllocation[] = []
  for (const batch of eligible) {
    if (remaining <= 0) break
    const take = Math.min(remaining, Number(batch.qtyAvailable ?? 0))
    if (take <= 0) continue
    allocations.push({
      lotId: batch.id,
      quantity: take,
      batchNo: batch.batchNo,
      expiryDate: batch.expiryDate,
    })
    remaining -= take
  }
  return {
    allocations,
    fulfilledQty: requiredQty - remaining,
    isFull: remaining === 0,
    remainingQty: remaining,
  }
}

export const deriveBatchStatus = (
  batch: Pick<BatchRecord, "qtyAvailable" | "qtyReserved" | "qtyDamaged" | "qtyQuarantined" | "expiryDate" | "isNonExpiring" | "recalled" | "needsVerification" | "status">,
  nearExpiryDays: number,
  now = new Date(),
) => {
  if (batch.recalled || batch.status === "recalled") return "recalled"
  if (Number(batch.qtyQuarantined ?? 0) > 0 && Number(batch.qtyAvailable ?? 0) <= 0 && Number(batch.qtyReserved ?? 0) <= 0) {
    return "quarantined"
  }
  if (Number(batch.qtyDamaged ?? 0) > 0 && Number(batch.qtyAvailable ?? 0) <= 0 && Number(batch.qtyReserved ?? 0) <= 0) {
    return "damaged"
  }
  if (isBatchExpired(batch, now)) return "expired"
  if (Number(batch.qtyAvailable ?? 0) <= 0 && Number(batch.qtyReserved ?? 0) <= 0) return "depleted"
  if (batch.needsVerification) return "pending_verification"
  if (isBatchNearExpiry(batch, nearExpiryDays, now)) return "near_expiry"
  return "available"
}
