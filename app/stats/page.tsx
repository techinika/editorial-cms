import StatsPage from "@/components/pages/StatsPage";
import { checkAuthStatusServer, requireEditor } from "@/lib/auth-server";

export default async function Stats() {
  const authResult = await checkAuthStatusServer();
  await requireEditor(authResult, "/stats");

  return <StatsPage user={authResult} />;
}
