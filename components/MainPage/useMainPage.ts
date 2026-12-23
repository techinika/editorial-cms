"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { JoinedArticle, ArticlePendingActivity } from "@/types/article";
import { AuthResult, hasPermission, isAdminRole } from "@/lib/auth";
import { Category } from "@/types/category";
import { useToast } from "@/components/Toast";
import type { SortOption } from "./FilterPanel";

interface UseMainPageOptions {
  initialArticles?: JoinedArticle[];
  initialDrafts?: JoinedArticle[];
  initialPublished?: JoinedArticle[];
  user?: AuthResult;
}

export function useMainPage({
  initialArticles = [],
  initialDrafts = [],
  initialPublished = [],
  user,
}: UseMainPageOptions) {
  const { showToast } = useToast();
  const seedArticles =
    initialArticles.length > 0
      ? initialArticles
      : [...initialDrafts, ...initialPublished].sort(
          (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
        );

  const [articles, setArticles] = useState<JoinedArticle[]>(seedArticles);
  const [pendingActivity, setPendingActivity] = useState<Record<string, ArticlePendingActivity>>({});
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [authors, setAuthors] = useState<Array<{ id: string; name: string }>>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirmAction, setBulkConfirmAction] = useState<"publish" | "unpublish" | "delete" | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const [deletingArticle, setDeletingArticle] = useState<JoinedArticle | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [unpublishArticle, setUnpublishArticle] = useState<JoinedArticle | null>(null);
  const [unpublishFeedback, setUnpublishFeedback] = useState("");
  const [unpublishLoading, setUnpublishLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const didMountRef = useRef(false);

  const canPublishAny = hasPermission(user, "articles.publish");
  const canDeleteAny = hasPermission(user, "articles.delete") || isAdminRole(user);

  const fetchArticles = useCallback(
    async (targetPage: number, replace: boolean, includeAuthors = false) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          page: String(targetPage),
          limit: "15",
          sort: sortBy,
          status: statusFilter || "all",
        });
        if (searchQuery.trim()) qs.set("search", searchQuery.trim());
        if (categoryFilter) qs.set("category_id", categoryFilter);
        if (authorFilter) qs.set("author_id", authorFilter);
        if (includeAuthors) qs.set("includeAuthors", "1");

        const response = await fetch(`/api/articles?${qs.toString()}`);
        if (!response.ok) return;
        const data = await response.json();

        setArticles((prev) =>
          replace ? data.articles || [] : [...prev, ...(data.articles || [])],
        );
        setPendingActivity((prev) =>
          replace
            ? data.pendingActivity || {}
            : { ...prev, ...(data.pendingActivity || {}) },
        );
        setHasMore(Boolean(data.hasMore));
        setPage(targetPage);
        if (Array.isArray(data.authors)) setAuthors(data.authors);
      } finally {
        setLoading(false);
      }
    },
    [authorFilter, categoryFilter, searchQuery, sortBy, statusFilter],
  );

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => (r.ok ? r.json() : { categories: [] }))
      .then((d) => setCategories(d.categories || []))
      .catch(console.error);

    void fetchArticles(0, true, true);

    if (canPublishAny) {
      fetch("/api/articles/publish-due", { method: "POST" })
        .then((r) => (r.ok ? r.json() : { publishedCount: 0 }))
        .then((d) => {
          if (d?.publishedCount > 0) {
            showToast("info", `Auto-published ${d.publishedCount} scheduled article(s)`);
            void fetchArticles(0, true, false);
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      setSelectedIds([]);
      void fetchArticles(0, true, false);
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchArticles]);

  const handleClearFilters = () => {
    setStatusFilter("");
    setCategoryFilter("");
    setAuthorFilter("");
    setSortBy("newest");
    setSearchQuery("");
  };

  const handleShare = async (article: JoinedArticle) => {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_MAIN_APP || process.env.NEXT_PUBLIC_BASE_URL || "";
    try {
      await navigator.clipboard.writeText(`${baseUrl}/${article.slug}`);
      setCopiedId(article.id);
      showToast("success", "Link copied to clipboard!");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast("error", "Failed to copy link");
    }
  };

  const canDeleteArticle = (article: JoinedArticle) =>
    Boolean(user && (hasPermission(user, "articles.delete") || isAdminRole(user) || article.author?.id === user.user?.id));

  const canUnpublishArticle = (article: JoinedArticle) =>
    Boolean(
      user &&
        hasPermission(user, "articles.publish") &&
        (article.author?.id === user.user?.id || hasPermission(user, "articles.edit_any") || isAdminRole(user)),
    );

  const confirmDelete = async () => {
    if (!deletingArticle) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/articles/${deletingArticle.id}`, { method: "DELETE" });
      if (res.ok) {
        setArticles((prev) => prev.filter((a) => a.id !== deletingArticle.id));
        setSelectedIds((prev) => prev.filter((id) => id !== deletingArticle.id));
        showToast("success", "Article deleted");
      } else {
        const err = await res.json().catch(() => ({}));
        showToast("error", err?.error || "Failed to delete article");
      }
    } finally {
      setDeleteLoading(false);
      setDeletingArticle(null);
    }
  };

  const confirmUnpublish = async () => {
    if (!unpublishArticle) return;
    setUnpublishLoading(true);
    try {
      const res = await fetch(`/api/articles/${unpublishArticle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "draft", feedback: unpublishFeedback || null, changeNote: "Unpublished to draft" }),
      });
      if (res.ok) {
        const data = await res.json();
        setArticles((prev) =>
          prev.map((a) => (a.id === unpublishArticle.id ? { ...a, ...data.article, status: "draft" } : a)),
        );
        showToast("success", "Article unpublished and moved to drafts");
      } else {
        const err = await res.json().catch(() => ({}));
        showToast("error", err?.error || "Failed to unpublish article");
      }
    } finally {
      setUnpublishLoading(false);
      setUnpublishArticle(null);
    }
  };

  const executeBulkAction = async () => {
    if (!bulkConfirmAction || selectedIds.length === 0) return;
    setBulkLoading(true);
    try {
      const res = await fetch("/api/articles/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: bulkConfirmAction, ids: selectedIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(
          "success",
          `Updated ${data.updatedCount} article(s)${data.skippedCount ? ` (${data.skippedCount} skipped)` : ""}`,
        );
        setSelectedIds([]);
        await fetchArticles(0, true, false);
      } else {
        showToast("error", data?.error || "Bulk action failed");
      }
    } finally {
      setBulkLoading(false);
      setBulkConfirmAction(null);
    }
  };

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  return {
    articles, pendingActivity, page, loading, hasMore,
    searchQuery, setSearchQuery, categories, authors,
    showFilters, setShowFilters, statusFilter, setStatusFilter,
    categoryFilter, setCategoryFilter, authorFilter, setAuthorFilter,
    sortBy, setSortBy, selectedIds, setSelectedIds,
    bulkConfirmAction, setBulkConfirmAction, bulkLoading,
    deletingArticle, setDeletingArticle, deleteLoading,
    unpublishArticle, setUnpublishArticle, unpublishFeedback, setUnpublishFeedback, unpublishLoading,
    copiedId, canPublishAny, canDeleteAny,
    fetchArticles, handleClearFilters, handleShare,
    canDeleteArticle, canUnpublishArticle, confirmDelete, confirmUnpublish,
    executeBulkAction, toggleSelect,
  };
}
