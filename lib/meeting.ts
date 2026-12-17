import { randomUUID } from "crypto";
import { AGENTS, AGENT_BY_ID } from "./agents";
import { agentTurn } from "./agentTurn";
import { addMessage, getState, update } from "./store";
import { aiCost, PLAFOND_IA } from "./metrics";
import type { MeetingEvent } from "./types";

/**
 * Une réunion : Karim ouvre, chacun parle à son tour, Karim tranche.
 * Les messages sont enregistrés au fil de l'eau et envoyés au navigateur.
 */
export async function runMeeting(sujet: string, emit: (e: MeetingEvent) => void): Promise<void> {
  const started = await update((s) => {
    // Verrou considéré comme mort après 30 min (serveur coupé en pleine réunion).
    const stale = s.meetingStartedAt && Date.now() - Date.parse(s.meetingStartedAt) > 30 * 60_000;
    if (s.meetingRunning && !stale) return false;
    s.meetingRunning = true;
    s.meetingStartedAt = new Date().toISOString();
    s.meetingCount += 1;
    return true;
  });
  if (!started) {
    emit({ type: "error", error: "Une réunion est déjà en cours." });
    return;
  }

  const meetingId = randomUUID();
  try {
    const s0 = await getState();
    if (aiCost(s0) >= PLAFOND_IA) {
      emit({ type: "error", error: `Plafond de coût IA atteint (${PLAFOND_IA} $). Augmente PLAFOND_COUT_IA_USD.` });
      return;
    }

    const sys = await addMessage(
      "systeme",
      `Réunion n°${s0.meetingCount}${sujet ? ` — sujet : ${sujet}` : ""}`,
      meetingId,
    );
    emit({ type: "message", message: sys });

    const karim = AGENT_BY_ID.karim;
    const ordre = [
      {
        agent: karim,
        consigne: `Tu ouvres la réunion. Consulte le tableau de bord, puis donne l'état des lieux et l'ordre du jour.${
          sujet ? ` Le patron a fixé ce sujet : « ${sujet} ».` : ""
        }`,
      },
      ...AGENTS.filter((a) => a.id !== "karim").map((a) => ({
        agent: a,
        consigne:
          "C'est ton tour de parole. Utilise tes outils si besoin, propose des actions concrètes via proposer_action si c'est utile, et réagis à ce qu'ont dit les autres (accord ou désaccord argumenté).",
      })),
      {
        agent: karim,
        consigne:
          "Tu clos la réunion. Tranche les désaccords. Liste 1 à 3 décisions avec qui fait quoi. Rappelle les actions en attente de validation du patron.",
      },
    ];

    for (const step of ordre) {
      emit({ type: "agent_start", agent: step.agent.id });
      const room = (await getState()).messages;
      const text = await agentTurn(step.agent, room, step.consigne, (name) =>
        emit({ type: "tool", agent: step.agent.id, name }),
      );
      const msg = await addMessage(step.agent.id, text, meetingId);
      emit({ type: "message", message: msg });

      if (aiCost(await getState()) >= PLAFOND_IA) {
        const stop = await addMessage("systeme", "Plafond de coût IA atteint : réunion interrompue.", meetingId);
        emit({ type: "message", message: stop });
        break;
      }
    }
  } catch (e) {
    emit({ type: "error", error: String(e) });
    await addMessage("systeme", `Réunion interrompue : ${String(e)}`, meetingId);
  } finally {
    await update((s) => {
      s.meetingRunning = false;
    });
    emit({ type: "done" });
  }
}
