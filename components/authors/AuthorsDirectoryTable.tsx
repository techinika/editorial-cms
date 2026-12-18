"use client";

import React from "react";
import { Shield, SlidersHorizontal, ToggleLeft, ToggleRight, User } from "lucide-react";
import { Author } from "@/types/author";
import {
  ALL_PERMISSIONS,
  countCustomOverrides,
  resolveEffectivePermissions,
} from "@/lib/permissions";

interface AuthorsDirectoryTableProps {
  authors: Author[];
  currentUserId?: string;
  savingId: string | null;
  onRoleChange: (authorId: string, role: string) => void;
  onAdminToggle: (authorId: string, isAdmin: boolean) => void;
  onActiveToggle: (authorId: string, active: boolean) => void;
  onManagePermissions: (author: Author) => void;
}

export default function AuthorsDirectoryTable({
  authors,
  currentUserId,
  savingId,
  onRoleChange,
  onAdminToggle,
  onActiveToggle,
  onManagePermissions,
}: AuthorsDirectoryTableProps) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3 text-xs font-semibold text-slate-600">User</th>
            <th className="px-4 py-3 text-xs font-semibold text-slate-600">Role</th>
            <th className="px-4 py-3 text-xs font-semibold text-slate-600">
              Privileges
            </th>
            <th className="px-4 py-3 text-xs font-semibold text-slate-600">Admin</th>
            <th className="px-4 py-3 text-xs font-semibold text-slate-600">Status</th>
            <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-right">
              Permissions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-sm">
          {authors.map((author) => {
            const isSelf = currentUserId === author.id;
            const isSaving = savingId === author.id;
            const effective = resolveEffectivePermissions(
              author.role,
              Boolean(author.is_admin),
              author.permissions,
            );
            const { grantedCount, revokedCount } = countCustomOverrides(
              author.role,
              Boolean(author.is_admin),
              author.permissions,
            );

            return (
              <tr key={author.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                      {author.imageAsset?.url ? (
                        <img
                          src={author.imageAsset.url}
                          alt={author.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {author.name}
                        {isSelf && (
                          <span className="ml-1.5 text-xs font-normal text-slate-400">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {author.username ? `@${author.username}` : "No username"}
                        {author.title ? ` · ${author.title}` : ""}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3">
                  <select
                    aria-label={`Role for ${author.name}`}
                    value={author.role}
                    onChange={(e) => onRoleChange(author.id, e.target.value)}
                    disabled={isSaving}
                    className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 disabled:opacity-50"
                  >
                    <option value="author">Writer</option>
                    <option value="manager">Chief Editor</option>
                    <option value="undecided">Undecided</option>
                    <option value="reader">Reader</option>
                  </select>
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="text-xs text-slate-700 tabular-nums">
                    <span className="font-medium">
                      {effective.length} / {ALL_PERMISSIONS.length}
                    </span>
                    {author.is_admin ? (
                      <span className="text-slate-500"> · Full Admin</span>
                    ) : grantedCount > 0 || revokedCount > 0 ? (
                      <span className="text-slate-500">
                        {" "}
                        · {grantedCount > 0 ? `+${grantedCount}` : ""}
                        {grantedCount > 0 && revokedCount > 0 ? " / " : ""}
                        {revokedCount > 0 ? `-${revokedCount}` : ""} custom
                      </span>
                    ) : (
                      <span className="text-slate-400"> · Role default</span>
                    )}
                  </div>
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onAdminToggle(author.id, !author.is_admin)}
                    disabled={isSaving || (isSelf && author.is_admin)}
                    title={
                      isSelf && author.is_admin
                        ? "You cannot remove your own admin access"
                        : "Toggle admin access"
                    }
                    className={`inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-50 ${
                      author.is_admin ? "text-[#3182ce]" : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    <span>{author.is_admin ? "Admin" : "Standard"}</span>
                  </button>
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onActiveToggle(author.id, !author.active)}
                    disabled={isSaving || (isSelf && author.active)}
                    title={
                      isSelf && author.active
                        ? "You cannot deactivate your own account"
                        : "Toggle active status"
                    }
                    className={`inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-50 ${
                      author.active ? "text-[#16A34A]" : "text-[#DC2626]"
                    }`}
                  >
                    {author.active ? (
                      <>
                        <ToggleRight className="w-6 h-4" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-6 h-4" />
                        <span>Inactive</span>
                      </>
                    )}
                  </button>
                </td>

                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onManagePermissions(author)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-[#3182ce] hover:text-[#3182ce] transition-colors whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Manage Privileges
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {authors.length === 0 && (
        <div className="py-12 text-center text-sm text-slate-500">
          No team members match the current search or filter.
        </div>
      )}
    </div>
  );
}
