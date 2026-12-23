import Link from "next/link"
import { notFound } from "next/navigation"
import { getShopPage } from "@/src/server/modules/site/shop-content"
import { listProducts, applyPromotionToProduct } from "@/src/server/modules/products/products.service"
import { toStorefrontProduct } from "@/lib/storefront-products"
import { formatInr } from "@/lib/product-display"

export default async function Article({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, home, catalog] = await Promise.all([
    params,
    getShopPage("home"),
    listProducts(1, 100, "public"),
  ])
  const guides = home.sections.guides || home.sections.news
  const article = guides?.items.find(item => item.slug === slug)
  if (!guides || !article?.body || !article.title) notFound()

  const products = catalog.items
    .map(product => toStorefrontProduct(applyPromotionToProduct(product)))
    .filter(product => article.relatedProducts?.includes(product.slug) || article.relatedProducts?.includes(product.id))
  const related = guides.items.filter(item => item.slug && item.slug !== slug && (
    article.relatedArticles?.includes(item.slug) || (!article.relatedArticles?.length && item.kind && item.kind === article.kind)
  )).slice(0, 3)

  return <article className="shop-article">
    <Link href="/guides">← {guides.title || "Beauty Tips and Guides"}</Link>
    {article.kind && <p className="shop-byline">{article.kind}</p>}
    <h1>{article.title}</h1>
    <div className="shop-byline">{[article.author, article.date].filter(Boolean).join(" · ")}</div>
    {article.image && <img src={article.image} alt="" />}
    <p className="font-semibold">{article.description}</p>
    <p>{article.body}</p>
    {products.length > 0 && <section className="shop-related">
      <h2>Related products</h2>
      <div>
        {products.map(product => <Link key={product.id} href={`/product/${product.slug}`}>
          <img src={product.image} alt="" />
          <h3>{product.name}</h3>
          <p>{formatInr(product.finalPrice ?? product.price)}</p>
        </Link>)}
      </div>
    </section>}
    {related.length > 0 && <section className="shop-related">
      <h2>Related articles</h2>
      <ul>
        {related.map(item => <li key={item.slug}><Link href={`/news/${item.slug}`}>{item.title}</Link></li>)}
      </ul>
    </section>}
  </article>
}
