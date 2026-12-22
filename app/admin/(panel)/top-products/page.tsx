"use client";

import { useCallback, useEffect, useState } from "react";
import { authedFetch } from "@/lib/dashboard-fetch";
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable";

type Row = {
  productId: string;
  name: string;
  slug: string;
  units: number;
  revenue: string | number;
};

export default function AdminTopProductsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    authedFetch<Row[]>("/api/v1/reports/top-products?limit=30")
      .then(setRows)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-melon text-2xl font-bold text-foreground">Top products</h1>
          <p className="text-sm text-muted-foreground">By line revenue across all fulfilled order lines.</p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-foreground hover:bg-blush"
        >
          Refresh
        </button>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading && (
        <ConsoleTable headers={["Product", "Units", "Revenue"]}>
          {rows.length === 0 ? (
            <tr>
              <ConsoleTd className="py-8 text-center text-muted-foreground" colSpan={3}>
                No order line data yet.
              </ConsoleTd>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.productId} className="hover:bg-blush/80">
                <ConsoleTd>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-[11px] text-muted-foreground">{r.slug}</div>
                </ConsoleTd>
                <ConsoleTd>{r.units}</ConsoleTd>
                <ConsoleTd className="font-semibold">Rs.{Number(r.revenue).toFixed(2)}</ConsoleTd>
              </tr>
            ))
          )}
        </ConsoleTable>
      )}
    </section>
  );
}
