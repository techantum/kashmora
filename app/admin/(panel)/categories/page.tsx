"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ImageUploader from "@/components/admin/cms/ImageUploader";
import { normalizeMediaUrl } from "@/lib/storefront-products";

type Cat = {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  description?: string | null;
  image?: string | null;
  banner?: string | null;
  icon?: string | null;
  displayOrder?: number;
  showInMenu?: boolean;
  showOnHomepage?: boolean;
  isActive: boolean;
  seoTitle?: string | null;
  metaDescription?: string | null;
  attributeIds?: string[];
  productCount?: number;
  childCount?: number;
  parent?: { id: string; name: string } | null;
};

type Attr = { id: string; name: string; code?: string };

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const emptyForm = {
  name: "",
  slug: "",
  parentId: "",
  description: "",
  image: "",
  banner: "",
  icon: "",
  displayOrder: "0",
  showInMenu: true,
  showOnHomepage: true,
  isActive: false,
  seoTitle: "",
  metaDescription: "",
  attributeIds: [] as string[],
};

export default function AdminCategoriesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Cat[]>([]);
  const [attributes, setAttributes] = useState<Attr[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([
      fetch("/api/v1/categories").then((r) => r.json()),
      fetch("/api/v1/attributes").then((r) => r.json()),
    ])
      .then(([catRes, attrRes]: Array<{ success?: boolean; data?: unknown; message?: string }>) => {
        const categories = catRes.data as Cat[] | undefined;
        if (!catRes.success || !categories) throw new Error(catRes.message ?? "Failed");
        setRows(categories);
        setAttributes(((attrRes.data as Attr[]) ?? []).filter((item) => item.id && item.name));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const parentOptions = useMemo(
    () => rows.filter((row) => row.id !== editCategoryId),
    [rows, editCategoryId],
  );

  const resetDialog = () => {
    setForm(emptyForm);
    setEditCategoryId(null);
    setIsEditing(false);
  };

  const openAddDialog = () => {
    resetDialog();
    setDialogOpen(true);
  };

  const openEditDialog = (category: Cat) => {
    setForm({
      name: category.name,
      slug: category.slug,
      parentId: category.parentId ?? "",
      description: category.description ?? "",
      image: normalizeMediaUrl(category.image) || category.image || "",
      banner: normalizeMediaUrl(category.banner) || category.banner || "",
      icon: normalizeMediaUrl(category.icon) || category.icon || "",
      displayOrder: String(category.displayOrder ?? 0),
      showInMenu: category.showInMenu !== false,
      showOnHomepage: category.showOnHomepage !== false,
      isActive: category.isActive,
      seoTitle: category.seoTitle ?? "",
      metaDescription: category.metaDescription ?? "",
      attributeIds: category.attributeIds ?? [],
    });
    setEditCategoryId(category.id);
    setIsEditing(true);
    setDialogOpen(true);
  };

  const getAuthHeaders = (): HeadersInit => {
    const token = window.localStorage.getItem("storefront_access_token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = form.name.trim();
    const finalSlug = slugify(form.slug || finalName);
    if (!finalName || !finalSlug) return;

    setSaving(true);
    setError("");

    try {
      const role = window.localStorage.getItem("storefront_user_role");
      if (role !== "admin" && role !== "super_admin") {
        setError("Please login with an admin account to manage categories.");
        router.push("/admin/login");
        return;
      }

      const url = isEditing && editCategoryId ? `/api/v1/categories/${editCategoryId}` : "/api/v1/categories";
      const method = isEditing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          name: finalName,
          slug: finalSlug,
          parentId: form.parentId || null,
          description: form.description || null,
          image: form.image,
          banner: form.banner,
          icon: form.icon,
          displayOrder: Number(form.displayOrder || 0),
          showInMenu: form.showInMenu,
          showOnHomepage: form.showOnHomepage,
          isActive: form.isActive,
          seoTitle: form.seoTitle || null,
          metaDescription: form.metaDescription || null,
          attributeIds: form.attributeIds,
        }),
      });

      const json = (await res.json()) as { success?: boolean; message?: string };
      if (res.status === 401 || res.status === 403) {
        setError("Admin session expired or insufficient permission. Please login again.");
        router.push("/admin/login");
        return;
      }
      if (!res.ok || json.success === false) {
        throw new Error(json.message ?? "Could not save category");
      }

      resetDialog();
      setDialogOpen(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save category");
    } finally {
      setSaving(false);
    }
  };

  const toggleCategoryActive = async (category: Cat) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/categories/${category.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || json.success === false) {
        throw new Error(json.message ?? "Could not update category status");
      }
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update category status");
    }
  };

  const removeCategory = async (category: Cat) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/categories/${category.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ reassignParentId: category.parentId ?? null }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || json.success === false) {
        throw new Error(json.message ?? "Could not delete category");
      }
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete category");
    }
  };

  const toggleAttribute = (id: string) => {
    setForm((current) => ({
      ...current,
      attributeIds: current.attributeIds.includes(id)
        ? current.attributeIds.filter((item) => item !== id)
        : [...current.attributeIds, id],
    }));
  };

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-melon text-2xl font-bold text-foreground">Categories</h1>
          <p className="text-sm text-muted-foreground">
            Hierarchical beauty categories. New empty categories stay inactive until you publish them.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => load()} className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-foreground hover:bg-blush">
            Refresh
          </button>
          <button type="button" onClick={openAddDialog} className="rounded-full bg-primary-strong px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-secondary">
            Add Category
          </button>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => setDialogOpen(open)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Category" : "Add Category"}</DialogTitle>
            <DialogDescription>
              Configure hierarchy, merchandising, SEO and the attributes that apply to this category.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitCategory} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold uppercase text-foreground">
                Category name
                <input value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value, slug: current.slug || slugify(e.target.value) }))} className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal" />
              </label>
              <label className="text-sm font-semibold uppercase text-foreground">
                Slug
                <input value={form.slug} onChange={(e) => setForm((current) => ({ ...current, slug: e.target.value }))} className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal" />
              </label>
            </div>

            <label className="block text-sm font-semibold uppercase text-foreground">
              Parent category
              <select value={form.parentId} onChange={(e) => setForm((current) => ({ ...current, parentId: e.target.value }))} className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal">
                <option value="">None (top level)</option>
                {parentOptions.map((category) => (
                  <option key={category.id} value={category.id}>{category.parent?.name ? `${category.parent.name} / ${category.name}` : category.name}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold uppercase text-foreground">
              Description
              <textarea value={form.description} onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))} className="mt-1 min-h-20 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal" />
            </label>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-2">
                <label className="text-sm font-semibold uppercase text-foreground">Icon</label>
                <ImageUploader folder="categories/icons" value={form.icon} onChange={(icon) => setForm((current) => ({ ...current, icon }))} className="w-full" />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-semibold uppercase text-foreground">Image</label>
                <ImageUploader folder="categories/photos" value={form.image} onChange={(image) => setForm((current) => ({ ...current, image }))} className="w-full" />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-semibold uppercase text-foreground">Banner</label>
                <ImageUploader folder="categories/banners" value={form.banner} onChange={(banner) => setForm((current) => ({ ...current, banner }))} className="w-full" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold uppercase text-foreground">
                Display order
                <input type="number" value={form.displayOrder} onChange={(e) => setForm((current) => ({ ...current, displayOrder: e.target.value }))} className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal" />
              </label>
              <label className="text-sm font-semibold uppercase text-foreground">
                SEO title
                <input value={form.seoTitle} onChange={(e) => setForm((current) => ({ ...current, seoTitle: e.target.value }))} className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal" />
              </label>
            </div>

            <label className="block text-sm font-semibold uppercase text-foreground">
              Meta description
              <textarea value={form.metaDescription} onChange={(e) => setForm((current) => ({ ...current, metaDescription: e.target.value }))} className="mt-1 min-h-16 w-full rounded-lg border border-border px-3 py-2 text-sm font-normal" />
            </label>

            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.showInMenu} onChange={(e) => setForm((current) => ({ ...current, showInMenu: e.target.checked }))} /> Menu visibility</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.showOnHomepage} onChange={(e) => setForm((current) => ({ ...current, showOnHomepage: e.target.checked }))} /> Homepage visibility</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((current) => ({ ...current, isActive: e.target.checked }))} /> Active</label>
            </div>

            <div>
              <p className="text-sm font-semibold uppercase text-foreground">Associated product attributes</p>
              <div className="mt-2 grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
                {attributes.map((attribute) => (
                  <label key={attribute.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.attributeIds.includes(attribute.id)} onChange={() => toggleAttribute(attribute.id)} />
                    {attribute.name}
                  </label>
                ))}
              </div>
            </div>

            <DialogFooter>
              <button type="button" onClick={() => { resetDialog(); setDialogOpen(false); }} className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-foreground hover:bg-blush">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-full bg-primary-strong px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-50">
                {saving ? (isEditing ? "Updating..." : "Creating...") : isEditing ? "Update" : "Create"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading && (
        <ConsoleTable headers={["Name", "Parent", "Slug", "Products", "Visibility", "Status", "Actions"]}>
          {rows.length === 0 ? (
            <tr>
              <ConsoleTd colSpan={7} className="py-8 text-center text-muted-foreground">No categories yet.</ConsoleTd>
            </tr>
          ) : (
            rows.map((category) => (
              <tr key={category.id} className="hover:bg-blush/80">
                <ConsoleTd className="font-medium">
                  {category.parentId ? "— " : ""}{category.name}
                </ConsoleTd>
                <ConsoleTd className="text-muted-foreground">{category.parent?.name ?? "Top level"}</ConsoleTd>
                <ConsoleTd><code className="text-[11px]">{category.slug}</code></ConsoleTd>
                <ConsoleTd className="text-muted-foreground">{category.productCount ?? 0}</ConsoleTd>
                <ConsoleTd className="text-muted-foreground">
                  {[category.showInMenu !== false ? "Menu" : null, category.showOnHomepage !== false ? "Home" : null].filter(Boolean).join(", ") || "Hidden"}
                </ConsoleTd>
                <ConsoleTd className="text-muted-foreground">{category.isActive ? "Active" : "Inactive"}</ConsoleTd>
                <ConsoleTd className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openEditDialog(category)} className="rounded-full border border-border bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground hover:bg-blush">Edit</button>
                  <button type="button" onClick={() => toggleCategoryActive(category)} className="rounded-full border border-border bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground hover:bg-blush">
                    {category.isActive ? "Deactivate" : "Activate"}
                  </button>
                  <button type="button" onClick={() => removeCategory(category)} className="rounded-full border border-red-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-red-700 hover:bg-red-50">Delete</button>
                </ConsoleTd>
              </tr>
            ))
          )}
        </ConsoleTable>
      )}
    </section>
  );
}
