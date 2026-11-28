"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import type { RateState } from "@/app/actions";
import { GRADES, formatDays } from "@/lib/srs";

export type ReviewTopic = {
  id: number;
  title: string;
  notes: string;
  sourceUrl: string | null;
  tags: string[];
  reps: number;
  lastPrompt: string | null;
};

export function ReviewCard({
  topic,
  intervals,
  action,
  hidden,
  nextLabel,
}: {
  topic: ReviewTopic;
  intervals: Record<number, number>;
  action: (s: RateState, fd: FormData) => Promise<RateState>;
  hidden?: Record<string, string | number>;
  nextLabel?: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const [state, formAction, pending] = useActionState(action, null);
  const router = useRouter();

  if (state && "nextDays" in state) {
    return (
      <div className="card space-y-4 text-center">
        <p className="text-4xl">✓</p>
        <p className="text-lg font-medium">Noté.</p>
        <p className="text-muted">
          Prochain rappel : <strong className="text-ink">{formatDays(state.nextDays)}</strong>
        </p>
        {nextLabel && (
          <button className="btn-primary w-full" onClick={() => router.refresh()}>
            {nextLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        {topic.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {topic.tags.map((t) => (
              <span key={t} className="rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent">
                #{t}
              </span>
            ))}
          </div>
        )}
        <h2 className="text-xl font-semibold leading-snug">{topic.title}</h2>
        {topic.lastPrompt ? (
          <p className="rounded-xl bg-bg p-3 text-[15px] leading-relaxed whitespace-pre-line">
            {topic.lastPrompt}
          </p>
        ) : (
          <p className="text-muted">Que te rappelles-tu de ce sujet ? Réponds dans ta tête d&apos;abord.</p>
        )}
      </div>

      {!revealed ? (
        <button className="btn-ghost w-full" onClick={() => setRevealed(true)}>
          Afficher mes notes
        </button>
      ) : (
        <div className="card space-y-2">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Mes notes</p>
          <p className="leading-relaxed whitespace-pre-line">{topic.notes || "—"}</p>
          {topic.sourceUrl && (
            <a href={topic.sourceUrl} target="_blank" className="block truncate text-sm text-accent underline">
              {topic.sourceUrl}
            </a>
          )}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-center text-sm text-muted">À quel point t&apos;en souvenais-tu ?</p>
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((g) => (
            <form key={g.grade} action={formAction}>
              <input type="hidden" name="id" value={topic.id} />
              <input type="hidden" name="reps" value={topic.reps} />
              <input type="hidden" name="grade" value={g.grade} />
              {hidden &&
                Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <button
                type="submit"
                disabled={pending}
                className={`btn w-full flex-col gap-0 px-1 py-2.5 text-white ${g.color}`}
              >
                <span className="text-sm">{g.label}</span>
                <span className="text-[11px] opacity-80">{formatDays(intervals[g.grade])}</span>
              </button>
            </form>
          ))}
        </div>
        {state && "error" in state && <p className="text-center text-sm text-rose-600">{state.error}</p>}
      </div>
    </div>
  );
}
