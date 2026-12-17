// Accès Meta Ads (Facebook / Instagram) via la Marketing API.
// Sans META_ACCESS_TOKEN / META_AD_ACCOUNT_ID : mode démo (données fictives).

const VERSION = process.env.META_API_VERSION || "v24.0";
const BASE = `https://graph.facebook.com/${VERSION}`;

export function metaDemo(): boolean {
  return !process.env.META_ACCESS_TOKEN || !process.env.META_AD_ACCOUNT_ID;
}

async function graph<T>(pathAndQuery: string, init?: { method?: string; body?: Record<string, string> }): Promise<T> {
  const url = new URL(BASE + pathAndQuery);
  const method = init?.method ?? "GET";
  let body: URLSearchParams | undefined;
  if (method === "GET") {
    url.searchParams.set("access_token", process.env.META_ACCESS_TOKEN!);
  } else {
    body = new URLSearchParams({ ...(init?.body ?? {}), access_token: process.env.META_ACCESS_TOKEN! });
  }
  const res = await fetch(url, { method, body, cache: "no-store" });
  const json = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || json.error) throw new Error(`Meta: ${json.error?.message ?? res.status}`);
  return json;
}

export interface CampaignInsight {
  id: string;
  nom: string;
  statut: string;
  budgetJourEur: number | null;
  depenseEur: number;
  impressions: number;
  clics: number;
  ajoutsPanier: number;
  achats: number;
}

function countAction(actions: { action_type: string; value: string }[] | undefined, type: string) {
  return Number(actions?.find((a) => a.action_type === type)?.value ?? 0);
}

export async function getCampaigns(sinceIso: string): Promise<CampaignInsight[]> {
  if (metaDemo()) {
    return [
      {
        id: "DEMO_C1",
        nom: "C1 - Conversion - Vidéo cadeau (DÉMO)",
        statut: "PAUSED",
        budgetJourEur: 10,
        depenseEur: 0,
        impressions: 0,
        clics: 0,
        ajoutsPanier: 0,
        achats: 0,
      },
    ];
  }
  const act = process.env.META_AD_ACCOUNT_ID!;
  type Camp = { id: string; name: string; effective_status: string; daily_budget?: string };
  type Ins = {
    campaign_id: string;
    spend: string;
    impressions: string;
    clicks: string;
    actions?: { action_type: string; value: string }[];
  };
  const since = sinceIso.slice(0, 10);
  const until = new Date().toISOString().slice(0, 10);
  const [camps, ins] = await Promise.all([
    graph<{ data: Camp[] }>(`/${act}/campaigns?fields=id,name,effective_status,daily_budget&limit=50`),
    graph<{ data: Ins[] }>(
      `/${act}/insights?level=campaign&fields=campaign_id,spend,impressions,clicks,actions&limit=100&time_range=${encodeURIComponent(
        JSON.stringify({ since, until }),
      )}`,
    ),
  ]);
  return camps.data.map((c) => {
    const i = ins.data.find((x) => x.campaign_id === c.id);
    return {
      id: c.id,
      nom: c.name,
      statut: c.effective_status,
      budgetJourEur: c.daily_budget ? Number(c.daily_budget) / 100 : null,
      depenseEur: Number(i?.spend ?? 0),
      impressions: Number(i?.impressions ?? 0),
      clics: Number(i?.clicks ?? 0),
      ajoutsPanier: countAction(i?.actions, "add_to_cart"),
      achats: countAction(i?.actions, "purchase"),
    };
  });
}

export async function setCampaignStatus(campaignId: string, status: "ACTIVE" | "PAUSED"): Promise<string> {
  if (metaDemo()) return `DÉMO : campagne ${campaignId} → ${status}.`;
  await graph(`/${campaignId}`, { method: "POST", body: { status } });
  return `Campagne ${campaignId} → ${status}.`;
}

export async function setCampaignDailyBudget(campaignId: string, eur: number): Promise<string> {
  if (metaDemo()) return `DÉMO : budget campagne ${campaignId} → ${eur} €/jour.`;
  // Meta attend des centimes. Ne marche que si le budget est au niveau campagne (CBO).
  await graph(`/${campaignId}`, { method: "POST", body: { daily_budget: String(Math.round(eur * 100)) } });
  return `Budget campagne ${campaignId} → ${eur} €/jour.`;
}
