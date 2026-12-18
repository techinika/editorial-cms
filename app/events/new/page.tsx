import EventFormPage from "@/components/pages/EventFormPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

export default async function NewEvent() {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "events.create", "/events/new");

  return <EventFormPage user={authResult} />;
}
