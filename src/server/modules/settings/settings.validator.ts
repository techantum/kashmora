import { z } from "zod"
import { resolveBrandName } from "@/lib/brand"
export const upsertSettingSchema = z.object({
  group: z.string().min(1),
  key: z.string().min(1),
  valueJson: z.unknown(),
}).refine(({ group, key, valueJson }) => {
  if (group !== "seo" || key !== "storefront") return true
  const name = (valueJson as { storeName?: unknown } | null)?.storeName
  return typeof name === "string" && name.trim() === resolveBrandName(name)
}, {
  path: ["valueJson", "storeName"],
  message: "Enter a valid brand name",
})
