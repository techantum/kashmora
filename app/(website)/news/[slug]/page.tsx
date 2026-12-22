import Link from "next/link"
import { notFound } from "next/navigation"
import { getShopSections } from "@/src/server/modules/site/shop-content"

export default async function Article({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, { news }] = await Promise.all([params, getShopSections("home")])
  const article = news?.items.find(item => item.slug === slug)
  if (!news || !article?.body || !article.title) notFound()

  return <article className="shop-article">
    <Link href="/#news">← {news.title}</Link>
    <h1>{article.title}</h1>
    <div className="shop-byline">{[article.author, article.date].filter(Boolean).join(" · ")}</div>
    {article.image && <img src={article.image} alt="" />}
    <p className="font-semibold">{article.description}</p>
    <p>{article.body}</p>
  </article>
}
