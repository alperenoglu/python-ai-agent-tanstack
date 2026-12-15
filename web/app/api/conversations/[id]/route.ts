import {
  deleteConversation,
  getConversation,
  updateConversationTitle,
} from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** GET /api/conversations/[id] — full transcript of one conversation. */
export async function GET(_req: Request, { params }: RouteContext) {
  const { id } = await params;
  const conversation = getConversation(id);
  if (!conversation) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ conversation });
}

/** PATCH /api/conversations/[id]  { title } — rename a conversation. */
export async function PATCH(req: Request, { params }: RouteContext) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { title?: string } | null;
  const title = body?.title?.replace(/\s+/g, " ").trim();
  if (!title) {
    return Response.json({ error: "title is required" }, { status: 400 });
  }
  const conversation = updateConversationTitle(id, title);
  if (!conversation) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ conversation });
}

/** DELETE /api/conversations/[id] — remove a conversation. */
export async function DELETE(_req: Request, { params }: RouteContext) {
  const { id } = await params;
  const ok = deleteConversation(id);
  if (!ok) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
