import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import type { Grade } from "ts-fsrs";
import { db, reviews, topics, type Topic } from "@/db";
import { cardToColumns, initialCard, scheduler, topicToCard } from "./srs";
import { endOfToday } from "./time";

export function parseTags(raw: string) {
  return Array.from(
    new Set(
      raw
        .split(/[,#]/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ).slice(0, 10);
}

export async function createTopic(input: {
  title: string;
  notes?: string;
  sourceUrl?: string | null;
  tags?: string[];
}) {
  const [row] = await db()
    .insert(topics)
    .values({
      title: input.title.trim(),
      notes: (input.notes ?? "").trim(),
      sourceUrl: input.sourceUrl?.trim() || null,
      tags: input.tags ?? [],
      ...initialCard(),
    })
    .returning();
  return row;
}

export async function updateTopic(
  id: number,
  input: { title: string; notes: string; sourceUrl: string | null; tags: string[] },
) {
  await db().update(topics).set(input).where(eq(topics.id, id));
}

export async function deleteTopic(id: number) {
  await db().delete(topics).where(eq(topics.id, id));
}

export async function getTopic(id: number) {
  return db().query.topics.findFirst({ where: eq(topics.id, id) });
}

export async function listTopics() {
  return db().select().from(topics).orderBy(desc(topics.createdAt));
}

export async function dueTopics(limit = 50, until = endOfToday()) {
  return db()
    .select()
    .from(topics)
    .where(lte(topics.due, until))
    .orderBy(asc(topics.due))
    .limit(limit);
}

export async function recentTopics(days = 14) {
  return db()
    .select()
    .from(topics)
    .where(gte(topics.createdAt, new Date(Date.now() - days * 86400000)))
    .orderBy(desc(topics.createdAt));
}

export async function topicReviews(id: number) {
  return db()
    .select()
    .from(reviews)
    .where(eq(reviews.topicId, id))
    .orderBy(desc(reviews.reviewedAt));
}

export async function stats() {
  const until = endOfToday();
  const [row] = await db()
    .select({
      total: sql<number>`count(*)::int`,
      due: sql<number>`count(*) filter (where ${topics.due} <= ${until})::int`,
      mature: sql<number>`count(*) filter (where ${topics.scheduledDays} >= 21)::int`,
    })
    .from(topics);
  const [rev] = await db()
    .select({
      week: sql<number>`count(*) filter (where ${reviews.reviewedAt} > now() - interval '7 days')::int`,
      success: sql<number>`coalesce(avg(case when ${reviews.rating} > 1 then 1.0 else 0 end) filter (where ${reviews.reviewedAt} > now() - interval '30 days'), 0)::float`,
    })
    .from(reviews);
  return { ...row, reviewsThisWeek: rev.week, successRate30d: rev.success };
}

/**
 * Applique une note FSRS. `expectedReps` protège contre une double notation
 * (double clic, lien de mail réutilisé).
 */
export async function rateTopic(
  topic: Topic,
  grade: Grade,
  via: "app" | "email",
  expectedReps = topic.reps,
) {
  const now = new Date();
  const { card } = scheduler.next(topicToCard(topic), now, grade);
  const updated = await db()
    .update(topics)
    .set(cardToColumns(card))
    .where(and(eq(topics.id, topic.id), eq(topics.reps, expectedReps)))
    .returning({ id: topics.id });
  if (updated.length === 0) return null;
  await db().insert(reviews).values({
    topicId: topic.id,
    rating: grade,
    reviewedAt: now,
    scheduledDays: card.scheduled_days,
    nextDue: card.due,
    via,
  });
  return card;
}

export async function setPrompts(items: { id: number; question: string }[]) {
  const now = new Date();
  for (const it of items) {
    await db()
      .update(topics)
      .set({ lastPrompt: it.question.slice(0, 2000), lastPromptAt: now })
      .where(eq(topics.id, it.id));
  }
}
