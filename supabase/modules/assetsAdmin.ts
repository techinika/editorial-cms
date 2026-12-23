import { getSupabaseAdminClient } from "../supabase";
import type { Asset, AssetFormData, AssetType } from "@/types/asset";

const ASSET_SELECT = `
  *,
  author:authors!author_id (id, name, image_url)
`;

function isAltTextMissing(message?: string): boolean {
  return Boolean(message && message.toLowerCase().includes("alt_text"));
}

async function getReferencedAssetSets(): Promise<{
  referencedIds: Set<string>;
  referencedUrls: Set<string>;
}> {
  const admin = getSupabaseAdminClient();
  const [articlesRes, articleAssetsRes, authorsRes, startupsRes, bannerAdsRes] =
    await Promise.all([
      admin.from("articles").select("thumbnail_id, image, content"),
      admin.from("article_assets").select("asset_id"),
      admin.from("authors").select("image_ref, image_url"),
      admin.from("featured_startups").select("image_ref"),
      admin.from("banner_ads").select("image_ref, image_url"),
    ]);

  const referencedIds = new Set<string>();
  const referencedUrls = new Set<string>();
  const contentBodies: string[] = [];

  for (const row of articlesRes.data || []) {
    if (row.thumbnail_id) referencedIds.add(row.thumbnail_id);
    if (row.image) referencedUrls.add(row.image);
    if (row.content) contentBodies.push(row.content);
  }
  for (const row of articleAssetsRes.data || []) {
    if (row.asset_id) referencedIds.add(row.asset_id);
  }
  for (const row of authorsRes.data || []) {
    if (row.image_ref) referencedIds.add(row.image_ref);
    if (row.image_url) referencedUrls.add(row.image_url);
  }
  for (const row of startupsRes.data || []) {
    if (row.image_ref) referencedIds.add(row.image_ref);
  }
  for (const row of bannerAdsRes.data || []) {
    if (row.image_ref) referencedIds.add(row.image_ref);
    if (row.image_url) referencedUrls.add(row.image_url);
  }

  // Extract inline media URLs from article HTML bodies
  const urlRegex = /https?:\/\/[^\s"'<>)]+/gi;
  for (const body of contentBodies) {
    const matches = body.match(urlRegex);
    if (matches) {
      for (const m of matches) {
        referencedUrls.add(m);
      }
    }
  }

  return { referencedIds, referencedUrls };
}

export async function listAssetsAdmin(params: {
  type?: AssetType;
  search?: string;
  page?: number;
  limit?: number;
  userId?: string;
  canManageAll: boolean;
  missingAlt?: boolean;
  unusedOnly?: boolean;
}): Promise<{ assets: Asset[]; hasMore: boolean; total: number }> {
  const admin = getSupabaseAdminClient();
  const page = Math.max(0, params.page ?? 0);
  const limit = Math.min(60, Math.max(1, params.limit ?? 20));
  const needsInMemoryFilter = Boolean(params.unusedOnly);

  let query = admin
    .from("assets")
    .select(ASSET_SELECT, { count: "exact" })
    .order("created_at", { ascending: false });

  if (params.type) {
    query = query.eq("type", params.type);
  }
  if (!params.canManageAll && params.userId) {
    query = query.eq("author_id", params.userId);
  }
  if (params.search?.trim()) {
    const q = params.search.trim().replace(/[,%()]/g, " ");
    query = query.or(`name.ilike.%${q}%,url.ilike.%${q}%`);
  }
  if (params.missingAlt) {
    query = query
      .eq("type", "image")
      .or("alt_text.is.null,alt_text.eq.");
  }

  if (!needsInMemoryFilter) {
    const from = page * limit;
    const to = from + limit - 1;
    let { data, count, error } = await query.range(from, to);

    if (error && isAltTextMissing(error.message) && params.missingAlt) {
      // Fallback when alt_text column has not been added yet: all images lack alt text
      const fallback = admin
        .from("assets")
        .select(ASSET_SELECT, { count: "exact" })
        .eq("type", "image")
        .order("created_at", { ascending: false });
      if (!params.canManageAll && params.userId) {
        fallback.eq("author_id", params.userId);
      }
      ({ data, count, error } = await fallback.range(from, to));
    }

    if (error) {
      console.error("Error listing assets:", error);
      return { assets: [], hasMore: false, total: 0 };
    }

    const assets = (data || []) as unknown as Asset[];
    const total = count ?? assets.length;
    return { assets, hasMore: from + assets.length < total, total };
  }

  // Filter unused assets server-side
  const { data: allRows, error } = await query.limit(500);
  if (error) {
    console.error("Error listing unused assets:", error);
    return { assets: [], hasMore: false, total: 0 };
  }

  const { referencedIds, referencedUrls } = await getReferencedAssetSets();
  const filtered = ((allRows || []) as unknown as Asset[]).filter(
    (asset) => !referencedIds.has(asset.id) && !referencedUrls.has(asset.url),
  );

  const from = page * limit;
  const sliced = filtered.slice(from, from + limit);
  return {
    assets: sliced,
    hasMore: from + sliced.length < filtered.length,
    total: filtered.length,
  };
}

export async function createAssetAdmin(data: AssetFormData): Promise<Asset | null> {
  const admin = getSupabaseAdminClient();
  let name = data.name;

  const { data: existing } = await admin
    .from("assets")
    .select("id")
    .eq("name", name)
    .maybeSingle();

  if (existing) {
    const ext = name.includes(".") ? "." + name.split(".").pop() : "";
    const base = ext ? name.slice(0, -ext.length) : name;
    name = `${base}_${Date.now()}${ext}`;
  }

  const payload: Record<string, unknown> = {
    name,
    url: data.url,
    type: data.type,
    author_id: data.author_id || null,
  };
  if (data.alt_text !== undefined) {
    payload.alt_text = data.alt_text || null;
  }

  let { data: asset, error } = await admin
    .from("assets")
    .insert(payload)
    .select(ASSET_SELECT)
    .single();

  if (error && isAltTextMissing(error.message)) {
    delete payload.alt_text;
    ({ data: asset, error } = await admin
      .from("assets")
      .insert(payload)
      .select(ASSET_SELECT)
      .single());
  }

  if (error) {
    console.error("Error creating asset:", error);
    return null;
  }

  return asset as unknown as Asset;
}

export async function getAssetAdminById(id: string): Promise<Asset | null> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("assets")
    .select(ASSET_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as Asset;
}

export async function updateAssetAdmin(
  id: string,
  data: Partial<AssetFormData>,
): Promise<Asset | null> {
  const admin = getSupabaseAdminClient();
  const payload: Record<string, unknown> = {
    ...data,
    updated_at: new Date().toISOString(),
  };

  let { data: asset, error } = await admin
    .from("assets")
    .update(payload)
    .eq("id", id)
    .select(ASSET_SELECT)
    .single();

  if (error && isAltTextMissing(error.message)) {
    delete payload.alt_text;
    ({ data: asset, error } = await admin
      .from("assets")
      .update(payload)
      .eq("id", id)
      .select(ASSET_SELECT)
      .single());
  }

  if (error) {
    console.error("Error updating asset:", error);
    return null;
  }
  return asset as unknown as Asset;
}

export async function deleteAssetAdmin(id: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("assets").delete().eq("id", id);
  if (error) {
    console.error("Error deleting asset:", error);
    return false;
  }
  return true;
}

export async function linkArticleAssetAdmin(
  articleId: string,
  assetId: string,
): Promise<void> {
  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("article_assets").insert({
    article_id: articleId,
    asset_id: assetId,
  });
  if (error) {
    console.error("Error linking article asset:", error);
  }
}

export async function cleanupUnusedAssetsAdmin(opts: {
  userId: string;
  canManageAll: boolean;
  assetIds?: string[];
}): Promise<{ deletedCount: number }> {
  const admin = getSupabaseAdminClient();
  let query = admin.from("assets").select("id, url, author_id");

  if (!opts.canManageAll) {
    query = query.eq("author_id", opts.userId);
  }
  if (opts.assetIds && opts.assetIds.length > 0) {
    query = query.in("id", opts.assetIds);
  }

  const { data: candidates, error } = await query.limit(200);
  if (error || !candidates || candidates.length === 0) {
    return { deletedCount: 0 };
  }

  const { referencedIds, referencedUrls } = await getReferencedAssetSets();
  const unusedIds = candidates
    .filter((a) => !referencedIds.has(a.id) && !referencedUrls.has(a.url))
    .map((a) => a.id);

  if (unusedIds.length === 0) {
    return { deletedCount: 0 };
  }

  const { error: delError } = await admin.from("assets").delete().in("id", unusedIds);
  if (delError) {
    console.error("Error cleaning up unused assets:", delError);
    return { deletedCount: 0 };
  }

  return { deletedCount: unusedIds.length };
}
