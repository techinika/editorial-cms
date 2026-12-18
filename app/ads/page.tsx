import AdsPage from "@/components/AdsPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function Ads() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "ads.manage", "/ads");

  return <AdsPage user={authResult} />;
}
