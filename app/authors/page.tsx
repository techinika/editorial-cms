import AuthorsPage from "@/components/pages/AuthorsPage";
import { checkAuthStatusServer, requireAdmin } from "@/lib/auth-server";
import { ReactNode } from "react";

export default async function AuthorsRoute(): Promise<ReactNode> {
  const authResult = await checkAuthStatusServer();
  await requireAdmin(authResult, "/authors");

  return <AuthorsPage user={authResult} />;
}
