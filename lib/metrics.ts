import { getState } from "./store";
import type { Metrics, State } from "./types";
import { getCampaigns, metaDemo } from "./integrations/meta";
import { getSales, shopifyDemo } from "./integrations/shopify";

export const BUDGET_TOTAL = Number(process.env.BUDGET_PUB_TOTAL_EUR || 500);
export const BUDGET_JOUR = Number(process.env.BUDGET_PUB_JOUR_EUR || 20);
export const PLAFOND_IA = Number(process.env.PLAFOND_COUT_IA_USD || 30);

export function startDate(s: State): string {
  if (process.env.DATE_DEBUT_EXPERIENCE) return new Date(process.env.DATE_DEBUT_EXPERIENCE).toISOString();
  return s.messages[0]?.at ?? new Date().toISOString();
}

export function aiCost(s: State): number {
  return s.costs.reduce((sum, c) => sum + c.usd, 0);
}

export async function computeMetrics(): Promise<Metrics & { erreurs: string[] }> {
  const s = await getState();
  const since = startDate(s);
  const erreurs: string[] = [];
  let pub = 0;
  let ventes = 0;
  let ca = 0;
  try {
    pub = (await getCampaigns(since)).reduce((sum, c) => sum + c.depenseEur, 0);
  } catch (e) {
    erreurs.push(String(e));
  }
  try {
    const sales = await getSales(since);
    ventes = sales.commandes;
    ca = sales.chiffreAffairesEur;
  } catch (e) {
    erreurs.push(String(e));
  }
  return {
    pubDepenseeEur: pub,
    budgetRestantEur: Math.max(0, BUDGET_TOTAL - pub),
    ventes,
    chiffreAffairesEur: ca,
    coutIaUsd: aiCost(s),
    modeDemo: { shopify: shopifyDemo(), meta: metaDemo() },
    erreurs,
  };
}
