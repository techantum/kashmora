import Link from "next/link"
import { getShopPage } from "@/src/server/modules/site/shop-content"

export default async function GuidesPage() {
  const home = await getShopPage("home")
  const guides = home.sections.guides || home.sections.news
  const items = guides?.items.filter((item) => item.slug && item.title && item.body) ?? []

  return (
    <section className="shop-article">
      <nav className="mb-4 text-sm">
        <Link href="/">Home</Link> / Beauty Guide
      </nav>
      <h1>{guides?.title || "Beauty Tips and Guides"}</h1>
      <p>{guides?.subtitle || guides?.description || "Skin care, hair care, makeup and ingredient guides from Kashmora."}</p>
      {items.length === 0 ? (
        <p>No guides are published yet.</p>
      ) : (
        <div className="shop-guide-index">
          {items.map((item) => (
            <article key={item.slug}>
              {item.image && <img src={item.image} alt="" />}
              {item.kind && <p className="shop-byline">{item.kind}</p>}
              <h2>{item.title}</h2>
              <p>{item.description}</p>
              <Link className="shop-cta" href={`/news/${encodeURIComponent(item.slug!)}`}>
                {guides?.label || "Read guide"}
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
