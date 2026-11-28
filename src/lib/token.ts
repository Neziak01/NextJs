import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lien signé envoyé dans le mail : permet de noter un sujet sans se connecter.
 * Lié à `reps` : un lien déjà utilisé devient invalide après la notation.
 */
type Payload = { t: number; n: number; e: number };

function secret() {
  const s = process.env.LINK_SECRET || process.env.AUTH_SECRET;
  if (!s) throw new Error("LINK_SECRET manquant");
  return s;
}

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function makeReviewToken(topicId: number, reps: number, ttlDays = 14) {
  const payload: Payload = { t: topicId, n: reps, e: Date.now() + ttlDays * 86400000 };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function readReviewToken(token: string): Payload | null {
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(data, "base64url").toString()) as Payload;
    if (typeof p.t !== "number" || typeof p.n !== "number" || p.e < Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}

/** Jeton bearer pour l'agent Claude quotidien. */
export function checkAgentAuth(req: Request) {
  const expected = process.env.AGENT_TOKEN;
  if (!expected) return false;
  const header = req.headers.get("authorization") ?? "";
  const given = header.replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
