import { NextResponse } from "next/server";
import { z } from "zod";
import { checkAgentAuth } from "@/lib/token";
import { setPrompts } from "@/lib/topics";

const Body = z.object({
  items: z
    .array(z.object({ id: z.number().int(), question: z.string().min(1).max(2000) }))
    .max(50),
});

/** Claude enregistre la question posée pour chaque sujet (affichée sur la page de révision). */
export async function POST(req: Request) {
  if (!checkAgentAuth(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  await setPrompts(parsed.data.items);
  return NextResponse.json({ ok: true, saved: parsed.data.items.length });
}
