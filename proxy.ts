import { NextResponse, type NextRequest } from "next/server";

/*
 * Protège tout le bureau par mot de passe (APP_PASSWORD).
 * En ligne sans APP_PASSWORD : accès bloqué, pour éviter que n'importe qui
 * lance des réunions payantes ou valide des dépenses pub.
 */
export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    if (process.env.VERCEL) {
      return new NextResponse("Ajoute la variable APP_PASSWORD dans Vercel, puis redéploie.", { status: 503 });
    }
    return NextResponse.next(); // en local, pas de mot de passe obligatoire
  }

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (safeEqual(given, password)) return NextResponse.next();
  }
  return new NextResponse("Mot de passe requis", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Bureau des agents", charset="UTF-8"' },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
