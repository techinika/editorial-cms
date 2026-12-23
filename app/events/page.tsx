import EventsPage from "@/components/pages/EventsPage";
import { checkAuthStatusServer, requireAdmin } from "@/lib/auth-server";

export default async function EventsRoute() {
  const authResult = await checkAuthStatusServer();
  await requireAdmin(authResult, "/events");

  return <EventsPage user={authResult} />;
}
