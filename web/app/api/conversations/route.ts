import { listConversations } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/conversations — summaries for the sidebar "Recents" list. */
export async function GET() {
  return Response.json({ conversations: listConversations() });
}
