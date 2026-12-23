"use client";

import React from "react";
import { Image as ImageIcon } from "lucide-react";

interface CompanyLogoFieldProps {
  companyName: string;
  imageRef: string | null;
  imageUrl: string | null;
  error?: string;
  onSelectClick: () => void;
  onClear: () => void;
}

export default function CompanyLogoField({
  companyName,
  imageRef,
  imageUrl,
  error,
  onSelectClick,
  onClear,
}: CompanyLogoFieldProps) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1.5">
        Company Logo (Asset)
      </label>
      <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md">
        <div className="w-12 h-12 rounded-md bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={companyName || "Company logo"}
              className="w-full h-full object-contain p-1"
            />
          ) : (
            <ImageIcon className="w-5 h-5 text-slate-300" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-slate-600 truncate">
            {imageRef ? "Linked to asset library image" : "No logo selected"}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <button
              type="button"
              onClick={onSelectClick}
              className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded transition-colors"
            >
              {imageRef ? "Change Logo" : "Select Logo"}
            </button>
            {imageRef && (
              <button
                type="button"
                onClick={onClear}
                className="px-2 py-1 text-xs text-slate-500 hover:text-red-600"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
