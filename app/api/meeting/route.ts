import { runMeeting } from "@/lib/meeting";
import type { MeetingEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 800;

// Lance une réunion et renvoie les événements en flux (une ligne JSON par événement).
export async function POST(req: Request) {
  const { sujet = "" } = (await req.json().catch(() => ({}))) as { sujet?: string };
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: MeetingEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          // navigateur fermé : la réunion continue côté serveur
        }
      };
      await runMeeting(String(sujet).slice(0, 500), emit);
      try {
        controller.close();
      } catch {}
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });
}
