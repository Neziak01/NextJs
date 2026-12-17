import { startMeeting } from "@/lib/meeting";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { sujet = "" } = (await req.json().catch(() => ({}))) as { sujet?: string };
  try {
    return Response.json(await startMeeting(String(sujet).slice(0, 500)));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}
