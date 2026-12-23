"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Search, Image as ImageIcon, Video, File, Trash2 } from "lucide-react";
import { Asset, AssetType } from "@/types/asset";
import { getAssetUsage } from "@/supabase/CRUD/queries";
import { AuthResult } from "@/lib/auth";
import { useToast } from "@/components/Toast";
import AssetAssignModal from "@/components/AssetAssignModal";
import AssetEditModal from "@/components/AssetEditModal";
import ConfirmModal from "@/components/ConfirmModal";
import AssetsGrid from "@/components/AssetsGrid";
import AssetUsageModal from "@/components/AssetUsageModal";
import TopNavbar from "@/components/TopNavbar";
import QuickActionsBar from "@/components/QuickActionsBar";

interface AssetsPageProps {
  user?: AuthResult;
}

export default function AssetsPage({ user }: AssetsPageProps) {
  const { showToast } = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<AssetType | "">("");
  const [missingAltOnly, setMissingAltOnly] = useState(false);
  const [unusedOnly, setUnusedOnly] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<Asset | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [showCleanupConfirm, setShowCleanupConfirm] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);

  const [viewingAsset, setViewingAsset] = useState<Asset | null>(null);
  const [assetUsage, setAssetUsage] = useState<{
    articles: Array<{ id: string; title: string; slug: string; field: string }>;
  }>({ articles: [] });
  const [usageLoading, setUsageLoading] = useState(false);
  const [assigningAsset, setAssigningAsset] = useState<Asset | null>(null);
  const didMountRef = useRef(false);

  const fetchAssets = useCallback(
    async (targetPage: number, replace: boolean) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          page: String(targetPage),
          limit: "20",
        });
        if (typeFilter) qs.set("type", typeFilter);
        if (searchQuery.trim()) qs.set("search", searchQuery.trim());
        if (missingAltOnly) qs.set("missingAlt", "1");
        if (unusedOnly) qs.set("unused", "1");

        const res = await fetch(`/api/assets?${qs.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setAssets((prev) =>
          replace ? data.assets || [] : [...prev, ...(data.assets || [])],
        );
        setHasMore(Boolean(data.hasMore));
        setTotal(typeof data.total === "number" ? data.total : (data.assets || []).length);
        setPage(targetPage);
      } finally {
        setLoading(false);
      }
    },
    [missingAltOnly, searchQuery, typeFilter, unusedOnly],
  );

  useEffect(() => {
    void fetchAssets(0, true);
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchAssets(0, true);
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchAssets]);

  const handleAssetSave = (savedAsset: Asset) => {
    setAssets((prev) => {
      const exists = prev.some((item) => item.id === savedAsset.id);
      if (exists) {
        return prev.map((item) => (item.id === savedAsset.id ? savedAsset : item));
      }
      return [savedAsset, ...prev];
    });
    setShowEditModal(false);
    setEditingAsset(null);
  };

  const confirmDelete = async () => {
    if (!deletingAsset) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/assets/${deletingAsset.id}`, { method: "DELETE" });
      if (res.ok) {
        setAssets((prev) => prev.filter((a) => a.id !== deletingAsset.id));
        setTotal((prev) => Math.max(0, prev - 1));
        showToast("success", "Asset deleted successfully!");
      } else {
        const data = await res.json().catch(() => ({}));
        showToast("error", data?.error || "Failed to delete asset");
      }
    } finally {
      setDeleteLoading(false);
      setDeletingAsset(null);
    }
  };

  const handleCleanupUnused = async () => {
    setCleanupLoading(true);
    try {
      const res = await fetch("/api/assets/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: assets.map((a) => a.id) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast("success", `Cleaned up ${data.deletedCount || 0} unused asset(s)`);
        setShowCleanupConfirm(false);
        await fetchAssets(0, true);
      } else {
        showToast("error", data?.error || "Cleanup failed");
      }
    } finally {
      setCleanupLoading(false);
    }
  };

  const handleViewUsage = async (asset: Asset) => {
    setViewingAsset(asset);
    setUsageLoading(true);
    const usage = await getAssetUsage(asset.id);
    setAssetUsage(usage);
    setUsageLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      <TopNavbar title="Assets" user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <QuickActionsBar
          user={user}
          primaryAction={{
            label: "Add Asset",
            onClick: () => {
              setEditingAsset(null);
              setShowEditModal(true);
            },
          }}
        />

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {([
              { value: "", label: "All", icon: null },
              { value: "image", label: "Images", icon: <ImageIcon className="w-4 h-4" /> },
              { value: "video", label: "Videos", icon: <Video className="w-4 h-4" /> },
              { value: "doc", label: "Documents", icon: <File className="w-4 h-4" /> },
            ] as const).map((tab) => (
              <button key={tab.label} type="button" onClick={() => setTypeFilter(tab.value)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-medium transition-colors ${typeFilter === tab.value ? "bg-[#3182ce] text-white" : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"}`}>
                {tab.icon}{tab.label}
              </button>
            ))}
            <button type="button" onClick={() => setMissingAltOnly((v) => !v)}
              className={`px-3 py-2 rounded-md text-sm font-medium border transition-colors ${missingAltOnly ? "bg-amber-50 border-amber-300 text-amber-800" : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"}`}>
              Missing Alt Text
            </button>
            <button type="button" onClick={() => setUnusedOnly((v) => !v)}
              className={`px-3 py-2 rounded-md text-sm font-medium border transition-colors ${unusedOnly ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"}`}>
              Unused Assets
            </button>
            {unusedOnly && assets.length > 0 && (
              <button type="button" onClick={() => setShowCleanupConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium bg-red-600 hover:bg-red-700 text-white">
                <Trash2 className="w-4 h-4" />Clean Up Unused ({assets.length})
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name or URL..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-lg py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
            />
          </div>
        </div>

        <section>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4 tabular-nums">
            Assets ({total})
          </h2>

          <AssetsGrid
            assets={assets}
            loading={loading}
            hasMore={hasMore}
            onLoadMore={() => void fetchAssets(page + 1, false)}
            onViewUsage={handleViewUsage}
            onEdit={(asset) => {
              setEditingAsset(asset);
              setShowEditModal(true);
            }}
            onAssign={setAssigningAsset}
            onDelete={setDeletingAsset}
          />
        </section>
      </main>

      {showEditModal && (
        <AssetEditModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setEditingAsset(null);
          }}
          asset={editingAsset}
          user={user}
          onSave={handleAssetSave}
        />
      )}

      <ConfirmModal
        open={Boolean(deletingAsset)}
        onClose={() => setDeletingAsset(null)}
        onConfirm={confirmDelete}
        title="Delete Asset"
        message={`Are you sure you want to delete "${deletingAsset?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        type="danger"
        loading={deleteLoading}
      />

      <ConfirmModal
        open={showCleanupConfirm}
        onClose={() => setShowCleanupConfirm(false)}
        onConfirm={handleCleanupUnused}
        title="Clean Up Unused Assets"
        message={`Permanently delete ${assets.length} unreferenced asset(s) shown in the Unused Assets list? This cannot be undone.`}
        confirmLabel="Delete Unused"
        type="danger"
        loading={cleanupLoading}
      />

      <AssetUsageModal
        open={Boolean(viewingAsset)}
        asset={viewingAsset}
        loading={usageLoading}
        articles={assetUsage.articles}
        onClose={() => setViewingAsset(null)}
      />

      {assigningAsset && (
        <AssetAssignModal
          isOpen={Boolean(assigningAsset)}
          onClose={() => setAssigningAsset(null)}
          asset={assigningAsset}
          user={user}
        />
      )}
    </div>
  );
}
