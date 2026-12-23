"use client";

import React, { useState, useEffect } from "react";
import { X, Search, Check, Loader2, FileText, Image } from "lucide-react";
import Modal from "@/components/Modal";
import { Asset, AssetType } from "@/types/asset";
import { useToast } from "@/components/Toast";
import { AuthResult, hasPermission } from "@/lib/auth";

interface AssetAssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset;
  user?: AuthResult;
}

export default function AssetAssignModal({ isOpen, onClose, asset, user }: AssetAssignModalProps) {
  const { showToast } = useToast();
  const canManageAll =
    hasPermission(user, "assets.manage_all") ||
    hasPermission(user, "articles.edit_any");
  const currentUserId = user?.user?.id;
  const [assignType, setAssignType] = useState<"article" | "author">("article");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Array<{ id: string; title?: string; name?: string; slug?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (assignType === "article") {
          const qs = new URLSearchParams({ search: search.trim(), limit: "10" });
          if (!canManageAll && currentUserId) qs.set("author_id", currentUserId);
          const res = await fetch(`/api/articles?${qs.toString()}`);
          const data = await res.json().catch(() => ({}));
          setResults(data.articles || []);
        } else {
          const res = await fetch("/api/articles?includeAuthors=1&limit=1");
          const data = await res.json().catch(() => ({}));
          const q = search.trim().toLowerCase();
          const authors = (data.authors || []).filter((a: { id: string; name: string }) => {
            const matches = a.name.toLowerCase().includes(q);
            return matches && (canManageAll || a.id === currentUserId);
          });
          setResults(authors);
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [search, assignType, canManageAll, currentUserId]);

  const handleAssign = async (targetId: string) => {
    if (assignType === "author" && !canManageAll && targetId !== currentUserId) {
      showToast("error", "You can only assign to your own profile");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/assets/${asset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignType, targetId }),
      });
      if (res.ok) {
        showToast(
          "success",
          assignType === "article"
            ? "Asset assigned as thumbnail!"
            : "Asset assigned as profile image!",
        );
        onClose();
      } else {
        const data = await res.json().catch(() => ({}));
        showToast("error", data?.error || "Failed to assign asset");
      }
    } finally {
      setSaving(false);
    }
  };

  const getAssetIcon = (type: AssetType) => {
    switch (type) {
      case "image": return <Image className="w-5 h-5 text-blue-500" />;
      case "video": return <Image className="w-5 h-5 text-purple-500" />;
      case "doc": return <Image className="w-5 h-5 text-orange-500" />;
    }
  };

  if (!isOpen) return null;

  return (
    <Modal open={isOpen} onClose={onClose} title={`Assign: ${asset.name}`} className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3 min-w-0">
          {getAssetIcon(asset.type)}
          <h3 className="text-lg font-semibold text-gray-900 truncate">Assign: {asset.name}</h3>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-md">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setAssignType("article")}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium ${
            assignType === "article" ? "bg-[#3182ce] text-white" : "bg-gray-100 text-gray-700"
          }`}
        >
          <FileText className="w-4 h-4" /> Article
        </button>
        <button
          type="button"
          onClick={() => setAssignType("author")}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium ${
            assignType === "author" ? "bg-[#3182ce] text-white" : "bg-gray-100 text-gray-700"
          }`}
        >
          <Image className="w-4 h-4" /> Author
        </button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder={`Search ${assignType}s...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
        />
      </div>

      <div className="space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 text-[#3182ce] animate-spin" />
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm">
            {search ? `No ${assignType}s found` : `Search for ${assignType}s`}
          </div>
        ) : (
          results.map((result) => (
            <button
              key={result.id}
              type="button"
              onClick={() => handleAssign(result.id)}
              disabled={saving}
              className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 rounded-lg text-left disabled:opacity-50"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {assignType === "article" ? result.title : result.name}
                </p>
                {assignType === "article" && result.slug && (
                  <p className="text-xs text-gray-500 truncate">{result.slug}</p>
                )}
              </div>
              <Check className="w-4 h-4 text-green-600 shrink-0" />
            </button>
          ))
        )}
      </div>
    </Modal>
  );
}
