import { NextResponse } from "next/server";
import { inArray, desc } from "drizzle-orm";
import { db, reviews } from "@/db";
import { checkAgentAuth, makeReviewToken } from "@/lib/token";
import { dueTopics, recentTopics, stats } from "@/lib/topics";
import { GRADES, STATE_LABEL } from "@/lib/srs";
import { TZ, daysBetween } from "@/lib/time";
import { appUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

/**
 * Données pour le mail quotidien rédigé par Claude.
 * Auth : `Authorization: Bearer $AGENT_TOKEN`.
 */
export async function GET(req: Request) {
  if (!checkAgentAuth(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const limit = Math.min(Number(new URL(req.url).searchParams.get("limit") ?? 15), 50);
  const base = await appUrl();
  const now = new Date();

  const [due, recent, s] = await Promise.all([dueTopics(limit), recentTopics(14), stats()]);

  const history = due.length
    ? await db()
        .select()
        .from(reviews)
        .where(inArray(reviews.topicId, due.map((t) => t.id)))
        .orderBy(desc(reviews.reviewedAt))
    : [];
  const label = (r: number) => GRADES.find((g) => g.grade === r)?.label ?? String(r);

  return NextResponse.json({
    generatedAt: now.toISOString(),
    timezone: TZ,
    appUrl: base,
    stats: s,
    due: due.map((t) => ({
      id: t.id,
      title: t.title,
      notes: t.notes,
      sourceUrl: t.sourceUrl,
      tags: t.tags,
      createdAt: t.createdAt,
      daysSinceCreated: daysBetween(t.createdAt, now),
      state: STATE_LABEL[t.state],
      reps: t.reps,
      lapses: t.lapses,
      currentIntervalDays: t.scheduledDays,
      lastReview: t.lastReview,
      recentRatings: history
        .filter((r) => r.topicId === t.id)
        .slice(0, 5)
        .map((r) => ({ at: r.reviewedAt, rating: label(r.rating) })),
      previousQuestion: t.lastPrompt,
      reviewUrl: `${base}/r/${makeReviewToken(t.id, t.reps)}`,
    })),
    recentlyAdded: recent.map((t) => ({
      id: t.id,
      title: t.title,
      tags: t.tags,
      createdAt: t.createdAt,
    })),
  });
}
