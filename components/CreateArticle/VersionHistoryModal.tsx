"use client";

import React, { useEffect, useState } from "react";
import { History, RotateCcw, BookmarkPlus, X, Loader2 } from "lucide-react";
import Modal from "@/components/Modal";
import ConfirmModal from "@/components/ConfirmModal";
import { sanitizeHtml } from "@/lib/content-parser";
import type { ArticleRevision } from "@/types/article";

interface VersionHistoryModalProps {
  open: boolean;
  onClose: () => void;
  articleId: string | null;
  canEdit: boolean;
  revisions: ArticleRevision[];
  loading: boolean;
  tableMissing?: boolean;
  onRestore: (revisionId: string) => Promise<void>;
  onSaveCheckpoint: (note: string) => Promise<void>;
}

function countWords(html: string): number {
  const plain = html.replace(/<[^>]+>/g, " ").trim();
  return plain ? plain.split(/\s+/).filter(Boolean).length : 0;
}

export default function VersionHistoryModal({
  open,
  onClose,
  articleId,
  canEdit,
  revisions,
  loading,
  tableMissing = false,
  onRestore,
  onSaveCheckpoint,
}: VersionHistoryModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkpointNote, setCheckpointNote] = useState("");
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (revisions.length > 0 && !revisions.some((r) => r.id === selectedId)) {
      setSelectedId(revisions[0].id);
    }
  }, [revisions, selectedId]);

  const selected = revisions.find((r) => r.id === selectedId) || revisions[0] || null;

  const handleCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!articleId || savingCheckpoint) return;
    setSavingCheckpoint(true);
    try {
      await onSaveCheckpoint(checkpointNote.trim() || "Manual checkpoint");
      setCheckpointNote("");
    } finally {
      setSavingCheckpoint(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!confirmRestoreId || restoring) return;
    setRestoring(true);
    try {
      await onRestore(confirmRestoreId);
      setConfirmRestoreId(null);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Article Version History"
        className="bg-white rounded-lg shadow-xl w-full max-w-5xl mx-4 h-[82vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-[#3182ce]" />
            <div>
              <h2 className="text-base font-semibold text-gray-900">Version History</h2>
              <p className="text-xs text-gray-500">
                Inspect past revisions or roll back to an earlier version
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"
            aria-label="Close version history"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {canEdit && articleId && !tableMissing && (
          <form
            onSubmit={handleCheckpoint}
            className="flex flex-wrap items-center gap-2 px-6 py-3 bg-gray-50 border-b border-gray-200"
          >
            <input
              type="text"
              value={checkpointNote}
              onChange={(e) => setCheckpointNote(e.target.value)}
              placeholder="Optional checkpoint note (e.g., Before structural rewrite)..."
              maxLength={140}
              className="flex-1 min-w-[220px] px-3 py-1.5 text-sm bg-white border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
            />
            <button
              type="submit"
              disabled={savingCheckpoint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-[#3182ce] hover:bg-[#2c5282] text-white rounded-md disabled:opacity-60"
            >
              {savingCheckpoint ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              Save Checkpoint
            </button>
          </form>
        )}

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-gray-500 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#3182ce]" />
              <span className="text-sm">Loading revisions...</span>
            </div>
          ) : tableMissing ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="max-w-md space-y-2">
                <p className="text-sm font-semibold text-gray-800">
                  Version history database table not initialized
                </p>
                <p className="text-xs text-gray-500">
                  Apply the latest SQL migration to enable persistent article snapshots and rollback.
                </p>
              </div>
            </div>
          ) : revisions.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="max-w-md space-y-2">
                <p className="text-sm font-semibold text-gray-800">No revisions saved yet</p>
                <p className="text-xs text-gray-500">
                  Revisions are captured automatically each time you save, update, or publish, or when you save a manual checkpoint.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="w-80 border-r border-gray-200 overflow-y-auto divide-y divide-gray-100">
                {revisions.map((rev, idx) => {
                  const active = selected?.id === rev.id;
                  const words = countWords(rev.content || "");
                  return (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() => setSelectedId(rev.id)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        active ? "bg-blue-50/80" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-gray-900 tabular-nums">
                          Revision #{rev.revision_number}
                          {idx === 0 && " (Latest)"}
                        </span>
                        <span className="text-[11px] text-gray-500 capitalize">
                          {rev.status || "draft"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 font-medium truncate">
                        {rev.change_note || "Saved snapshot"}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1 tabular-nums truncate">
                        {rev.edited_by_name || "Editor"} · {new Date(rev.created_at).toLocaleString()} · {words} words
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-gray-50/40">
                {selected && (
                  <>
                    <div className="flex items-center justify-between gap-4 px-6 py-3 bg-white border-b border-gray-200">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                          {selected.title || "Untitled Article"}
                        </h3>
                        <p className="text-xs text-gray-500 truncate">
                          Revision #{selected.revision_number} · {new Date(selected.created_at).toLocaleString()}
                          {selected.tags ? ` · Tags: ${selected.tags}` : ""}
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreId(selected.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-md flex-shrink-0"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Restore This Version
                        </button>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto p-6">
                      {selected.summary && (
                        <div className="mb-4 p-3 bg-white border border-gray-200 rounded-md text-xs text-gray-600">
                          <span className="font-semibold text-gray-700">SEO Summary: </span>
                          {selected.summary}
                        </div>
                      )}
                      <div
                        className="prose prose-sm max-w-none bg-white border border-gray-200 rounded-md p-6"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeHtml(selected.content || "<p><em>Empty content</em></p>"),
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmRestoreId)}
        onClose={() => setConfirmRestoreId(null)}
        onConfirm={handleConfirmRestore}
        title="Restore Previous Version"
        message="Restore this revision? A safety snapshot of your current live draft will be saved automatically before rolling back."
        confirmLabel="Restore Version"
        type="warning"
        loading={restoring}
      />
    </>
  );
}
