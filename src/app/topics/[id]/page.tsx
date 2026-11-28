import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteTopicAction, updateTopicAction } from "@/app/actions";
import { Shell } from "@/components/Shell";
import { TopicForm } from "@/components/TopicForm";
import { getTopic, topicReviews } from "@/lib/topics";
import { GRADES, STATE_LABEL, formatDays } from "@/lib/srs";
import { formatDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const topic = Number.isFinite(id) ? await getTopic(id) : undefined;
  if (!topic) notFound();
  const history = await topicReviews(id);

  return (
    <Shell active="/topics">
      <Link href="/topics" className="mb-4 inline-block text-sm text-muted">
        ← Sujets
      </Link>

      <section className="card mb-4 grid grid-cols-3 gap-2 text-center text-sm">
        <Info label="Prochain rappel" value={formatDate(topic.due)} />
        <Info label="Intervalle" value={formatDays(topic.scheduledDays)} />
        <Info label="État" value={STATE_LABEL[topic.state]} />
      </section>

      {topic.lastPrompt && (
        <section className="card mb-4 space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Dernière question de Claude</p>
          <p className="text-[15px] whitespace-pre-line">{topic.lastPrompt}</p>
        </section>
      )}

      <TopicForm
        action={updateTopicAction}
        submitLabel="Enregistrer"
        resetOnSuccess={false}
        defaults={{
          id: topic.id,
          title: topic.title,
          notes: topic.notes,
          sourceUrl: topic.sourceUrl ?? "",
          tags: topic.tags.join(", "),
        }}
      />

      <section className="mt-6">
        <h2 className="mb-2 font-medium">Historique</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">Ajouté le {formatDate(topic.createdAt)}. Pas encore révisé.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {history.map((r) => (
              <li key={r.id} className="flex justify-between border-b border-line py-1.5">
                <span>{formatDate(r.reviewedAt)}</span>
                <span>{GRADES.find((g) => g.grade === r.rating)?.label}</span>
                <span className="text-muted">→ {formatDays(r.scheduledDays)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={deleteTopicAction} className="mt-8">
        <input type="hidden" name="id" value={topic.id} />
        <button className="w-full py-2 text-sm text-rose-600">Supprimer ce sujet</button>
      </form>
    </Shell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
