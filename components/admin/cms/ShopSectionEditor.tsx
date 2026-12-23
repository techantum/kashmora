"use client"

import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { ShopItem, ShopSection } from "@/lib/shop-content"
import DynamicList from "./DynamicList"
import ImageUploader from "./ImageUploader"

type Field = "title" | "eyebrow" | "description" | "subtitle" | "label" | "image" | "url" | "slug" | "category" | "source" | "date" | "author" | "body" | "tone" | "icon"
type EditorProps = { value: Partial<ShopSection>; onChange: (section: Partial<ShopSection>) => void }
type Definition = { type: string; name: string; fields: Field[]; entries?: Field[] }
const labels: Record<Field,string> = {
  title:"Title", eyebrow:"Short text", description:"Description", subtitle:"Subtitle", label:"Button label", image:"Image",
  url:"Link (site path or https://…)", slug:"Article slug", category:"Category (overrides link)",
  source:"Source", date:"Publication date", author:"Author", body:"Article text", tone:"Button colour", icon:"Icon",
}
const productSources = { new:"Newest", featured:"Trending", bestsellers:"Best sellers", sale:"On sale" }
const menus = { catalog:"Category menu", pages:"Pages menu" }
const icons = { truck:"Delivery", gift:"Gift", shield:"Protection", support:"Support" }
const tones = { teal:"Teal", honey:"Honey", rose:"Rose", green:"Green", peach:"Peach" }
const shortcutTones = { mint:"Mint", lemon:"Lemon", lilac:"Lilac", peach:"Peach", blush:"Blush", cream:"Cream" }

function ShopSectionEditor({ definition, value, onChange }: EditorProps & {definition: Definition}) {
  const { type, name, fields, entries } = definition
  const [categories, setCategories] = useState<Record<string,string>>({})
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open || !entries?.includes("category")) return
    const controller = new AbortController()
    fetch("/api/v1/categories", {signal:controller.signal})
      .then(r => r.json())
      .then(({data}) => setCategories(Object.fromEntries(data.filter((c: {isActive:boolean}) => c.isActive !== false)
        .map((c: {slug:string; name:string}) => [c.slug,c.name]))))
      .catch(() => { if (!controller.signal.aborted) setCategories({}) })
    return () => controller.abort()
  }, [entries, open])

  function inputs(keys: Field[], data: ShopItem, update: (item: ShopItem) => void) {
    return <div className="grid gap-4 sm:grid-cols-2">
      {keys.map(key => {
        const change = (v: string) => update({...data,[key]:v})
        const text = typeof data[key] === "string" ? data[key] : ""
        const options: Record<string,string> | undefined = key === "source" ? type === "header" ? menus : productSources
          : key === "category" ? categories : key === "icon" ? icons : key === "tone" ? type === "shortcuts" ? shortcutTones : tones : undefined
        if (key === "image") return <div key={key} className="space-y-2">
          <ImageUploader value={text} onChange={change} />
          <Input value={text} aria-label="Image URL" placeholder="Image URL" onChange={e => change(e.target.value)} />
        </div>
        const multiline = ["description","title","body","eyebrow"].includes(key)
        return <label key={key} className={`space-y-2 text-sm font-medium ${key === "body" ? "sm:col-span-2" : ""}`}>
          <span>{type === "header" && key === "label" ? "Logo subtitle"
            : type === "testimonials" && key === "eyebrow" ? "Heading when there are no reviews"
            : type === "newsletter" && key === "eyebrow" ? "Email placeholder"
            : type === "shortcuts" && key === "title" ? "Card label"
            : type === "shortcuts" && key === "label" ? "Badge"
            : type === "shortcuts" && key === "tone" ? "Card colour"
            : labels[key]}</span>
          {options ? <select className="block w-full rounded-md border bg-background px-3 py-2" value={text} onChange={e => change(e.target.value)}>
            <option value="">Select…</option>
            {text && !options[text] && <option value={text}>{text}</option>}
            {Object.entries(options).map(([id,label]) => <option value={id} key={id}>{label}</option>)}
          </select> : multiline ? <Textarea rows={key === "body" ? 7 : 2} value={text} onChange={e => change(e.target.value)} />
            : <Input value={text} onChange={e => change(e.target.value)} />}
        </label>
      })}
    </div>
  }
  const items = Array.isArray(value.items) ? value.items : []
  return <details className="rounded-lg border bg-card" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer p-5 font-semibold">{name}{value.hidden && " (hidden)"}</summary>
    {open && <div className="space-y-5 border-t p-5">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!value.hidden} onChange={e => onChange({...value,hidden:!e.target.checked})} />
        Show on website
      </label>
      {inputs(fields,value,onChange)}
      {type === "promotion" ? <div>Right image
        <ImageUploader value={items[0]?.image} onChange={image => onChange({...value,items:[{image}]})} />
      </div> : entries && <DynamicList<ShopItem>
        title={type === "testimonials" ? "Tips shown before published reviews (up to five)" : "Items"}
        items={items} onChange={items => onChange({...value,items})}
        renderItem={(item,index) => inputs(entries,item,updated =>
          onChange({...value,items:items.map((entry,i) => i === index ? updated : entry)}))}
      />}
    </div>}
  </details>
}

function editors(definitions: Definition[]) {
  return definitions.map((definition, position) => ({
    type:definition.type, position,
    component: function Editor(props: EditorProps) { return <ShopSectionEditor definition={definition} {...props} /> },
  }))
}
export const homeSections = editors([
  {type:"hero",name:"Hero carousel",fields:["title","image"],entries:["eyebrow","title","image","description","label","url"]},
  {type:"socials",name:"Hero social links",fields:[],entries:["title","url"]},
  {type:"shortcuts",name:"Category icons",fields:["title"],entries:["title","category","image","tone","label"]},
  {type:"campaigns",name:"Campaign tiles",fields:[],entries:["title","eyebrow","image","label","url","tone"]},
  {type:"featured",name:"Product carousel",fields:["title","description","source"]},
  {type:"collections",name:"Product tabs",fields:["title","description","image"],entries:["title","source"]},
  {type:"spotlight",name:"Special categories",fields:["title"],entries:["category","image"]},
  {type:"testimonials",name:"Customer reviews and tips",fields:["title","eyebrow"],entries:["title","description","author","image","url"]},
  {type:"promotion",name:"Promotional banner",fields:["eyebrow","title","description","label","url","image"]},
  {type:"news",name:"News and articles",fields:["title","label"],entries:["title","slug","description","author","date","image","body"]},
  {type:"partners",name:"Partner logos",fields:[],entries:["title","image","url"]},
  {type:"benefits",name:"Store benefits",fields:[],entries:["title","description","icon"]},
  {type:"newsletter",name:"Newsletter",fields:["title","description","eyebrow","label","image"]},
])
export const headerSections = editors([
  {type:"header",name:"Logo, announcement and menu",fields:["label","image","description"],entries:["title","source","category","url"]},
  {type:"pages",name:"Pages menu links",fields:[],entries:["title","url"]},
])
export const aboutSections = editors([
  {type:"about",name:"About this store",fields:["title","subtitle","image","description","label","url"]},
])
