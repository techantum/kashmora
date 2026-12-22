// Optional local starter: node --env-file=.env.local scripts/seed-beauty.mjs
import { randomUUID } from "node:crypto"
import pg from "pg"

const db = new URL(process.env.DATABASE_URL)
if (!["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) || db.searchParams.has("host")) {
  throw new Error("The starter catalog is only intended for local PostgreSQL.")
}
const client = new pg.Client({ connectionString: db.href })
const image = name => `/beauty/${name}.webp`
const browse = category => `/products?category=${category}`
const categories = {
  mascara: "Mascara", powder: "Powder", cosmetics: "Cosmetics", lotion: "Lotion",
  makeup: "Makeup", lipstick: "Lipstick", facial: "Facial", "skin-care": "Skin Care", "body-care": "Body Care",
}
const categoryMedia = {
  mascara: ["mascara", "icon-mascara"], powder: ["foundation-brush", "icon-powder"], cosmetics: ["cosmetics", "icon-cosmetics"],
  lotion: ["lotion", "icon-lotion"], makeup: ["makeup", "icon-makeup"], lipstick: ["lip-gloss", "icon-lipstick"],
  facial: ["spa", "icon-facial"], "skin-care": ["skin-care", "icon-lotion"], "body-care": ["deodorant", "icon-body-care"],
}
const products = [
  ["foundation-brush", "Single Foundation Brush", 820, 10, ["powder", "makeup", "cosmetics"], "A compact, densely packed brush for blending foundation and finishing powder."],
  ["brushes", "Professional Makeup Brushes", 389, 0, ["powder", "makeup"], "A collection of brushes for applying powder, blush and eye colour."],
  ["brush-set", "Makeup Brush Set", 389, 0, ["makeup", "cosmetics"], "Face and eye brushes with a matching holder for your dressing table."],
  ["lip-gloss", "Velvet Matte Lipstick", 289, 0, ["lipstick", "makeup", "cosmetics"], "A warm rose lip colour with a soft matte finish."],
  ["mascara", "Black Mascara", 145, 0, ["mascara", "makeup", "cosmetics"], "A deep black mascara with a tapered wand for defining individual lashes."],
  ["moisturiser", "Herbal Facial Moisturiser", 400, 25, ["lotion", "skin-care", "facial"], "A lightweight face cream for the moisturising step of your routine."],
  ["face-pack", "Clay Face Pack", 375, 20, ["skin-care", "facial"], "A selection of clay masks for an at-home facial."],
  ["deodorant", "Active Original Deodorant", 470, 30, ["body-care", "lotion"], "A lightly scented spray in a compact pump bottle."],
]

async function catalog() {
  const ids = new Map()
  for (const [slug, name] of Object.entries(categories)) {
    const [photo, icon] = categoryMedia[slug]
    await client.query(`INSERT INTO "Category" (id, name, slug, image, icon, "isActive", "updatedAt")
      VALUES ($1,$2,$3,$4,$5,true,now()) ON CONFLICT DO NOTHING`, [randomUUID(), name, slug, image(photo), image(icon)])
    await client.query(`UPDATE "Category" SET image=$2, icon=$3, "updatedAt"=now()
      WHERE slug=$1 AND (image IS NULL OR image='' OR image LIKE '/beauty/%')`, [slug, image(photo), image(icon)])
    const { rows } = await client.query('SELECT id FROM "Category" WHERE slug=$1', [slug])
    ids.set(slug, rows[0].id)
  }
  for (const [index, [slug, name, base, discount, groups, description]] of products.entries()) {
    const id = randomUUID()
    const { rowCount } = await client.query(`INSERT INTO "Product"
      (id,slug,name,sku,description,thumbnail,price,"basePrice","discountPercent",status,"isActive",
       "isFeatured","isBestSeller","totalStock","stockStatus",type,weight,"createdAt","updatedAt")
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'published',true,$10,$11,20,'in_stock','simple','100 g',
        now() - $12::int * interval '1 minute',now()) ON CONFLICT DO NOTHING`,
      [id,slug,name,`BEAUTY-${index+1}`,description,image(slug),base*(100-discount)/100,base,discount,
        index >= 5 || index === 4, [0,2,3,5].includes(index),index])
    if (!rowCount) continue
    for (const group of groups) {
      await client.query('INSERT INTO "ProductCategory" ("productId","categoryId") VALUES ($1,$2)', [id,ids.get(group)])
    }
  }
}

async function page(slug, title, sections) {
  const id = randomUUID()
  const { rowCount } = await client.query(`INSERT INTO "CmsPage" (id,slug,title,status,"updatedAt")
    VALUES ($1,$2,$3,'published',now()) ON CONFLICT DO NOTHING`, [id,slug,title])
  if (!rowCount) return
  for (const [position, [type, data]] of Object.entries(sections).entries()) {
    await client.query(`INSERT INTO "CmsSection" (id,"pageId","sectionType",position,"contentJson")
      VALUES ($1,$2,$3,$4,$5)`, [randomUUID(),id,type,position,JSON.stringify(data)])
  }
}

const slide = (title, eyebrow, asset, category, description) => ({
  title, eyebrow, description, image: asset.startsWith("/") ? asset : image(asset), label:"Buy Now", url:browse(category),
})
const campaign = (title, eyebrow, asset, category, tone) => ({
  title, eyebrow, image:image(asset), label:"Shop Now", url:browse(category), tone,
})
const article = (title, slug, asset, description, body) => ({
  title, slug, image:image(asset), description, body, author:"{{store_name}} editors",
  date:new Intl.DateTimeFormat("en-US",{ dateStyle:"long" }).format(new Date()),
})
const home = {
  hero: { title:"Beauty collections", items:[
    slide("Clean Fresh","Best","/beauty/hero-hang-serum.jpg","skin-care","A fresh ritual of serum, cream and colour for an elite everyday glow."),
    slide("Soft Glam","Colour","/beauty/hero-hang-makeup.jpg","makeup","Silk, gold and pearl tones styled for a refined evening look."),
    slide("Pure Glow","Ritual","/beauty/hero-hang-skin.jpg","cosmetics","Crystal, jade and cream textures for a calm luxury routine."),
  ] },
  socials: { items:[] },
  shortcuts: { items:[
    {title:"Body Care",category:"body-care",image:"/beauty/shortcut-body-care.png",tone:"mint",label:"new"},
    {title:"Skin Care",category:"skin-care",image:"/beauty/shortcut-skin-care.png",tone:"lemon"},
    {title:"Lipstick",category:"lipstick",image:"/beauty/shortcut-lipstick.png",tone:"lilac"},
    {title:"Facial",category:"facial",image:"/beauty/shortcut-facial.png",tone:"peach",label:"sale"},
    {title:"Makeup",category:"makeup",image:"/beauty/shortcut-makeup.png",tone:"blush"},
    {title:"Lotion",category:"lotion",image:"/beauty/shortcut-lotion.png",tone:"cream"},
  ] },
  campaigns: { items:[
    campaign("Face Cream","Daily care","cream","lotion","teal"),
    campaign("Skin & Body Care","Explore the range","mask","body-care","honey"),
    campaign("Spa Products","At home","spa","facial","rose"),
    campaign("Natural Makeup","The brush edit","natural","makeup","green"),
    campaign("Skin Care","Essentials","skin","skin-care","peach"),
  ] },
  featured: { title:"Awesome &\nUnique Features", source:"new",
    description:"Explore the {{store_name}} edit, from brushes for a smooth base to the finishing touches for eyes and lips." },
  collections: { title:"Gorgeous Famous Products", image:image("gold"), items:[
    {title:"Trending",source:"featured"}, {title:"Best Seller",source:"bestsellers"}, {title:"New Products",source:"new"},
  ] },
  spotlight: { title:"Special Categories", items:["cosmetics","makeup","skin-care"].map(category => ({category,image:image(category)})) },
  testimonials: { title:"What our\nclients say…", eyebrow:"Beauty\ntips", items:[
    ["A lighter base","Start with a small amount of foundation in the centre of your face. Blend out towards the hairline, adding a little more only where you want extra coverage."],
    ["Brush care","Gently wash the bristles of your makeup brushes, rinse well and let them dry flat with the tips over the edge of a towel."],
    ["Soft colour","For a soft lip tint, dab your lipstick on the centre of your lips and blend the edges with a clean lip brush."],
    ["Finishing powder","Try a fine layer of powder on the areas where you notice shine. Leave the rest of the face bare for a softer finish."],
    ["A simple eye look","Sweep a neutral colour over the lid, then blend a slightly deeper shade along the outer corner with a clean brush."],
  ].map(([title,description],i) => ({title,description,author:"{{store_name}} editors",image:image(`avatar-${i+1}`)})) },
  promotion: { title:"Trend In Fashion", eyebrow:"The beauty edit", description:"Best Kept\nSecrets",
    image:image("mirror"), items:[{image:image("compact")}], label:"Shop Now", url:browse("makeup") },
  news: { title:"Our Latest News", label:"Read more", items:[
    article("Choosing your foundation finish","foundation-finish","editorial",
      "The same foundation can look different depending on how you apply it. Here are two ways to change the finish.",
      "For a sheer finish, start with a thin layer and blend it with a damp sponge. Press rather than rub to avoid moving colour around.\n\nFor a more polished base, buff a little foundation into the skin using a dense brush. Work in small sections and check the colour in daylight before adding a second layer."),
    article("Eye liners and eyebrows","eyes-and-brows","palette",
      "A narrow brush and a neutral eye palette are a versatile pair. Use them to define the lash line and frame the eyes.",
      "For soft definition, tap a small angled brush into a dark shadow and press it along the upper lash line. Keep the inner corner light.\n\nBrush brows upwards and fill only the gaps with short strokes. Comb through once more to soften the edges."),
    article("Building a brush kit","brush-kit","brush-set",
      "Three shapes can cover an everyday makeup routine. Find the ones that work with the textures you like.",
      "Choose a dense brush for creams, a soft rounded brush for powder and a small tapered brush for eyes. A brush should feel comfortable against the skin and fit the area you want to cover.\n\nKeep clean brushes separate from used ones and let them dry completely before storing them."),
  ] },
  partners: { items:["Lotus Beauty Spa","Beauty Spa","Polished Nail Spa","Ravania","Beauty Body"].map((title,i) => ({title,image:image(`partner-${i+1}`)})) },
  benefits: { items:[
    {icon:"truck",title:"Delivery",description:"Review delivery charges for your address at checkout."},
    {icon:"gift",title:"Special Offers",description:"Look for the sale label to see discounted products."},
    {icon:"shield",title:"Order history",description:"Sign in to see your orders and their current status."},
    {icon:"support",title:"Support",description:"Send us a message through the contact page."},
  ] },
  newsletter: { title:"Join\nOur Newsletter",description:"Get updates on new arrivals and special offers.",image:image("newsletter"),eyebrow:"Your email address",label:"Submit" },
}

const pages = [
  {title:"About us", url:"/about"}, {title:"Contact us", url:"/contact"},
  {title:"FAQs", url:"/faq"}, {title:"Latest news", url:"/#news"},
]
const links = (title, pairs) => ({title,links:pairs.map(([label,url]) => ({label,url}))})
async function content() {
  await page("home","Home",{...home})
  await page("header","Header",{
    header: { label:"",items:[
      {title:"Home",url:"/"}, {title:"Our Products",url:"/products",source:"catalog"},
      ...["facial","skin-care","body-care"].map(category => ({title:categories[category],category})),
    ] },
    pages: {items:pages},
  })
  await page("footer","Footer",{footer:{
    description:"Explore makeup, skin care and everyday essentials from {{store_name}}.",
    copyrightMsg:"{{year}} {{store_name}}. All rights reserved.",
    section1:links("Help",[["Shop all","/products"],["FAQs","/faq"],["Privacy policy","/privacy-policy"],["Shipping details","/shipping"]]),
    section2:links("Support",[["Contact us","/contact"],["About us","/about"],["Refunds & returns","/returns"],["My orders","/profile?tab=orders"]]),
    section3:links("Information",[["Terms & conditions","/terms"],["Latest news","/#news"],["Wishlist","/favorites"],["Shopping bag","/cart"]]),
  }})
  await page("about","About",{about:{
    title:"About {{store_name}}", image:image("editorial"),
    description:"{{store_name}} brings together makeup, tools and skin care for everyday routines. Explore by category or start with our editors’ picks.",
    label:"Browse the collection",url:"/products",
  }})
  await page("faq","FAQ",{faq:{
    title:"Frequently asked questions",items:[
      {question:"How can I save a product?",answer:"Sign in and select the heart on a product. Open your wishlist from the menu to view saved items."},
      {question:"Where can I see my orders?",answer:"Sign in, open the account menu and choose My orders."},
      {question:"Where can I see delivery costs?",answer:"Choose an address at checkout to see delivery charges before placing an order."},
    ],
  }})
  await page("contact","Contact",{"contact-details":{
    title:"Contact us",description:"Questions about a product or an order?",
    mainTitle:"Get in touch",mainDescription:"Use the form to send our team a message.",
    formTitle:"Send us a message",formDescription:"For order enquiries, please include your order number.",
  }})
  for (const [slug,type,title,description,body] of [
    ["terms","terms-content","Terms & conditions","Using {{store_name}}","Check your items, address and order total before submitting an order. Contact us if you need to make a correction."],
    ["privacy","privacy-content","Privacy policy","Your information","Contact and delivery details are used to process your orders. Contact us if you have questions about your information."],
    ["shipping","shipping-content","Shipping details","Delivery information","Choose your delivery address at checkout to see applicable delivery fees. You can check your order status from your account."],
    ["returns","return-content","Returns & refunds","Order support","Check your order details for return options. For help, contact us with your order number and a description of the issue."],
  ]) await page(slug,title,{[type]:{title,description,content:`<p>${body}</p>`}})
}

await client.connect()
try {
  await client.query("BEGIN")
  await catalog()
  await content()
  await client.query("COMMIT")
  console.log("Local beauty starter ready. Existing records preserved.")
} catch (error) {
  await client.query("ROLLBACK")
  throw error
} finally {
  await client.end()
}
