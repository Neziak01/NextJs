import { signInAction } from "../actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
      <div className="text-center">
        <p className="text-5xl">🧠</p>
        <h1 className="mt-3 text-2xl font-semibold">Second cerveau</h1>
        <p className="text-muted">Note ce que tu apprends. Révise au bon moment.</p>
      </div>
      <form action={signInAction}>
        <button className="btn-primary w-full">Continuer avec Google</button>
      </form>
      {error && (
        <p className="text-center text-sm text-rose-600">
          {error === "AccessDenied" ? "Adresse non autorisée." : "Connexion impossible."}
        </p>
      )}
    </main>
  );
}
