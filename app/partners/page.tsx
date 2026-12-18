import PartnersPage from "@/components/pages/PartnersPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

/** Partner management. Requires partners.manage permission or admin. */
export default async function Partners() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "partners.manage", "/partners");

  return <PartnersPage user={authResult} />;
}
