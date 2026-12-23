import { randomUUID } from "node:crypto"
import pg from "pg"

const db = new URL(process.env.DATABASE_URL)
if (!["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) || db.searchParams.has("host")) {
  throw new Error("Phase 05 CMS updates are only intended for local PostgreSQL.")
}

const client = new pg.Client({ connectionString: db.href })
await client.connect()

async function upsertPage(slug, title, sections) {
  const existing = await client.query(`SELECT id FROM "CmsPage" WHERE slug = $1`, [slug])
  const id = existing.rows[0]?.id || randomUUID()
  await client.query(
    `INSERT INTO "CmsPage" (id, slug, title, status, "createdAt", "updatedAt")
     VALUES ($1,$2,$3,'published', now(), now())
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, status = 'published', "updatedAt" = now()`,
    [id, slug, title],
  )
  const page = await client.query(`SELECT id FROM "CmsPage" WHERE slug = $1`, [slug])
  const pageId = page.rows[0].id
  await client.query(`DELETE FROM "CmsSection" WHERE "pageId" = $1`, [pageId])
  for (const [position, section] of sections.entries()) {
    await client.query(
      `INSERT INTO "CmsSection" (id, "pageId", "sectionType", position, "contentJson") VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [randomUUID(), pageId, section.sectionType, position, JSON.stringify(section.contentJson)],
    )
  }
}

const homeCurrent = await client.query(
  `SELECT s."sectionType", s."contentJson" FROM "CmsSection" s JOIN "CmsPage" p ON p.id = s."pageId" WHERE p.slug = 'home'`,
)
const current = Object.fromEntries(homeCurrent.rows.map((row) => [row.sectionType, row.contentJson || {}]))
const headerCurrent = await client.query(
  `SELECT s."contentJson" FROM "CmsSection" s JOIN "CmsPage" p ON p.id = s."pageId" WHERE p.slug = 'header' AND s."sectionType" = 'header'`,
)
const headerJson = headerCurrent.rows[0]?.contentJson || {}
const heroItems = (current.hero?.items || []).map((item) => ({
  ...item,
  label: item.label === "Buy Now" ? "Shop the collection" : item.label,
  url:
    item.url === "/products?category=cosmetics"
      ? "/shop/category/skin-care"
      : item.url?.startsWith("/products?category=")
        ? item.url.replace("/products?category=", "/shop/category/")
        : item.url,
}))
const newsItems = (current.news?.items || current.guides?.items || []).map((item, index) => ({
  ...item,
  kind: item.kind || (index === 2 ? "Makeup tutorials" : "Product usage"),
  relatedProducts:
    item.slug === "foundation-finish"
      ? ["foundation-brush", "moisturiser"]
      : item.slug === "eyes-and-brows"
        ? ["mascara"]
        : ["brush-set", "brushes"],
}))

await upsertPage("home", "Home", [
  {
    sectionType: "hero",
    contentJson: {
      title: "Beauty collections",
      items: heroItems,
    },
  },
  {
    sectionType: "categories",
    contentJson: {
      title: "Shop by Category",
      subtitle: "Open a category listing with the matching products already filtered.",
      items: current.shortcuts?.items || current.categories?.items || [],
    },
  },
  {
    sectionType: "concerns",
    contentJson: {
      title: "Shop by Concern",
      subtitle: "Choose a concern to open a filtered product listing.",
    },
  },
  {
    sectionType: "bestsellers",
    contentJson: {
      title: "Our Best Sellers",
      subtitle: "Kashmora Favourites from the current catalog.",
      source: "bestsellers",
      limit: 8,
    },
  },
  {
    sectionType: "skin-types",
    contentJson: {
      title: "Shop by Skin Type",
      subtitle: "Open a listing filtered to a published skin type.",
    },
  },
  {
    sectionType: "featured",
    contentJson: {
      title: "Featured Products",
      subtitle: "New arrivals and featured picks that are not already shown above.",
      source: "featured",
      limit: 8,
    },
  },
  {
    sectionType: "ingredients",
    contentJson: {
      title: "Shop by Ingredients",
      subtitle: "Explore published ingredient profiles used in current products.",
    },
  },
  {
    sectionType: "combos",
    contentJson: {
      title: "Combos and Kits",
      subtitle: "Complete sets for a simpler routine.",
    },
  },
  {
    sectionType: "routine",
    contentJson: {
      title: "Complete Your Beauty Routine",
      subtitle: "Start with the categories currently available in the catalog.",
      items: [
        { title: "Prep and care", category: "skin-care", url: "/shop/category/skin-care", description: "Skin care currently in the catalog." },
        { title: "Body care", category: "body-care", url: "/shop/category/body-care", description: "Everyday body care." },
        { title: "Makeup", category: "makeup", url: "/shop/category/makeup", description: "Colour, tools and finishing products." },
      ],
    },
  },
  {
    sectionType: "why",
    contentJson: {
      title: "Why Kashmora",
      subtitle: "Clear shopping information from the current store.",
      description: "{{store_name}} lists makeup, tools and skin care for everyday routines. Product details, prices and delivery charges are shown before you place an order.",
      items: [
        { icon: "truck", title: "Delivery charges at checkout", description: "Choose your address at checkout to see the delivery charge for that order.", verified: true },
        { icon: "gift", title: "Offers on product cards", description: "Sale prices appear on the product when a current discount applies.", verified: true },
        { icon: "shield", title: "Order history", description: "Sign in to review your orders and their current status.", verified: true },
        { icon: "support", title: "Customer support", description: "Send a message from the contact page if you need help with a product or order.", verified: true },
      ],
    },
  },
  {
    sectionType: "reviews",
    contentJson: {
      title: "Real Customer Reviews",
      subtitle: "Published reviews from verified store orders.",
    },
  },
  {
    sectionType: "guides",
    contentJson: {
      title: "Beauty Tips and Guides",
      subtitle: "Product usage notes and makeup tutorials from the {{store_name}} editors.",
      label: "Read guide",
      items: newsItems,
    },
  },
  {
    sectionType: "newsletter",
    contentJson: {
      title: current.newsletter?.title || "Join Our Newsletter",
      subtitle: "Get updates on new arrivals and special offers.",
      description: current.newsletter?.description || "Get updates on new arrivals and special offers.",
      eyebrow: current.newsletter?.eyebrow || "Your email address",
      label: current.newsletter?.label || "Submit",
      image: current.newsletter?.image,
    },
  },
])

await upsertPage("header", "Header", [
  {
    sectionType: "announcement",
    contentJson: {
      items: [
        { title: "Delivery charges are shown at checkout", url: "/shipping", label: "Shipping policy" },
        { title: "Browse current offers", description: "Sale prices appear on discounted products", url: "/products?sale=true", label: "Shop offers" },
      ],
    },
  },
  {
    sectionType: "header",
    contentJson: {
      label: "Cosmetics",
      image: headerJson.image,
      items: [
        { title: "Home", url: "/" },
        { title: "Skin Care", category: "skin-care" },
        { title: "Hair Care", category: "hair-care" },
        { title: "Body Care", category: "body-care" },
        { title: "Makeup", category: "makeup" },
        { title: "Shop by Concern", url: "/shop/concern", source: "concerns" },
        { title: "Combos and Kits", url: "/products?combo=true", source: "combos" },
        { title: "Offers", url: "/products?sale=true", source: "offers" },
        { title: "Beauty Guide", url: "/guides", source: "guides" },
      ],
    },
  },
])

await upsertPage("footer", "Footer", [
  {
    sectionType: "footer",
    contentJson: {
      description: "Explore makeup, skin care and everyday essentials from {{store_name}}.",
      copyrightMsg: "{{year}} {{store_name}}. All rights reserved.",
      shop: {
        title: "Shop",
        links: [
          { label: "Shop all", url: "/products" },
          { label: "Skin Care", url: "/shop/category/skin-care" },
          { label: "Makeup", url: "/shop/category/makeup" },
          { label: "Body Care", url: "/shop/category/body-care" },
          { label: "Offers", url: "/products?sale=true" },
        ],
      },
      support: {
        title: "Customer Support",
        links: [
          { label: "Contact Us", url: "/contact" },
          { label: "FAQs", url: "/faq" },
          { label: "Shipping Policy", url: "/shipping" },
          { label: "Returns and Refunds", url: "/returns" },
        ],
      },
      about: {
        title: "About Us",
        links: [
          { label: "Our story", url: "/about" },
          { label: "Beauty Guide", url: "/guides" },
        ],
      },
      policies: {
        title: "Policies",
        links: [
          { label: "Privacy Policy", url: "/privacy-policy" },
          { label: "Terms and Conditions", url: "/terms" },
          { label: "Shipping Policy", url: "/shipping" },
          { label: "Returns and Refunds", url: "/returns" },
        ],
      },
      account: {
        title: "My Account",
        links: [
          { label: "Sign in", url: "/login" },
          { label: "My orders", url: "/profile?tab=orders" },
          { label: "Wishlist", url: "/favorites" },
          { label: "Shopping cart", url: "/cart" },
        ],
      },
    },
  },
])

await upsertPage("about", "About", [
  {
    sectionType: "about",
    contentJson: {
      title: "About {{store_name}}",
      subtitle: "Makeup, tools and skin care for everyday routines.",
      image: "/beauty/editorial.webp",
      description:
        "{{store_name}} brings together makeup, tools and skin care for everyday routines. Browse by category, review product details and prices, and check delivery charges at checkout before placing an order. For help with a product or an existing order, use the contact page.",
      label: "Shop the collection",
      url: "/products",
    },
  },
])

await upsertPage("faq", "FAQ", [
  {
    sectionType: "faq",
    contentJson: {
      title: "Frequently asked questions",
      description: "Answers based on the current {{store_name}} shopping flow.",
      items: [
        { question: "How can I save a product?", answer: "Sign in and select the heart on a product. Open your wishlist from the header to view saved items.", isVisible: true },
        { question: "Where can I see my orders?", answer: "Sign in, open the account menu and choose My orders.", isVisible: true },
        { question: "Where can I see delivery costs?", answer: "Choose an address at checkout to see delivery charges before placing an order.", isVisible: true },
        { question: "How do I use a coupon?", answer: "If you have a coupon code, enter it during checkout. The order total updates when the code is accepted.", isVisible: true },
        { question: "How do I ask about a return?", answer: "Open Returns and Refunds, or contact us with your order number and a description of the issue.", isVisible: true },
      ],
    },
  },
])

await upsertPage("shipping", "Shipping details", [
  {
    sectionType: "shipping-content",
    contentJson: {
      title: "Shipping Policy",
      description: "Delivery timelines and shipping details.",
      content:
        "<p>Choose your delivery address at checkout to see the delivery charge for that order. Shipping charges depend on the address and the current shipping settings.</p><p>After you place an order, sign in and open My orders to check the current status. For delivery questions, contact us with your order number.</p>",
    },
  },
])

await upsertPage("returns", "Returns & refunds", [
  {
    sectionType: "return-content",
    contentJson: {
      title: "Returns and Refunds",
      description: "How to ask for help with a {{store_name}} order.",
      content:
        "<p>Return options depend on the order and the product. Open your order details to see whether a return can be requested.</p><p>If you need help, contact us with your order number, the product name and a short description of the issue. Do not send items back until support confirms the next step.</p>",
    },
  },
])

await upsertPage("privacy", "Privacy policy", [
  {
    sectionType: "privacy-content",
    contentJson: {
      title: "Privacy Policy",
      description: "How {{store_name}} handles your information.",
      content:
        "<p>Contact, account and delivery details are used to create your account, process orders, arrange delivery and respond to support requests.</p><p>Payment is handled by the payment provider selected at checkout. {{store_name}} stores the order record needed to fulfil and support the purchase.</p><p>You can contact us if you have questions about the information stored for your account or orders.</p>",
    },
  },
])

await upsertPage("terms", "Terms & conditions", [
  {
    sectionType: "terms-content",
    contentJson: {
      title: "Terms and Conditions",
      description: "Using {{store_name}}",
      content:
        "<p>Check your items, address and order total before submitting an order. Product prices, availability and delivery charges are shown during shopping and checkout.</p><p>By placing an order you confirm that the contact and delivery details are correct. Contact us if you need to make a correction after ordering.</p><p>Use of the website, accounts and offers is also subject to the published shipping, returns and privacy pages.</p>",
    },
  },
])

await upsertPage("contact", "Contact", [
  {
    sectionType: "contact-details",
    contentJson: {
      title: "Contact Us",
      formTitle: "Send us a message",
      mainTitle: "Get in touch",
      description: "Questions about a product or an order?",
      formDescription: "For order enquiries, please include your order number.",
      mainDescription: "Use the form to send our team a message. We use the details you provide to reply to your request.",
    },
  },
])

console.log("Phase 05 local CMS content updated.")
await client.end()
