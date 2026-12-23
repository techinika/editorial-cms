"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, Search, Shield } from "lucide-react";
import TopNavbar from "@/components/TopNavbar";
import QuickActionsBar from "@/components/QuickActionsBar";
import ConfirmModal from "@/components/ConfirmModal";
import EventsTable from "@/components/events/EventsTable";
import { useToast } from "@/components/Toast";
import { AuthResult, isAdminRole } from "@/lib/auth";
import { EVENT_STATUSES, EventRecord } from "@/types/event";

interface EventsPageProps {
  user?: AuthResult;
}

export default function EventsPage({ user }: EventsPageProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isAdmin = isAdminRole(user);

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [publishFilter, setPublishFilter] = useState<"all" | "published" | "draft">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadEvents = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await fetch("/api/events");
      if (!res.ok) {
        showToast("error", "Failed to load events");
        return;
      }
      const data = await res.json();
      setEvents(data.events ?? []);
    } catch (err) {
      console.error("Failed to load events:", err);
      showToast("error", "Failed to load events");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (publishFilter !== "all" && ev.publish_status !== publishFilter) {
        return false;
      }
      if (statusFilter !== "all" && ev.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        (ev.location || "").toLowerCase().includes(q) ||
        (ev.format || "").toLowerCase().includes(q) ||
        (ev.organizer?.name || "").toLowerCase().includes(q)
      );
    });
  }, [events, search, publishFilter, statusFilter]);

  const metrics = useMemo(
    () => ({
      total: events.length,
      published: events.filter((e) => e.publish_status === "published").length,
      drafts: events.filter((e) => e.publish_status === "draft").length,
      featured: events.filter((e) => e.is_featured).length,
    }),
    [events],
  );

  const patchEvent = async (
    eventId: string,
    patch: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyId(eventId);
    try {
      const res = await fetch(`/api/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.event) {
        showToast("error", data.error || "Failed to update event");
        return;
      }
      setEvents((prev) =>
        prev.map((item) => (item.id === eventId ? data.event : item)),
      );
      showToast("success", successMsg);
    } catch (err) {
      console.error("Failed to update event:", err);
      showToast("error", "Failed to update event");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deletingEvent) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/events/${deletingEvent.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast("error", data.error || "Failed to delete event");
        return;
      }
      setEvents((prev) => prev.filter((e) => e.id !== deletingEvent.id));
      setDeletingEvent(null);
      showToast("success", "Event deleted");
    } catch (err) {
      console.error("Failed to delete event:", err);
      showToast("error", "Failed to delete event");
    } finally {
      setDeleteLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50">
        <TopNavbar title="Events" user={user} />
        <div className="p-12 text-center">
          <Shield className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <h2 className="text-lg font-semibold text-slate-900">Access Denied</h2>
          <p className="text-sm text-slate-500 mt-1">
            Administrator access is required to view and manage events.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900">
      <TopNavbar title="Events" user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <QuickActionsBar
          user={user}
          className="mb-0"
          primaryAction={{
            label: "Create Event",
            onClick: () => router.push("/events/new"),
          }}
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Total Events</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {metrics.total}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Published</p>
            <p className="text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
              {metrics.published}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Drafts</p>
            <p className="text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
              {metrics.drafts}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Featured</p>
            <p className="text-2xl font-semibold text-[#3182ce] mt-1 tabular-nums">
              {metrics.featured}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events by title, location, organizer..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
            />
          </div>

          <select
            aria-label="Filter by publish status"
            value={publishFilter}
            onChange={(e) =>
              setPublishFilter(e.target.value as "all" | "published" | "draft")
            }
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
          >
            <option value="all">All Visibility</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>

          <select
            aria-label="Filter by event status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
          >
            <option value="all">All Stages</option>
            {EVENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#3182ce]" />
              <span>Loading events...</span>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <Calendar className="w-10 h-10 mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-medium text-slate-700">
                {search || publishFilter !== "all" || statusFilter !== "all"
                  ? "No events match your filters"
                  : "No events created yet"}
              </p>
              {!search && publishFilter === "all" && statusFilter === "all" && (
                <button
                  type="button"
                  onClick={() => router.push("/events/new")}
                  className="mt-4 px-4 py-2 bg-[#3182ce] hover:bg-[#2c5282] text-white text-sm font-medium rounded-md transition-colors"
                >
                  Create First Event
                </button>
              )}
            </div>
          ) : (
            <EventsTable
              events={filteredEvents}
              busyId={busyId}
              onPatchEvent={patchEvent}
              onEdit={(id) => router.push(`/events/new?id=${id}`)}
              onDelete={setDeletingEvent}
            />
          )}
        </div>
      </main>

      <ConfirmModal
        open={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        onConfirm={confirmDelete}
        title="Delete Event"
        message={`Delete "${deletingEvent?.title || ""}"? This cannot be undone.`}
        confirmLabel="Delete"
        type="danger"
        loading={deleteLoading}
      />
    </div>
  );
}
