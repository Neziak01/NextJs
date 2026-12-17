import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { State, RoomMessage, PendingAction, CostEntry, Author } from "./types";

// Stockage JSON local. Suffisant pour tourner sur ton ordi.
// Pour un hébergement (Vercel…), remplacer par une vraie base (Postgres, KV…).
const FILE = path.join(process.cwd(), "data", "state.json");

const EMPTY: State = {
  messages: [],
  actions: [],
  costs: [],
  meetingRunning: false,
  meetingCount: 0,
};

let queue: Promise<unknown> = Promise.resolve();

async function readRaw(): Promise<State> {
  try {
    const txt = await fs.readFile(FILE, "utf8");
    return { ...EMPTY, ...JSON.parse(txt) } as State;
  } catch {
    return structuredClone(EMPTY);
  }
}

async function writeRaw(state: State) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(state, null, 2));
  await fs.rename(tmp, FILE);
}

/** Lecture seule. */
export function getState(): Promise<State> {
  return readRaw();
}

/** Modification atomique (une à la fois). */
export function update<T>(fn: (s: State) => T): Promise<T> {
  const run = queue.then(async () => {
    const s = await readRaw();
    const out = fn(s);
    await writeRaw(s);
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

export function addMessage(author: Author, text: string, meetingId?: string): Promise<RoomMessage> {
  const msg: RoomMessage = { id: randomUUID(), at: new Date().toISOString(), author, text, meetingId };
  return update((s) => {
    s.messages.push(msg);
    return msg;
  });
}

export function addAction(a: Omit<PendingAction, "id" | "at" | "status">): Promise<PendingAction> {
  const action: PendingAction = { ...a, id: randomUUID(), at: new Date().toISOString(), status: "en_attente" };
  return update((s) => {
    s.actions.push(action);
    return action;
  });
}

export function addCost(c: CostEntry): Promise<void> {
  return update((s) => {
    s.costs.push(c);
  });
}

export function resetState(): Promise<void> {
  return update((s) => {
    Object.assign(s, structuredClone(EMPTY));
  });
}
