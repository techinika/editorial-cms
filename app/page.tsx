import CMSDashboard from "@/components/MainPage";
import { getArticlesByStatus } from "@/supabase/CRUD/queries";
import { checkAuthStatusServer, requireEditor } from "@/lib/auth-server";
import { ReactNode } from "react";

export default async function Home(): Promise<ReactNode> {
  const authResult = await checkAuthStatusServer();
  await requireEditor(authResult, "/");

  const initialDrafts = await getArticlesByStatus("draft", 0, 15);
  const initialPublished = await getArticlesByStatus("published", 0, 15);

  return <CMSDashboard user={authResult} initialDrafts={initialDrafts} initialPublished={initialPublished} />;
}
