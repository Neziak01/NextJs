import { AGENTS, AGENT_BY_ID, type AgentDef } from "./agents";
import { agentTurn } from "./agentTurn";
import { addMessage, getState, lockMeeting, unlockMeeting } from "./store";
import { aiCost, PLAFOND_IA } from "./metrics";
import type { AgentId, RoomMessage } from "./types";

/*
 * Une réunion = une suite de tours de parole.
 * Le navigateur appelle les tours un par un : chaque appel reste court,
 * ce qui marche sur un hébergement serverless (Vercel).
 */

interface Step {
  agent: AgentDef;
  consigne: (sujet: string) => string;
}

const STEPS: Step[] = [
  {
    agent: AGENT_BY_ID.karim,
    consigne: (sujet) =>
      `Tu ouvres la réunion. Consulte le tableau de bord, puis donne l'état des lieux et l'ordre du jour.${
        sujet ? ` Le patron a fixé ce sujet : « ${sujet} ».` : ""
      }`,
  },
  ...AGENTS.filter((a) => a.id !== "karim").map((agent) => ({
    agent,
    consigne: () =>
      "C'est ton tour de parole. Utilise tes outils si besoin, propose des actions concrètes via proposer_action si c'est utile, et réagis à ce qu'ont dit les autres (accord ou désaccord argumenté).",
  })),
  {
    agent: AGENT_BY_ID.karim,
    consigne: () =>
      "Tu clos la réunion. Tranche les désaccords. Liste 1 à 3 décisions avec qui fait quoi. Rappelle les actions en attente de validation du patron.",
  },
];

export const MEETING_PLAN: AgentId[] = STEPS.map((s) => s.agent.id);

async function checkBudgetIa() {
  const cost = aiCost(await getState());
  if (cost >= PLAFOND_IA) throw new Error(`Plafond de coût IA atteint (${PLAFOND_IA} $). Augmente PLAFOND_COUT_IA_USD.`);
}

export async function startMeeting(sujet: string): Promise<{ meetingId: string; plan: AgentId[]; message: RoomMessage }> {
  await checkBudgetIa();
  const n = await lockMeeting();
  if (n === null) throw new Error("Une réunion est déjà en cours.");
  const meetingId = `reunion-${n}`;
  const message = await addMessage("systeme", `Réunion n°${n}${sujet ? ` — sujet : ${sujet}` : ""}`, meetingId);
  return { meetingId, plan: MEETING_PLAN, message };
}

export async function runStep(meetingId: string, index: number, sujet: string): Promise<RoomMessage> {
  const step = STEPS[index];
  if (!step) throw new Error("Étape inconnue");
  await checkBudgetIa();
  const room = (await getState()).messages;
  const text = await agentTurn(step.agent, room, step.consigne(sujet));
  return addMessage(step.agent.id, text, meetingId);
}

export async function endMeeting(meetingId: string, error?: string): Promise<void> {
  if (error) await addMessage("systeme", `Réunion interrompue : ${error}`, meetingId);
  await unlockMeeting();
}
