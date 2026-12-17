import { runStep } from "@/lib/meeting";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Un tour de parole d'un agent.
export async function POST(req: Request) {
  const { meetingId, index, sujet = "" } = (await req.json()) as { meetingId: string; index: number; sujet?: string };
  try {
    const message = await runStep(String(meetingId), Number(index), String(sujet).slice(0, 500));
    return Response.json({ message });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
