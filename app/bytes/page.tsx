import BytesClient from "@/components/BytesClient";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function BytesPage() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "bytes.manage", "/bytes");

  return <BytesClient user={authResult} />;
}
