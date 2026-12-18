import AssetsPage from "@/components/pages/AssetsPage";
import { checkAuthStatusServer, requireEditor } from "@/lib/auth-server";

export default async function Assets() {
  const authResult = await checkAuthStatusServer();
  await requireEditor(authResult, "/assets");

  return <AssetsPage user={authResult} />;
}
