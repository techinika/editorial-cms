import ArticleMatchesPage from "@/components/pages/ArticleMatchesPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function ArticleCompanies() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "matches.manage", "/article-companies");

  return <ArticleMatchesPage user={authResult} />;
}
