"use client";

import React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import Modal from "@/components/Modal";
import { Asset } from "@/types/asset";
import { getAssetIcon } from "@/components/AssetsGrid";

interface AssetUsageModalProps {
  open: boolean;
  asset: Asset | null;
  loading: boolean;
  articles: Array<{ id: string; title: string; slug: string; field: string }>;
  onClose: () => void;
}

export default function AssetUsageModal({
  open,
  asset,
  loading,
  articles,
  onClose,
}: AssetUsageModalProps) {
  return (
    <Modal
      open={open && Boolean(asset)}
      onClose={onClose}
      title={`Asset Usage: ${asset?.name || ""}`}
      className="bg-white rounded-lg shadow-xl p-6 w-full max-w-2xl mx-4 max-h-[80vh] overflow-y-auto"
    >
      {asset && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3 min-w-0">
              {getAssetIcon(asset.type)}
              <h3 className="text-lg font-semibold text-gray-900 truncate">
                Asset Usage: {asset.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-md"
              aria-label="Close usage dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-[#3182ce] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : articles.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <p>This asset is not used in any articles.</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-600 mb-4 tabular-nums">
                Found in {articles.length} article(s):
              </p>
              <div className="bg-gray-50 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">
                        Article
                      </th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">
                        Used As
                      </th>
                      <th className="text-right px-4 py-2 text-xs font-semibold text-gray-600">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {articles.map((article) => (
                      <tr key={article.id} className="hover:bg-white">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                          {article.title}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs px-2 py-1 bg-gray-200 rounded">
                            {article.field}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/edit/${article.id}`}
                            className="text-sm text-[#3182ce] hover:underline"
                          >
                            View Article
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
