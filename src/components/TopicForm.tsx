"use client";

import { useActionState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { FormState } from "@/app/actions";

type Defaults = { id?: number; title?: string; notes?: string; sourceUrl?: string; tags?: string };

export function TopicForm({
  action,
  defaults = {},
  submitLabel = "Ajouter à mon cerveau",
  resetOnSuccess = true,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  defaults?: Defaults;
  submitLabel?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!state?.ok || !resetOnSuccess || !ref.current) return;
    // Vide aussi les champs pré-remplis par un partage (?title=…&url=…).
    ref.current
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]), textarea")
      .forEach((el) => (el.value = ""));
    if (window.location.search) router.replace(pathname);
  }, [state, resetOnSuccess, router, pathname]);

  return (
    <form ref={ref} action={formAction} className="space-y-3">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
      <input
        name="title"
        required
        defaultValue={defaults.title}
        placeholder="Qu'as-tu appris ? ex. Histoire du Burkina Faso"
        className="field text-lg font-medium"
        autoComplete="off"
      />
      <textarea
        name="notes"
        defaultValue={defaults.notes}
        rows={5}
        placeholder="Points clés, chiffres, idées à retenir… (sert aux questions du mail)"
        className="field resize-y"
      />
      <input
        name="sourceUrl"
        type="url"
        inputMode="url"
        defaultValue={defaults.sourceUrl}
        placeholder="Lien source (vidéo, article…)"
        className="field"
      />
      <input
        name="tags"
        defaultValue={defaults.tags}
        placeholder="Tags : afrique, histoire"
        className="field"
        autoCapitalize="none"
      />
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Enregistrement…" : submitLabel}
      </button>
      {state && (
        <p
          role="status"
          className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600"}`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
