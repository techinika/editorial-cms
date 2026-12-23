"use client";

import React from "react";
import { FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { JoinedArticle } from "@/types/article";
import { AuthResult } from "@/lib/auth";
import TopNavbar from "@/components/TopNavbar";
import ConfirmModal from "@/components/ConfirmModal";
import ArticleCard from "./ArticleCard";
import FilterPanel from "./FilterPanel";
import BulkActionBar from "./BulkActionBar";
import QuickActions from "./QuickActions";
import DeleteConfirmModal from "./DeleteConfirmModal";
import UnpublishModal from "./UnpublishModal";
import { useMainPage } from "./useMainPage";

interface MainPageProps {
  initialArticles?: JoinedArticle[];
  initialDrafts?: JoinedArticle[];
  initialPublished?: JoinedArticle[];
  user?: AuthResult;
}

export default function MainPage(props: MainPageProps) {
  const router = useRouter();
  const state = useMainPage(props);

  const drafts = state.articles.filter((a) => a.status === "draft");
  const published = state.articles.filter((a) => a.status === "published");
  const showGrouped = !state.statusFilter && state.sortBy === "newest";

  const renderGrid = (items: JoinedArticle[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
      {items.map((article) => (
        <ArticleCard
          key={article.id}
          article={article}
          onShare={state.handleShare}
          onEdit={(id) => router.push(`/edit/${id}`)}
          onUnpublish={state.setUnpublishArticle}
          onDelete={state.setDeletingArticle}
          copiedId={state.copiedId}
          activity={state.pendingActivity[article.id]}
          canUnpublish={state.canUnpublishArticle(article)}
          canDelete={state.canDeleteArticle(article)}
          selected={state.selectedIds.includes(article.id)}
          onToggleSelect={state.toggleSelect}
        />
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      <TopNavbar title="Articles" user={props.user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <QuickActions user={props.user} />

        <FilterPanel
          showFilters={state.showFilters}
          setShowFilters={state.setShowFilters}
          statusFilter={state.statusFilter}
          setStatusFilter={state.setStatusFilter}
          categoryFilter={state.categoryFilter}
          setCategoryFilter={state.setCategoryFilter}
          authorFilter={state.authorFilter}
          setAuthorFilter={state.setAuthorFilter}
          sortBy={state.sortBy}
          setSortBy={state.setSortBy}
          categories={state.categories}
          authors={state.authors}
          onClearFilters={state.handleClearFilters}
          searchQuery={state.searchQuery}
          onSearchChange={state.setSearchQuery}
        />

        <BulkActionBar
          selectedCount={state.selectedIds.length}
          totalVisibleCount={state.articles.length}
          canPublish={state.canPublishAny}
          canDelete={
            state.canDeleteAny ||
            state.selectedIds.some((id) => {
              const art = state.articles.find((a) => a.id === id);
              return art ? state.canDeleteArticle(art) : false;
            })
          }
          loading={state.bulkLoading}
          onSelectAll={() => state.setSelectedIds(state.articles.map((a) => a.id))}
          onClearSelection={() => state.setSelectedIds([])}
          onBulkAction={state.setBulkConfirmAction}
        />

        <section>
          {showGrouped ? (
            <>
              {drafts.length > 0 && (
                <div className="mb-10">
                  <h2 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-4 tabular-nums">
                    Drafts &amp; Scheduled ({drafts.length})
                  </h2>
                  {renderGrid(drafts)}
                </div>
              )}
              {published.length > 0 && (
                <div>
                  <h2 className="text-xs font-semibold text-green-700 uppercase tracking-wider mb-4 tabular-nums">
                    Published ({published.length})
                  </h2>
                  {renderGrid(published)}
                </div>
              )}
            </>
          ) : (
            state.articles.length > 0 && renderGrid(state.articles)
          )}

          {state.articles.length === 0 && !state.loading && (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p>No articles found</p>
            </div>
          )}

          {state.hasMore && !state.loading && state.articles.length > 0 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => void state.fetchArticles(state.page + 1, false, false)}
                className="px-5 py-2 bg-white border border-gray-200 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Load More Articles
              </button>
            </div>
          )}

          {state.loading && (
            <div className="mt-8 flex justify-center text-sm text-gray-500">Loading...</div>
          )}
        </section>
      </main>

      {state.deletingArticle && (
        <DeleteConfirmModal
          article={state.deletingArticle}
          loading={state.deleteLoading}
          onConfirm={state.confirmDelete}
          onCancel={() => state.setDeletingArticle(null)}
        />
      )}

      {state.unpublishArticle && (
        <UnpublishModal
          article={state.unpublishArticle}
          feedback={state.unpublishFeedback}
          setFeedback={state.setUnpublishFeedback}
          loading={state.unpublishLoading}
          onConfirm={state.confirmUnpublish}
          onCancel={() => state.setUnpublishArticle(null)}
        />
      )}

      <ConfirmModal
        open={Boolean(state.bulkConfirmAction)}
        onClose={() => state.setBulkConfirmAction(null)}
        onConfirm={state.executeBulkAction}
        title={
          state.bulkConfirmAction === "delete"
            ? "Delete Selected Articles"
            : state.bulkConfirmAction === "publish"
              ? "Publish Selected Articles"
              : "Move Selected Articles to Draft"
        }
        message={`Apply "${state.bulkConfirmAction}" to ${state.selectedIds.length} selected article(s)?`}
        confirmLabel={
          state.bulkConfirmAction === "delete"
            ? "Delete"
            : state.bulkConfirmAction === "publish"
              ? "Publish"
              : "Move to Draft"
        }
        type={state.bulkConfirmAction === "delete" ? "danger" : "info"}
        loading={state.bulkLoading}
      />
    </div>
  );
}
