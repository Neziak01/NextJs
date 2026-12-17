import Anthropic from "@anthropic-ai/sdk";
import type { AgentDef } from "./agents";
import { AGENT_BY_ID, systemPrompt } from "./agents";
import { TOOLS, runTool } from "./tools";
import { addCost } from "./store";
import { costUsd } from "./pricing";
import type { RoomMessage } from "./types";

const client = new Anthropic();
const MAX_ITERATIONS = 6;
const HISTORIQUE = 60;

function label(m: RoomMessage): string {
  if (m.author === "patron") return "PATRON (humain)";
  if (m.author === "systeme") return "SYSTÈME";
  const a = AGENT_BY_ID[m.author];
  return `${a.nom} (${a.poste})`;
}

export function renderRoom(messages: RoomMessage[]): string {
  const recent = messages.slice(-HISTORIQUE);
  if (!recent.length) return "(Le bureau est vide : c'est le tout début.)";
  return recent
    .map((m) => `[${new Date(m.at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}] ${label(m)} : ${m.text}`)
    .join("\n\n");
}

/**
 * Fait parler un agent : il lit le bureau, peut utiliser ses outils, puis répond.
 * Boucle manuelle pour garder la main (validation humaine, journal des coûts).
 */
export async function agentTurn(
  agent: AgentDef,
  room: RoomMessage[],
  consigne: string,
  onTool?: (name: string) => void,
): Promise<string> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    {
      role: "user",
      content: `Voici le fil du bureau de l'équipe :

<bureau>
${renderRoom(room)}
</bureau>

Date et heure : ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}.

${consigne}

Ta réponse finale (texte) sera postée telle quelle dans le bureau, signée de ton nom : ne la préfixe pas par ton nom.`,
    },
  ];

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const res = await client.beta.messages.create({
      model: agent.model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: agent.effort },
      cache_control: { type: "ephemeral" },
      system: systemPrompt(agent),
      tools: TOOLS,
      messages,
    });

    await addCost({
      at: new Date().toISOString(),
      agent: agent.id,
      model: res.model,
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
      cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0,
      usd: costUsd(res.model, {
        input: res.usage.input_tokens,
        output: res.usage.output_tokens,
        cacheRead: res.usage.cache_read_input_tokens ?? 0,
        cacheWrite: res.usage.cache_creation_input_tokens ?? 0,
      }),
    });

    if (res.stop_reason === "refusal") return "(Je préfère ne pas répondre sur ce point.)";

    const toolUses = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    const text = res.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    if (res.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: res.content });
      continue;
    }
    if (res.stop_reason !== "tool_use" || toolUses.length === 0) {
      return text || "(rien à ajouter)";
    }

    messages.push({ role: "assistant", content: res.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const t of toolUses) {
      onTool?.(t.name);
      try {
        results.push({ type: "tool_result", tool_use_id: t.id, content: await runTool(agent, t.name, t.input) });
      } catch (e) {
        results.push({ type: "tool_result", tool_use_id: t.id, content: `Erreur : ${String(e)}`, is_error: true });
      }
    }
    messages.push({ role: "user", content: results });
  }
  return "(J'ai trop tourné en rond avec les outils, je m'arrête là pour cette fois.)";
}
