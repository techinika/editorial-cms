import { safeHttpUrl, slugify } from "@/lib/idea";

export const COMPANY_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface CompanyInput {
  name: string;
  slug: string;
  description: string | null;
  industry: string | null;
  website: string | null;
  tags: string | null;
  image_ref: string | null;
}

function trimmedOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function validateCompanyInput<P extends boolean = false>(
  body: unknown,
  opts?: { partial?: P },
): {
  valid: boolean;
  errors: Record<string, string>;
  value: P extends true ? Partial<CompanyInput> : CompanyInput;
} {
  const partial = opts?.partial === true;
  const errors: Record<string, string> = {};
  const value: Partial<CompanyInput> = {};

  if (!body || typeof body !== "object") {
    return {
      valid: false,
      errors: { _: "Expected a JSON object" },
      value: value as P extends true ? Partial<CompanyInput> : CompanyInput,
    };
  }

  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("name")) {
    const name = trimmedOrNull(input.name);
    if (!name) {
      errors.name = "Company name is required";
    } else if (name.length > 200) {
      errors.name = "Company name must be 200 characters or less";
    } else {
      value.name = name;
    }
  }

  if (has("slug") || (!partial && value.name)) {
    const rawSlug = trimmedOrNull(input.slug);
    const derived = rawSlug ? slugify(rawSlug) : value.name ? slugify(value.name) : "";
    if (!derived) {
      errors.slug = "Slug must contain letters or numbers";
    } else if (derived.length > 100) {
      errors.slug = "Slug must be 100 characters or less";
    } else if (!SLUG_FORMAT.test(derived)) {
      errors.slug = "Use lowercase letters, numbers, and dashes";
    } else {
      value.slug = derived;
    }
  }

  if (!partial || has("description")) {
    const desc = trimmedOrNull(input.description);
    if (desc && desc.length > 2000) {
      errors.description = "Description must be 2000 characters or less";
    } else {
      value.description = desc;
    }
  }

  if (!partial || has("industry")) {
    const industry = trimmedOrNull(input.industry);
    if (industry && industry.length > 120) {
      errors.industry = "Industry must be 120 characters or less";
    } else {
      value.industry = industry;
    }
  }

  if (!partial || has("tags")) {
    const tags = trimmedOrNull(input.tags);
    if (tags && tags.length > 300) {
      errors.tags = "Tags must be 300 characters or less";
    } else {
      value.tags = tags;
    }
  }

  if (!partial || has("website")) {
    const rawWebsite = trimmedOrNull(input.website);
    if (!rawWebsite) {
      value.website = null;
    } else {
      const safe = safeHttpUrl(rawWebsite);
      if (!safe) {
        errors.website = "Website must start with http:// or https://";
      } else {
        value.website = safe;
      }
    }
  }

  if (!partial || has("image_ref")) {
    const imageRef = trimmedOrNull(input.image_ref);
    if (imageRef && !COMPANY_UUID_RE.test(imageRef)) {
      errors.image_ref = "Invalid asset image reference";
    } else {
      value.image_ref = imageRef;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: value as P extends true ? Partial<CompanyInput> : CompanyInput,
  };
}
