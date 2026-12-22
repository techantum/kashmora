"use client";

import { useCallback, useEffect, useState } from "react";
import { useRefreshBrand } from "@/components/providers/brand-provider";
import { BRAND_NAME_MAX_LENGTH, DEFAULT_BRAND_NAME, resolveBrandName } from "@/lib/brand";
import { toast } from "@/lib/toast";
import { authedFetch, authedPost } from "@/lib/dashboard-fetch";
import { uploadAdminImage } from "@/lib/admin-upload";
import { ConsoleTable, ConsoleTd } from "@/components/dashboard/ConsoleTable";
import LocationCreatorForm from "../../../../components/ui/LocationCreatorForm";
import { useLocations } from "../../../../hooks/useLocations";
import MasterDataCreatorForm from "../../../../components/ui/MasterDataCreatorForm";
import { Trash2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import BrandAppearanceSettings from "@/components/admin/BrandAppearanceSettings";
import { normalizeMediaUrl } from "@/lib/storefront-products";

type SettingRow = {
  id: string;
  group: string;
  key: string;
  valueJson: unknown;
};

type StorefrontSeoForm = {
  storeName: string;
  tagline: string;
  defaultMetaTitle: string;
  defaultMetaDescription: string;
  canonicalBaseUrl: string;
  defaultOgImageUrl: string;
  twitterSite: string;
};

const emptySeoForm = (): StorefrontSeoForm => ({
  storeName: "",
  tagline: "",
  defaultMetaTitle: "",
  defaultMetaDescription: "",
  canonicalBaseUrl: "",
  defaultOgImageUrl: "",
  twitterSite: "",
});

export default function AdminSettingsPage() {
  const refreshBrand = useRefreshBrand();
  const [rows, setRows] = useState<SettingRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"generic" | "locations" | "master_data" | "seo" | "tax" | "cart" | "appearance">("seo");
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    setRole(window.localStorage.getItem("storefront_user_role"));
  }, []);
  const [seoForm, setSeoForm] = useState<StorefrontSeoForm>(emptySeoForm);
  const [seoLoading, setSeoLoading] = useState(true);
  const [seoReady, setSeoReady] = useState(false);
  const [seoSaving, setSeoSaving] = useState(false);
  const [seoError, setSeoError] = useState("");
  const [ogImageUploading, setOgImageUploading] = useState(false);
  const [taxValue, setTaxValue] = useState<number | string>("");
  const [taxLoading, setTaxLoading] = useState(false);
  const [taxSaving, setTaxSaving] = useState(false);
  const [taxError, setTaxError] = useState("");

  const [cartMinOrderValue, setCartMinOrderValue] = useState<number | string>("");
  const [cartLoading, setCartLoading] = useState(false);
  const [cartSaving, setCartSaving] = useState(false);
  const [cartError, setCartError] = useState("");

  const { data: warehouses, refetch: refetchWarehouses, loading: loadingWarehouses } = useLocations("warehouse", undefined);
  const { data: states, refetch: refetchStates, loading: loadingStates } = useLocations("state", undefined);
  const { data: cities, refetch: refetchCities, loading: loadingCities } = useLocations("city", undefined);


  const load = useCallback(() => {
    setLoading(true);
    setError("");
    authedFetch<SettingRow[]>("/api/v1/settings")
      .then(setRows)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (activeTab !== "seo") return;
    let cancelled = false;
    setSeoReady(false);
    setSeoLoading(true);
    setSeoError("");
    authedFetch<SettingRow[]>("/api/v1/settings?group=seo")
      .then((list) => {
        if (cancelled) return;
        const row = list.find((r) => r.key === "storefront");
        const raw = row?.valueJson;
        const o =
          raw != null && typeof raw === "object" && !Array.isArray(raw)
            ? (raw as Record<string, unknown>)
            : {};
        const s = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : "");
        setSeoForm({
          storeName: resolveBrandName(s("storeName")),
          tagline: s("tagline"),
          defaultMetaTitle: s("defaultMetaTitle"),
          defaultMetaDescription: s("defaultMetaDescription"),
          canonicalBaseUrl: s("canonicalBaseUrl"),
          defaultOgImageUrl: s("defaultOgImageUrl"),
          twitterSite: s("twitterSite"),
        });
        setSeoReady(true);
      })
      .catch((e: Error) => {
        if (!cancelled) setSeoError(e.message);
      })
      .finally(() => {
        if (!cancelled) setSeoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "tax") return;
    let cancelled = false;
    setTaxLoading(true);
    setTaxError("");
    authedFetch<SettingRow[]>("/api/v1/settings?group=TAX")
      .then((list) => {
        if (cancelled) return;
        const row = list.find((r) => r.key === "percentage");
        if (row && row.valueJson != null) {
          setTaxValue(String(row.valueJson));
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setTaxError(e.message);
      })
      .finally(() => {
        if (!cancelled) setTaxLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const saveTaxSettings = async () => {
    const val = Number(taxValue);
    if (taxValue === "" || isNaN(val) || val < 0 || val > 100) {
      setTaxError("Tax percentage must be between 0 and 100");
      return;
    }
    setTaxSaving(true);
    setTaxError("");
    try {
      await authedPost("/api/v1/settings", {
        group: "TAX",
        key: "percentage",
        valueJson: val,
      });
    } catch (e: unknown) {
      setTaxError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setTaxSaving(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "cart") return;
    let cancelled = false;
    setCartLoading(true);
    setCartError("");
    authedFetch<SettingRow[]>("/api/v1/settings?group=CART")
      .then((list) => {
        if (cancelled) return;
        const row = list.find((r) => r.key === "min_order_value");
        if (row && row.valueJson != null) {
          setCartMinOrderValue(String(row.valueJson));
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setCartError(e.message);
      })
      .finally(() => {
        if (!cancelled) setCartLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const saveCartSettings = async () => {
    const val = Number(cartMinOrderValue);
    if (cartMinOrderValue === "" || isNaN(val) || val < 0) {
      setCartError("Minimum cart value must be a valid number greater than or equal to 0");
      return;
    }
    setCartSaving(true);
    setCartError("");
    try {
      await authedPost("/api/v1/settings", {
        group: "CART",
        key: "min_order_value",
        valueJson: val,
      });
    } catch (e: unknown) {
      setCartError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setCartSaving(false);
    }
  };

  const saveStorefrontSeo = async () => {
    const storeName = seoForm.storeName.trim();
    if (!storeName || storeName !== resolveBrandName(storeName)) {
      setSeoError(`Enter a brand name of 1–${BRAND_NAME_MAX_LENGTH} characters.`);
      return;
    }
    setSeoSaving(true);
    setSeoError("");
    const trim = (x: string) => {
      const t = x.trim();
      return t.length ? t : null;
    };
    try {
      await authedPost("/api/v1/settings", {
        group: "seo",
        key: "storefront",
        valueJson: {
          storeName,
          tagline: trim(seoForm.tagline),
          defaultMetaTitle: trim(seoForm.defaultMetaTitle),
          defaultMetaDescription: trim(seoForm.defaultMetaDescription),
          canonicalBaseUrl: trim(seoForm.canonicalBaseUrl),
          defaultOgImageUrl: trim(seoForm.defaultOgImageUrl),
          twitterSite: trim(seoForm.twitterSite),
        },
      });
      setSeoForm((prev) => ({ ...prev, storeName }));
      refreshBrand();
      toast.success("Brand and SEO settings saved");
    } catch (e: unknown) {
      setSeoError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSeoSaving(false);
    }
  };

  const preview = (v: unknown) => {
    try {
      return JSON.stringify(v).slice(0, 120) + (JSON.stringify(v).length > 120 ? "…" : "");
    } catch {
      return "—";
    }
  };

  const handleLocationChange = () => {
    refetchWarehouses();
    refetchStates();
    refetchCities();
  };

  const handleDeleteLocation = async (type: 'warehouse' | 'state' | 'city', identifier: { id?: string, key?: string }) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}? This might also delete associated cities.`)) return;

    try {
      await authedFetch('/api/admin/locations', {
        method: 'DELETE',
        body: JSON.stringify({ type, ...identifier })
      });
      handleLocationChange(); // refetch all
    } catch (err: any) {
      alert(`Error deleting ${type}: ${err.message}`);
    }
  };
  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-melon text-2xl font-bold text-foreground">Settings</h1>
          {/* <p className="text-sm text-muted-foreground">Key–value store for shop config and location masters.</p> */}
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-foreground hover:bg-blush"
        >
          Refresh
        </button>
      </div>

      <div className="flex gap-4 border-b border-border">
        <button
          className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'generic' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('generic')}
        >
          Generic Settings
        </button>
        <button
          className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'locations' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('locations')}
        >
          Location Management
        </button>
        <button
          className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'seo' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('seo')}
        >
          Brand & SEO
        </button>
        {role === "super_admin" && (
          <button
            className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'appearance' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
            onClick={() => setActiveTab('appearance')}
          >
            Appearance
          </button>
        )}
        <button
          className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'tax' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('tax')}
        >
          Tax Settings
        </button>
        <button
          className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'cart' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('cart')}
        >
          Cart Settings
        </button>
        {/* <button
          className={`pb-2 text-sm font-semibold cursor-pointer transition-colors ${activeTab === 'master_data' ? 'border-b-2 border-primary-strong text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('master_data')}
        >
          Dropdowns 
        </button> */}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading && activeTab === 'generic' && (
        <div className="py-16 text-center rounded-2xl border border-border bg-white shadow-sm">
          <h2 className="font-melon text-xl font-bold text-foreground">Coming Soon</h2>
          <p className="mt-2 text-sm text-muted-foreground">Generic settings configuration will be available in a future update.</p>
        </div>
      )}

      {!loading && activeTab === "seo" && (
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-melon text-xl font-bold text-foreground">Brand & SEO</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Save once to update the storefront, admin, checkout, invoices and messages.
                Use <code>{"{{store_name}}"}</code> in custom SEO titles, descriptions, marquee text and footer copyright.
                Super admin can manage colors, fonts and logos in the Appearance tab.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => void saveStorefrontSeo()}
              disabled={seoSaving || seoLoading || !seoReady || ogImageUploading}
              className="gap-2 rounded-full bg-primary-strong hover:bg-secondary"
            >
              {seoSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {seoSaving ? "Saving…" : "Save"}
            </Button>
          </div>
          {seoError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{seoError}</p> : null}
          {seoLoading ? (
            <p className="text-sm text-muted-foreground">Loading SEO settings…</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="seo-store-name">Brand name</Label>
                <Input
                  id="seo-store-name"
                  maxLength={BRAND_NAME_MAX_LENGTH}
                  disabled={seoSaving}
                  required
                  value={seoForm.storeName}
                  onChange={(e) => setSeoForm((p) => ({ ...p, storeName: e.target.value }))}
                  placeholder={DEFAULT_BRAND_NAME}
                  className="border-border"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seo-tagline">Tagline</Label>
                <Input
                  id="seo-tagline"
                  value={seoForm.tagline}
                  onChange={(e) => setSeoForm((p) => ({ ...p, tagline: e.target.value }))}
                  placeholder="Your store tagline"
                  className="border-border"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="seo-default-title">Default meta title</Label>
                <Input
                  id="seo-default-title"
                  value={seoForm.defaultMetaTitle}
                  onChange={(e) => setSeoForm((p) => ({ ...p, defaultMetaTitle: e.target.value }))}
                  placeholder="Leave empty to use “Brand name — Tagline”"
                  className="border-border"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="seo-default-desc">Default meta description</Label>
                <Textarea
                  id="seo-default-desc"
                  value={seoForm.defaultMetaDescription}
                  onChange={(e) => setSeoForm((p) => ({ ...p, defaultMetaDescription: e.target.value }))}
                  placeholder="Store-wide default for search snippets when a page does not define its own description."
                  rows={4}
                  className="border-border"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="seo-canonical">Canonical site URL</Label>
                <Input
                  id="seo-canonical"
                  value={seoForm.canonicalBaseUrl}
                  onChange={(e) => setSeoForm((p) => ({ ...p, canonicalBaseUrl: e.target.value }))}
                  placeholder="https://your-store.example.com"
                  className="border-border"
                />
                <p className="text-xs text-muted-foreground">Used as metadataBase for absolute URLs in metadata.</p>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="seo-og">Default Open Graph image</Label>
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-blush/40 p-3">
                  {seoForm.defaultOgImageUrl ? (
                    <img
                      src={normalizeMediaUrl(seoForm.defaultOgImageUrl) || seoForm.defaultOgImageUrl}
                      alt=""
                      className="h-20 max-w-[200px] rounded-md border border-border object-contain bg-white"
                    />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id="seo-og"
                      type="file"
                      accept="image/*"
                      disabled={ogImageUploading}
                      className="max-w-xs cursor-pointer border-border text-sm file:cursor-pointer"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f || !f.type.startsWith("image/")) return;
                        setOgImageUploading(true);
                        void uploadAdminImage(f, "site/seo")
                          .then((url) => {
                            if (url) setSeoForm((p) => ({ ...p, defaultOgImageUrl: url }));
                          })
                          .catch(() => setSeoError("OG image upload failed"))
                          .finally(() => setOgImageUploading(false));
                      }}
                    />
                    {ogImageUploading ? <Loader2 className="h-4 w-4 animate-spin text-primary-strong" /> : null}
                    {seoForm.defaultOgImageUrl ? (
                      <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setSeoForm((p) => ({ ...p, defaultOgImageUrl: "" }))}>
                        Clear image
                      </Button>
                    ) : null}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Upload an image file; no manual URL entry.</p>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="seo-twitter">Twitter / X handle (optional)</Label>
                <Input
                  id="seo-twitter"
                  value={seoForm.twitterSite}
                  onChange={(e) => setSeoForm((p) => ({ ...p, twitterSite: e.target.value }))}
                  placeholder="@yourbrand"
                  className="border-border"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "appearance" && role === "super_admin" && <BrandAppearanceSettings />}

      {!loading && activeTab === 'locations' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <LocationCreatorForm type="warehouse" onSuccess={handleLocationChange} />
            <LocationCreatorForm type="state" onSuccess={handleLocationChange} />
            <LocationCreatorForm type="city" onSuccess={handleLocationChange} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
            {/* Warehouses List */}
            <div>
              <h3 className="font-semibold text-foreground mb-2">Warehouses</h3>
              <div className="bg-white p-2 rounded-xl border border-border shadow-sm space-y-1 max-h-96 overflow-y-auto">
                {loadingWarehouses ? <p className="p-2 text-sm text-gray-500">Loading...</p> : warehouses?.map(w => (
                  <div key={w.value} className="flex justify-between items-center p-2 hover:bg-gray-50 rounded-lg">
                    <span className="text-sm">{w.label}</span>
                    <button onClick={() => handleDeleteLocation('warehouse', { id: w.value })} className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-100">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* States List */}
            <div>
              <h3 className="font-semibold text-foreground mb-2">States</h3>
              <div className="bg-white p-2 rounded-xl border border-border shadow-sm space-y-1 max-h-96 overflow-y-auto">
                {loadingStates ? <p className="p-2 text-sm text-gray-500">Loading...</p> : states?.map(s => (
                  <div key={s.value} className="flex justify-between items-center p-2 hover:bg-gray-50 rounded-lg">
                    <span className="text-sm">{s.label} ({s.value})</span>
                    <button onClick={() => handleDeleteLocation('state', { key: s.label })} className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-100">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Cities List */}
            <div>
              <h3 className="font-semibold text-foreground mb-2">Cities</h3>
              <div className="bg-white p-2 rounded-xl border border-border shadow-sm space-y-1 max-h-96 overflow-y-auto">
                {loadingCities ? <p className="p-2 text-sm text-gray-500">Loading...</p> : cities?.map(c => (
                  <div key={c.value} className="flex justify-between items-center p-2 hover:bg-gray-50 rounded-lg">
                    <span className="text-sm">{c.label}</span>
                    <button onClick={() => handleDeleteLocation('city', { key: c.label })} className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-100">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && activeTab === 'master_data' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <MasterDataCreatorForm groupKey="ORDER_STATUSES" groupName="Order Statuses" />
          {/* <MasterDataCreatorForm groupKey="RETURN_REASONS" groupName="Return Reasons" /> */}
        </div>
      )}
      {!loading && activeTab === 'tax' && (
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-melon text-xl font-bold text-foreground">Tax Settings</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Configure the default tax percentage applied to orders.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => void saveTaxSettings()}
              disabled={taxSaving || taxLoading}
              className="gap-2 rounded-full bg-primary-strong hover:bg-secondary"
            >
              {taxSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {taxSaving ? "Saving…" : "Save"}
            </Button>
          </div>
          {taxError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{taxError}</p> : null}
          {taxLoading ? (
            <p className="text-sm text-muted-foreground">Loading tax settings…</p>
          ) : (
            <div className="max-w-xs space-y-2">
              <Label htmlFor="tax-percentage">Tax Percentage (%)</Label>
              <Input
                id="tax-percentage"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={taxValue}
                onChange={(e) => setTaxValue(e.target.value)}
                placeholder="0.00"
                className="border-border"
              />
              <p className="text-xs text-muted-foreground">Enter a value between 0 and 100.</p>
            </div>
          )}
        </div>
      )}
      {!loading && activeTab === 'cart' && (
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-melon text-xl font-bold text-foreground">Cart Settings</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Configure the minimum order/cart value required for customers to proceed to checkout.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => void saveCartSettings()}
              disabled={cartSaving || cartLoading}
              className="gap-2 rounded-full bg-primary-strong hover:bg-secondary"
            >
              {cartSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {cartSaving ? "Saving…" : "Save"}
            </Button>
          </div>
          {cartError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{cartError}</p> : null}
          {cartLoading ? (
            <p className="text-sm text-muted-foreground">Loading cart settings…</p>
          ) : (
            <div className="max-w-xs space-y-2">
              <Label htmlFor="min-cart-value">Minimum Cart Value (INR)</Label>
              <Input
                id="min-cart-value"
                type="number"
                min="0"

                value={cartMinOrderValue}
                onChange={(e) => setCartMinOrderValue(e.target.value)}
                placeholder="0"
                className="border-border"
              />
              <p className="text-xs text-muted-foreground">Customers must have at least this amount in their cart to checkout.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
