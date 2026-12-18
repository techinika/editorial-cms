"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, FileText, Menu, X } from "lucide-react";
import { AuthResult } from "@/lib/auth";
import {
  getVisibleNavItems,
  isRouteActive,
  NavItemConfig,
} from "@/lib/navigation";
import UserNav from "@/components/UserNav";
import { NavIcon } from "@/components/NavIcon";

interface TopNavbarProps {
  title?: string;
  user?: AuthResult;
}

const GROUP_LABELS: Record<
  Exclude<NavItemConfig["group"], "primary">,
  string
> = {
  editorial: "Editorial & Formats",
  library: "Library & Moderation",
  operations: "Operations & Admin",
};

export default function TopNavbar({ title, user }: TopNavbarProps) {
  const pathname = usePathname() || "/";
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = getVisibleNavItems(user);
  const primaryItems = visibleItems.filter((item) => item.group === "primary");
  const secondaryGroups = (["editorial", "library", "operations"] as const)
    .map((group) => ({
      group,
      label: GROUP_LABELS[group],
      items: visibleItems.filter((item) => item.group === group),
    }))
    .filter((entry) => entry.items.length > 0);

  const isSecondaryActive = secondaryGroups.some((g) =>
    g.items.some((item) => isRouteActive(pathname, item.href)),
  );

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group"
          >
            <span className="w-8 h-8 rounded-md bg-[#3182ce] group-hover:bg-[#2c5282] transition-colors flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-white" />
            </span>
            <span className="text-sm font-semibold text-slate-900">
              Editorial CMS
            </span>
          </Link>

          {title && (
            <>
              <span className="text-slate-300 text-sm shrink-0">/</span>
              <h1 className="text-sm font-medium text-slate-600 truncate">
                {title}
              </h1>
            </>
          )}
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1"
        >
          {primaryItems.map((item) => {
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <NavIcon
                  name={item.icon}
                  className={`w-4 h-4 ${active ? "text-[#3182ce]" : "text-slate-400"}`}
                />
                <span>{item.shortLabel || item.label}</span>
              </Link>
            );
          })}

          {secondaryGroups.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isSecondaryActive || moreOpen
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
              >
                <span>Sections</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {moreOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMoreOpen(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-lg shadow-lg border border-slate-200 py-2 z-50"
                  >
                    {secondaryGroups.map((group, idx) => (
                      <div
                        key={group.group}
                        className={
                          idx > 0
                            ? "mt-1.5 pt-1.5 border-t border-slate-100"
                            : ""
                        }
                      >
                        <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {group.label}
                        </p>
                        {group.items.map((item) => {
                          const active = isRouteActive(pathname, item.href);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setMoreOpen(false)}
                              className={`flex items-center gap-2.5 px-3.5 py-1.5 text-sm transition-colors ${
                                active
                                  ? "bg-[#3182ce]/10 text-[#3182ce] font-medium"
                                  : "text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <NavIcon
                                name={item.icon}
                                className={`w-4 h-4 ${active ? "text-[#3182ce]" : "text-slate-400"}`}
                              />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
          <UserNav user={user} />
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 shadow-md px-4 py-3 max-h-[80vh] overflow-y-auto">
          <div className="space-y-4">
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Workspace
              </p>
              <div className="grid grid-cols-2 gap-1">
                {primaryItems.map((item) => {
                  const active = isRouteActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-md text-sm font-medium ${
                        active
                          ? "bg-[#3182ce]/10 text-[#3182ce]"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <NavIcon name={item.icon} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {secondaryGroups.map((group) => (
              <div key={group.group}>
                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((item) => {
                    const active = isRouteActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-md text-sm font-medium ${
                          active
                            ? "bg-[#3182ce]/10 text-[#3182ce]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <NavIcon name={item.icon} className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
