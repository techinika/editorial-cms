"use client";

import React from "react";
import {
  FileText,
  Share2,
  Trash2,
  Edit2,
  EyeOff,
  Check,
  Bell,
  Clock,
  Eye,
} from "lucide-react";
import { JoinedArticle, ArticlePendingActivity } from "@/types/article";

interface ArticleCardProps {
  article: JoinedArticle;
  onShare: (article: JoinedArticle) => void;
  onEdit: (articleId: string) => void;
  onUnpublish: (article: JoinedArticle) => void;
  onDelete: (article: JoinedArticle) => void;
  copiedId: string | null;
  activity?: ArticlePendingActivity;
  canUnpublish?: boolean;
  canDelete?: boolean;
  selected?: boolean;
  onToggleSelect?: (articleId: string) => void;
}

export default function ArticleCard({
  article,
  onShare,
  onEdit,
  onUnpublish,
  onDelete,
  copiedId,
  activity,
  canUnpublish = true,
  canDelete = true,
  selected = false,
  onToggleSelect,
}: ArticleCardProps) {
  const hasActivity =
    activity &&
    (activity.unresolvedFeedback > 0 || activity.unreadComments > 0);
  const totalActivity = activity
    ? activity.unresolvedFeedback + activity.unreadComments
    : 0;
  const isScheduled = article.status === "draft" && Boolean(article.scheduled_at);

  return (
    <div onClick={() => onEdit(article.id)} className="group cursor-pointer">
      <div
        className={`aspect-[3/4] bg-white rounded-lg overflow-hidden transition-all relative ${
          selected
            ? "border-2 border-[#3182ce] ring-2 ring-[#3182ce]/20"
            : "border border-gray-200 group-hover:border-[#3182ce]"
        }`}
      >
        {article.image || article.thumbnailAsset?.url ? (
          <img
            src={article.thumbnailAsset?.url || article.image || ""}
            alt={article.title}
            className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
          />
        ) : (
          <div className="w-full h-full bg-gray-100 flex items-center justify-center">
            <FileText className="w-12 h-12 text-gray-300" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/5 group-hover:bg-transparent" />

        {onToggleSelect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(article.id);
            }}
            aria-label={selected ? "Deselect article" : "Select article"}
            className={`absolute top-2 left-2 w-5 h-5 rounded border flex items-center justify-center transition-opacity ${
              selected
                ? "bg-[#3182ce] border-[#3182ce] text-white opacity-100"
                : "bg-white/90 border-gray-300 text-transparent opacity-0 group-hover:opacity-100"
            }`}
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        )}

        {article.status && (
          <span
            className={`absolute top-2 right-2 px-2 py-0.5 text-xs font-medium rounded ${
              article.status === "published"
                ? "bg-green-100 text-green-700"
                : isScheduled
                  ? "bg-indigo-100 text-indigo-700"
                  : article.status === "draft"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-gray-100 text-gray-700"
            }`}
          >
            {isScheduled ? "scheduled" : article.status}
          </span>
        )}

        {hasActivity && (
          <div className="absolute top-2 left-9 flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded tabular-nums">
            <Bell className="w-3 h-3" />
            {totalActivity}
          </div>
        )}

        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShare(article);
              }}
              className="p-1.5 bg-white/90 rounded-md hover:bg-white text-gray-700 shadow-sm"
              title="Copy link"
            >
              {copiedId === article.id ? (
                <Check className="w-4 h-4 text-green-600" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(article.id);
              }}
              className="p-1.5 bg-white/90 rounded-md hover:bg-white text-gray-700 shadow-sm"
              title="Edit"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            {article.status === "published" && canUnpublish && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUnpublish(article);
                }}
                className="p-1.5 bg-white/90 rounded-md hover:bg-white text-gray-700 shadow-sm"
                title="Unpublish"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(article);
                }}
                className="p-1.5 bg-white/90 rounded-md hover:bg-white text-red-600 shadow-sm"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-2.5">
        <h3 className="text-sm font-medium text-gray-900 truncate leading-tight">
          {article.title}
        </h3>
        <div className="flex items-center justify-between mt-1 text-xs text-gray-500">
          <span className="truncate">
            {article.category?.name || "Uncategorized"}
            {article.author?.name ? ` · ${article.author.name}` : ""}
          </span>
          <span className="inline-flex items-center gap-1 text-gray-400 tabular-nums shrink-0 ml-2">
            <Eye className="w-3 h-3" />
            {article.views ?? 0}
          </span>
        </div>
        {isScheduled && article.scheduled_at && (
          <p className="mt-0.5 text-[11px] text-indigo-600 flex items-center gap-1 tabular-nums truncate">
            <Clock className="w-3 h-3 shrink-0" />
            {new Date(article.scheduled_at).toLocaleString()}
          </p>
        )}
      </div>
    </div>
  );
}
