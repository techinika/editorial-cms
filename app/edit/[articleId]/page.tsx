import { redirect } from "next/navigation";
import ArticleEditor from "@/components/CreateArticle";
import {
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isChiefEditorOrAdmin,
  requireEditor,
} from "@/lib/auth-server";
import {
  getAllAuthors,
  getArticleById,
  getArticleFeedback,
  getUnresolvedFeedbackCount,
  getArticleContributors,
} from "@/supabase/CRUD/queries";

interface EditPageProps {
  params: Promise<{ articleId: string }>;
}

export default async function EditPage({ params }: EditPageProps) {
  const { articleId } = await params;
  const authResult = await checkAuthStatusServer();
  await requireEditor(authResult, `/edit/${articleId}`);

  const article = await getArticleById(articleId);

  if (!article) {
    redirect("/");
  }

  const contributors = await getArticleContributors(articleId);
  const isOwner = article.author?.id === authResult.user?.id;
  const isContributor = contributors.some(
    (c) => c.author_id === authResult.user?.id,
  );
  const isAdmin = isAdminOnly(authResult);
  const canEditAny = hasServerPermission(authResult, "articles.edit_any");
  const canReviewFeedback = hasServerPermission(authResult, "feedback.review");
  const canManageTeam =
    isAdmin || hasServerPermission(authResult, "contributors.manage");

  if (
    !isOwner &&
    !isContributor &&
    !isChiefEditorOrAdmin(authResult) &&
    !canEditAny &&
    !canReviewFeedback
  ) {
    redirect("/unauthorized");
  }

  const canEdit = isOwner || isAdmin || canEditAny;

  const [feedback, unresolvedCount, allAuthors] = await Promise.all([
    getArticleFeedback(articleId),
    getUnresolvedFeedbackCount(articleId),
    canManageTeam ? getAllAuthors() : Promise.resolve([]),
  ]);

  return (
    <ArticleEditor
      authUser={authResult}
      article={article}
      isOwner={canEdit}
      isAdmin={canManageTeam}
      feedback={feedback}
      unresolvedCount={unresolvedCount}
      contributors={contributors}
      allAuthors={allAuthors}
    />
  );
}
