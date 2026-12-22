import { useCallback, useEffect, useState } from "react";
import { Check, GitMerge, Loader2, RefreshCw, Store, X } from "lucide-react";
import { AdminDataTable, type AdminTableColumn } from "@/admin/components/AdminDataTable";
import {
  approvePendingProduct,
  listPendingUserProducts,
  mergePendingProduct,
  rejectPendingProduct,
  searchCatalogForMerge,
  type CatalogSearchHit,
  type PendingUserProduct,
} from "@/services/productModerationService";

export function BrandsPage() {
  const [items, setItems] = useState<PendingUserProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState<PendingUserProduct | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogHits, setCatalogHits] = useState<CatalogSearchHit[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listPendingUserProducts();
      setItems(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load pending products");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!mergeTarget || catalogQuery.trim().length < 2) {
      setCatalogHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      setCatalogLoading(true);
      searchCatalogForMerge(catalogQuery.trim())
        .then(setCatalogHits)
        .catch(() => setCatalogHits([]))
        .finally(() => setCatalogLoading(false));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [catalogQuery, mergeTarget]);

  const runAction = async (productId: string, fn: () => Promise<unknown>) => {
    setActionId(productId);
    setError(null);
    try {
      await fn();
      setMergeTarget(null);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setActionId(null);
    }
  };

  const columns: AdminTableColumn<PendingUserProduct>[] = [
    {
      key: "product",
      label: "Product",
      render: (row) => (
        <div>
          <p className="text-[#F5ECEE] font-medium text-[14px]">{row.canonical_name}</p>
          <p className="text-[#A8A1A2] text-[12px]">{row.brand_name}</p>
        </div>
      ),
    },
    {
      key: "submitter",
      label: "Submitter",
      render: (row) => (
        <span className="text-[13px] text-[#D8D0D2]">{row.submitter_label ?? row.submitted_by}</span>
      ),
    },
    {
      key: "variants",
      label: "Variants",
      render: (row) => {
        const variants = row.product_variants ?? [];
        return (
          <div className="text-[12px] text-[#C4BABD] space-y-0.5 max-w-[200px]">
            {variants.length ? (
              variants.map((v) => (
                <div key={v.id}>
                  {v.variant_name}
                  {v.barcode ? ` · ${v.barcode}` : ""}
                </div>
              ))
            ) : (
              <span>—</span>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => {
        const busy = actionId === row.id;
        return (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                void runAction(row.id, () => approvePendingProduct(row.id));
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-900/40 border border-emerald-700/50 px-2.5 py-1.5 text-[12px] text-emerald-200 hover:bg-emerald-900/60 disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Approve
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                setMergeTarget(row);
                setCatalogQuery(row.canonical_name);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#261C1F] border border-[#3A2C30] px-2.5 py-1.5 text-[12px] text-[#F0E8EA] hover:bg-[#322428] disabled:opacity-50"
            >
              <GitMerge className="w-3.5 h-3.5" />
              Merge
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                void runAction(row.id, () => rejectPendingProduct(row.id));
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-950/40 border border-rose-800/50 px-2.5 py-1.5 text-[12px] text-rose-200 hover:bg-rose-950/60 disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
              Reject
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#F5ECEE] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#E8A0B8]" />
            Brands & catalog
          </h1>
          <p className="text-[#A8A1A2] text-[14px] mt-1">
            Review user-submitted products pending verification or merge into catalog variants.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#3A2C30] bg-[#1B1316] px-3.5 py-2 text-[13px] text-[#F0E8EA] hover:bg-[#261C1F]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <p className="text-[13px] text-rose-300 bg-rose-950/30 border border-rose-900/40 rounded-xl px-3 py-2">
          {error}
        </p>
      ) : null}

      <AdminDataTable
        rows={loading ? [] : items}
        columns={columns}
        getRowKey={(r) => r.id}
        emptyIcon={Store}
        emptyTitle={loading ? "Loading submissions…" : "No pending user products"}
        emptyDescription={
          loading
            ? "Fetching lifecycle_status=pending rows from Supabase."
            : "New user submissions appear here after product-upsert-normalize creates pending catalog rows."
        }
        toolbar={
          <p className="text-[12px] text-[#9A9294]">
            Moderator access uses your signed-in session and UNMASK_MODERATOR_USER_IDS on the edge function.
          </p>
        }
      />

      {mergeTarget ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#3A2C30] bg-[#120C0E] p-4 shadow-xl">
            <h2 className="text-[16px] font-semibold text-[#F5ECEE]">Merge into catalog</h2>
            <p className="text-[13px] text-[#A8A1A2] mt-1 mb-3">
              {mergeTarget.canonical_name} · {mergeTarget.brand_name}
            </p>
            <input
              type="search"
              value={catalogQuery}
              onChange={(e) => setCatalogQuery(e.target.value)}
              placeholder="Search catalog product or brand"
              className="w-full rounded-xl border border-[#3A2C30] bg-[#0A0607] px-3 py-2 text-[14px] text-[#F5ECEE] outline-none focus:border-[#E8A0B8]/60"
            />
            <div className="mt-3 max-h-56 overflow-y-auto space-y-2">
              {catalogLoading ? (
                <p className="text-[13px] text-[#A8A1A2] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Searching…
                </p>
              ) : null}
              {catalogHits.map((hit) => (
                <div key={hit.id} className="rounded-xl border border-[#261C1F] p-2">
                  <p className="text-[13px] text-[#F0E8EA] font-medium">{hit.canonical_name}</p>
                  <p className="text-[12px] text-[#9A9294]">{hit.brand_name}</p>
                  <ul className="mt-2 space-y-1">
                    {(hit.product_variants ?? []).map((v) => (
                      <li key={v.id}>
                        <button
                          type="button"
                          disabled={actionId === mergeTarget.id}
                          onClick={() =>
                            void runAction(mergeTarget.id, () =>
                              mergePendingProduct(mergeTarget.id, v.id),
                            )
                          }
                          className="w-full text-left rounded-lg px-2 py-1.5 text-[12px] text-[#D8CED1] hover:bg-[#1B1316] border border-transparent hover:border-[#3A2C30]"
                        >
                          {v.variant_name}
                          {v.barcode ? ` · ${v.barcode}` : ""}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMergeTarget(null)}
              className="mt-4 w-full rounded-xl border border-[#3A2C30] py-2 text-[13px] text-[#C4BABD]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}