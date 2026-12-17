import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { AgentDef } from "./agents";
import type { ActionKind } from "./types";
import { addAction, getState } from "./store";
import { getProducts } from "./integrations/shopify";
import { getCampaigns } from "./integrations/meta";
import { computeMetrics, startDate, BUDGET_JOUR, BUDGET_TOTAL } from "./metrics";

const ACTION_KINDS = [
  "modifier_fiche_produit",
  "changer_budget_campagne",
  "mettre_en_pause_campagne",
  "activer_campagne",
  "creer_publicite",
  "publier_post",
  "autre",
] as const satisfies readonly ActionKind[];

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "lire_tableau_de_bord",
    description:
      "Chiffres globaux de l'expérience : pub dépensée, budget restant, ventes, chiffre d'affaires, coût IA, plafonds. À appeler avant de parler de chiffres.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "lire_campagnes_meta",
    description:
      "Liste des campagnes Facebook/Instagram avec statut, budget/jour, dépense, impressions, clics, ajouts au panier et achats depuis le début de l'expérience.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "lire_produits_shopify",
    description: "Liste des produits de la boutique avec id, titre, statut, prix, stock, URL et description HTML.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "lire_actions",
    description: "Liste des actions proposées par l'équipe et leur statut (en attente, approuvée, refusée, exécutée).",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "proposer_action",
    description: `Propose une modification au patron humain, qui la valide ou la refuse. Rien n'est exécuté sans sa validation.
Paramètres attendus selon le type :
- modifier_fiche_produit : { productId, descriptionHtml } (description complète, HTML simple)
- changer_budget_campagne : { campaignId, budgetJourEur }
- mettre_en_pause_campagne / activer_campagne : { campaignId }
- creer_publicite : { angle, textePrincipal, titre, visuel, cible, budgetJourEur } (le patron la crée dans Meta)
- publier_post : { reseau, texte, visuel } (le patron la publie)
- autre : { details }`,
    input_schema: {
      type: "object",
      properties: {
        type: { type: "string", enum: [...ACTION_KINDS] },
        titre: { type: "string", description: "Résumé en une ligne." },
        raison: { type: "string", description: "Pourquoi, appuyé sur des chiffres si possible." },
        params: { type: "object", description: "Paramètres selon le type (voir description)." },
      },
      required: ["type", "titre", "raison", "params"],
      additionalProperties: false,
    },
  },
];

const ProposeInput = z.object({
  type: z.enum(ACTION_KINDS),
  titre: z.string().min(1),
  raison: z.string().min(1),
  params: z.record(z.string(), z.unknown()),
});

export async function runTool(agent: AgentDef, name: string, input: unknown): Promise<string> {
  switch (name) {
    case "lire_tableau_de_bord": {
      const m = await computeMetrics();
      return JSON.stringify({ ...m, budgetPubTotalEur: BUDGET_TOTAL, plafondPubParJourEur: BUDGET_JOUR });
    }
    case "lire_campagnes_meta": {
      const s = await getState();
      return JSON.stringify(await getCampaigns(startDate(s)));
    }
    case "lire_produits_shopify":
      return JSON.stringify(await getProducts());
    case "lire_actions": {
      const s = await getState();
      return JSON.stringify(
        s.actions.slice(-20).map(({ id, proposedBy, kind, title, status, result }) => ({
          id,
          proposedBy,
          kind,
          title,
          status,
          result,
        })),
      );
    }
    case "proposer_action": {
      const p = ProposeInput.safeParse(input);
      if (!p.success) return `Erreur : paramètres invalides (${p.error.message}).`;
      if (!agent.peutProposer.includes(p.data.type)) {
        return `Refusé : ton poste ne permet pas de proposer "${p.data.type}". Demande au bon collègue.`;
      }
      const a = await addAction({
        proposedBy: agent.id,
        kind: p.data.type,
        title: p.data.titre,
        reason: p.data.raison,
        params: p.data.params,
      });
      return `Action enregistrée (id ${a.id.slice(0, 8)}), en attente de validation du patron.`;
    }
    default:
      return `Outil inconnu : ${name}`;
  }
}
