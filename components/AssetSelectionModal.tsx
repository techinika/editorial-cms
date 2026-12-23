"use client";

import React, { useState, useEffect, useCallback } from "react";
import { X, Search, Upload, Image, Video, File, Check, Loader2 } from "lucide-react";
import Modal from "@/components/Modal";
import { Asset, AssetType } from "@/types/asset";
import { useToast } from "@/components/Toast";
import { AuthResult } from "@/lib/auth";

interface AssetSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (asset: Asset, field?: "thumbnail" | "content") => void;
  currentAssetId?: string | null;
  user?: AuthResult | { id?: string; isAdmin?: boolean };
  filterType?: AssetType;
}

export default function AssetSelectionModal({
  isOpen,
  onClose,
  onSelect,
  currentAssetId,
  filterType,
}: AssetSelectionModalProps) {
  const { showToast } = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<AssetType | "">(filterType || "");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadName, setUploadName] = useState("");
  const [uploadAltText, setUploadAltText] = useState("");
  const [uploadType, setUploadType] = useState<AssetType>(filterType || "image");
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);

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
        const res = await fetch(`/api/assets?${qs.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setAssets((prev) => (replace ? data.assets || [] : [...prev, ...(data.assets || [])]));
        setHasMore(Boolean(data.hasMore));
        setPage(targetPage);
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, typeFilter],
  );

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => void fetchAssets(0, true), 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, fetchAssets]);

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setUploadName(file.name.split(".")[0] || file.name);
    setUploadType(
      file.type.startsWith("image") ? "image" : file.type.startsWith("video") ? "video" : "doc",
    );
    if (file.type.startsWith("image")) {
      const reader = new FileReader();
      reader.onloadend = () => setUploadPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setUploadPreview(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !uploadName.trim()) return;
    setUploading(true);
    const reader = new FileReader();
    reader.readAsDataURL(selectedFile);
    reader.onloadend = async () => {
      try {
        const response = await fetch("/api/inline-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            file: reader.result,
            fileName: selectedFile.name,
            fileType: uploadType,
            folder: "/assets",
            altText: uploadAltText.trim() || undefined,
          }),
        });
        const data = await response.json();
        if (response.ok && data.asset) {
          setAssets((prev) => [data.asset, ...prev]);
          setShowUploadForm(false);
          setSelectedFile(null);
          setUploadPreview(null);
          setUploadName("");
          setUploadAltText("");
          showToast("success", "Asset uploaded successfully!");
        } else {
          showToast("error", data.error || "Failed to upload file");
        }
      } catch {
        showToast("error", "Failed to upload file");
      } finally {
        setUploading(false);
      }
    };
  };

  const getAssetIcon = (type: AssetType) => {
    switch (type) {
      case "image": return <Image className="w-5 h-5 text-blue-500" />;
      case "video": return <Video className="w-5 h-5 text-purple-500" />;
      case "doc": return <File className="w-5 h-5 text-orange-500" />;
    }
  };

  if (!isOpen) return null;

  return (
    <Modal open={isOpen} onClose={onClose} title="Select Asset" className="bg-white rounded-lg shadow-xl w-full max-w-4xl mx-4 max-h-[80vh] overflow-hidden flex flex-col">
      <div className="flex items-center justify-between p-4 border-b">
        <h3 className="text-lg font-semibold">Select Asset</h3>
        <button type="button" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-md">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 border-b space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search assets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowUploadForm(!showUploadForm)}
            className="flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-lg hover:bg-[#2c5282] text-sm font-medium"
          >
            <Upload className="w-4 h-4" />
            Upload New
          </button>
        </div>

        <div className="flex items-center gap-2">
          {([{ val: "", label: "All" }, { val: "image", label: "Images" }, { val: "video", label: "Videos" }, { val: "doc", label: "Documents" }] as const).map((item) => (
            <button key={item.label} type="button" onClick={() => setTypeFilter(item.val)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${typeFilter === item.val ? "bg-[#3182ce] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {showUploadForm && (
        <div className="p-4 bg-gray-50 border-b space-y-3">
          <h4 className="text-sm font-semibold">Upload New Asset</h4>
          <input type="file" accept="image/*,video/*,.pdf,.doc,.docx,.txt"
            onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFileSelect(file); }}
            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-md text-sm" />
          {uploadPreview && <img src={uploadPreview} alt="Preview" className="w-24 h-24 object-cover rounded-md border" />}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" placeholder="Asset name" value={uploadName} onChange={(e) => setUploadName(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-md text-sm" />
            <select value={uploadType} onChange={(e) => setUploadType(e.target.value as AssetType)} className="px-3 py-2 bg-white border border-gray-200 rounded-md text-sm">
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="doc">Document</option>
            </select>
            {uploadType === "image" && (
              <input type="text" placeholder="Alt text (optional)" value={uploadAltText} onChange={(e) => setUploadAltText(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-md text-sm" />
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowUploadForm(false); setSelectedFile(null); setUploadPreview(null); }} className="px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded-md">Cancel</button>
            <button type="button" onClick={handleUpload} disabled={uploading || !selectedFile || !uploadName.trim()} className="flex items-center gap-2 px-4 py-1.5 bg-[#3182ce] text-white rounded-md hover:bg-[#2c5282] text-sm font-medium disabled:opacity-50">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Upload
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4">
        {loading && assets.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
          </div>
        ) : assets.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <File className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No assets found</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  onClick={() => onSelect(asset, "thumbnail")}
                  className={`cursor-pointer ${currentAssetId === asset.id ? "ring-2 ring-[#3182ce] rounded-lg p-0.5" : ""}`}
                >
                  <div className="aspect-square bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-[#3182ce] transition-all relative">
                    {asset.type === "image" ? (
                      <img src={asset.url} alt={asset.alt_text || asset.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gray-100 flex items-center justify-center">{getAssetIcon(asset.type)}</div>
                    )}
                    {currentAssetId === asset.id && (
                      <div className="absolute top-2 right-2 w-6 h-6 bg-[#3182ce] rounded-full flex items-center justify-center">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-gray-600 truncate">{asset.name}</p>
                </div>
              ))}
            </div>
            {hasMore && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => void fetchAssets(page + 1, false)}
                  disabled={loading}
                  className="px-6 py-2 bg-white border border-gray-200 rounded-md hover:bg-gray-50 text-sm font-medium disabled:opacity-50"
                >
                  {loading ? "Loading..." : "Load More"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
