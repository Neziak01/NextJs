import Link from "next/link";
import { rateAction } from "../actions";
import { Shell } from "@/components/Shell";
import { ReviewCard } from "@/components/ReviewCard";
import { dueTopics } from "@/lib/topics";
import { previewIntervals } from "@/lib/srs";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const due = await dueTopics(100);
  const topic = due[0];

  return (
    <Shell active="/review" dueCount={due.length}>
      <header className="mb-5">
        <h1 className="text-2xl font-semibold">Révision</h1>
        <p className="text-sm text-muted">
          {due.length ? `${due.length} sujet${due.length > 1 ? "s" : ""} restant${due.length > 1 ? "s" : ""}` : "Tout est à jour"}
        </p>
      </header>

      {topic ? (
        <ReviewCard
          key={`${topic.id}-${topic.reps}`}
          topic={topic}
          intervals={previewIntervals(topic)}
          action={rateAction}
          nextLabel={due.length > 1 ? "Sujet suivant →" : "Terminer"}
        />
      ) : (
        <div className="card space-y-3 text-center">
          <p className="text-4xl">🌱</p>
          <p>Rien à réviser aujourd&apos;hui.</p>
          <Link href="/" className="btn-primary w-full">
            Ajouter un sujet
          </Link>
        </div>
      )}
    </Shell>
  );
}
