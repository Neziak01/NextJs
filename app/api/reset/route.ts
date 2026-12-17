import { getState, resetState } from "@/lib/store";

export const dynamic = "force-dynamic";

// Efface le bureau (messages, actions, coûts). Refusé pendant une réunion.
export async function POST() {
  if ((await getState()).meetingRunning) {
    return Response.json({ error: "Réunion en cours" }, { status: 409 });
  }
  await resetState();
  return Response.json({ ok: true });
}
