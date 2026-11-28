"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Rating, type Grade } from "ts-fsrs";
import { auth, signIn, signOut } from "@/auth";
import { readReviewToken } from "@/lib/token";
import {
  createTopic,
  deleteTopic,
  getTopic,
  parseTags,
  rateTopic,
  updateTopic,
} from "@/lib/topics";

export type FormState = { ok: boolean; message: string } | null;
export type RateState = { nextDays: number; error?: undefined } | { error: string } | null;

async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new Error("Non connecté");
}

function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

function cleanUrl(raw: string) {
  if (!raw) return null;
  try {
    return new URL(raw).toString();
  } catch {
    return null;
  }
}

export async function createTopicAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const title = str(fd, "title");
  if (!title) return { ok: false, message: "Titre requis." };
  await createTopic({
    title,
    notes: str(fd, "notes"),
    sourceUrl: cleanUrl(str(fd, "sourceUrl")),
    tags: parseTags(str(fd, "tags")),
  });
  revalidatePath("/");
  return { ok: true, message: `« ${title} » ajouté. Rappel demain.` };
}

export async function updateTopicAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const id = Number(fd.get("id"));
  const title = str(fd, "title");
  if (!title) return { ok: false, message: "Titre requis." };
  await updateTopic(id, {
    title,
    notes: str(fd, "notes"),
    sourceUrl: cleanUrl(str(fd, "sourceUrl")),
    tags: parseTags(str(fd, "tags")),
  });
  revalidatePath(`/topics/${id}`);
  return { ok: true, message: "Enregistré." };
}

export async function deleteTopicAction(fd: FormData) {
  await requireUser();
  await deleteTopic(Number(fd.get("id")));
  revalidatePath("/topics");
  redirect("/topics");
}

function parseGrade(fd: FormData): Grade | null {
  const g = Number(fd.get("grade"));
  return g >= Rating.Again && g <= Rating.Easy ? (g as Grade) : null;
}

export async function rateAction(_: RateState, fd: FormData): Promise<RateState> {
  await requireUser();
  const grade = parseGrade(fd);
  const topic = await getTopic(Number(fd.get("id")));
  if (!grade || !topic) return { error: "Sujet introuvable." };
  const card = await rateTopic(topic, grade, "app", Number(fd.get("reps")));
  if (!card) return { error: "Déjà noté." };
  // Pas de revalidatePath ici : la carte afficherait le sujet suivant avant la confirmation.
  return { nextDays: card.scheduled_days };
}

export async function rateWithTokenAction(_: RateState, fd: FormData): Promise<RateState> {
  const payload = readReviewToken(str(fd, "token"));
  const grade = parseGrade(fd);
  if (!payload || !grade) return { error: "Lien invalide ou expiré." };
  const topic = await getTopic(payload.t);
  if (!topic) return { error: "Sujet supprimé." };
  const card = await rateTopic(topic, grade, "email", payload.n);
  if (!card) return { error: "Déjà noté depuis ce lien." };
  return { nextDays: card.scheduled_days };
}

export async function signInAction() {
  await signIn("google", { redirectTo: "/" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
