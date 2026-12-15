import { resolveApproval } from "@/lib/agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat/approval  { approvalId, approved }
 *
 * Answers a run_command approval that the agent is waiting on; the chat
 * SSE stream it belongs to resumes as soon as this resolves.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { approvalId?: string; approved?: boolean }
    | null;

  if (typeof body?.approvalId !== "string" || typeof body?.approved !== "boolean") {
    return Response.json({ error: "approvalId and approved are required" }, { status: 400 });
  }

  const ok = resolveApproval(body.approvalId, body.approved);
  return Response.json({ ok });
}
