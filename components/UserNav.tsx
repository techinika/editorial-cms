"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, Settings, Shield } from "lucide-react";
import {
  AuthResult,
  getAuthAccountUrl,
  getAuthSignInUrl,
  getAuthSignOutUrl,
  isAdminRole,
} from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";

interface UserNavProps {
  user?: AuthResult;
}

export default function UserNav({ user }: UserNavProps) {
  const [open, setOpen] = useState(false);

  if (!user?.authenticated || !user.user) {
    return (
      <a
        href={getAuthSignInUrl()}
        className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-[#3182ce] hover:bg-[#3182ce]/10 rounded-md transition-colors whitespace-nowrap shrink-0"
      >
        Log In
      </a>
    );
  }

  const displayName =
    user.user.user_metadata?.full_name ||
    user.user.email?.split("@")[0] ||
    "User";
  const initial = displayName.charAt(0).toUpperCase();
  const isAdmin = isAdminRole(user);
  const roleLabel = isAdmin
    ? "Administrator"
    : user.role
      ? ROLE_LABELS[user.role]
      : "Team Member";

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {user.profilePicture ? (
          <img
            src={user.profilePicture}
            alt={displayName}
            className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-[#3182ce] flex items-center justify-center text-white text-xs font-semibold shrink-0">
            {initial}
          </div>
        )}
        <span className="hidden sm:inline text-sm font-medium text-slate-700 max-w-[140px] truncate">
          {displayName}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            className="absolute right-0 top-full mt-1.5 w-60 bg-white rounded-lg shadow-lg border border-slate-200 py-1.5 z-50"
          >
            <div className="px-3.5 py-2.5 border-b border-slate-100">
              <p className="text-sm font-medium text-slate-900 truncate">
                {displayName}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {user.user.email}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{roleLabel}</p>
            </div>

            {isAdmin && (
              <Link
                href="/authors"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Shield className="w-4 h-4 text-slate-500" />
                <span>Roles &amp; Permissions</span>
              </Link>
            )}

            <a
              href={getAuthAccountUrl()}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Settings className="w-4 h-4 text-slate-500" />
              <span>Account Settings</span>
            </a>

            <div className="my-1 border-t border-slate-100" />

            <a
              href={getAuthSignOutUrl()}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </a>
          </div>
        </>
      )}
    </div>
  );
}
