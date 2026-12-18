import PendingReviewPage from "@/components/pages/PendingReviewPage";
import { checkAuthStatusServer, requireEditor } from "@/lib/auth-server";

export default async function PendingPage() {
  const authResult = await checkAuthStatusServer();
  await requireEditor(authResult, "/pending");

  return <PendingReviewPage user={authResult} />;
}
