"use client";

import React from "react";
import {
  FileText,
  Trash2,
  Edit2,
  Image as ImageIcon,
  Video,
  File,
  ExternalLink,
  Eye,
} from "lucide-react";
import { Asset, AssetType } from "@/types/asset";

interface AssetsGridProps {
  assets: Asset[];
  loading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  onViewUsage: (asset: Asset) => void;
  onEdit: (asset: Asset) => void;
  onAssign: (asset: Asset) => void;
  onDelete: (asset: Asset) => void;
}

export function getAssetIcon(type: AssetType) {
  switch (type) {
    case "image":
      return <ImageIcon className="w-5 h-5 text-blue-500" />;
    case "video":
      return <Video className="w-5 h-5 text-purple-500" />;
    case "doc":
      return <FileText className="w-5 h-5 text-orange-500" />;
    default:
      return <File className="w-5 h-5 text-gray-500" />;
  }
}

export default function AssetsGrid({
  assets,
  loading,
  hasMore,
  onLoadMore,
  onViewUsage,
  onEdit,
  onAssign,
  onDelete,
}: AssetsGridProps) {
  if (loading && assets.length === 0) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-4 border-[#3182ce] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (assets.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
        <p>No assets match the current filter</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
        {assets.map((asset) => {
          const missingAlt = asset.type === "image" && !asset.alt_text?.trim();
          return (
            <div key={asset.id} className="group">
              <div className="aspect-square bg-white border border-gray-200 rounded-lg overflow-hidden group-hover:border-[#3182ce] transition-all relative">
                {asset.type === "image" ? (
                  <img
                    src={asset.url}
                    alt={asset.alt_text || asset.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                    {getAssetIcon(asset.type)}
                  </div>
                )}
                <div className="absolute inset-0 bg-black/5 group-hover:bg-transparent" />

                <div className="absolute top-2 left-2">
                  {getAssetIcon(asset.type)}
                </div>

                {missingAlt && (
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-medium rounded">
                    Missing alt
                  </span>
                )}

                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onViewUsage(asset)}
                      className="p-1.5 bg-white/90 rounded-md hover:bg-white text-gray-700 shadow-sm"
                      title="View Usage"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <a
                      href={asset.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 bg-white/90 rounded-md hover:bg-white text-gray-700 shadow-sm"
                      title="Open URL"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onEdit(asset)}
                      className="p-1.5 bg-white/90 rounded-md hover:bg-white text-gray-700 shadow-sm"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAssign(asset)}
                      className="p-1.5 bg-white/90 rounded-md hover:bg-white text-[#3182ce] shadow-sm"
                      title="Assign"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(asset)}
                      className="p-1.5 bg-white/90 rounded-md hover:bg-white text-red-600 shadow-sm"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-2.5">
                <h3 className="text-sm font-medium text-gray-900 truncate leading-tight">
                  {asset.name}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate tabular-nums">
                  {asset.views || 0} views
                  {asset.alt_text ? ` · ${asset.alt_text}` : ""}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loading}
            className="px-6 py-2 bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors text-sm font-medium disabled:opacity-50"
          >
            {loading ? "Loading..." : "Load More"}
          </button>
        </div>
      )}
    </>
  );
}
