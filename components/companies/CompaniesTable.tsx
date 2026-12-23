"use client";

import React from "react";
import { Building2, ExternalLink, Pencil, Trash2 } from "lucide-react";
import type { AdminCompanyRecord } from "@/supabase/modules/companies";

interface CompaniesTableProps {
  companies: AdminCompanyRecord[];
  onEdit: (company: AdminCompanyRecord) => void;
  onDelete: (company: AdminCompanyRecord) => void;
}

export default function CompaniesTable({
  companies,
  onEdit,
  onDelete,
}: CompaniesTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="text-left px-4 py-3">Company</th>
            <th className="text-left px-4 py-3">Industry</th>
            <th className="text-left px-4 py-3">Description &amp; Tags</th>
            <th className="text-left px-4 py-3">Website</th>
            <th className="text-right px-4 py-3">Articles</th>
            <th className="text-right px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {companies.map((company) => (
            <tr key={company.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3 min-w-[200px]">
                  <div className="w-9 h-9 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {company.image?.url ? (
                      <img
                        src={company.image.url}
                        alt={company.name}
                        className="w-full h-full object-contain p-0.5"
                      />
                    ) : (
                      <Building2 className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {company.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      /{company.slug}
                    </p>
                  </div>
                </div>
              </td>

              <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                {company.industry || "—"}
              </td>

              <td className="px-4 py-3 max-w-xs">
                <p className="text-xs text-slate-600 line-clamp-2">
                  {company.description || "No description"}
                </p>
                {company.tags && (
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {company.tags}
                  </p>
                )}
              </td>

              <td className="px-4 py-3 text-xs whitespace-nowrap">
                {company.website ? (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#3182ce] hover:underline max-w-[160px] truncate"
                  >
                    <span className="truncate">
                      {company.website.replace(/^https?:\/\//, "")}
                    </span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>

              <td className="px-4 py-3 text-right text-xs text-slate-700 tabular-nums">
                {company.article_count ?? 0}
              </td>

              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(company)}
                    className="p-1.5 text-slate-500 hover:text-[#3182ce] hover:bg-slate-100 rounded transition-colors"
                    title="Edit company"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(company)}
                    className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                    title="Delete company"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
