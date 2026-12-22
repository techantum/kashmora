"use client";

import { useCallback, useEffect, useState } from "react";
import { authedFetch, authedPost } from "@/lib/dashboard-fetch";
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable";

type Attr = { id: string; name: string; slug: string };

export default function AdminAttributesPage() {
  const [rows, setRows] = useState<Attr[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    authedFetch<Attr[]>("/api/v1/attributes")
      .then(setRows)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;
    setSaving(true);
    setError("");
    try {
      await authedPost("/api/v1/attributes", { name: name.trim(), slug: slug.trim() });
      setName("");
      setSlug("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div>
        <h1 className="font-melon text-2xl font-bold text-foreground">Attributes</h1>
        <p className="text-sm text-muted-foreground">Reusable attribute definitions (size, spice level, …).</p>
      </div>

      <form
        onSubmit={create}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm"
      >
        <label className="text-xs font-semibold uppercase text-muted-foreground">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block rounded-lg border border-border px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs font-semibold uppercase text-muted-foreground">
          Slug
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="mt-1 block rounded-lg border border-border px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-primary-strong px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-50"
        >
          {saving ? "Saving…" : "Add attribute"}
        </button>
      </form>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading && (
        <ConsoleTable headers={["Name", "Slug"]}>
          {rows.length === 0 ? (
            <tr>
              <ConsoleTd className="py-8 text-center text-muted-foreground" colSpan={2}>
                No attributes yet.
              </ConsoleTd>
            </tr>
          ) : (
            rows.map((b) => (
              <tr key={b.id} className="hover:bg-blush/80">
                <ConsoleTd className="font-medium">{b.name}</ConsoleTd>
                <ConsoleTd className="font-mono text-xs">{b.slug}</ConsoleTd>
              </tr>
            ))
          )}
        </ConsoleTable>
      )}
    </section>
  );
}
