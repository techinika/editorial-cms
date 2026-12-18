import QueriesClient from "@/components/QueriesClient";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function QueriesPage() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "queries.manage", "/queries");

  return <QueriesClient user={authResult} />;
}
