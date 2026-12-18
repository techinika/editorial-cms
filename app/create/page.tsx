import ArticleEditor from "@/components/CreateArticle";
import {
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  requirePermission,
} from "@/lib/auth-server";
import { getAllAuthors } from "@/supabase/CRUD/queries";

export default async function CreatePage() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "articles.create", "/create");

  const canManageTeam =
    isAdminOnly(authResult) || hasServerPermission(authResult, "contributors.manage");
  const allAuthors = canManageTeam ? await getAllAuthors() : [];

  return (
    <ArticleEditor
      authUser={authResult}
      allAuthors={allAuthors}
      isAdmin={canManageTeam}
      isNewArticle={true}
    />
  );
}
