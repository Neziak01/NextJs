import { addMessage, getState } from "@/lib/store";
import { AGENT_BY_ID } from "@/lib/agents";
import { agentTurn } from "@/lib/agentTurn";
import { aiCost, PLAFOND_IA } from "@/lib/metrics";
import type { AgentId } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Le patron poste un message. S'il cible un agent, cet agent répond tout de suite.
export async function POST(req: Request) {
  const { text, to } = (await req.json()) as { text?: string; to?: AgentId | "" };
  const clean = String(text ?? "").trim().slice(0, 4000);
  if (!clean) return Response.json({ error: "Message vide" }, { status: 400 });

  const agent = to ? AGENT_BY_ID[to] : undefined;
  try {
    await addMessage("patron", agent ? `@${agent.nom} ${clean}` : clean);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
  if (!agent) return Response.json({ ok: true });

  if (aiCost(await getState()) >= PLAFOND_IA) {
    return Response.json({ error: "Plafond de coût IA atteint." }, { status: 429 });
  }
  try {
    const room = (await getState()).messages;
    const reply = await agentTurn(agent, room, "Le patron s'adresse directement à toi dans le dernier message. Réponds-lui et agis si besoin.");
    const msg = await addMessage(agent.id, reply);
    return Response.json({ ok: true, reply: msg });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
