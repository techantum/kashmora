import Link from "next/link"

type Card = {
  href: string
  title: string
  description?: string | null
  image?: string | null
  count?: number
}

type ProductCard = {
  id: string
  name: string
  slug: string
  thumbnail: string | null
  price: number
}

export function ShopLandingIndex({
  title,
  intro,
  cards,
}: {
  title: string
  intro: string
  cards: Card[]
}) {
  return (
    <section className="min-h-[60vh] bg-white">
      <div className="ui-page-hero bg-blush text-center">
        <nav className="ui-crumb flex justify-center gap-2 text-xs text-neutral-600">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/products">Shop</Link>
        </nav>
        <h1 className="font-heading text-3xl font-bold uppercase">{title}</h1>
        <p className="mx-auto max-w-2xl text-sm text-neutral-600">{intro}</p>
      </div>
      <div className="ui-section mx-auto grid max-w-7xl gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.length === 0 ? (
          <p className="col-span-full text-center text-sm text-muted-foreground">No published items are available yet.</p>
        ) : cards.map((card) => (
          <Link key={card.href} href={card.href} className="rounded-2xl border border-border p-4 hover:border-primary">
            {card.image ? <img src={card.image} alt="" className="mb-3 h-28 w-full object-contain" /> : null}
            <h2 className="font-heading text-lg font-semibold">{card.title}</h2>
            {card.description ? <p className="mt-2 text-sm text-muted-foreground">{card.description}</p> : null}
            {typeof card.count === "number" ? <p className="mt-2 text-xs uppercase tracking-wide text-neutral-500">{card.count} products</p> : null}
          </Link>
        ))}
      </div>
    </section>
  )
}

export function ShopLandingDetail({
  title,
  description,
  image,
  products,
}: {
  title: string
  description?: string | null
  image?: string | null
  products: ProductCard[]
}) {
  return (
    <section className="min-h-[60vh] bg-white">
      <div className="ui-page-hero bg-blush text-center">
        {image ? <img src={image} alt="" className="mx-auto mb-4 h-24 object-contain" /> : null}
        <h1 className="font-heading text-3xl font-bold uppercase">{title}</h1>
        {description ? <p className="mx-auto max-w-2xl text-sm text-neutral-600">{description}</p> : null}
      </div>
      <div className="ui-section mx-auto grid max-w-7xl gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {products.length === 0 ? (
          <p className="col-span-full text-center text-sm text-muted-foreground">No published products match this page yet.</p>
        ) : products.map((product) => (
          <Link key={product.id} href={`/product/${product.slug}`} className="rounded-2xl border border-border p-4 hover:border-primary">
            {product.thumbnail ? <img src={product.thumbnail} alt="" className="mb-3 h-40 w-full object-contain" /> : null}
            <h2 className="font-medium">{product.name}</h2>
            <p className="mt-2 text-sm">₹{Number(product.price).toFixed(2)}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}
