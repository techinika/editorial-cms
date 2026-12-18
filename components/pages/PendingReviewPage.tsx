"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Search,
  Clock,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { JoinedArticle } from "@/types/article";
import {
  AuthResult,
  hasPermission,
  isChiefEditorOrAdminRole,
} from "@/lib/auth";
import { getArticlesWithPendingFeedbackUser } from "@/supabase/CRUD/queries";
import TopNavbar from "@/components/TopNavbar";
import QuickActionsBar from "@/components/QuickActionsBar";

interface PendingReviewPageProps {
  user: AuthResult;
}

export default function PendingReviewPage({ user }: PendingReviewPageProps) {
  const router = useRouter();
  const [articles, setArticles] = useState<JoinedArticle[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const canReviewAll =
    isChiefEditorOrAdminRole(user) || hasPermission(user, "feedback.review");

  const loadArticles = useCallback(async () => {
    setLoading(true);
    try {
      if (!user.user?.id) {
        setLoading(false);
        return;
      }
      const result = await getArticlesWithPendingFeedbackUser(
        user.user.id,
        canReviewAll,
      );
      setArticles(result);
    } catch (err) {
      console.error("Error loading articles:", err);
    } finally {
      setLoading(false);
    }
  }, [user.user?.id, canReviewAll]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const filteredArticles = articles.filter(
    (article) =>
      article.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.summary?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleArticleClick = (articleId: string) => {
    router.push(`/edit/${articleId}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      <TopNavbar title="Pending Review" user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <QuickActionsBar user={user} />

        <div className="mb-8">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles..."
              className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] transition-all"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500">
            <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin mb-3" />
            <p className="text-sm">Loading pending reviews...</p>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="text-center py-16">
            <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-700 mb-2">
              No pending reviews
            </h2>
            <p className="text-gray-500">
              All articles have been resolved or there are no articles with feedback yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredArticles.map((article) => (
              <div
                key={article.id}
                onClick={() => handleArticleClick(article.id)}
                className="group cursor-pointer bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-[#3182ce] hover:shadow-md transition-all"
              >
                {article.image ? (
                  <div className="aspect-video relative overflow-hidden">
                    <img
                      src={article.image || ""}
                      alt={article.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="aspect-video bg-gray-100 flex items-center justify-center">
                    <FileText className="w-12 h-12 text-gray-300" />
                  </div>
                )}
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2 group-hover:text-[#3182ce] transition-colors">
                    {article.title || "Untitled"}
                  </h3>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                    {article.author?.image_url ? (
                      <img
                        src={article.author.image_url}
                        alt={article.author.name || "Author"}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-[#3182ce] flex items-center justify-center text-white text-xs">
                        {(article.author?.name || "A").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span>{article.author?.name || "Unknown"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500" />
                    <span className="text-sm text-amber-600 font-medium">
                      Has unresolved feedback
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
