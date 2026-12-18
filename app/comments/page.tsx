import CommentsPage from "@/components/pages/CommentsPage";
import { checkAuthStatusServer, requireEditor } from "@/lib/auth-server";

export default async function CommentsRoute() {
  const authResult = await checkAuthStatusServer();
  await requireEditor(authResult, "/comments");

  return <CommentsPage user={authResult} />;
}
