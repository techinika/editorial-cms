"use client";

import React from "react";
import { Upload, EyeOff, Trash2, X, CheckSquare } from "lucide-react";

interface BulkActionBarProps {
  selectedCount: number;
  totalVisibleCount: number;
  canPublish: boolean;
  canDelete: boolean;
  loading: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onBulkAction: (action: "publish" | "unpublish" | "delete") => void;
}

export default function BulkActionBar({
  selectedCount,
  totalVisibleCount,
  canPublish,
  canDelete,
  loading,
  onSelectAll,
  onClearSelection,
  onBulkAction,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border border-slate-200 rounded-lg shadow-sm">
      <div className="flex items-center gap-3 text-sm">
        <span className="font-semibold text-gray-900 tabular-nums">
          {selectedCount} selected
        </span>
        {selectedCount < totalVisibleCount && (
          <button
            type="button"
            onClick={onSelectAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#3182ce] hover:underline"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Select all ({totalVisibleCount})
          </button>
        )}
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
        >
          <X className="w-3.5 h-3.5" />
          Clear
        </button>
      </div>

      <div className="flex items-center gap-2">
        {canPublish && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={() => onBulkAction("publish")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#3182ce] hover:bg-[#2c5282] text-white rounded-md disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              Publish Selected
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onBulkAction("unpublish")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md disabled:opacity-50"
            >
              <EyeOff className="w-3.5 h-3.5" />
              Move to Draft
            </button>
          </>
        )}
        {canDelete && (
          <button
            type="button"
            disabled={loading}
            onClick={() => onBulkAction("delete")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 rounded-md disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Selected
          </button>
        )}
      </div>
    </div>
  );
}
