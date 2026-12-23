"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { Editor } from "@tiptap/react";
import type { ArticleRevision } from "@/types/article";
import type { Block } from "@/lib/content-parser";
import type { Metadata } from "./useArticleEditor";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

export interface LocalDraftBackup {
  title: string;
  content: string;
  summary: string;
  tags: string;
  category_id: string;
  scheduled_at: string | null;
  savedAt: string;
}

interface UseAutosaveAndHistoryOptions {
  articleId: string | null;
  isOwner: boolean;
  isPublished: boolean;
  isSaving: boolean;
  initialUpdatedAt?: string | null;
  editor: Editor | null;
  metadata: Metadata;
  setMetadata: React.Dispatch<React.SetStateAction<Metadata>>;
  articleFormat: "html" | "blocks";
  setArticleFormat: (fmt: "html" | "blocks") => void;
  parsedBlocks: Block[];
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (val: boolean) => void;
  showToast: (type: "success" | "error" | "warning" | "info", msg: string) => void;
}

export function getDraftStorageKey(articleId: string | null): string {
  return `techinika_editor_draft_${articleId || "new"}`;
}

export function clearLocalDraftBackup(articleId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(getDraftStorageKey(articleId));
  } catch {
    // ignore storage errors
  }
}

export function useArticleAutosaveAndHistory({
  articleId,
  isOwner,
  isPublished,
  isSaving,
  initialUpdatedAt,
  editor,
  metadata,
  setMetadata,
  articleFormat,
  setArticleFormat,
  parsedBlocks,
  hasUnsavedChanges,
  setHasUnsavedChanges,
  showToast,
}: UseAutosaveAndHistoryOptions) {
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [localRecoveryDraft, setLocalRecoveryDraft] = useState<LocalDraftBackup | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [revisions, setRevisions] = useState<ArticleRevision[]>([]);
  const [revisionsLoading, setRevisionsLoading] = useState(false);
  const [revisionsTableMissing, setRevisionsTableMissing] = useState(false);
  const checkedRecoveryRef = useRef(false);

  // Check for newer local recovery draft on mount
  useEffect(() => {
    if (checkedRecoveryRef.current || !isOwner || typeof window === "undefined") return;
    checkedRecoveryRef.current = true;
    try {
      const raw = localStorage.getItem(getDraftStorageKey(articleId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as LocalDraftBackup;
      if (!parsed?.savedAt || (!parsed.title?.trim() && !parsed.content?.trim())) return;

      if (initialUpdatedAt) {
        const localMs = Date.parse(parsed.savedAt);
        const serverMs = Date.parse(initialUpdatedAt);
        if (!Number.isNaN(localMs) && !Number.isNaN(serverMs) && localMs <= serverMs + 2000) {
          localStorage.removeItem(getDraftStorageKey(articleId));
          return;
        }
      }
      setLocalRecoveryDraft(parsed);
    } catch {
      // ignore invalid JSON
    }
  }, [articleId, initialUpdatedAt, isOwner]);

  // Debounced localStorage draft backup
  useEffect(() => {
    if (!isOwner || !hasUnsavedChanges || !editor) return;
    const timer = setTimeout(() => {
      try {
        const backup: LocalDraftBackup = {
          title: metadata.title,
          content: editor.getHTML(),
          summary: metadata.seoDescription,
          tags: metadata.tags,
          category_id: metadata.category_id,
          scheduled_at: metadata.scheduled_at,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(getDraftStorageKey(articleId), JSON.stringify(backup));
      } catch {
        // ignore quota errors
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [articleId, editor, hasUnsavedChanges, isOwner, metadata]);

  // Debounced background server autosave for existing unpublished drafts
  useEffect(() => {
    if (!articleId || !isOwner || isPublished || !hasUnsavedChanges || isSaving || !editor) {
      return;
    }
    if (!metadata.title.trim()) return;

    const timer = setTimeout(async () => {
      setAutosaveStatus("saving");
      try {
        const response = await fetch(`/api/articles/${articleId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: metadata.title,
            content: editor.getHTML(),
            blocks: articleFormat === "blocks" ? parsedBlocks : null,
            image: metadata.image,
            category_id: metadata.category_id || null,
            tags: metadata.tags,
            summary: metadata.seoDescription,
            read_time: `${metadata.readTime} min`,
            thumbnail_id: metadata.thumbnail_id || null,
            sponsored: metadata.sponsored,
            content_type: metadata.content_type,
            partner_id: metadata.partner_id,
            scheduled_at: metadata.scheduled_at,
            autosave: true,
          }),
        });
        if (response.ok) {
          setAutosaveStatus("saved");
          setLastSavedAt(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          );
          setHasUnsavedChanges(false);
          clearLocalDraftBackup(articleId);
        } else {
          setAutosaveStatus("error");
        }
      } catch {
        setAutosaveStatus("error");
      }
    }, 6000);

    return () => clearTimeout(timer);
  }, [
    articleFormat,
    articleId,
    editor,
    hasUnsavedChanges,
    isOwner,
    isPublished,
    isSaving,
    metadata,
    parsedBlocks,
    setHasUnsavedChanges,
  ]);

  const applyLocalRecovery = useCallback(() => {
    if (!localRecoveryDraft) return;
    setMetadata((prev) => ({
      ...prev,
      title: localRecoveryDraft.title || prev.title,
      seoDescription: localRecoveryDraft.summary ?? prev.seoDescription,
      tags: localRecoveryDraft.tags ?? prev.tags,
      category_id: localRecoveryDraft.category_id ?? prev.category_id,
      scheduled_at: localRecoveryDraft.scheduled_at ?? prev.scheduled_at,
    }));
    if (localRecoveryDraft.content && editor) {
      editor.commands.setContent(localRecoveryDraft.content);
    }
    setHasUnsavedChanges(true);
    setLocalRecoveryDraft(null);
    showToast("info", "Recovered unsaved local draft");
  }, [editor, localRecoveryDraft, setHasUnsavedChanges, setMetadata, showToast]);

  const dismissLocalRecovery = useCallback(() => {
    clearLocalDraftBackup(articleId);
    setLocalRecoveryDraft(null);
  }, [articleId]);

  const loadRevisions = useCallback(async () => {
    if (!articleId) return;
    setRevisionsLoading(true);
    try {
      const response = await fetch(`/api/articles/${articleId}/revisions`);
      if (response.ok) {
        const data = await response.json();
        setRevisions(data.revisions || []);
        setRevisionsTableMissing(Boolean(data.tableMissing));
      } else {
        showToast("error", "Failed to load version history");
      }
    } catch {
      showToast("error", "Failed to load version history");
    } finally {
      setRevisionsLoading(false);
    }
  }, [articleId, showToast]);

  const openHistoryModal = useCallback(() => {
    setShowHistoryModal(true);
    void loadRevisions();
  }, [loadRevisions]);

  const handleSaveCheckpoint = useCallback(
    async (note: string) => {
      if (!articleId) return;
      const response = await fetch(`/api/articles/${articleId}/revisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checkpoint", changeNote: note }),
      });
      if (response.ok) {
        showToast("success", "Checkpoint saved to version history");
        await loadRevisions();
      } else {
        const data = await response.json().catch(() => ({}));
        showToast("error", data?.error || "Failed to save checkpoint");
      }
    },
    [articleId, loadRevisions, showToast],
  );

  const handleRestoreRevision = useCallback(
    async (revisionId: string) => {
      if (!articleId) return;
      const response = await fetch(`/api/articles/${articleId}/revisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", revisionId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.article) {
        showToast("error", data?.error || "Failed to restore revision");
        return;
      }

      const restored = data.article;
      setMetadata((prev) => ({
        ...prev,
        title: restored.title || prev.title,
        seoDescription: restored.summary || "",
        tags: restored.tags || "",
        readTime: parseInt(restored.read_time || "5", 10) || prev.readTime,
        category_id: restored.category_id || "",
        image: restored.image || null,
        thumbnail_id: restored.thumbnail_id || null,
      }));
      setArticleFormat(
        Array.isArray(restored.blocks) && restored.blocks.length > 0 ? "blocks" : "html",
      );
      if (editor) {
        editor.commands.setContent(restored.content || "");
      }
      clearLocalDraftBackup(articleId);
      setHasUnsavedChanges(false);
      setLastSavedAt(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      );
      await loadRevisions();
      setShowHistoryModal(false);
      showToast("success", "Restored article to selected revision");
    },
    [
      articleId,
      editor,
      loadRevisions,
      setArticleFormat,
      setHasUnsavedChanges,
      setMetadata,
      showToast,
    ],
  );

  return {
    autosaveStatus,
    setAutosaveStatus,
    lastSavedAt,
    setLastSavedAt,
    localRecoveryDraft,
    applyLocalRecovery,
    dismissLocalRecovery,
    showHistoryModal,
    setShowHistoryModal,
    revisions,
    revisionsLoading,
    revisionsTableMissing,
    openHistoryModal,
    handleSaveCheckpoint,
    handleRestoreRevision,
  };
}
