import VideosPage from "@/components/pages/VideosPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function Videos() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "videos.manage", "/videos");

  return <VideosPage user={authResult} />;
}
