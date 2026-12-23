import { sanitizeHtml, isSafeHttpOrRelativeUrl, generateSlug } from "@/lib/content-parser";
import type { ArticleFormData, ArticleStatus, Block, TOCEntry } from "@/types/article";
import type { AssetFormData, AssetType } from "@/types/asset";
import type { ContentType } from "@/types/idea";
import type { BannerAdFormData, BannerLocation, BannerType } from "@/types/banner-ad";
import type { TopBannerFormData } from "@/types/top-banner";

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_STATUSES = new Set<ArticleStatus>(["draft", "published", "cancelled"]);
const VALID_ASSET_TYPES = new Set<AssetType>(["image", "video", "doc"]);
const VALID_BANNER_TYPES = new Set<BannerType>(["square", "vertical", "horizontal"]);
const VALID_BANNER_LOCATIONS = new Set<BannerLocation>(["sidebar", "article_inline"]);

function trimmedOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toIsoOrNull(value: unknown): { iso: string | null; invalid: boolean } {
  const raw = trimmedOrNull(value);
  if (!raw) return { iso: null, invalid: false };
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return { iso: null, invalid: true };
  return { iso: new Date(parsed).toISOString(), invalid: false };
}

export function extractTocFromHtmlServer(html: string): TOCEntry[] {
  const toc: TOCEntry[] = [];
  const regex = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const level = Number(match[1]) || 2;
    const text = match[2].replace(/<[^>]+>/g, "").trim();
    if (text) {
      toc.push({ slug: generateSlug(text), level, title: text });
    }
  }
  return toc;
}

export function extractTocFromBlocks(blocks: Block[]): TOCEntry[] {
  return blocks
    .filter((b) => b.type === "heading" && b.content?.trim())
    .map((b) => ({
      slug: generateSlug(b.content),
      level: Math.min(6, Math.max(1, Number(b.level) || 2)),
      title: b.content.trim(),
    }));
}

export function validateArticleInput<P extends boolean = false>(
  body: unknown,
  opts?: { partial?: P },
): {
  valid: boolean;
  errors: Record<string, string>;
  value: P extends true ? Partial<ArticleFormData> : ArticleFormData;
  changeNote?: string;
  autosave?: boolean;
} {
  const partial = opts?.partial === true;
  const errors: Record<string, string> = {};
  const value: Partial<ArticleFormData> = {};

  if (!body || typeof body !== "object") {
    return {
      valid: false,
      errors: { _: "Expected a JSON object" },
      value: value as P extends true ? Partial<ArticleFormData> : ArticleFormData,
    };
  }

  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("title")) {
    const title = trimmedOrNull(input.title);
    if (!title) {
      errors.title = "Title is required";
    } else if (title.length > 300) {
      errors.title = "Title must be 300 characters or less";
    } else {
      value.title = title;
    }
  }

  if (!partial || has("content")) {
    const rawContent = typeof input.content === "string" ? input.content : "";
    value.content = rawContent ? sanitizeHtml(rawContent) : "";
  }

  if (has("blocks")) {
    if (input.blocks === null) {
      value.blocks = null;
    } else if (Array.isArray(input.blocks)) {
      value.blocks = input.blocks as Block[];
    } else {
      errors.blocks = "Blocks must be an array or null";
    }
  }

  if (!partial || has("status")) {
    const status = (input.status ?? "draft") as ArticleStatus;
    if (!VALID_STATUSES.has(status)) {
      errors.status = "Invalid status";
    } else {
      value.status = status;
    }
  }

  if (has("category_id")) {
    const cid = trimmedOrNull(input.category_id);
    if (cid && !UUID_RE.test(cid)) errors.category_id = "Invalid category ID";
    else value.category_id = cid;
  }

  if (has("thumbnail_id")) {
    const tid = trimmedOrNull(input.thumbnail_id);
    if (tid && !UUID_RE.test(tid)) errors.thumbnail_id = "Invalid thumbnail ID";
    else value.thumbnail_id = tid;
  }

  if (has("author_id")) {
    const aid = trimmedOrNull(input.author_id);
    if (aid && !UUID_RE.test(aid)) errors.author_id = "Invalid author ID";
    else value.author_id = aid;
  }

  if (has("partner_id")) {
    const pid = trimmedOrNull(input.partner_id);
    if (pid && !UUID_RE.test(pid)) errors.partner_id = "Invalid partner ID";
    else value.partner_id = pid;
  }

  if (has("image")) {
    const img = trimmedOrNull(input.image);
    if (img && !isSafeHttpOrRelativeUrl(img, false)) {
      errors.image = "Invalid image URL";
    } else {
      value.image = img;
    }
  }

  if (has("summary")) value.summary = trimmedOrNull(input.summary) ?? "";
  if (has("tags")) value.tags = trimmedOrNull(input.tags) ?? "";
  if (has("read_time")) value.read_time = trimmedOrNull(input.read_time) ?? "5 min";
  if (has("feedback")) value.feedback = trimmedOrNull(input.feedback);
  if (has("author_name")) value.author_name = trimmedOrNull(input.author_name);
  if (has("lang")) value.lang = trimmedOrNull(input.lang) || "english";
  if (has("sponsored")) value.sponsored = Boolean(input.sponsored);
  if (has("content_type")) {
    const ct = input.content_type as ContentType;
    if (ct !== "editorial" && ct !== "commercial") {
      errors.content_type = "Invalid content_type";
    } else {
      value.content_type = ct;
    }
  }

  if (has("scheduled_at")) {
    const { iso, invalid } = toIsoOrNull(input.scheduled_at);
    if (invalid) {
      errors.scheduled_at = "Invalid scheduled date";
    } else {
      value.scheduled_at = iso;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: value as P extends true ? Partial<ArticleFormData> : ArticleFormData,
    changeNote: trimmedOrNull(input.changeNote) ?? undefined,
    autosave: input.autosave === true,
  };
}

export function validateCategoryInput(
  body: unknown,
  partial = false,
): { valid: boolean; errors: Record<string, string>; value: { name?: string; description?: string | null; lang?: string } } {
  const errors: Record<string, string> = {};
  const value: { name?: string; description?: string | null; lang?: string } = {};
  if (!body || typeof body !== "object") {
    return { valid: false, errors: { _: "Expected a JSON object" }, value };
  }
  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("name")) {
    const name = trimmedOrNull(input.name);
    if (!name) errors.name = "Category name is required";
    else if (name.length > 100) errors.name = "Name must be 100 characters or less";
    else value.name = name;
  }
  if (!partial || has("description")) {
    const desc = trimmedOrNull(input.description);
    if (desc && desc.length > 500) errors.description = "Description too long";
    else value.description = desc;
  }
  if (has("lang")) {
    value.lang = trimmedOrNull(input.lang) || "english";
  }
  return { valid: Object.keys(errors).length === 0, errors, value };
}

export function validateAssetInput<P extends boolean = false>(
  body: unknown,
  opts?: { partial?: P },
): { valid: boolean; errors: Record<string, string>; value: Partial<AssetFormData> } {
  const partial = opts?.partial === true;
  const errors: Record<string, string> = {};
  const value: Partial<AssetFormData> = {};
  if (!body || typeof body !== "object") {
    return { valid: false, errors: { _: "Expected a JSON object" }, value };
  }
  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("name")) {
    const name = trimmedOrNull(input.name);
    if (!name) errors.name = "Asset name is required";
    else if (name.length > 200) errors.name = "Name must be 200 characters or less";
    else value.name = name;
  }
  if (!partial || has("url")) {
    const url = trimmedOrNull(input.url);
    if (!url || !isSafeHttpOrRelativeUrl(url, false)) {
      errors.url = "Valid http(s) URL is required";
    } else {
      value.url = url;
    }
  }
  if (!partial || has("type")) {
    const type = input.type as AssetType;
    if (!VALID_ASSET_TYPES.has(type)) errors.type = "Invalid asset type";
    else value.type = type;
  }
  if (has("alt_text")) {
    const alt = trimmedOrNull(input.alt_text);
    if (alt && alt.length > 300) errors.alt_text = "Alt text must be 300 characters or less";
    else value.alt_text = alt;
  }
  return { valid: Object.keys(errors).length === 0, errors, value };
}

export function validateBannerAdInput(
  body: unknown,
  partial = false,
): { valid: boolean; errors: Record<string, string>; value: Partial<BannerAdFormData> } {
  const errors: Record<string, string> = {};
  const value: Partial<BannerAdFormData> = {};
  if (!body || typeof body !== "object") {
    return { valid: false, errors: { _: "Expected a JSON object" }, value };
  }
  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("title")) {
    const title = trimmedOrNull(input.title);
    if (!title) errors.title = "Title is required";
    else value.title = title;
  }
  if (!partial || has("link_url")) {
    const link = trimmedOrNull(input.link_url);
    if (!link || !isSafeHttpOrRelativeUrl(link, false)) {
      errors.link_url = "Valid http(s) destination URL is required";
    } else {
      value.link_url = link;
    }
  }
  if (has("image_url")) {
    const imgUrl = trimmedOrNull(input.image_url);
    if (imgUrl && !isSafeHttpOrRelativeUrl(imgUrl, false)) {
      errors.image_url = "Invalid image URL";
    } else {
      value.image_url = imgUrl ?? undefined;
    }
  }
  if (has("image_ref")) {
    const ref = trimmedOrNull(input.image_ref);
    if (ref && !UUID_RE.test(ref)) errors.image_ref = "Invalid image reference";
    else value.image_ref = ref ?? undefined;
  }
  if (has("related_company")) {
    const comp = trimmedOrNull(input.related_company);
    if (comp && !UUID_RE.test(comp)) errors.related_company = "Invalid company reference";
    else value.related_company = comp ?? undefined;
  }
  if (has("location")) {
    const loc = input.location as BannerLocation;
    if (!VALID_BANNER_LOCATIONS.has(loc)) errors.location = "Invalid location";
    else value.location = loc;
  }
  if (has("banner_type")) {
    const bt = input.banner_type as BannerType;
    if (!VALID_BANNER_TYPES.has(bt)) errors.banner_type = "Invalid banner type";
    else value.banner_type = bt;
  }
  if (has("description")) value.description = trimmedOrNull(input.description) ?? undefined;
  if (has("target_pages")) value.target_pages = trimmedOrNull(input.target_pages) ?? undefined;
  if (has("target_categories")) value.target_categories = trimmedOrNull(input.target_categories) ?? undefined;
  if (has("is_active")) value.is_active = Boolean(input.is_active);
  if (has("display_order")) value.display_order = Number(input.display_order) || 0;
  if (has("max_views")) value.max_views = Math.max(0, Number(input.max_views) || 0);
  if (has("start_date")) value.start_date = trimmedOrNull(input.start_date) ?? undefined;
  if (has("end_date")) value.end_date = trimmedOrNull(input.end_date) ?? undefined;

  return { valid: Object.keys(errors).length === 0, errors, value };
}

export function validateTopBannerInput(
  body: unknown,
  partial = false,
): { valid: boolean; errors: Record<string, string>; value: Partial<TopBannerFormData> } {
  const errors: Record<string, string> = {};
  const value: Partial<TopBannerFormData> = {};
  if (!body || typeof body !== "object") {
    return { valid: false, errors: { _: "Expected a JSON object" }, value };
  }
  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("title")) {
    const title = trimmedOrNull(input.title);
    if (!title) errors.title = "Title is required";
    else value.title = title;
  }
  if (!partial || has("content")) {
    const content = trimmedOrNull(input.content);
    if (!content) errors.content = "Content is required";
    else value.content = content;
  }
  if (!partial || has("start_date")) {
    const { iso, invalid } = toIsoOrNull(input.start_date);
    if (invalid || (!partial && !iso)) errors.start_date = "Valid start date required";
    else if (iso) value.start_date = iso;
  }
  if (!partial || has("end_date")) {
    const { iso, invalid } = toIsoOrNull(input.end_date);
    if (invalid || (!partial && !iso)) errors.end_date = "Valid end date required";
    else if (iso) value.end_date = iso;
  }
  if (has("link_url")) {
    const url = trimmedOrNull(input.link_url);
    if (url && !isSafeHttpOrRelativeUrl(url, true)) errors.link_url = "Invalid link URL";
    else value.link_url = url ?? undefined;
  }
  if (has("link_text")) value.link_text = trimmedOrNull(input.link_text) ?? undefined;
  if (has("background_color")) value.background_color = trimmedOrNull(input.background_color) ?? undefined;
  if (has("text_color")) value.text_color = trimmedOrNull(input.text_color) ?? undefined;
  if (has("is_active")) value.is_active = Boolean(input.is_active);
  if (has("display_order")) value.display_order = Number(input.display_order) || 0;

  return { valid: Object.keys(errors).length === 0, errors, value };
}
