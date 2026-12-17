import { endMeeting } from "@/lib/meeting";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { meetingId, error } = (await req.json()) as { meetingId: string; error?: string };
  await endMeeting(String(meetingId), error ? String(error).slice(0, 500) : undefined);
  return Response.json({ ok: true });
}
