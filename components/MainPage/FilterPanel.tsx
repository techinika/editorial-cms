"use client";

import React from "react";
import { Filter, Search, X, ArrowUpDown } from "lucide-react";
import { Category } from "@/types/category";

export type SortOption = "newest" | "oldest" | "views" | "updated";

interface FilterPanelProps {
  showFilters: boolean;
  setShowFilters: (show: boolean) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  categoryFilter: string;
  setCategoryFilter: (category: string) => void;
  authorFilter: string;
  setAuthorFilter: (authorId: string) => void;
  sortBy: SortOption;
  setSortBy: (sort: SortOption) => void;
  categories: Category[];
  authors: Array<{ id: string; name: string }>;
  onClearFilters: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export default function FilterPanel({
  showFilters,
  setShowFilters,
  statusFilter,
  setStatusFilter,
  categoryFilter,
  setCategoryFilter,
  authorFilter,
  setAuthorFilter,
  sortBy,
  setSortBy,
  categories,
  authors,
  onClearFilters,
  searchQuery = "",
  onSearchChange,
}: FilterPanelProps) {
  const hasActiveFilters = Boolean(
    statusFilter || categoryFilter || authorFilter || sortBy !== "newest",
  );

  return (
    <>
      <div className="mb-5 flex items-center gap-3 flex-wrap">
        {onSearchChange && (
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search articles by title, summary, or tag..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg py-2 pl-9 pr-4 text-sm focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] transition-all outline-none"
            />
          </div>
        )}

        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <select
            aria-label="Sort articles"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="text-sm text-gray-700 bg-transparent focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="views">Most Viewed</option>
            <option value="updated">Recently Updated</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 text-sm font-medium ${
            showFilters || statusFilter || categoryFilter || authorFilter
              ? "bg-[#3182ce] text-white"
              : "bg-white text-gray-700 border border-slate-200 hover:bg-gray-50"
          }`}
        >
          <Filter className="w-4 h-4" />
          <span>Filters</span>
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
            Reset
          </button>
        )}
      </div>

      {showFilters && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
              >
                <option value="">All Statuses</option>
                <option value="draft">Drafts</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Category
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Author
              </label>
              <select
                value={authorFilter}
                onChange={(e) => setAuthorFilter(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
              >
                <option value="">All Authors</option>
                {authors.map((author) => (
                  <option key={author.id} value={author.id}>
                    {author.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
