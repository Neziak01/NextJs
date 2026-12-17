"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentId, Metrics, PendingAction, RoomMessage } from "@/lib/types";

interface AgentView {
  id: AgentId;
  nom: string;
  poste: string;
  couleur: string;
  model: string;
  coutUsd: number;
}

interface StateView {
  messages: RoomMessage[];
  actions: PendingAction[];
  meetingRunning: boolean;
  storageMissing: boolean;
  claudeMissing: boolean;
  metrics: Metrics & { erreurs: string[] };
  limites: { budgetTotalEur: number; budgetJourEur: number; plafondIaUsd: number };
  agents: AgentView[];
}

const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const usd = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "USD" });
const heure = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const KIND_LABEL: Record<PendingAction["kind"], string> = {
  modifier_fiche_produit: "Fiche produit",
  changer_budget_campagne: "Budget campagne",
  mettre_en_pause_campagne: "Pause campagne",
  activer_campagne: "Activer campagne",
  creer_publicite: "Nouvelle pub",
  publier_post: "Post réseaux",
  autre: "Autre",
};

const STATUS_LABEL: Record<PendingAction["status"], string> = {
  en_attente: "en attente",
  approuvee: "approuvée",
  refusee: "refusée",
  executee: "exécutée",
  echec: "échec",
};

export default function Bureau() {
  const [state, setState] = useState<StateView | null>(null);
  const [speaking, setSpeaking] = useState<{ agent: AgentId } | null>(null);
  const [sujet, setSujet] = useState("");
  const [text, setText] = useState("");
  const [to, setTo] = useState<AgentId | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const feedRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const r = await fetch("/api/state", { cache: "no-store" });
    if (r.ok) setState(await r.json());
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const count = state?.messages.length ?? 0;
  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [count]);

  async function post(url: string, body: unknown) {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? `Erreur ${r.status}`);
    return j;
  }

  const addLocal = (message: RoomMessage) =>
    setState((s) => (s ? { ...s, messages: [...s.messages, message] } : s));

  // La réunion avance tour par tour : un appel serveur par agent.
  async function lancerReunion() {
    setError("");
    setBusy(true);
    let meetingId = "";
    try {
      const start = (await post("/api/meeting/start", { sujet })) as {
        meetingId: string;
        plan: AgentId[];
        message: RoomMessage;
      };
      meetingId = start.meetingId;
      addLocal(start.message);
      for (let i = 0; i < start.plan.length; i++) {
        setSpeaking({ agent: start.plan[i] });
        const { message } = (await post("/api/meeting/step", { meetingId, index: i, sujet })) as {
          message: RoomMessage;
        };
        addLocal(message);
      }
      await post("/api/meeting/end", { meetingId });
      setSujet("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      if (meetingId) await post("/api/meeting/end", { meetingId, error: msg }).catch(() => {});
    } finally {
      setSpeaking(null);
      setBusy(false);
      refresh();
    }
  }

  async function envoyer() {
    if (!text.trim()) return;
    setError("");
    setBusy(true);
    if (to) setSpeaking({ agent: to });
    try {
      const r = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, to }),
      });
      const j = await r.json();
      if (!r.ok) setError(j.error ?? "Erreur");
      else setText("");
    } finally {
      setSpeaking(null);
      setBusy(false);
      refresh();
    }
  }

  async function decider(id: string, decision: "approuver" | "refuser") {
    setError("");
    const r = await fetch(`/api/actions/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (!r.ok) setError((await r.json()).error ?? "Erreur");
    refresh();
  }

  async function reset() {
    if (!confirm("Effacer tout le bureau (messages, actions, coûts) ?")) return;
    const r = await fetch("/api/reset", { method: "POST" });
    if (!r.ok) setError((await r.json()).error ?? "Erreur");
    refresh();
  }

  if (!state) return <div style={{ padding: 24 }}>Chargement du bureau…</div>;

  const agentsById = Object.fromEntries(state.agents.map((a) => [a.id, a])) as Record<AgentId, AgentView>;
  const m = state.metrics;
  const pending = state.actions.filter((a) => a.status === "en_attente");
  const done = state.actions.filter((a) => a.status !== "en_attente").slice(-15).reverse();
  const running = busy || state.meetingRunning;

  return (
    <div className="app">
      <header className="top">
        <h1>Bureau des agents</h1>
        {m.modeDemo.shopify && <span className="demo">Shopify : démo</span>}
        {m.modeDemo.meta && <span className="demo">Meta : démo</span>}
        <div className="counters">
          <div className="counter">
            <div className="k">Pub dépensée</div>
            <div className="v">{eur(m.pubDepenseeEur)}</div>
            <div className="s">max {eur(state.limites.budgetJourEur)}/jour</div>
          </div>
          <div className="counter">
            <div className="k">Budget restant</div>
            <div className="v">{eur(m.budgetRestantEur)}</div>
            <div className="s">sur {eur(state.limites.budgetTotalEur)}</div>
          </div>
          <div className="counter">
            <div className="k">Ventes</div>
            <div className="v">{m.ventes}</div>
            <div className="s">{eur(m.chiffreAffairesEur)} de CA</div>
          </div>
          <div className="counter">
            <div className="k">Coût IA</div>
            <div className="v">{usd(m.coutIaUsd)}</div>
            <div className="s">plafond {usd(state.limites.plafondIaUsd)}</div>
          </div>
        </div>
      </header>

      {state.storageMissing && (
        <div className="banner">
          Base de données manquante : ajoute Upstash Redis au projet Vercel (Storage → Upstash), puis redéploie.
        </div>
      )}
      {state.claudeMissing && (
        <div className="banner">Clé Claude manquante : ajoute ANTHROPIC_API_KEY dans les variables, puis redéploie.</div>
      )}

      <div className="cols">
        <aside className="col">
          <h2>Équipe</h2>
          {state.agents.map((a) => (
            <div key={a.id} className={`agent ${speaking?.agent === a.id ? "active" : ""}`}>
              <div className="avatar" style={{ background: a.couleur }}>
                {a.nom[0]}
              </div>
              <div>
                <div className="name">{a.nom}</div>
                <div className="role">{a.poste}</div>
                <div className="meta">
                  {a.model.includes("haiku") ? "Haiku" : "Opus"} · {usd(a.coutUsd)}
                </div>
                {speaking?.agent === a.id && (
                  <div className="typing">réfléchit…</div>
                )}
              </div>
            </div>
          ))}
          <div style={{ marginTop: 24 }}>
            <button className="ghost" onClick={reset} disabled={running}>
              Remettre à zéro
            </button>
          </div>
        </aside>

        <main className="col room">
          <div className="feed" ref={feedRef}>
            {state.messages.length === 0 && (
              <div className="empty">Le bureau est vide. Lance une première réunion ou écris à l&apos;équipe.</div>
            )}
            {state.messages.map((msg) => {
              if (msg.author === "systeme") {
                return (
                  <div key={msg.id} className="msg systeme">
                    <div className="text">
                      {heure(msg.at)} · {msg.text}
                    </div>
                  </div>
                );
              }
              const a = msg.author === "patron" ? null : agentsById[msg.author];
              return (
                <div key={msg.id} className={`msg ${msg.author === "patron" ? "patron" : ""}`}>
                  <div className="avatar" style={{ background: a?.couleur ?? "#1c1b19" }}>
                    {a ? a.nom[0] : "P"}
                  </div>
                  <div className="body">
                    <div className="who">
                      {a ? a.nom : "Toi (patron)"}
                      <small>
                        {a?.poste ?? ""} {heure(msg.at)}
                      </small>
                    </div>
                    <div className="text">{msg.text}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="composer">
            {error && <div className="err">{error}</div>}
            <div className="row">
              <input
                placeholder="Sujet de réunion (optionnel) : ex. trouver notre premier produit"
                value={sujet}
                onChange={(e) => setSujet(e.target.value)}
                disabled={running}
              />
              <button onClick={lancerReunion} disabled={running}>
                {state.meetingRunning ? "Réunion en cours…" : "Lancer une réunion"}
              </button>
            </div>
            <div className="row">
              <select value={to} onChange={(e) => setTo(e.target.value as AgentId | "")} disabled={running}>
                <option value="">À : toute l&apos;équipe</option>
                {state.agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    À : {a.nom} (répond tout de suite)
                  </option>
                ))}
              </select>
              <textarea
                placeholder="Ton message (consigne, joker, question…)"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    envoyer();
                  }
                }}
                disabled={running}
              />
              <button onClick={envoyer} disabled={running || !text.trim()}>
                Envoyer
              </button>
            </div>
          </div>
        </main>

        <aside className="col">
          <h2>À valider ({pending.length})</h2>
          {pending.length === 0 && <div className="empty">Aucune action en attente.</div>}
          {pending.map((a) => (
            <div key={a.id} className="card">
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                <span className="tag">{KIND_LABEL[a.kind]}</span>
                <span className="tag">{agentsById[a.proposedBy]?.nom}</span>
              </div>
              <div className="t">{a.title}</div>
              <div className="r">{a.reason}</div>
              <details>
                <summary style={{ fontSize: 12, cursor: "pointer" }}>Détails</summary>
                <pre>{JSON.stringify(a.params, null, 2)}</pre>
              </details>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="ok" onClick={() => decider(a.id, "approuver")}>
                  Approuver
                </button>
                <button className="no" onClick={() => decider(a.id, "refuser")}>
                  Refuser
                </button>
              </div>
            </div>
          ))}

          <h2 style={{ marginTop: 20 }}>Historique</h2>
          {done.length === 0 && <div className="empty">Rien pour l&apos;instant.</div>}
          {done.map((a) => (
            <div key={a.id} className="card">
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                <span className={`tag ${a.status}`}>{STATUS_LABEL[a.status]}</span>
                <span className="tag">{agentsById[a.proposedBy]?.nom}</span>
              </div>
              <div className="t">{a.title}</div>
              {a.result && <div className="r">{a.result}</div>}
            </div>
          ))}
          {m.erreurs.length > 0 && (
            <>
              <h2 style={{ marginTop: 20 }}>Erreurs de connexion</h2>
              {m.erreurs.map((e, i) => (
                <div key={i} className="err">
                  {e}
                </div>
              ))}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
