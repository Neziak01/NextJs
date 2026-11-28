import { rateWithTokenAction } from "@/app/actions";
import { ReviewCard } from "@/components/ReviewCard";
import { readReviewToken } from "@/lib/token";
import { getTopic } from "@/lib/topics";
import { formatDays, previewIntervals } from "@/lib/srs";
import { formatDate } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

/** Page ouverte depuis le mail : révision sans connexion, via lien signé. */
export default async function TokenReview({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payload = readReviewToken(token);
  const topic = payload ? await getTopic(payload.t) : null;

  let body: React.ReactNode;
  if (!payload || !topic) {
    body = <Notice icon="⌛" text="Lien invalide ou expiré." />;
  } else if (topic.reps !== payload.n) {
    body = (
      <Notice
        icon="✓"
        text={`Déjà noté. Prochain rappel le ${formatDate(topic.due)} (${formatDays(topic.scheduledDays)}).`}
      />
    );
  } else {
    body = (
      <ReviewCard
        topic={topic}
        intervals={previewIntervals(topic)}
        action={rateWithTokenAction}
        hidden={{ token }}
      />
    );
  }

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 py-6">
      <p className="mb-4 text-sm font-medium text-muted">Second cerveau · rappel du jour</p>
      {body}
    </main>
  );
}

function Notice({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="card space-y-2 text-center">
      <p className="text-4xl">{icon}</p>
      <p>{text}</p>
    </div>
  );
}
