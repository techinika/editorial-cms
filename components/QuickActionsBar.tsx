"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { AuthResult } from "@/lib/auth";
import { getContextualQuickActionItems } from "@/lib/navigation";
import { NavIcon } from "@/components/NavIcon";

export interface PageQuickAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
}

interface QuickActionsBarProps {
  user?: AuthResult;
  primaryAction?: PageQuickAction;
  className?: string;
}

export default function QuickActionsBar({
  user,
  primaryAction,
  className = "mb-6",
}: QuickActionsBarProps) {
  const pathname = usePathname() || "/";
  const companionItems = getContextualQuickActionItems(pathname, user);

  if (!primaryAction && companionItems.length === 0) {
    return null;
  }

  return (
    <section aria-label="Quick Actions" className={className}>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Quick Actions
        </h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {primaryAction && (
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="h-10 px-3.5 rounded-lg bg-[#3182ce] hover:bg-[#2c5282] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryAction.icon || <Plus className="w-4 h-4 shrink-0" />}
            <span>{primaryAction.label}</span>
          </button>
        )}

        {companionItems.map((item) => {
          const isDashboardNewArticle =
            pathname === "/" && item.href === "/create" && !primaryAction;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={
                isDashboardNewArticle
                  ? "h-10 px-3.5 rounded-lg bg-[#3182ce] hover:bg-[#2c5282] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  : "h-10 px-3 rounded-lg bg-white border border-slate-200 hover:border-[#3182ce] hover:bg-slate-50/80 text-slate-700 hover:text-slate-900 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              }
            >
              <span
                className={
                  isDashboardNewArticle
                    ? "w-6 h-6 rounded-md bg-white/15 flex items-center justify-center shrink-0"
                    : "w-6 h-6 rounded-md bg-[#3182ce]/10 text-[#3182ce] flex items-center justify-center shrink-0"
                }
              >
                <NavIcon name={item.icon} className="w-3.5 h-3.5" />
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
