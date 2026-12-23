"use client";

import { useCallback, useEffect, useState } from "react";
import { authedFetch } from "@/lib/dashboard-fetch";
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable";

const FIELD_TYPES = [
  "text", "number", "decimal", "dropdown", "multi_select", "checkbox", "radio",
  "colour_picker", "date", "rich_text", "image", "boolean", "measurement", "master_ref",
];

type Attr = {
  id: string;
  name: string;
  slug: string;
  code: string;
  groupName?: string | null;
  fieldType: string;
  masterGroupKey?: string | null;
  isRequired: boolean;
  isMultiple: boolean;
  isFilterable: boolean;
  isActive: boolean;
  categoryIds?: string[];
};

type Cat = { id: string; name: string; parent?: { name: string } | null };
type Group = { key: string; name: string };

const emptyForm = {
  name: "",
  code: "",
  groupName: "",
  fieldType: "text",
  masterGroupKey: "",
  measurementUnit: "",
  isRequired: false,
  isMultiple: false,
  isSearchable: false,
  isFilterable: true,
  isSortable: false,
  showOnCard: false,
  showOnDetails: true,
  isVariantEligible: false,
  displayOrder: "0",
  isActive: true,
  defaultValue: "",
  options: "",
  categoryIds: [] as string[],
};

export default function AdminAttributesPage() {
  const [rows, setRows] = useState<Attr[]>([]);
  const [categories, setCategories] = useState<Cat[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([
      authedFetch<Attr[]>("/api/v1/attributes"),
      fetch("/api/v1/categories").then((r) => r.json()),
      fetch("/api/v1/master/groups?activeOnly=false").then((r) => r.json()),
    ])
      .then(([attrs, catRes, groupRes]) => {
        setRows(attrs);
        setCategories(((catRes.data as Cat[]) ?? []).filter((item) => item.id));
        setGroups(((groupRes.data as Group[]) ?? []).filter((item) => item.key));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) return;
    setSaving(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      code: form.code.trim(),
      groupName: form.groupName || null,
      fieldType: form.fieldType,
      masterGroupKey: form.masterGroupKey || null,
      measurementUnit: form.measurementUnit || null,
      isRequired: form.isRequired,
      isMultiple: form.isMultiple,
      isSearchable: form.isSearchable,
      isFilterable: form.isFilterable,
      isSortable: form.isSortable,
      showOnCard: form.showOnCard,
      showOnDetails: form.showOnDetails,
      isVariantEligible: form.isVariantEligible,
      displayOrder: Number(form.displayOrder || 0),
      isActive: form.isActive,
      defaultValue: form.defaultValue || null,
      options: form.options.split(",").map((item) => item.trim()).filter(Boolean),
      categoryIds: form.categoryIds,
    };
    try {
      if (editingId) {
        await authedFetch(`/api/v1/attributes/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await authedFetch("/api/v1/attributes", { method: "POST", body: JSON.stringify(payload) });
      }
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const edit = (row: Attr) => {
    setEditingId(row.id);
    setForm({
      ...emptyForm,
      name: row.name,
      code: row.code,
      groupName: row.groupName ?? "",
      fieldType: row.fieldType,
      masterGroupKey: row.masterGroupKey ?? "",
      isRequired: row.isRequired,
      isMultiple: row.isMultiple,
      isFilterable: row.isFilterable,
      isActive: row.isActive,
      categoryIds: row.categoryIds ?? [],
    });
  };

  const toggleActive = async (row: Attr) => {
    try {
      await authedFetch(`/api/v1/attributes/${row.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !row.isActive }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const remove = async (row: Attr) => {
    try {
      await authedFetch(`/api/v1/attributes/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div>
        <h1 className="font-melon text-2xl font-bold text-foreground">Attributes</h1>
        <p className="text-sm text-muted-foreground">Reusable dynamic fields. Child categories inherit parent attributes.</p>
      </div>

      <form onSubmit={save} className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <input value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} placeholder="Attribute name" className="rounded-lg border border-border px-3 py-2 text-sm" />
          <input value={form.code} onChange={(e) => setForm((current) => ({ ...current, code: e.target.value }))} placeholder="Unique code" className="rounded-lg border border-border px-3 py-2 text-sm" />
          <input value={form.groupName} onChange={(e) => setForm((current) => ({ ...current, groupName: e.target.value }))} placeholder="Attribute group" className="rounded-lg border border-border px-3 py-2 text-sm" />
          <select value={form.fieldType} onChange={(e) => setForm((current) => ({ ...current, fieldType: e.target.value }))} className="rounded-lg border border-border px-3 py-2 text-sm">
            {FIELD_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
          <select value={form.masterGroupKey} onChange={(e) => setForm((current) => ({ ...current, masterGroupKey: e.target.value }))} className="rounded-lg border border-border px-3 py-2 text-sm">
            <option value="">Master group (if needed)</option>
            {groups.map((group) => <option key={group.key} value={group.key}>{group.name}</option>)}
          </select>
          <input value={form.measurementUnit} onChange={(e) => setForm((current) => ({ ...current, measurementUnit: e.target.value }))} placeholder="Measurement unit" className="rounded-lg border border-border px-3 py-2 text-sm" />
          <input value={form.defaultValue} onChange={(e) => setForm((current) => ({ ...current, defaultValue: e.target.value }))} placeholder="Default value" className="rounded-lg border border-border px-3 py-2 text-sm" />
          <input value={form.options} onChange={(e) => setForm((current) => ({ ...current, options: e.target.value }))} placeholder="Dropdown options, comma separated" className="rounded-lg border border-border px-3 py-2 text-sm" />
          <input value={form.displayOrder} onChange={(e) => setForm((current) => ({ ...current, displayOrder: e.target.value }))} placeholder="Display order" className="rounded-lg border border-border px-3 py-2 text-sm" />
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {[
            ["isRequired", "Mandatory"],
            ["isMultiple", "Multiple"],
            ["isSearchable", "Searchable"],
            ["isFilterable", "Filterable"],
            ["isSortable", "Sortable"],
            ["showOnCard", "Product card"],
            ["showOnDetails", "Product details"],
            ["isVariantEligible", "Variant"],
            ["isActive", "Active"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(form[key as keyof typeof form])} onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.checked }))} />
              {label}
            </label>
          ))}
        </div>
        <div className="grid max-h-36 gap-2 overflow-y-auto sm:grid-cols-3">
          {categories.map((category) => (
            <label key={category.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.categoryIds.includes(category.id)}
                onChange={() => setForm((current) => ({
                  ...current,
                  categoryIds: current.categoryIds.includes(category.id)
                    ? current.categoryIds.filter((id) => id !== category.id)
                    : [...current.categoryIds, category.id],
                }))}
              />
              {category.parent?.name ? `${category.parent.name} / ${category.name}` : category.name}
            </label>
          ))}
        </div>
        <button type="submit" disabled={saving} className="rounded-full bg-primary-strong px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-50">
          {saving ? "Saving…" : editingId ? "Update attribute" : "Add attribute"}
        </button>
      </form>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <ConsoleTable headers={["Name", "Code", "Type", "Group", "Status", "Actions"]}>
          {rows.map((row) => (
            <tr key={row.id}>
              <ConsoleTd className="font-medium">{row.name}</ConsoleTd>
              <ConsoleTd><code className="text-[11px]">{row.code}</code></ConsoleTd>
              <ConsoleTd>{row.fieldType}</ConsoleTd>
              <ConsoleTd>{row.groupName || "—"}</ConsoleTd>
              <ConsoleTd>{row.isActive ? "Active" : "Inactive"}</ConsoleTd>
              <ConsoleTd className="flex flex-wrap gap-2">
                <button type="button" onClick={() => edit(row)} className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase">Edit</button>
                <button type="button" onClick={() => toggleActive(row)} className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase">{row.isActive ? "Deactivate" : "Activate"}</button>
                <button type="button" onClick={() => remove(row)} className="rounded-full border border-red-200 px-3 py-1 text-[11px] font-semibold uppercase text-red-700">Delete</button>
              </ConsoleTd>
            </tr>
          ))}
        </ConsoleTable>
      )}
    </section>
  );
}
