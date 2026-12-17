import { decide } from "@/lib/actions";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { decision } = (await req.json()) as { decision?: string };
  if (decision !== "approuver" && decision !== "refuser") {
    return Response.json({ error: "decision doit valoir approuver ou refuser" }, { status: 400 });
  }
  try {
    return Response.json(await decide(id, decision));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
