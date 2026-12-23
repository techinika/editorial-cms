"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, ChevronDown, ChevronUp, ExternalLink, Loader2, Pencil, Search } from "lucide-react";
import { AuthResult, isAdminRole } from "@/lib/auth";
import { EventRecord } from "@/types/event";

interface CreatedEventsSectionProps {
  user?: AuthResult;
  currentEventId?: string | null;
  onSelectEvent: (eventId: string) => void;
}

export default function CreatedEventsSection({
  user,
  currentEventId,
  onSelectEvent,
}: CreatedEventsSectionProps) {
  const isAdmin = isAdminRole(user);
  const [expanded, setExpanded] = useState(false);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [search, setSearch] = useState("");

  const loadEvents = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await fetch("/api/events");
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events ?? []);
      setLoadedOnce(true);
    } catch (err) {
      console.error("Failed to fetch created events:", err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && !loadedOnce) {
      loadEvents();
    }
  }, [isAdmin, loadedOnce, loadEvents]);

  if (!isAdmin) return null;

  const filtered = search.trim()
    ? events.filter((ev) => {
        const q = search.toLowerCase();
        return (
          ev.title.toLowerCase().includes(q) ||
          (ev.location || "").toLowerCase().includes(q) ||
          (ev.format || "").toLowerCase().includes(q)
        );
      })
    : events;

  return (
    <section className="mb-6 bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-[#3182ce] transition-colors"
        >
          <Calendar className="w-4 h-4 text-[#3182ce]" />
          <span>Created Events</span>
          <span className="text-xs font-normal text-slate-500 tabular-nums">
            ({events.length})
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            {expanded ? "Hide list" : "View already created"}
          </button>
          <Link
            href="/events"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#3182ce] hover:underline whitespace-nowrap"
          >
            <span>Open Events Directory</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {expanded && (
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter created events..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
            />
          </div>

          {loading ? (
            <div className="py-6 flex items-center justify-center text-slate-500 text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#3182ce]" />
              <span>Loading events...</span>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-4 text-sm text-slate-500 text-center">
              {search ? "No matching events found." : "No events created yet."}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {filtered.slice(0, 20).map((ev) => {
                const isSelected = currentEventId === ev.id;
                return (
                  <div
                    key={ev.id}
                    className={`py-2.5 px-2 flex items-center justify-between gap-3 rounded transition-colors ${
                      isSelected ? "bg-[#3182ce]/5" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {ev.title}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            ev.publish_status === "published"
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }`}
                        >
                          {ev.publish_status === "published" ? "Published" : "Draft"}
                        </span>
                        <span className="text-xs text-slate-400">
                          {ev.format} &bull; {ev.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
                        {ev.start_date
                          ? new Date(ev.start_date).toLocaleDateString()
                          : "No date set"}
                        {ev.location ? ` — ${ev.location}` : ""}
                        {ev.organizer?.name ? ` (${ev.organizer.name})` : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectEvent(ev.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-[#3182ce] hover:text-[#3182ce] rounded transition-colors shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{isSelected ? "Editing" : "Edit"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
