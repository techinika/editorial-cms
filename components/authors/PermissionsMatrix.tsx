"use client";

import React from "react";
import { Check, Minus } from "lucide-react";
import { Author } from "@/types/author";
import {
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  resolveEffectivePermissions,
  ROLE_DEFAULT_PERMISSIONS,
} from "@/lib/permissions";

interface PermissionsMatrixProps {
  authors: Author[];
}

export default function PermissionsMatrix({ authors }: PermissionsMatrixProps) {
  const activeMembers = authors.filter((a) => a.active !== false);

  const countHolders = (key: string) =>
    activeMembers.filter((member) =>
      resolveEffectivePermissions(
        member.role,
        Boolean(member.is_admin),
        member.permissions,
      ).includes(key as (typeof PERMISSION_DEFINITIONS)[number]["key"]),
    ).length;

  const writerDefaults = new Set(ROLE_DEFAULT_PERMISSIONS.author);
  const chiefDefaults = new Set(ROLE_DEFAULT_PERMISSIONS.manager);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Role Capability Matrix
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Default baseline privileges per role. Individual team members can be customized with per-user grants or revocations from the directory.
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs text-slate-600 tabular-nums">
          <span>Writers: {ROLE_DEFAULT_PERMISSIONS.author.length} defaults</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>Chief Editors: {ROLE_DEFAULT_PERMISSIONS.manager.length} defaults</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>Admins: {PERMISSION_DEFINITIONS.length} (Full)</span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600">
                Capability
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-center whitespace-nowrap">
                Writer
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-center whitespace-nowrap">
                Chief Editor
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-center whitespace-nowrap">
                Admin
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-right whitespace-nowrap">
                Active Holders
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {PERMISSION_GROUPS.map((group) => {
              const items = PERMISSION_DEFINITIONS.filter((p) => p.group === group);
              return (
                <React.Fragment key={group}>
                  <tr className="bg-slate-50/70">
                    <td
                      colSpan={5}
                      className="px-4 py-2 text-xs font-semibold text-slate-500"
                    >
                      {group}
                    </td>
                  </tr>
                  {items.map((perm) => {
                    const holders = countHolders(perm.key);
                    return (
                      <tr key={perm.key} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-slate-900">{perm.label}</p>
                          <p className="text-xs text-slate-500">{perm.description}</p>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {writerDefaults.has(perm.key) ? (
                            <Check
                              aria-label="Included"
                              className="w-4 h-4 text-[#16A34A] mx-auto"
                            />
                          ) : (
                            <Minus
                              aria-label="Not included"
                              className="w-4 h-4 text-slate-300 mx-auto"
                            />
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {chiefDefaults.has(perm.key) ? (
                            <Check
                              aria-label="Included"
                              className="w-4 h-4 text-[#16A34A] mx-auto"
                            />
                          ) : (
                            <Minus
                              aria-label="Not included"
                              className="w-4 h-4 text-slate-300 mx-auto"
                            />
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <Check
                            aria-label="Included"
                            className="w-4 h-4 text-[#3182ce] mx-auto"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-mono tabular-nums text-slate-700">
                          {holders} / {activeMembers.length}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
