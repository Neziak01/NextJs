export type AgentId = "karim" | "victor" | "mawa" | "jad" | "theo";

export type Author = AgentId | "patron" | "systeme";

export interface RoomMessage {
  id: string;
  at: string; // ISO
  author: Author;
  text: string;
  meetingId?: string;
}

export type ActionKind =
  | "modifier_fiche_produit"
  | "changer_budget_campagne"
  | "mettre_en_pause_campagne"
  | "activer_campagne"
  | "creer_publicite"
  | "publier_post"
  | "autre";

export type ActionStatus = "en_attente" | "approuvee" | "refusee" | "executee" | "echec";

export interface PendingAction {
  id: string;
  at: string;
  proposedBy: AgentId;
  kind: ActionKind;
  title: string;
  reason: string;
  params: Record<string, unknown>;
  status: ActionStatus;
  result?: string;
  decidedAt?: string;
}

export interface CostEntry {
  at: string;
  agent: AgentId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  usd: number;
}

export interface State {
  messages: RoomMessage[];
  actions: PendingAction[];
  costs: CostEntry[];
  meetingRunning: boolean;
  meetingStartedAt?: string;
  meetingCount: number;
}

export interface Metrics {
  pubDepenseeEur: number;
  budgetRestantEur: number;
  ventes: number;
  chiffreAffairesEur: number;
  coutIaUsd: number;
  modeDemo: { shopify: boolean; meta: boolean };
}

export type MeetingEvent =
  | { type: "agent_start"; agent: AgentId }
  | { type: "tool"; agent: AgentId; name: string }
  | { type: "message"; message: RoomMessage }
  | { type: "error"; error: string }
  | { type: "done" };
