import Link from "next/link";
import { createTopicAction } from "./actions";
import { Shell } from "@/components/Shell";
import { TopicForm } from "@/components/TopicForm";
import { stats } from "@/lib/topics";

export const dynamic = "force-dynamic";

type Search = { title?: string; text?: string; url?: string };

/** Accueil = saisie rapide. Reçoit aussi les partages Android (share_target). */
export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const s = await stats();

  // YouTube & co. envoient souvent le lien dans `text`.
  const urlInText = sp.text?.match(/https?:\/\/\S+/)?.[0];
  const sourceUrl = sp.url || urlInText || "";
  const leftover = sp.text?.replace(urlInText ?? "", "").trim();
  const title = sp.title || leftover || "";

  return (
    <Shell active="/" dueCount={s.due}>
      <header className="mb-5 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Second cerveau</h1>
          <p className="text-sm text-muted">
            {s.total} sujet{s.total > 1 ? "s" : ""} · {s.mature} bien ancré{s.mature > 1 ? "s" : ""}
          </p>
        </div>
        {s.due > 0 && (
          <Link href="/review" className="rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-white">
            {s.due} à réviser →
          </Link>
        )}
      </header>

      <TopicForm action={createTopicAction} defaults={{ title, sourceUrl }} />

      <section className="mt-8 grid grid-cols-3 gap-2 text-center">
        <Stat value={s.due} label="dus aujourd'hui" />
        <Stat value={s.reviewsThisWeek} label="révisions / 7 j" />
        <Stat value={`${Math.round(s.successRate30d * 100)}%`} label="rappel / 30 j" />
      </section>

      <p className="mt-6 text-center text-xs leading-relaxed text-muted">
        Chaque sujet revient par mail selon FSRS :<br />
        J+1, puis intervalles croissants (≈ 3 j, 10 j, 1 mois, 3 mois…)<br />
        ajustés selon tes réponses.
      </p>
    </Shell>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="card px-2 py-3">
      <p className="text-xl font-semibold">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
