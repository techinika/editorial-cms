"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";
import {
  isSafeHttpOrRelativeUrl,
  sanitizeHtml,
} from "@/lib/content-parser";
import { getAllAuthorsWithRoles } from "@/supabase/CRUD/queries";
import { EventRecord } from "@/types/event";

export interface AuthorOption {
  id: string;
  name: string;
}

export type RegistrationType = "none" | "platform" | "external";

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function useEventForm(options?: {
  initialEventId?: string;
  isAdmin?: boolean;
}) {
  const { showToast } = useToast();
  const router = useRouter();
  const isAdmin = Boolean(options?.isAdmin);

  const [editingId, setEditingId] = useState<string | null>(
    options?.initialEventId || null,
  );
  const [loadingEvent, setLoadingEvent] = useState(false);

  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<string>("Conference");
  const [status, setStatus] = useState<string>("Upcoming");
  const [location, setLocation] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [organizer, setOrganizer] = useState<{ id: string; name: string } | null>(null);
  const [contactPersonId, setContactPersonId] = useState("");
  const [authors, setAuthors] = useState<AuthorOption[]>([]);
  const [tags, setTags] = useState("");
  const [registrationType, setRegistrationType] = useState<RegistrationType>("none");
  const [externalLink, setExternalLink] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingSeo, setIsGeneratingSeo] = useState(false);

  useEffect(() => {
    getAllAuthorsWithRoles()
      .then((data) => setAuthors(data.map((a) => ({ id: a.id, name: a.name }))))
      .catch(console.error);
  }, []);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setTitle("");
    setFormat("Conference");
    setStatus("Upcoming");
    setLocation("");
    setStartDate("");
    setEndDate("");
    setOrganizer(null);
    setContactPersonId("");
    setTags("");
    setRegistrationType("none");
    setExternalLink("");
    setSeoDescription("");
    setFullDescription("");
    setIsFeatured(false);
    setDateError(null);
  }, []);

  const loadEventForEdit = useCallback(
    async (eventId: string) => {
      if (!isAdmin) return;
      setLoadingEvent(true);
      try {
        const res = await fetch(`/api/events/${eventId}`);
        const data = await res.json();
        if (!res.ok || !data.event) {
          showToast("error", data.error || "Failed to load event");
          return;
        }
        const ev = data.event as EventRecord;
        setEditingId(ev.id);
        setTitle(ev.title || "");
        setFormat(ev.format || "Conference");
        setStatus(ev.status || "Upcoming");
        setLocation(ev.location || "");
        setStartDate(toLocalDateTimeInput(ev.start_date));
        setEndDate(toLocalDateTimeInput(ev.end_date));
        setOrganizer(
          ev.organizer ? { id: ev.organizer.id, name: ev.organizer.name } : null,
        );
        setContactPersonId(ev.contact_person_id || "");
        setTags(ev.tags || "");
        if (ev.external_link === "register") {
          setRegistrationType("platform");
          setExternalLink("");
        } else if (ev.external_link) {
          setRegistrationType("external");
          setExternalLink(ev.external_link);
        } else {
          setRegistrationType("none");
          setExternalLink("");
        }
        setSeoDescription(ev.seo_description || "");
        setFullDescription(ev.full_description || "");
        setIsFeatured(Boolean(ev.is_featured));
        setDateError(null);
      } catch (err) {
        console.error("Failed to load event:", err);
        showToast("error", "Failed to load event");
      } finally {
        setLoadingEvent(false);
      }
    },
    [isAdmin, showToast],
  );

  useEffect(() => {
    if (options?.initialEventId && isAdmin) {
      loadEventForEdit(options.initialEventId);
    }
  }, [options?.initialEventId, isAdmin, loadEventForEdit]);

  const validateDates = (): boolean => {
    setDateError(null);
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      setDateError("End date/time cannot be before start date/time");
      return false;
    }
    return true;
  };

  const handleSave = async (publish: boolean) => {
    if (!title.trim()) {
      showToast("error", "Title is required");
      return;
    }
    if (!validateDates()) return;

    let validatedExternalLink: string | null = null;
    if (registrationType === "platform") {
      validatedExternalLink = "register";
    } else if (registrationType === "external" && externalLink.trim()) {
      const trimmedLink = externalLink.trim();
      if (
        !trimmedLink.startsWith("http://") &&
        !trimmedLink.startsWith("https://")
      ) {
        showToast("error", "External link must start with http:// or https://");
        return;
      }
      if (!isSafeHttpOrRelativeUrl(trimmedLink, false)) {
        showToast("error", "Please enter a valid external URL");
        return;
      }
      validatedExternalLink = trimmedLink;
    }

    setIsSaving(true);
    try {
      const payload = {
        title: title.trim(),
        lang: "english",
        location: location.trim() || null,
        format,
        status,
        publish_status: publish ? "published" : "draft",
        start_date: startDate ? new Date(startDate).toISOString() : null,
        end_date: endDate ? new Date(endDate).toISOString() : null,
        seo_description: seoDescription.trim() || null,
        full_description: fullDescription.trim()
          ? sanitizeHtml(fullDescription.trim())
          : null,
        tags: tags.trim() || null,
        external_link: validatedExternalLink,
        organizer_id: organizer?.id || null,
        contact_person_id: contactPersonId || null,
        is_featured: isFeatured,
      };

      const res = await fetch(
        editingId ? `/api/events/${editingId}` : "/api/events",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast("error", data.error || "Failed to save event");
        return;
      }

      showToast(
        "success",
        editingId
          ? `Event updated (${publish ? "published" : "draft"})!`
          : `Event ${publish ? "published" : "saved as draft"}!`,
      );
      router.push(isAdmin ? "/events" : "/");
    } catch (err) {
      console.error("Error saving event:", err);
      showToast("error", "Failed to save event");
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateSeo = async () => {
    if (!title.trim() || !fullDescription.trim()) {
      showToast("warning", "Add a title and full description first");
      return;
    }

    setIsGeneratingSeo(true);
    try {
      const plainText = fullDescription
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const res = await fetch("/api/generate-event-seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content: plainText }),
      });

      const data = await res.json();

      if (!res.ok) {
        showToast("error", data.error || "Failed to generate SEO metadata");
        return;
      }

      setTags(data.tags);
      setSeoDescription(data.description);
      showToast("success", "Tags & SEO description generated!");
    } catch (err) {
      console.error("Event SEO generation error:", err);
      showToast("error", "Failed to generate SEO metadata");
    } finally {
      setIsGeneratingSeo(false);
    }
  };

  return {
    editingId,
    loadingEvent,
    loadEventForEdit,
    resetForm,
    title,
    setTitle,
    format,
    setFormat,
    status,
    setStatus,
    location,
    setLocation,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    organizer,
    setOrganizer,
    contactPersonId,
    setContactPersonId,
    authors,
    tags,
    setTags,
    registrationType,
    setRegistrationType,
    externalLink,
    setExternalLink,
    seoDescription,
    setSeoDescription,
    fullDescription,
    setFullDescription,
    isFeatured,
    setIsFeatured,
    dateError,
    isSaving,
    isGeneratingSeo,
    handleSave,
    handleGenerateSeo,
  };
}
