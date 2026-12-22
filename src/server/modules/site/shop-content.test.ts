import test from "node:test"
import assert from "node:assert/strict"
import { shopSections, shopUrl } from "@/lib/shop-content"
import { toStorefrontProduct } from "@/lib/storefront-products"

test("only published, visible CMS sections reach the homepage", () => {
  const sections = [
    {sectionType:"hero",contentJson:{title:"{{store_name}}",items:[{label:"Explore {{store_name}}",url:"/products",extra:"private"}]}},
    {sectionType:"news",contentJson:{hidden:true,title:"Unpublished story"}},
  ]
  assert.deepEqual(shopSections({status:"draft",sections},"Test"),{})
  assert.deepEqual(shopSections({status:"published",sections},"A & B"),{
    hero:{title:"A & B",items:[{label:"Explore A & B",url:"/products"}]},
  })
})

test("editor links support site routes, anchors and full web URLs only", () => {
  for (const url of ["/#news","/products?category=skin-care","https://example.com/shop","#news"]) {
    assert.equal(shopUrl(url),url)
  }
  for (const url of ["//other.example","/\\example.com","javascript:void(0)",null,1]) {
    assert.equal(shopUrl(url),undefined)
  }
})

test("public product cards preserve categories and never invent discounts or descriptions", () => {
  const item = {
    id:"1",name:"Brush",sku:"B1",slug:"brush",price:389,spiceLevel:null,preparationType:null,
    categories:[{category:{slug:"makeup"}},{category:{slug:"powder"}}],
  }
  const product = toStorefrontProduct(item)
  assert.deepEqual(product.categorySlugs,["makeup","powder"])
  assert.equal(product.price,389)
  assert.equal(product.oldPrice,389)
  assert.equal(product.description,"")
  assert.equal(toStorefrontProduct({...item,basePrice:420}).oldPrice,420)
})
