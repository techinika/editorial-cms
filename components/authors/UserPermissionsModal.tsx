"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, Shield, Check, Minus, Loader2, AlertTriangle } from "lucide-react";
import Modal from "@/components/Modal";
import { Author } from "@/types/author";
import {
  ALL_PERMISSIONS,
  AuthorPermissionsOverride,
  getPermissionSource,
  normalizePermissionsOverride,
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  PermissionKey,
  resolveEffectivePermissions,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_LABELS,
} from "@/lib/permissions";

interface UserPermissionsModalProps {
  open: boolean;
  author: Author | null;
  saving: boolean;
  migrationNeeded: boolean;
  onClose: () => void;
  onSave: (authorId: string, override: AuthorPermissionsOverride | null) => Promise<void>;
}

export default function UserPermissionsModal({
  open,
  author,
  saving,
  migrationNeeded,
  onClose,
  onSave,
}: UserPermissionsModalProps) {
  const [draftOverride, setDraftOverride] = useState<{
    granted: PermissionKey[];
    revoked: PermissionKey[];
  }>({ granted: [], revoked: [] });

  useEffect(() => {
    if (author) {
      setDraftOverride(normalizePermissionsOverride(author.permissions));
    }
  }, [author]);

  if (!author) return null;

  const isFullAdmin = Boolean(author.is_admin) || author.role === "admin";
  const baseDefaults = new Set(
    ROLE_DEFAULT_PERMISSIONS[(author.role || "").toLowerCase()] || [],
  );
  const effectiveSet = new Set(
    resolveEffectivePermissions(author.role, isFullAdmin, draftOverride),
  );

  const togglePermission = (key: PermissionKey) => {
    if (isFullAdmin) return;
    const isCurrentlyEnabled = effectiveSet.has(key);
    const isInRoleDefault = baseDefaults.has(key);

    setDraftOverride((prev) => {
      const granted = new Set(prev.granted);
      const revoked = new Set(prev.revoked);

      if (isCurrentlyEnabled) {
        granted.delete(key);
        if (isInRoleDefault) revoked.add(key);
      } else {
        revoked.delete(key);
        if (!isInRoleDefault) granted.add(key);
      }

      return {
        granted: Array.from(granted),
        revoked: Array.from(revoked),
      };
    });
  };

  const handleReset = () => {
    setDraftOverride({ granted: [], revoked: [] });
  };

  const handleSave = async () => {
    const hasCustom =
      draftOverride.granted.length > 0 || draftOverride.revoked.length > 0;
    await onSave(author.id, hasCustom ? draftOverride : null);
  };

  const roleLabel = ROLE_LABELS[author.role] || author.role;
  const hasAnyOverride =
    draftOverride.granted.length > 0 || draftOverride.revoked.length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Manage permissions for ${author.name}`}
      className="bg-white rounded-lg border border-slate-200 shadow-xl w-full max-w-3xl mx-4 max-h-[88vh] flex flex-col overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {author.name}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
            <span>{author.username ? `@${author.username}` : "Editorial member"}</span>
            <span aria-hidden="true">·</span>
            <span>Base role: {roleLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-slate-700">
              {effectiveSet.size} / {ALL_PERMISSIONS.length} privileges active
            </span>
          </p>
        </div>
        {!isFullAdmin && hasAnyOverride && (
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Role Defaults
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {migrationNeeded && (
          <div className="p-3.5 rounded-md border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Database column required for custom overrides</p>
              <p className="mt-0.5 text-amber-800">
                Apply <code className="font-mono">supabase/migrations/20261218_add_author_permissions.sql</code> in Supabase to persist per-user overrides.
              </p>
            </div>
          </div>
        )}

        {isFullAdmin && (
          <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-700 flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-[#3182ce] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">Administrator override active</p>
              <p className="mt-0.5">
                This user holds full Administrator access and automatically inherits all{" "}
                {ALL_PERMISSIONS.length} permissions. Remove Admin status in the directory table to customize individual privileges.
              </p>
            </div>
          </div>
        )}

        {(author.role === "undecided" || author.role === "reader") && !isFullAdmin && (
          <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-700">
            Users with the <strong>{roleLabel}</strong> role do not have CMS access. Change their base role to <strong>Writer</strong> or <strong>Chief Editor</strong> before assigning privileges.
          </div>
        )}

        {PERMISSION_GROUPS.map((group) => {
          const items = PERMISSION_DEFINITIONS.filter((p) => p.group === group);
          return (
            <section key={group} className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                {group}
              </h3>
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-white">
                {items.map((perm) => {
                  const enabled = effectiveSet.has(perm.key);
                  const source = getPermissionSource(
                    perm.key,
                    author.role,
                    isFullAdmin,
                    draftOverride,
                  );
                  const disabled =
                    saving ||
                    isFullAdmin ||
                    author.role === "undecided" ||
                    author.role === "reader";

                  const sourceText =
                    source === "admin"
                      ? "Full Admin"
                      : source === "granted"
                        ? "Custom granted"
                        : source === "revoked"
                          ? "Revoked from role"
                          : source === "role"
                            ? `Included in ${roleLabel}`
                            : "Not granted";

                  return (
                    <div
                      key={perm.key}
                      className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          <span>{perm.label}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span
                            className={`text-xs font-normal ${
                              source === "granted"
                                ? "text-[#16A34A]"
                                : source === "revoked"
                                  ? "text-[#DC2626]"
                                  : "text-slate-500"
                            }`}
                          >
                            {sourceText}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {perm.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`Toggle ${perm.label}`}
                        disabled={disabled}
                        onClick={() => togglePermission(perm.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                          enabled
                            ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {enabled ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Allowed
                          </>
                        ) : (
                          <>
                            <Minus className="w-3.5 h-3.5" />
                            Denied
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
        <span className="text-xs text-slate-500 tabular-nums">
          {draftOverride.granted.length} custom grants · {draftOverride.revoked.length} revocations
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200/70 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          {!isFullAdmin && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || author.role === "undecided" || author.role === "reader"}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2c5282] rounded-md transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Privileges
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
