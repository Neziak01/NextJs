import { getState, storageMissing } from "@/lib/store";
import { computeMetrics, BUDGET_JOUR, BUDGET_TOTAL, PLAFOND_IA } from "@/lib/metrics";
import { AGENTS } from "@/lib/agents";

export const dynamic = "force-dynamic";

export async function GET() {
  const [s, metrics] = await Promise.all([getState(), computeMetrics()]);
  const coutParAgent: Record<string, number> = {};
  for (const c of s.costs) coutParAgent[c.agent] = (coutParAgent[c.agent] ?? 0) + c.usd;
  return Response.json({
    messages: s.messages.slice(-300),
    actions: s.actions,
    meetingRunning: s.meetingRunning,
    storageMissing,
    claudeMissing: !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN,
    metrics,
    limites: { budgetTotalEur: BUDGET_TOTAL, budgetJourEur: BUDGET_JOUR, plafondIaUsd: PLAFOND_IA },
    agents: AGENTS.map(({ id, nom, poste, couleur, model }) => ({
      id, nom, poste, couleur, model, coutUsd: coutParAgent[id] ?? 0,
    })),
  });
}
