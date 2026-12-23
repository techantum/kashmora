"use client";

import { useCallback, useEffect, useState } from "react";
import { authedFetch } from "@/lib/dashboard-fetch";
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable";
import ImageUploader from "@/components/admin/cms/ImageUploader";

type Ingredient = {
  id: string;
  name: string;
  slug: string;
  alternativeNames: string[];
  image?: string | null;
  description?: string | null;
  benefits?: string | null;
  precautions?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  displayOrder: number;
  isPublished: boolean;
  masterValueIds: string[];
  productIds: string[];
};

type MasterValue = { id: string; label: string; groupKey: string };
type ProductRow = { id: string; name: string };

const emptyForm = {
  name: "",
  slug: "",
  alternativeNames: "",
  image: "",
  description: "",
  benefits: "",
  precautions: "",
  seoTitle: "",
  metaDescription: "",
  displayOrder: "0",
  isPublished: false,
  masterValueIds: [] as string[],
  productIds: [] as string[],
};

export default function AdminIngredientsPage() {
  const [rows, setRows] = useState<Ingredient[]>([]);
  const [masters, setMasters] = useState<MasterValue[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      authedFetch<Ingredient[]>("/api/v1/ingredients"),
      fetch("/api/v1/master/all").then((r) => r.json()),
      fetch("/api/v1/products?page=1&limit=200").then((r) => r.json()),
    ])
      .then(([ingredients, masterRes, productRes]) => {
        setRows(ingredients);
        const groups = (masterRes.data as Array<{ key: string; values: MasterValue[] }>) ?? [];
        setMasters(groups.flatMap((group) => (group.values ?? []).map((value) => ({ ...value, groupKey: group.key }))));
        setProducts((((productRes.data as { items?: ProductRow[] })?.items) ?? []).map((item) => ({ id: item.id, name: item.name })));
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      alternativeNames: form.alternativeNames.split(",").map((item) => item.trim()).filter(Boolean),
      image: form.image || null,
      description: form.description || null,
      benefits: form.benefits || null,
      precautions: form.precautions || null,
      seoTitle: form.seoTitle || null,
      metaDescription: form.metaDescription || null,
      displayOrder: Number(form.displayOrder || 0),
      isPublished: form.isPublished,
      masterValueIds: form.masterValueIds,
      productIds: form.productIds,
    };
    try {
      if (editingId) await authedFetch(`/api/v1/ingredients/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await authedFetch("/api/v1/ingredients", { method: "POST", body: JSON.stringify(payload) });
      setForm(emptyForm);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div>
        <h1 className="font-melon text-2xl font-bold text-foreground">Ingredients</h1>
        <p className="text-sm text-muted-foreground">Ingredient profiles stay unpublished until you choose to publish them.</p>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <form onSubmit={save} className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2">
          <input value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} placeholder="Ingredient name" className="rounded-lg border px-3 py-2 text-sm" />
          <input value={form.slug} onChange={(e) => setForm((current) => ({ ...current, slug: e.target.value }))} placeholder="URL slug" className="rounded-lg border px-3 py-2 text-sm" />
          <input value={form.alternativeNames} onChange={(e) => setForm((current) => ({ ...current, alternativeNames: e.target.value }))} placeholder="Alternative names, comma separated" className="rounded-lg border px-3 py-2 text-sm" />
          <input value={form.displayOrder} onChange={(e) => setForm((current) => ({ ...current, displayOrder: e.target.value }))} placeholder="Display order" className="rounded-lg border px-3 py-2 text-sm" />
        </div>
        <ImageUploader folder="ingredients" value={form.image} onChange={(image) => setForm((current) => ({ ...current, image }))} />
        <textarea value={form.description} onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))} placeholder="Description" className="min-h-20 w-full rounded-lg border px-3 py-2 text-sm" />
        <textarea value={form.benefits} onChange={(e) => setForm((current) => ({ ...current, benefits: e.target.value }))} placeholder="Benefits" className="min-h-16 w-full rounded-lg border px-3 py-2 text-sm" />
        <textarea value={form.precautions} onChange={(e) => setForm((current) => ({ ...current, precautions: e.target.value }))} placeholder="Approved precautions" className="min-h-16 w-full rounded-lg border px-3 py-2 text-sm" />
        <div className="grid gap-3 md:grid-cols-2">
          <input value={form.seoTitle} onChange={(e) => setForm((current) => ({ ...current, seoTitle: e.target.value }))} placeholder="SEO title" className="rounded-lg border px-3 py-2 text-sm" />
          <input value={form.metaDescription} onChange={(e) => setForm((current) => ({ ...current, metaDescription: e.target.value }))} placeholder="Meta description" className="rounded-lg border px-3 py-2 text-sm" />
        </div>
        <div className="grid max-h-32 gap-2 overflow-y-auto sm:grid-cols-3">
          {masters.filter((item) => ["SKIN_TYPE", "HAIR_TYPE", "SKIN_CONCERN", "HAIR_CONCERN", "BODY_CONCERN"].includes(item.groupKey)).map((item) => (
            <label key={item.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.masterValueIds.includes(item.id)} onChange={() => setForm((current) => ({
                ...current,
                masterValueIds: current.masterValueIds.includes(item.id) ? current.masterValueIds.filter((id) => id !== item.id) : [...current.masterValueIds, item.id],
              }))} />
              {item.label}
            </label>
          ))}
        </div>
        <div className="grid max-h-32 gap-2 overflow-y-auto sm:grid-cols-3">
          {products.map((product) => (
            <label key={product.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.productIds.includes(product.id)} onChange={() => setForm((current) => ({
                ...current,
                productIds: current.productIds.includes(product.id) ? current.productIds.filter((id) => id !== product.id) : [...current.productIds, product.id],
              }))} />
              {product.name}
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((current) => ({ ...current, isPublished: e.target.checked }))} /> Published</label>
        <button disabled={saving} className="rounded-full bg-primary-strong px-5 py-2.5 text-xs font-semibold uppercase text-white disabled:opacity-50">{saving ? "Saving…" : editingId ? "Update ingredient" : "Add ingredient"}</button>
      </form>
      <ConsoleTable headers={["Name", "Slug", "Status", "Actions"]}>
        {rows.map((row) => (
          <tr key={row.id}>
            <ConsoleTd>{row.name}</ConsoleTd>
            <ConsoleTd><code className="text-[11px]">{row.slug}</code></ConsoleTd>
            <ConsoleTd>{row.isPublished ? "Published" : "Draft"}</ConsoleTd>
            <ConsoleTd className="flex gap-2">
              <button type="button" className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase" onClick={() => {
                setEditingId(row.id);
                setForm({
                  name: row.name,
                  slug: row.slug,
                  alternativeNames: row.alternativeNames.join(", "),
                  image: row.image ?? "",
                  description: row.description ?? "",
                  benefits: row.benefits ?? "",
                  precautions: row.precautions ?? "",
                  seoTitle: row.seoTitle ?? "",
                  metaDescription: row.metaDescription ?? "",
                  displayOrder: String(row.displayOrder ?? 0),
                  isPublished: row.isPublished,
                  masterValueIds: row.masterValueIds ?? [],
                  productIds: row.productIds ?? [],
                });
              }}>Edit</button>
              <button type="button" className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase" onClick={() => authedFetch(`/api/v1/ingredients/${row.id}`, { method: "PATCH", body: JSON.stringify({ isPublished: !row.isPublished }) }).then(load).catch((e: Error) => setError(e.message))}>
                {row.isPublished ? "Unpublish" : "Publish"}
              </button>
            </ConsoleTd>
          </tr>
        ))}
      </ConsoleTable>
    </section>
  );
}
