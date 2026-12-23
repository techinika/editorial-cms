import { getSupabase, getSupabaseAdminClient } from "../supabase";
import { CompanyOption } from "@/types/article-company";
import type { CompanyInput } from "@/lib/company-validation";

const companySelect =
  "id, name, slug, description, industry, image_ref, image:assets!image_ref(id, url)";

const adminCompanySelect =
  "id, created_at, name, slug, description, industry, website, tags, image_ref, image:assets!image_ref(id, url)";

export interface AdminCompanyRecord extends CompanyOption {
  created_at: string;
  website: string | null;
  tags: string | null;
  article_count?: number;
}

export const getCompanies = async (
  limit = 50,
): Promise<CompanyOption[]> => {
  try {
    const { data, error } = await getSupabase()
      .from("featured_startups")
      .select(companySelect)
      .order("name", { ascending: true })
      .limit(limit);

    if (error) {
      console.error("Error fetching companies:", error);
      return [];
    }

    return (data || []) as unknown as CompanyOption[];
  } catch (err) {
    console.error("An unexpected error occurred:", err);
    return [];
  }
};

export const searchCompanies = async (
  query: string,
): Promise<CompanyOption[]> => {
  if (!query.trim()) {
    return getCompanies();
  }

  const clean = query.trim().replace(/[%_,()]/g, "");
  if (!clean) return getCompanies();

  try {
    const { data, error } = await getSupabase()
      .from("featured_startups")
      .select(companySelect)
      .or(`name.ilike.%${clean}%,description.ilike.%${clean}%`)
      .order("name", { ascending: true })
      .limit(50);

    if (error) {
      console.error("Error searching companies:", error);
      return [];
    }

    return (data || []) as unknown as CompanyOption[];
  } catch (err) {
    console.error("An unexpected error occurred:", err);
    return [];
  }
};

export async function listCompaniesAdmin(opts?: {
  search?: string;
  industry?: string;
}): Promise<AdminCompanyRecord[]> {
  const admin = getSupabaseAdminClient();
  let query = admin
    .from("featured_startups")
    .select(adminCompanySelect)
    .order("created_at", { ascending: false })
    .limit(200);

  if (opts?.industry && opts.industry !== "all") {
    query = query.eq("industry", opts.industry);
  }
  if (opts?.search?.trim()) {
    const q = opts.search.trim().replace(/[%_,()]/g, "");
    if (q) {
      query = query.or(
        `name.ilike.%${q}%,description.ilike.%${q}%,industry.ilike.%${q}%,tags.ilike.%${q}%`,
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error listing companies:", error);
    throw new Error("Failed to load companies");
  }

  const companies = (data || []) as unknown as AdminCompanyRecord[];
  if (companies.length === 0) return [];

  const companyIds = companies.map((c) => c.id);
  const { data: matchRows } = await admin
    .from("article_companies")
    .select("company_id")
    .in("company_id", companyIds);

  const counts = new Map<string, number>();
  for (const row of matchRows || []) {
    const cid = (row as { company_id: string }).company_id;
    counts.set(cid, (counts.get(cid) || 0) + 1);
  }

  return companies.map((company) => ({
    ...company,
    article_count: counts.get(company.id) || 0,
  }));
}

export async function createCompanyAdmin(
  input: CompanyInput,
): Promise<{ company: AdminCompanyRecord | null; conflict?: boolean }> {
  const admin = getSupabaseAdminClient();

  const { data, error } = await admin
    .from("featured_startups")
    .insert({
      name: input.name,
      slug: input.slug,
      description: input.description,
      industry: input.industry,
      website: input.website,
      tags: input.tags,
      image_ref: input.image_ref,
    })
    .select(adminCompanySelect)
    .single();

  if (error) {
    if (error.code === "23505") {
      return { company: null, conflict: true };
    }
    console.error("Error creating company:", error);
    return { company: null };
  }

  return {
    company: {
      ...(data as unknown as AdminCompanyRecord),
      article_count: 0,
    },
  };
}

export async function updateCompanyAdmin(
  id: string,
  patch: Partial<CompanyInput>,
): Promise<{ company: AdminCompanyRecord | null; conflict?: boolean }> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("featured_startups")
    .update(patch)
    .eq("id", id)
    .select(adminCompanySelect)
    .single();

  if (error) {
    if (error.code === "23505") {
      return { company: null, conflict: true };
    }
    console.error("Error updating company:", error);
    return { company: null };
  }

  return { company: data as unknown as AdminCompanyRecord };
}

export async function deleteCompanyAdmin(id: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const { error } = await admin
    .from("featured_startups")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting company:", error);
    return false;
  }
  return true;
}
