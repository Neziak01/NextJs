export const TZ = process.env.APP_TIMEZONE || "Europe/Paris";

/** Fin de la journée courante dans le fuseau de l'utilisateur. */
export function endOfToday(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (k: string) => Number(parts.find((p) => p.type === k)?.value);
  const secondsIntoDay = get("hour") * 3600 + get("minute") * 60 + get("second");
  return new Date(now.getTime() + (86400 - secondsIntoDay) * 1000 - 1);
}

export function formatDate(d: Date) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, dateStyle: "medium" }).format(d);
}

export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
