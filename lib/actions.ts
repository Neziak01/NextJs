import { addMessage, getState, update } from "./store";
import { updateProductDescription } from "./integrations/shopify";
import { setCampaignDailyBudget, setCampaignStatus } from "./integrations/meta";
import { computeMetrics, BUDGET_JOUR } from "./metrics";
import { AGENT_BY_ID } from "./agents";
import type { PendingAction } from "./types";

function str(v: unknown, name: string): string {
  if (typeof v !== "string" || !v) throw new Error(`Paramètre manquant : ${name}`);
  return v;
}

/** Exécute une action validée par le patron. Garde-fous budget inclus. */
async function execute(a: PendingAction): Promise<string> {
  switch (a.kind) {
    case "modifier_fiche_produit":
      return updateProductDescription(str(a.params.productId, "productId"), str(a.params.descriptionHtml, "descriptionHtml"));
    case "changer_budget_campagne": {
      const eur = Number(a.params.budgetJourEur);
      if (!Number.isFinite(eur) || eur <= 0) throw new Error("budgetJourEur invalide");
      if (eur > BUDGET_JOUR) throw new Error(`Refusé : ${eur} €/jour dépasse le plafond de ${BUDGET_JOUR} €/jour.`);
      return setCampaignDailyBudget(str(a.params.campaignId, "campaignId"), eur);
    }
    case "activer_campagne": {
      const m = await computeMetrics();
      if (m.budgetRestantEur <= 0) throw new Error("Refusé : budget pub total épuisé.");
      return setCampaignStatus(str(a.params.campaignId, "campaignId"), "ACTIVE");
    }
    case "mettre_en_pause_campagne":
      return setCampaignStatus(str(a.params.campaignId, "campaignId"), "PAUSED");
    case "creer_publicite":
    case "publier_post":
    case "autre":
      return "Validé. À réaliser à la main par le patron (pas d'exécution automatique pour ce type).";
  }
}

export async function decide(id: string, decision: "approuver" | "refuser"): Promise<PendingAction> {
  const s = await getState();
  const a = s.actions.find((x) => x.id === id);
  if (!a) throw new Error("Action introuvable");
  if (a.status !== "en_attente") throw new Error("Action déjà traitée");

  let status: PendingAction["status"] = decision === "refuser" ? "refusee" : "approuvee";
  let result: string | undefined;
  if (decision === "approuver") {
    try {
      result = await execute(a);
      status = "executee";
    } catch (e) {
      result = String(e instanceof Error ? e.message : e);
      status = "echec";
    }
  }

  const updated = await update((st) => {
    const x = st.actions.find((y) => y.id === id)!;
    x.status = status;
    x.result = result;
    x.decidedAt = new Date().toISOString();
    return { ...x };
  });

  const qui = AGENT_BY_ID[a.proposedBy].nom;
  const verbe = { refusee: "refusé", executee: "approuvé et exécuté", echec: "approuvé mais en échec", approuvee: "approuvé", en_attente: "" }[status];
  await addMessage("systeme", `Le patron a ${verbe} l'action de ${qui} : « ${a.title} ».${result ? ` Résultat : ${result}` : ""}`);
  return updated;
}
