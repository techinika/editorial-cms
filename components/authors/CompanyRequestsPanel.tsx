"use client";

import React from "react";
import { Building, Check, X } from "lucide-react";
import { UserCompany } from "@/types/user-company";

interface CompanyRequestsPanelProps {
  companyRequests: UserCompany[];
  verifiedCompanies: UserCompany[];
  saving: string | null;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export default function CompanyRequestsPanel({
  companyRequests,
  verifiedCompanies,
  saving,
  onApprove,
  onReject,
}: CompanyRequestsPanelProps) {
  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <Building className="w-4 h-4 text-slate-500" />
          Pending Company Requests ({companyRequests.length})
        </h2>
        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600">User</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600">Company</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600">Status</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {companyRequests.map((uc) => (
                <tr key={uc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {uc.addedByUser?.name || "Unknown"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {uc.company?.name || "Unknown"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-medium ${
                        uc.status === "rejected"
                          ? "text-[#DC2626]"
                          : "text-[#D97706]"
                      }`}
                    >
                      {uc.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onApprove(uc.id)}
                        disabled={saving === uc.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#16A34A] border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReject(uc.id)}
                        disabled={saving === uc.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#DC2626] border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {companyRequests.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              No pending company verification requests.
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <Check className="w-4 h-4 text-[#16A34A]" />
          Verified Company Managers ({verifiedCompanies.length})
        </h2>
        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600">User</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600">Company</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-600">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {verifiedCompanies.map((uc) => (
                <tr key={uc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {uc.addedByUser?.name || "Unknown"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {uc.company?.name || "Unknown"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{uc.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {verifiedCompanies.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              No verified company managers yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
