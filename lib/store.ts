import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { Redis } from "@upstash/redis";
import type { State, RoomMessage, PendingAction, CostEntry, Author } from "./types";

/*
 * Stockage :
 * - En ligne (Vercel) : Upstash Redis (variables KV_REST_API_URL/TOKEN ou UPSTASH_REDIS_REST_URL/TOKEN).
 * - En local : fichier data/state.json.
 */

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

/** true si on tourne sur Vercel sans base de données : rien ne serait conservé. */
export const storageMissing = !redis && !!process.env.VERCEL;

const K = {
  messages: "bureau:messages",
  actions: "bureau:actions",
  costs: "bureau:costs",
  lock: "bureau:meeting-lock",
  count: "bureau:meeting-count",
};
const LOCK_SECONDS = 30 * 60;

function assertStorage() {
  if (storageMissing) {
    throw new Error("Base de données non configurée : ajoute Upstash Redis au projet Vercel.");
  }
}

// ---------- Backend fichier (local) ----------

const FILE = path.join(process.cwd(), "data", "state.json");
interface FileState extends Omit<State, "meetingRunning"> {
  lockUntil?: number;
}
const EMPTY: FileState = { messages: [], actions: [], costs: [], meetingCount: 0 };
let queue: Promise<unknown> = Promise.resolve();

async function readFile(): Promise<FileState> {
  try {
    return { ...EMPTY, ...JSON.parse(await fs.readFile(FILE, "utf8")) };
  } catch {
    return structuredClone(EMPTY);
  }
}

function updateFile<T>(fn: (s: FileState) => T): Promise<T> {
  const run = queue.then(async () => {
    const s = await readFile();
    const out = fn(s);
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE + ".tmp", JSON.stringify(s, null, 2));
    await fs.rename(FILE + ".tmp", FILE);
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

// ---------- API commune ----------

export async function getState(): Promise<State> {
  if (storageMissing) return { messages: [], actions: [], costs: [], meetingRunning: false, meetingCount: 0 };
  if (redis) {
    const [messages, actions, costs, lock, count] = await Promise.all([
      redis.lrange<RoomMessage>(K.messages, -500, -1),
      redis.hgetall<Record<string, PendingAction>>(K.actions),
      redis.lrange<CostEntry>(K.costs, 0, -1),
      redis.get(K.lock),
      redis.get<number>(K.count),
    ]);
    return {
      messages,
      actions: Object.values(actions ?? {}).sort((a, b) => a.at.localeCompare(b.at)),
      costs,
      meetingRunning: !!lock,
      meetingCount: count ?? 0,
    };
  }
  const s = await readFile();
  return { ...s, meetingRunning: !!s.lockUntil && s.lockUntil > Date.now() };
}

export async function addMessage(author: Author, text: string, meetingId?: string): Promise<RoomMessage> {
  assertStorage();
  const msg: RoomMessage = { id: randomUUID(), at: new Date().toISOString(), author, text, meetingId };
  if (redis) await redis.rpush(K.messages, msg);
  else await updateFile((s) => void s.messages.push(msg));
  return msg;
}

export async function addAction(a: Omit<PendingAction, "id" | "at" | "status">): Promise<PendingAction> {
  assertStorage();
  const action: PendingAction = { ...a, id: randomUUID(), at: new Date().toISOString(), status: "en_attente" };
  if (redis) await redis.hset(K.actions, { [action.id]: action });
  else await updateFile((s) => void s.actions.push(action));
  return action;
}

export async function getAction(id: string): Promise<PendingAction | null> {
  if (redis) return redis.hget<PendingAction>(K.actions, id);
  return (await readFile()).actions.find((a) => a.id === id) ?? null;
}

export async function saveAction(action: PendingAction): Promise<void> {
  assertStorage();
  if (redis) await redis.hset(K.actions, { [action.id]: action });
  else
    await updateFile((s) => {
      const i = s.actions.findIndex((a) => a.id === action.id);
      if (i >= 0) s.actions[i] = action;
    });
}

/** Passe une action "en_attente" à "en cours" de façon atomique. false si déjà prise. */
export async function claimAction(id: string): Promise<boolean> {
  if (redis) return (await redis.set(`bureau:claim:${id}`, 1, { nx: true, ex: 3600 })) === "OK";
  return updateFile((s) => {
    const a = s.actions.find((x) => x.id === id);
    if (!a || a.status !== "en_attente") return false;
    a.status = "approuvee"; // marqué "en cours" pour bloquer un double clic
    return true;
  });
}

export async function addCost(c: CostEntry): Promise<void> {
  assertStorage();
  if (redis) await redis.rpush(K.costs, c);
  else await updateFile((s) => void s.costs.push(c));
}

/** Prend le verrou de réunion. Renvoie le numéro de réunion, ou null si une réunion tourne déjà. */
export async function lockMeeting(): Promise<number | null> {
  assertStorage();
  if (redis) {
    const ok = await redis.set(K.lock, Date.now(), { nx: true, ex: LOCK_SECONDS });
    if (ok !== "OK") return null;
    return redis.incr(K.count);
  }
  return updateFile((s) => {
    if (s.lockUntil && s.lockUntil > Date.now()) return null;
    s.lockUntil = Date.now() + LOCK_SECONDS * 1000;
    s.meetingCount += 1;
    return s.meetingCount;
  });
}

export async function unlockMeeting(): Promise<void> {
  if (redis) await redis.del(K.lock);
  else await updateFile((s) => void delete s.lockUntil);
}

export async function resetState(): Promise<void> {
  assertStorage();
  if (redis) {
    const claims = await redis.keys("bureau:claim:*");
    await redis.del(K.messages, K.actions, K.costs, K.lock, K.count, ...claims);
  } else await updateFile((s) => void Object.assign(s, structuredClone(EMPTY), { lockUntil: undefined }));
}
