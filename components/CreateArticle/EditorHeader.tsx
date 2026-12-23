"use client";

import React from "react";
import {
  ArrowLeft,
  Upload,
  Save,
  Eye,
  AlertCircle,
  Loader2,
  MessageSquare,
  Users,
  Edit2,
  User,
  Check,
  History,
  Clock,
} from "lucide-react";
import UserNav from "@/components/UserNav";
import type { AuthResult } from "@/lib/auth";
import type { Metadata } from "./useArticleEditor";
import type { AutosaveStatus } from "./useArticleAutosaveAndHistory";

interface EditorHeaderProps {
  metadata: Metadata;
  setMetadata: React.Dispatch<React.SetStateAction<Metadata>>;
  wordCount: number;
  initialAuthorName?: string | null;
  isOwner: boolean;
  isPublished: boolean;
  articleId: string | null;
  articleFormat: "html" | "blocks";
  setArticleFormat: (fmt: "html" | "blocks") => void;
  unresolvedCount: number;
  showTeamPanel: boolean;
  setShowTeamPanel: (show: boolean) => void;
  isAdmin: boolean;
  showFeedbackPanel: boolean;
  setShowFeedbackPanel: (show: boolean) => void;
  feedbackCount: number;
  showPreview: boolean;
  setShowPreview: (show: boolean) => void;
  isSaving: boolean;
  autosaveStatus: AutosaveStatus;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
  canPublish: boolean;
  authUser: AuthResult | null;
  onBackClick: () => void;
  onOpenHistory: () => void;
  onSaveDraft: () => void;
  onPublishCheck: () => void;
  onUpdateCheck: () => void;
}

export default function EditorHeader({
  metadata,
  setMetadata,
  wordCount,
  initialAuthorName,
  isOwner,
  isPublished,
  articleId,
  articleFormat,
  setArticleFormat,
  unresolvedCount,
  showTeamPanel,
  setShowTeamPanel,
  isAdmin,
  showFeedbackPanel,
  setShowFeedbackPanel,
  feedbackCount,
  showPreview,
  setShowPreview,
  isSaving,
  autosaveStatus,
  lastSavedAt,
  hasUnsavedChanges,
  canPublish,
  authUser,
  onBackClick,
  onOpenHistory,
  onSaveDraft,
  onPublishCheck,
  onUpdateCheck,
}: EditorHeaderProps) {
  const saveLabel = isSaving || autosaveStatus === "saving"
    ? "Saving..."
    : hasUnsavedChanges
      ? "Unsaved changes"
      : lastSavedAt
        ? `Saved ${lastSavedAt}`
        : null;

  return (
    <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBackClick}
          className="p-2 hover:bg-slate-100 rounded-md transition-colors group flex-shrink-0"
          title="Back to Articles"
        >
          <ArrowLeft className="w-5 h-5 text-slate-500 group-hover:text-slate-700" />
        </button>

        <div className="flex flex-col min-w-0">
          {isOwner ? (
            <input
              type="text"
              value={metadata.title}
              onChange={(e) =>
                setMetadata((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Article Title"
              className="text-lg sm:text-xl font-bold text-gray-900 bg-transparent focus:outline-none placeholder-gray-300 w-64 sm:w-96"
            />
          ) : (
            <h1 className="text-lg sm:text-xl font-bold text-gray-900 w-64 sm:w-96 truncate">
              {metadata.title || "Untitled Article"}
            </h1>
          )}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 tabular-nums">
            <span>
              {wordCount} words · {metadata.readTime} min read
            </span>
            {initialAuthorName && (
              <span className="inline-flex items-center gap-1">
                · <User className="w-3 h-3" /> {initialAuthorName}
              </span>
            )}
            {!isOwner && (
              <span className="text-blue-600 font-medium">· Review Mode</span>
            )}
            {isPublished ? (
              <span className="text-green-600 font-medium">· Published</span>
            ) : metadata.scheduled_at ? (
              <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                · <Clock className="w-3 h-3" /> Scheduled {new Date(metadata.scheduled_at).toLocaleString()}
              </span>
            ) : null}
            {saveLabel && (
              <span className={hasUnsavedChanges ? "text-amber-600" : "text-gray-400"}>
                · {saveLabel}
              </span>
            )}
            {isOwner && (
              <span className="inline-flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={() => setArticleFormat("html")}
                  className={`px-1.5 py-0.5 text-[11px] rounded ${
                    articleFormat === "html"
                      ? "bg-blue-100 text-blue-700 font-medium"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  HTML
                </button>
                <button
                  type="button"
                  onClick={() => setArticleFormat("blocks")}
                  className={`px-1.5 py-0.5 text-[11px] rounded ${
                    articleFormat === "blocks"
                      ? "bg-blue-100 text-blue-700 font-medium"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Blocks
                </button>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        {isOwner && unresolvedCount > 0 && (
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-md">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            <span className="text-xs text-amber-700 font-medium">
              {unresolvedCount} unresolved
            </span>
          </div>
        )}

        {articleId && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
            title="Version History & Rollback"
          >
            <History className="w-4 h-4" />
            <span className="hidden sm:inline">History</span>
          </button>
        )}

        {(isOwner || isAdmin) && (
          <button
            type="button"
            onClick={() => setShowTeamPanel(!showTeamPanel)}
            className={`p-2 rounded-md transition-colors ${
              showTeamPanel ? "bg-[#3182ce]/10 text-[#3182ce]" : "text-gray-600 hover:bg-gray-100"
            }`}
            title="Team"
          >
            <Users className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowFeedbackPanel(!showFeedbackPanel)}
          className={`p-2 rounded-md transition-colors relative ${
            showFeedbackPanel ? "bg-[#3182ce]/10 text-[#3182ce]" : "text-gray-600 hover:bg-gray-100"
          }`}
          title="Feedback"
        >
          <MessageSquare className="w-4 h-4" />
          {feedbackCount > 0 && (
            <span className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-red-500 text-white text-[10px] rounded-full tabular-nums">
              {feedbackCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowPreview(!showPreview)}
          className="p-2 text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
          title={showPreview ? "Edit Mode" : "Preview"}
        >
          {showPreview ? <Edit2 className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>

        {isOwner && (
          <>
            <button
              type="button"
              onClick={onSaveDraft}
              disabled={isSaving}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-md transition-colors disabled:opacity-50"
              title="Save Draft"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            </button>

            {canPublish ? (
              <button
                type="button"
                onClick={isPublished ? onUpdateCheck : onPublishCheck}
                disabled={isSaving}
                className={`p-2 rounded-md transition-all duration-200 ${
                  isPublished
                    ? "bg-green-100 text-green-700 hover:bg-green-200"
                    : "bg-[#3182ce] hover:bg-[#2c5282] text-white"
                } disabled:opacity-70`}
                title={isPublished ? "Update" : "Publish"}
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPublished ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
              </button>
            ) : (
              <span className="px-2 py-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-md">
                Draft-only
              </span>
            )}
          </>
        )}

        <UserNav user={authUser || undefined} />
      </div>
    </header>
  );
}
