import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";
import type { Topic } from "@/db/schema";

/**
 * FSRS réglé pour un rythme « mail quotidien » :
 * - pas d'étapes courtes (minutes) : tout se compte en jours ;
 * - rétention visée 90 % ;
 * - fuzz pour étaler les révisions.
 */
export const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 365 * 3,
    enable_fuzz: true,
    enable_short_term: false,
  }),
);

export const GRADES: { grade: Grade; label: string; hint: string; color: string }[] = [
  { grade: Rating.Again, label: "Oublié", hint: "Rien ne revient", color: "bg-rose-600" },
  { grade: Rating.Hard, label: "Difficile", hint: "Avec effort", color: "bg-amber-500" },
  { grade: Rating.Good, label: "Bien", hint: "Ça revient", color: "bg-emerald-600" },
  { grade: Rating.Easy, label: "Facile", hint: "Évident", color: "bg-sky-600" },
];

export const STATE_LABEL: Record<number, string> = {
  [State.New]: "Nouveau",
  [State.Learning]: "Apprentissage",
  [State.Review]: "Révision",
  [State.Relearning]: "Réapprentissage",
};

/** État FSRS initial : première révision demain (J+1). */
export function initialCard(now = new Date()) {
  const card = createEmptyCard(now);
  card.due = new Date(now.getTime() + 24 * 3600 * 1000);
  return cardToColumns(card);
}

export function topicToCard(t: Topic): Card {
  return {
    due: t.due,
    stability: t.stability,
    difficulty: t.difficulty,
    elapsed_days: t.elapsedDays,
    scheduled_days: t.scheduledDays,
    learning_steps: t.learningSteps,
    reps: t.reps,
    lapses: t.lapses,
    state: t.state as State,
    last_review: t.lastReview ?? undefined,
  };
}

export function cardToColumns(c: Card) {
  return {
    due: c.due,
    stability: c.stability,
    difficulty: c.difficulty,
    elapsedDays: c.elapsed_days,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number,
    lastReview: c.last_review ?? null,
  };
}

/** Intervalle prévu (jours) pour chaque note, pour l'affichage des boutons. */
export function previewIntervals(t: Topic, now = new Date()) {
  const preview = scheduler.repeat(topicToCard(t), now);
  return Object.fromEntries(
    GRADES.map(({ grade }) => [grade, preview[grade].card.scheduled_days]),
  ) as Record<Grade, number>;
}

export function formatDays(d: number) {
  if (d <= 0) return "aujourd'hui";
  if (d === 1) return "1 j";
  if (d < 30) return `${d} j`;
  if (d < 365) return `${Math.round(d / 30)} mois`;
  return `${(d / 365).toFixed(1).replace(".0", "")} an${d >= 730 ? "s" : ""}`;
}
