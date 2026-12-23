import { sanitizeHtml, isSafeHttpOrRelativeUrl, generateSlug } from "@/lib/content-parser";
import { EVENT_FORMATS, EVENT_STATUSES, EventFormData, EventFormat, EventStatus } from "@/types/event";

export const EVENT_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FORMAT_SET = new Set<string>(EVENT_FORMATS);
const STATUS_SET = new Set<string>(EVENT_STATUSES);

function trimmedOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toIsoDateOrNull(value: unknown): string | null {
  const raw = trimmedOrNull(value);
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

export function validateEventInput<P extends boolean = false>(
  body: unknown,
  opts?: { partial?: P },
): {
  valid: boolean;
  errors: Record<string, string>;
  value: P extends true ? Partial<EventFormData> : EventFormData;
} {
  const partial = opts?.partial === true;
  const errors: Record<string, string> = {};
  const value: Partial<EventFormData> = {};

  if (!body || typeof body !== "object") {
    return {
      valid: false,
      errors: { _: "Expected a JSON object" },
      value: value as P extends true ? Partial<EventFormData> : EventFormData,
    };
  }

  const input = body as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has("title")) {
    const title = trimmedOrNull(input.title);
    if (!title) {
      errors.title = "Title is required";
    } else if (title.length > 250) {
      errors.title = "Title must be 250 characters or less";
    } else {
      value.title = title;
    }
  }

  if (!partial) {
    const baseTitle = value.title || "event";
    const providedSlug = trimmedOrNull(input.slug);
    value.slug =
      providedSlug && /^[a-z0-9-]+$/i.test(providedSlug)
        ? providedSlug.toLowerCase()
        : `${generateSlug(baseTitle) || "event"}-${Date.now().toString(36)}`;
    value.lang = trimmedOrNull(input.lang) || "english";
    value.views = typeof input.views === "number" && input.views >= 0 ? input.views : 0;
  }

  if (!partial || has("format")) {
    const format = trimmedOrNull(input.format) || "Conference";
    if (!FORMAT_SET.has(format)) {
      errors.format = "Invalid event format";
    } else {
      value.format = format as EventFormat;
    }
  }

  if (!partial || has("status")) {
    const status = trimmedOrNull(input.status) || "Upcoming";
    if (!STATUS_SET.has(status)) {
      errors.status = "Invalid event status";
    } else {
      value.status = status as EventStatus;
    }
  }

  if (!partial || has("publish_status")) {
    const publishStatus = input.publish_status ?? "draft";
    if (publishStatus !== "draft" && publishStatus !== "published") {
      errors.publish_status = "Publish status must be draft or published";
    } else {
      value.publish_status = publishStatus;
    }
  }

  if (!partial || has("location")) {
    const location = trimmedOrNull(input.location);
    if (location && location.length > 250) {
      errors.location = "Location must be 250 characters or less";
    } else {
      value.location = location;
    }
  }

  if (!partial || has("start_date") || has("end_date")) {
    if (!partial || has("start_date")) {
      const startIso = toIsoDateOrNull(input.start_date);
      if (trimmedOrNull(input.start_date) && !startIso) {
        errors.start_date = "Invalid start date";
      } else {
        value.start_date = startIso;
      }
    }
    if (!partial || has("end_date")) {
      const endIso = toIsoDateOrNull(input.end_date);
      if (trimmedOrNull(input.end_date) && !endIso) {
        errors.end_date = "Invalid end date";
      } else {
        value.end_date = endIso;
      }
    }
    if (value.start_date && value.end_date && new Date(value.end_date) < new Date(value.start_date)) {
      errors.end_date = "End date cannot be before start date";
    }
  }

  if (!partial || has("external_link")) {
    const link = trimmedOrNull(input.external_link);
    if (!link) {
      value.external_link = null;
    } else if (link === "register") {
      value.external_link = "register";
    } else if (
      (link.startsWith("http://") || link.startsWith("https://")) &&
      isSafeHttpOrRelativeUrl(link, false)
    ) {
      value.external_link = link;
    } else {
      errors.external_link = "External link must be 'register' or a valid http(s) URL";
    }
  }

  if (!partial || has("organizer_id")) {
    const orgId = trimmedOrNull(input.organizer_id);
    if (orgId && !EVENT_UUID_RE.test(orgId)) {
      errors.organizer_id = "Invalid organizer ID";
    } else {
      value.organizer_id = orgId;
    }
  }

  if (!partial || has("contact_person_id")) {
    const contactId = trimmedOrNull(input.contact_person_id);
    if (contactId && !EVENT_UUID_RE.test(contactId)) {
      errors.contact_person_id = "Invalid contact person ID";
    } else {
      value.contact_person_id = contactId;
    }
  }

  if (!partial || has("seo_description")) {
    const seo = trimmedOrNull(input.seo_description);
    if (seo && seo.length > 300) {
      errors.seo_description = "SEO description must be 300 characters or less";
    } else {
      value.seo_description = seo;
    }
  }

  if (!partial || has("tags")) {
    const tags = trimmedOrNull(input.tags);
    if (tags && tags.length > 400) {
      errors.tags = "Tags must be 400 characters or less";
    } else {
      value.tags = tags;
    }
  }

  if (!partial || has("full_description")) {
    const desc = trimmedOrNull(input.full_description);
    value.full_description = desc ? sanitizeHtml(desc) : null;
  }

  if (!partial || has("is_featured")) {
    if (has("is_featured") && typeof input.is_featured !== "boolean") {
      errors.is_featured = "is_featured must be boolean";
    } else {
      value.is_featured = Boolean(input.is_featured);
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: value as P extends true ? Partial<EventFormData> : EventFormData,
  };
}
