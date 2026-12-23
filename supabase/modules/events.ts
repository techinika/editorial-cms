import { EventFormData, Event, EventRecord } from "@/types/event";
import { getSupabase, getSupabaseAdminClient } from "../supabase";
import { sanitizeHtml } from "@/lib/content-parser";

export const createEvent = async (
  data: EventFormData,
): Promise<Event | null> => {
  try {
    const { data: event, error } = await getSupabase()
      .from("events")
      .insert({
        ...data,
        full_description: data.full_description
          ? sanitizeHtml(data.full_description)
          : null,
      })
      .select("id, title, slug")
      .single();

    if (error) {
      console.error("Error creating event:", error);
      return null;
    }

    return event as Event;
  } catch (err) {
    console.error("An unexpected error occurred:", err);
    return null;
  }
};

async function enrichEventsRelations(
  rows: EventRecord[],
): Promise<EventRecord[]> {
  if (rows.length === 0) return [];
  const admin = getSupabaseAdminClient();

  const organizerIds = Array.from(
    new Set(rows.map((r) => r.organizer_id).filter((id): id is string => Boolean(id))),
  );
  const contactIds = Array.from(
    new Set(rows.map((r) => r.contact_person_id).filter((id): id is string => Boolean(id))),
  );

  const [orgsRes, authorsRes] = await Promise.all([
    organizerIds.length > 0
      ? admin.from("featured_startups").select("id, name, slug").in("id", organizerIds)
      : Promise.resolve({ data: [] as Array<{ id: string; name: string; slug: string | null }> }),
    contactIds.length > 0
      ? admin.from("authors").select("id, name").in("id", contactIds)
      : Promise.resolve({ data: [] as Array<{ id: string; name: string }> }),
  ]);

  const orgMap = new Map(
    (orgsRes.data || []).map((o) => [o.id, o]),
  );
  const authorMap = new Map(
    (authorsRes.data || []).map((a) => [a.id, a]),
  );

  return rows.map((row) => ({
    ...row,
    organizer: row.organizer_id ? orgMap.get(row.organizer_id) || null : null,
    contact_person: row.contact_person_id
      ? authorMap.get(row.contact_person_id) || null
      : null,
  }));
}

export async function listEventsAdmin(opts?: {
  search?: string;
  publishStatus?: string;
  status?: string;
  limit?: number;
}): Promise<EventRecord[]> {
  const admin = getSupabaseAdminClient();
  let query = admin
    .from("events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(opts?.limit ?? 100);

  if (opts?.publishStatus && opts.publishStatus !== "all") {
    query = query.eq("publish_status", opts.publishStatus);
  }
  if (opts?.status && opts.status !== "all") {
    query = query.eq("status", opts.status);
  }
  if (opts?.search?.trim()) {
    const q = opts.search.trim().replace(/[%_,()]/g, "");
    if (q) {
      query = query.or(
        `title.ilike.%${q}%,location.ilike.%${q}%,tags.ilike.%${q}%`,
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error listing events:", error);
    throw new Error("Failed to load events");
  }

  return enrichEventsRelations((data || []) as EventRecord[]);
}

export async function getEventByIdAdmin(
  id: string,
): Promise<EventRecord | null> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Error fetching event:", error);
    return null;
  }
  if (!data) return null;

  const [enriched] = await enrichEventsRelations([data as EventRecord]);
  return enriched || null;
}

export async function createEventAdmin(
  data: EventFormData,
): Promise<EventRecord | null> {
  const admin = getSupabaseAdminClient();
  const { data: created, error } = await admin
    .from("events")
    .insert({
      ...data,
      full_description: data.full_description
        ? sanitizeHtml(data.full_description)
        : null,
    })
    .select("*")
    .single();

  if (error) {
    console.error("Error creating event:", error);
    return null;
  }

  const [enriched] = await enrichEventsRelations([created as EventRecord]);
  return enriched || null;
}

export async function updateEventAdmin(
  id: string,
  patch: Partial<EventFormData>,
): Promise<EventRecord | null> {
  const admin = getSupabaseAdminClient();
  const sanitizedPatch: Record<string, unknown> = { ...patch };
  if (Object.prototype.hasOwnProperty.call(patch, "full_description")) {
    sanitizedPatch.full_description = patch.full_description
      ? sanitizeHtml(patch.full_description)
      : null;
  }

  const { data: updated, error } = await admin
    .from("events")
    .update(sanitizedPatch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    console.error("Error updating event:", error);
    return null;
  }

  const [enriched] = await enrichEventsRelations([updated as EventRecord]);
  return enriched || null;
}

export async function deleteEventAdmin(id: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("events").delete().eq("id", id);
  if (error) {
    console.error("Error deleting event:", error);
    return false;
  }
  return true;
}
