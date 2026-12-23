import { AuthResult, hasPermission, isAdminRole } from "@/lib/auth";
import type { PermissionKey } from "@/lib/permissions";

export type NavIconKey =
  | "articles"
  | "create"
  | "ideas"
  | "pending"
  | "stats"
  | "bytes"
  | "videos"
  | "events"
  | "matches"
  | "assets"
  | "categories"
  | "comments"
  | "partners"
  | "companies"
  | "ads"
  | "queries"
  | "authors";

export interface NavItemConfig {
  href: string;
  label: string;
  shortLabel?: string;
  icon: NavIconKey;
  group: "primary" | "editorial" | "library" | "operations";
  permission?: PermissionKey;
  adminOnly?: boolean;
}

export const CMS_NAV_ITEMS: NavItemConfig[] = [
  {
    href: "/",
    label: "Articles",
    icon: "articles",
    group: "primary",
  },
  {
    href: "/ideas",
    label: "Editorial Ideas",
    shortLabel: "Ideas",
    icon: "ideas",
    group: "primary",
  },
  {
    href: "/pending",
    label: "Pending Review",
    shortLabel: "Pending",
    icon: "pending",
    group: "primary",
  },
  {
    href: "/stats",
    label: "Stats",
    icon: "stats",
    group: "primary",
  },
  {
    href: "/create",
    label: "New Article",
    icon: "create",
    group: "editorial",
    permission: "articles.create",
  },
  {
    href: "/bytes",
    label: "Quick Bytes",
    icon: "bytes",
    group: "editorial",
    permission: "bytes.manage",
  },
  {
    href: "/videos",
    label: "Videos",
    icon: "videos",
    group: "editorial",
    permission: "videos.manage",
  },
  {
    href: "/events/new",
    label: "New Event",
    icon: "events",
    group: "editorial",
    permission: "events.create",
  },
  {
    href: "/article-companies",
    label: "Article Matches",
    icon: "matches",
    group: "editorial",
    permission: "matches.manage",
  },
  {
    href: "/assets",
    label: "Assets",
    icon: "assets",
    group: "library",
  },
  {
    href: "/categories",
    label: "Categories",
    icon: "categories",
    group: "library",
    permission: "categories.manage",
  },
  {
    href: "/comments",
    label: "Comments",
    icon: "comments",
    group: "library",
  },
  {
    href: "/events",
    label: "Events",
    icon: "events",
    group: "operations",
    adminOnly: true,
  },
  {
    href: "/companies",
    label: "Companies",
    icon: "companies",
    group: "operations",
    adminOnly: true,
  },
  {
    href: "/partners",
    label: "Partners",
    icon: "partners",
    group: "operations",
    permission: "partners.manage",
  },
  {
    href: "/ads",
    label: "Ads & Banners",
    icon: "ads",
    group: "operations",
    permission: "ads.manage",
  },
  {
    href: "/queries",
    label: "Contact Queries",
    icon: "queries",
    group: "operations",
    permission: "queries.manage",
  },
  {
    href: "/authors",
    label: "Roles & Permissions",
    icon: "authors",
    group: "operations",
    adminOnly: true,
  },
];

export function canAccessNavItem(
  user: AuthResult | undefined,
  item: NavItemConfig,
): boolean {
  if (item.adminOnly) return isAdminRole(user);
  if (item.permission) return hasPermission(user, item.permission);
  return true;
}

export function getVisibleNavItems(user?: AuthResult): NavItemConfig[] {
  return CMS_NAV_ITEMS.filter((item) => canAccessNavItem(user, item));
}

export function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/" || href === "/events") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

const CONTEXTUAL_COMPANIONS: Record<string, string[]> = {
  "/": [
    "/create",
    "/pending",
    "/ideas",
    "/bytes",
    "/videos",
    "/events/new",
    "/events",
    "/companies",
    "/article-companies",
    "/stats",
    "/assets",
    "/categories",
    "/comments",
    "/partners",
    "/ads",
    "/queries",
    "/authors",
  ],
  "/pending": ["/", "/create", "/ideas", "/comments", "/stats"],
  "/comments": ["/", "/create", "/pending", "/ideas", "/stats"],
  "/ideas": ["/", "/create", "/pending", "/partners", "/article-companies"],
  "/article-companies": ["/", "/companies", "/create", "/ideas", "/partners"],
  "/bytes": ["/", "/create", "/videos", "/assets", "/stats"],
  "/videos": ["/", "/create", "/bytes", "/assets", "/stats"],
  "/events/new": ["/events", "/", "/create", "/companies", "/article-companies"],
  "/events": ["/events/new", "/", "/companies", "/partners", "/assets"],
  "/companies": ["/", "/article-companies", "/events", "/ads", "/partners"],
  "/assets": ["/", "/create", "/bytes", "/videos", "/categories"],
  "/categories": ["/", "/create", "/assets", "/article-companies", "/stats"],
  "/stats": ["/", "/create", "/pending", "/comments", "/assets"],
  "/ads": ["/", "/companies", "/partners", "/assets", "/stats"],
  "/partners": ["/", "/companies", "/ideas", "/ads", "/article-companies"],
  "/queries": ["/", "/comments", "/ads", "/partners", "/stats"],
  "/authors": ["/", "/events", "/companies", "/stats", "/queries"],
};

export function getContextualQuickActionItems(
  pathname: string,
  user?: AuthResult,
): NavItemConfig[] {
  const normalized =
    pathname === "/"
      ? "/"
      : Object.keys(CONTEXTUAL_COMPANIONS)
          .filter((route) => route !== "/" && isRouteActive(pathname, route))
          .sort((a, b) => b.length - a.length)[0] || "/";

  const targetHrefs =
    CONTEXTUAL_COMPANIONS[normalized] || ["/", "/create", "/pending", "/assets", "/stats"];

  const itemMap = new Map(CMS_NAV_ITEMS.map((item) => [item.href, item]));
  const items: NavItemConfig[] = [];

  for (const href of targetHrefs) {
    if (normalized !== "/" && href === normalized) continue;
    const item = itemMap.get(href);
    if (!item || !canAccessNavItem(user, item)) continue;
    items.push(
      href === "/stats"
        ? {
            ...item,
            label: hasPermission(user, "analytics.view_all")
              ? "Analytics"
              : "My Stats",
          }
        : item,
    );
  }

  return items;
}
