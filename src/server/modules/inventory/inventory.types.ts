export const BATCH_STATUSES = [
  "available",
  "near_expiry",
  "expired",
  "damaged",
  "quarantined",
  "recalled",
  "depleted",
  "pending_verification",
] as const

export type BatchStatus = (typeof BATCH_STATUSES)[number]

export const BLOCKED_BATCH_STATUSES = new Set<string>([
  "expired",
  "damaged",
  "quarantined",
  "recalled",
  "depleted",
])

export type InventorySettings = {
  minRemainingShelfLifeDays: number
  nearExpiryDays: number
  reservationTtlMinutes: number
  lowStockDefault: number
}

export type BatchRecord = {
  id: string
  productId: string
  variantId: string | null
  warehouseId: string
  sku: string | null
  batchNo: string
  supplier: string | null
  purchaseReference: string | null
  mfgDate: string | Date | null
  expiryDate: string | Date | null
  receivedAt: string | Date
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
  recalled: boolean
  productName?: string
  variantName?: string | null
  warehouseName?: string | null
}

export type AllocationLine = {
  productId: string
  variantId?: string | null
  quantity: number
  orderItemId?: string | null
}

export type FefoAllocation = {
  lotId: string
  quantity: number
  batchNo: string
  expiryDate: string | Date | null
}

export type AvailabilitySnapshot = {
  productId: string
  variantId: string | null
  available: number
  reserved: number
  lowStock: boolean
  outOfStock: boolean
  shelfLife: string | null
  minRemainingShelfLifeDays: number | null
  requiresExpiry: boolean
}
