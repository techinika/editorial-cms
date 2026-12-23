import EventFormPage from "@/components/pages/EventFormPage";
import { checkAuthStatusServer, requirePermission } from "@/lib/auth-server";

interface NewEventPageProps {
  searchParams?: Promise<{ id?: string }>;
}

export default async function NewEvent({ searchParams }: NewEventPageProps) {
  const authResult = await checkAuthStatusServer();
  await requirePermission(authResult, "events.create", "/events/new");
  const resolved = searchParams ? await searchParams : undefined;

  return <EventFormPage user={authResult} initialEventId={resolved?.id} />;
}
