import Link from "next/link";
import { Shell } from "@/components/Shell";
import { listTopics } from "@/lib/topics";
import { formatDays } from "@/lib/srs";
import { daysBetween, endOfToday } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function TopicsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const all = await listTopics();
  const needle = q.trim().toLowerCase();
  const items = needle
    ? all.filter((t) =>
        [t.title, t.notes, ...t.tags].some((f) => f.toLowerCase().includes(needle)),
      )
    : all;
  const eod = endOfToday();
  const due = all.filter((t) => t.due <= eod).length;

  return (
    <Shell active="/topics" dueCount={due}>
      <header className="mb-4">
        <h1 className="text-2xl font-semibold">Sujets</h1>
        <p className="text-sm text-muted">{all.length} au total</p>
      </header>
      <form className="mb-4">
        <input name="q" defaultValue={q} placeholder="Rechercher titre, notes, #tag…" className="field" />
      </form>
      <ul className="space-y-2">
        {items.map((t) => {
          const inDays = Math.max(0, daysBetween(new Date(), t.due));
          return (
            <li key={t.id}>
              <Link href={`/topics/${t.id}`} className="card flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="truncate text-xs text-muted">
                    {t.tags.map((x) => `#${x}`).join(" ") || "sans tag"} · {t.reps} révision{t.reps > 1 ? "s" : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                    t.due <= eod ? "bg-rose-600 text-white" : "bg-bg text-muted"
                  }`}
                >
                  {t.due <= eod ? "à réviser" : `dans ${formatDays(inDays)}`}
                </span>
              </Link>
            </li>
          );
        })}
        {items.length === 0 && <p className="py-8 text-center text-muted">Aucun sujet.</p>}
      </ul>
    </Shell>
  );
}
