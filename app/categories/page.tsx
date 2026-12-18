import CategoriesPage from "@/components/pages/CategoriesPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function Categories() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "categories.manage", "/categories");

  return <CategoriesPage user={authResult} />;
}
