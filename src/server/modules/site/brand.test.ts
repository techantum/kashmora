import assert from "node:assert/strict"
import test from "node:test"
import { DEFAULT_BRAND_NAME, renderBrandText, resolveBrandName } from "@/lib/brand"
import { brandSender } from "@/lib/mail-sender.mjs"
import { upsertSettingSchema } from "../settings/settings.validator"

test("only storefront settings require a valid single-line brand", () => {
  const setting = { group: "seo", key: "storefront" }
  for (const storeName of [undefined, "", "   ", 42, "a".repeat(65), "A\r\nB"]) {
    assert.equal(upsertSettingSchema.safeParse({ ...setting, valueJson: { storeName } }).success, false)
    assert.equal(resolveBrandName(storeName), DEFAULT_BRAND_NAME)
  }
  assert.ok(upsertSettingSchema.safeParse({ group: "TAX", key: "percentage", valueJson: 8 }).success)
  assert.equal(resolveBrandName("  Côte & Co  "), "Côte & Co")
})

test("templates preserve literal replacement characters and other placeholders", () => {
  assert.equal(renderBrandText("{{store_name}} / {{ store_name }} / {{name}}", "$&"), "$& / $& / {{name}}")
})

test("changing the stored setting updates metadata, email templates and sender without a restart", async (t) => {
  // The pool requires a URL at import time; no database or message delivery is used.
  process.env.DATABASE_URL ??= "postgresql://localhost/storefront_test"
  const { pg } = await import("@/src/server/db/pg")
  const { getBrandName, getRootLayoutMetadata } = await import("./site-settings")
  const { getEmailTemplates } = await import("../notifications/email.service")
  let storefront: Record<string, string> | undefined
  t.mock.method(pg, "query", async (_sql: string, params: string[]) => ({
    rows: params[0] === "seo" && params[1] === "storefront" && storefront ? [{ valueJson: storefront }] : [],
  }))

  assert.equal(await getBrandName(), DEFAULT_BRAND_NAME)
  storefront = { storeName: "North", tagline: "New arrivals" }
  assert.equal((await getRootLayoutMetadata()).title, "North — New arrivals")
  assert.match((await getEmailTemplates()).welcome("A").subject, /North/)

  storefront = { storeName: "A & B <Co>", defaultMetaTitle: "Shop {{store_name}}" }
  const metadata = await getRootLayoutMetadata()
  assert.equal(metadata.title, "Shop A & B <Co>")
  assert.equal(metadata.openGraph?.siteName, storefront.storeName)
  const templates = await getEmailTemplates()
  const welcome = templates.welcome("A")
  assert.equal(welcome.subject, "Welcome to A & B <Co> 🎉")
  assert.deepEqual(brandSender("North <shop@example.com>", welcome.brandName), {
    name: storefront.storeName, address: "shop@example.com",
  })
  for (const message of [welcome, templates.orderPlaced("A", "1", "5"), templates.orderPaid("A", "1", "5"),
    templates.orderStatus("A", "1", "shipped"), templates.userStatusChanged("A", "active")]) {
    assert.ok(message.html.includes("A &amp; B &lt;Co&gt;"))
    assert.ok(!message.html.includes("North"))
  }
})
