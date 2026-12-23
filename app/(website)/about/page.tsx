import Link from "next/link"
import { notFound } from "next/navigation"
import { getShopSections } from "@/src/server/modules/site/shop-content"

export default async function About() {
  const { about } = await getShopSections("about")
  if (!about) notFound()
  return <article className="shop-article">
    <h1>{about.title}</h1>
    {about.subtitle && <p className="font-semibold">{about.subtitle}</p>}
    {about.image && <img src={about.image} alt="" />}
    <p>{about.description}</p>
    {about.url && about.label && <Link className="shop-cta" href={about.url}>{about.label}</Link>}
  </article>
}