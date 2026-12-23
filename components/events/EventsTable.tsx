"use client";

import React from "react";
import {
  ExternalLink,
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import type { EventRecord } from "@/types/event";

interface EventsTableProps {
  events: EventRecord[];
  busyId: string | null;
  onPatchEvent: (
    eventId: string,
    patch: Record<string, unknown>,
    successMsg: string,
  ) => void;
  onEdit: (eventId: string) => void;
  onDelete: (event: EventRecord) => void;
}

export default function EventsTable({
  events,
  busyId,
  onPatchEvent,
  onEdit,
  onDelete,
}: EventsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="text-left px-4 py-3">Event</th>
            <th className="text-left px-4 py-3">Schedule</th>
            <th className="text-left px-4 py-3">Organizer &amp; Location</th>
            <th className="text-left px-4 py-3">Stage</th>
            <th className="text-left px-4 py-3">Visibility</th>
            <th className="text-right px-4 py-3">Views</th>
            <th className="text-right px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {events.map((ev) => {
            const isPublished = ev.publish_status === "published";
            const isBusy = busyId === ev.id;
            return (
              <tr key={ev.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 max-w-xs">
                  <div className="flex items-center gap-1.5">
                    {ev.is_featured && (
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                    )}
                    <span className="font-medium text-slate-900 truncate">
                      {ev.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {ev.format}
                    {ev.external_link === "register"
                      ? " • Platform RSVP"
                      : ev.external_link
                        ? " • External registration"
                        : ""}
                  </p>
                </td>

                <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                  {ev.start_date
                    ? new Date(ev.start_date).toLocaleDateString()
                    : "TBD"}
                  {ev.end_date && (
                    <span className="text-slate-400">
                      {" → "}
                      {new Date(ev.end_date).toLocaleDateString()}
                    </span>
                  )}
                </td>

                <td className="px-4 py-3 text-xs text-slate-600 max-w-[200px]">
                  <p className="truncate font-medium text-slate-700">
                    {ev.organizer?.name || "—"}
                  </p>
                  {ev.location && (
                    <p className="flex items-center gap-1 text-slate-500 truncate mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{ev.location}</span>
                    </p>
                  )}
                </td>

                <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                  {ev.status}
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`text-xs font-medium ${
                      isPublished ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {isPublished ? "Published" : "Draft"}
                  </span>
                </td>

                <td className="px-4 py-3 text-right text-xs text-slate-600 tabular-nums">
                  {(ev.views || 0).toLocaleString()}
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {ev.external_link && ev.external_link.startsWith("http") && (
                      <a
                        href={ev.external_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-slate-500 hover:text-[#3182ce] hover:bg-slate-100 rounded"
                        title="Open registration link"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onPatchEvent(
                          ev.id,
                          { is_featured: !ev.is_featured },
                          ev.is_featured
                            ? "Removed from featured events"
                            : "Marked as featured event",
                        )
                      }
                      className={`p-1.5 rounded transition-colors disabled:opacity-50 ${
                        ev.is_featured
                          ? "text-amber-600 hover:bg-amber-50"
                          : "text-slate-400 hover:text-amber-600 hover:bg-slate-100"
                      }`}
                      title={ev.is_featured ? "Unfeature" : "Feature event"}
                    >
                      <Star className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onPatchEvent(
                          ev.id,
                          {
                            publish_status: isPublished ? "draft" : "published",
                          },
                          isPublished
                            ? "Event moved to draft"
                            : "Event published",
                        )
                      }
                      className="p-1.5 text-slate-500 hover:text-[#3182ce] hover:bg-slate-100 rounded transition-colors disabled:opacity-50"
                      title={isPublished ? "Unpublish" : "Publish"}
                    >
                      {isPublished ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(ev.id)}
                      className="p-1.5 text-slate-500 hover:text-[#3182ce] hover:bg-slate-100 rounded transition-colors"
                      title="Edit event"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(ev)}
                      className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                      title="Delete event"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
