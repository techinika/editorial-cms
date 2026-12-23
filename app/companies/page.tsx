import CompaniesPage from "@/components/pages/CompaniesPage";
import { checkAuthStatusServer, requireAdmin } from "@/lib/auth-server";

export default async function CompaniesRoute() {
  const authResult = await checkAuthStatusServer();
  await requireAdmin(authResult, "/companies");

  return <CompaniesPage user={authResult} />;
}
