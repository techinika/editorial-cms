export type PermissionKey =
  | "articles.create"
  | "articles.publish"
  | "articles.edit_any"
  | "articles.delete"
  | "feedback.review"
  | "ideas.manage"
  | "contributors.manage"
  | "comments.moderate"
  | "bytes.manage"
  | "videos.manage"
  | "events.create"
  | "matches.manage"
  | "categories.manage"
  | "assets.manage_all"
  | "analytics.view_all"
  | "partners.manage"
  | "ads.manage"
  | "queries.manage";

export type EditorialRole = "author" | "manager" | "undecided" | "reader";

export interface AuthorPermissionsOverride {
  granted?: PermissionKey[];
  revoked?: PermissionKey[];
}

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  group: "Articles & Publishing" | "Editorial Workflow" | "Content Verticals" | "Operations & Admin";
  elevated?: boolean;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: "articles.create",
    label: "Create & Edit Own Drafts",
    description: "Draft new articles, use AI drafting tools, and upload inline media.",
    group: "Articles & Publishing",
  },
  {
    key: "articles.publish",
    label: "Publish & Unpublish",
    description: "Push own drafts live or revert published articles back to draft.",
    group: "Articles & Publishing",
  },
  {
    key: "articles.edit_any",
    label: "Edit Any Article",
    description: "Open and edit drafts owned by other writers across the newsroom.",
    group: "Articles & Publishing",
    elevated: true,
  },
  {
    key: "articles.delete",
    label: "Delete Articles",
    description: "Permanently remove articles from the CMS.",
    group: "Articles & Publishing",
    elevated: true,
  },
  {
    key: "feedback.review",
    label: "Review & Resolve Feedback",
    description: "Review all pending articles, generate AI editorial feedback, and resolve notes.",
    group: "Editorial Workflow",
  },
  {
    key: "ideas.manage",
    label: "Manage Ideas Pipeline",
    description: "Log, assign, update, and remove story pitches on the editorial board.",
    group: "Editorial Workflow",
  },
  {
    key: "contributors.manage",
    label: "Manage Article Team",
    description: "Add or remove article contributors and reassign primary ownership.",
    group: "Editorial Workflow",
    elevated: true,
  },
  {
    key: "comments.moderate",
    label: "Moderate Reader Comments",
    description: "Inspect comments across all articles, mark read, and delete comments.",
    group: "Editorial Workflow",
  },
  {
    key: "bytes.manage",
    label: "Manage Quick Bytes",
    description: "Create, edit, and publish short-form Quick Bytes updates.",
    group: "Content Verticals",
  },
  {
    key: "videos.manage",
    label: "Manage Videos",
    description: "Create, edit, and publish video entries and thumbnails.",
    group: "Content Verticals",
  },
  {
    key: "events.create",
    label: "Create Events",
    description: "Publish and configure community or tech event pages.",
    group: "Content Verticals",
  },
  {
    key: "matches.manage",
    label: "Manage Article Matches",
    description: "Link articles to featured startups and run company matching.",
    group: "Content Verticals",
  },
  {
    key: "categories.manage",
    label: "Manage Categories",
    description: "Create, rename, and delete editorial taxonomy categories.",
    group: "Operations & Admin",
    elevated: true,
  },
  {
    key: "assets.manage_all",
    label: "Manage All Media Assets",
    description: "View, edit, assign, and delete media uploaded by any team member.",
    group: "Operations & Admin",
    elevated: true,
  },
  {
    key: "analytics.view_all",
    label: "View Newsroom Analytics",
    description: "Access site-wide views, period trends, and multi-author performance stats.",
    group: "Operations & Admin",
  },
  {
    key: "partners.manage",
    label: "Manage Partners",
    description: "Create, update, and deactivate sponsors and commercial partner records.",
    group: "Operations & Admin",
    elevated: true,
  },
  {
    key: "ads.manage",
    label: "Manage Ads & Banners",
    description: "Configure homepage banner ads and top announcement bars.",
    group: "Operations & Admin",
    elevated: true,
  },
  {
    key: "queries.manage",
    label: "Manage Contact Queries",
    description: "Read, triage, and delete inbound messages from the contact form.",
    group: "Operations & Admin",
    elevated: true,
  },
];

export const ALL_PERMISSIONS: PermissionKey[] = PERMISSION_DEFINITIONS.map(
  (p) => p.key,
);

const VALID_PERMISSION_SET = new Set<string>(ALL_PERMISSIONS);

export const PERMISSION_GROUPS: Array<PermissionDefinition["group"]> = [
  "Articles & Publishing",
  "Editorial Workflow",
  "Content Verticals",
  "Operations & Admin",
];

export const ROLE_LABELS: Record<string, string> = {
  author: "Writer",
  manager: "Chief Editor",
  admin: "Administrator",
  undecided: "Undecided",
  reader: "Reader",
};

export const ROLE_DEFAULT_PERMISSIONS: Record<string, PermissionKey[]> = {
  author: [
    "articles.create",
    "articles.publish",
    "bytes.manage",
    "videos.manage",
    "events.create",
    "matches.manage",
  ],
  manager: [
    "articles.create",
    "articles.publish",
    "articles.edit_any",
    "articles.delete",
    "feedback.review",
    "ideas.manage",
    "contributors.manage",
    "comments.moderate",
    "bytes.manage",
    "videos.manage",
    "events.create",
    "matches.manage",
    "categories.manage",
    "assets.manage_all",
    "analytics.view_all",
  ],
  admin: [...ALL_PERMISSIONS],
  undecided: [],
  reader: [],
};

export function isValidPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === "string" && VALID_PERMISSION_SET.has(value);
}

export function normalizePermissionsOverride(
  raw: unknown,
): { granted: PermissionKey[]; revoked: PermissionKey[] } {
  if (!raw || typeof raw !== "object") {
    return { granted: [], revoked: [] };
  }
  const obj = raw as Record<string, unknown>;
  const grantedRaw = Array.isArray(obj.granted) ? obj.granted : [];
  const revokedRaw = Array.isArray(obj.revoked) ? obj.revoked : [];

  const granted = Array.from(new Set(grantedRaw.filter(isValidPermissionKey)));
  const grantedSet = new Set(granted);
  const revoked = Array.from(
    new Set(
      revokedRaw.filter(
        (k): k is PermissionKey => isValidPermissionKey(k) && !grantedSet.has(k),
      ),
    ),
  );
  return { granted, revoked };
}

export function resolveEffectivePermissions(
  role: string | null | undefined,
  isAdmin: boolean,
  override?: unknown,
): PermissionKey[] {
  const normalizedRole = (role || "").toLowerCase();
  if (isAdmin || normalizedRole === "admin") {
    return [...ALL_PERMISSIONS];
  }

  const base = ROLE_DEFAULT_PERMISSIONS[normalizedRole] || [];
  if (normalizedRole === "undecided" || normalizedRole === "reader" || !normalizedRole) {
    return [];
  }

  const { granted, revoked } = normalizePermissionsOverride(override);
  const effective = new Set<PermissionKey>(base);
  for (const key of granted) effective.add(key);
  for (const key of revoked) effective.delete(key);

  return ALL_PERMISSIONS.filter((key) => effective.has(key));
}

export type PermissionSource = "admin" | "role" | "granted" | "revoked" | "none";

export function getPermissionSource(
  permission: PermissionKey,
  role: string | null | undefined,
  isAdmin: boolean,
  override?: unknown,
): PermissionSource {
  const normalizedRole = (role || "").toLowerCase();
  if (isAdmin || normalizedRole === "admin") return "admin";
  if (normalizedRole === "undecided" || normalizedRole === "reader" || !normalizedRole) {
    return "none";
  }

  const { granted, revoked } = normalizePermissionsOverride(override);
  if (granted.includes(permission)) return "granted";
  if (revoked.includes(permission)) return "revoked";

  const defaults = ROLE_DEFAULT_PERMISSIONS[normalizedRole] || [];
  return defaults.includes(permission) ? "role" : "none";
}

export function countCustomOverrides(
  role: string | null | undefined,
  isAdmin: boolean,
  override?: unknown,
): { grantedCount: number; revokedCount: number } {
  if (isAdmin || (role || "").toLowerCase() === "admin") {
    return { grantedCount: 0, revokedCount: 0 };
  }
  const normalizedRole = (role || "").toLowerCase();
  const defaults = new Set(ROLE_DEFAULT_PERMISSIONS[normalizedRole] || []);
  const { granted, revoked } = normalizePermissionsOverride(override);

  return {
    grantedCount: granted.filter((k) => !defaults.has(k)).length,
    revokedCount: revoked.filter((k) => defaults.has(k)).length,
  };
}
