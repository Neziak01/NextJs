import Link from "next/link";

const NAV = [
  { href: "/", label: "Ajouter", icon: "＋" },
  { href: "/review", label: "Réviser", icon: "↻" },
  { href: "/topics", label: "Sujets", icon: "≡" },
];

export function Shell({
  children,
  active,
  dueCount,
}: {
  children: React.ReactNode;
  active: "/" | "/review" | "/topics";
  dueCount?: number;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <main className="flex-1 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28">
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto flex max-w-xl">
          {NAV.map((n) => (
            <li key={n.href} className="flex-1">
              <Link
                href={n.href}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-xs ${
                  active === n.href ? "text-accent" : "text-muted"
                }`}
              >
                <span className="relative text-xl leading-none">
                  {n.icon}
                  {n.href === "/review" && !!dueCount && (
                    <span className="absolute -top-1.5 -right-3 rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">
                      {dueCount}
                    </span>
                  )}
                </span>
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
