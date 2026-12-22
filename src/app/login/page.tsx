import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { Logo } from "@/components/logo";
import { DEV_ACCOUNTS, isDevMode } from "@/lib/dev";
import { getCurrentUser } from "@/lib/session";

// Reads the session to decide where to send the user; nothing useful to show before that.
export const instant = false;

export const metadata: Metadata = { title: "Logowanie · Planszownik" };

export default async function LoginPage() {
  const current = await getCurrentUser();
  if (current) redirect(current.status === "approved" ? "/" : "/pending");

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden px-7 pt-[calc(env(safe-area-inset-top)+56px)] pb-[calc(env(safe-area-inset-bottom)+40px)]">
      <div aria-hidden="true" className="absolute -top-30 -right-35 size-90 rounded-full border border-border" />
      <div aria-hidden="true" className="absolute -top-15 -right-20 size-60 rounded-full border border-border" />

      <Logo />

      <div className="flex flex-1 flex-col justify-center gap-7">
        <TableIllustration />
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-[38px] leading-[1.05] font-bold tracking-tight">Kto dziś wygrał?</h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Wyniki, kolekcja i statystyki waszej ekipy planszówkowej w jednym miejscu.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <GoogleSignInButton />
        {isDevMode() && (
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(DEV_ACCOUNTS).map(([key, account]) => (
              // Plain link: the route sets the cookie and redirects.
              <a
                key={key}
                href={`/api/dev/login?as=${key}`}
                className="flex h-11 items-center justify-center rounded-xl border border-dashed border-muted-foreground/50 text-xs font-semibold text-highlight"
              >
                Dev: {account.label}
              </a>
            ))}
          </div>
        )}
        <p className="mt-2 text-center text-[13px] leading-normal text-muted-foreground">
          Pierwsze logowanie tworzy konto. Dostęp włącza administrator grupy.
        </p>
        <p className="text-center text-[13px]">
          <Link href="/privacy" className="text-highlight">
            Polityka prywatności
          </Link>
        </p>
      </div>
    </main>
  );
}

function TableIllustration() {
  return (
    <svg viewBox="0 0 334 200" className="w-full max-w-[334px]" role="img" aria-label="Pionki i kostki na stole">
      <rect x="0" y="150" width="334" height="2" fill="var(--border)" />
      <path d="M60 150 L60 118 Q48 110 52 96 Q40 92 42 80 Q44 68 58 70 Q56 52 72 50 Q88 52 86 70 Q100 68 102 80 Q104 92 92 96 Q96 110 84 118 L84 150 Z" fill="#F0A23B" />
      <path d="M118 150 L118 126 Q109 120 112 110 Q103 107 105 98 Q107 89 117 91 Q116 78 128 76 Q140 78 138 91 Q148 89 150 98 Q152 107 143 110 Q146 120 137 126 L137 150 Z" fill="#6CC4B3" />
      <path d="M160 150 L160 130 Q153 125 155 117 Q148 115 150 108 Q151 101 159 102 Q158 92 167 91 Q176 92 175 102 Q183 101 184 108 Q186 115 179 117 Q181 125 174 130 L174 150 Z" fill="#E8806A" />
      <g transform="rotate(-12 246 112)">
        <rect x="216" y="84" width="58" height="58" rx="12" fill="#F5EDE0" />
        <circle cx="231" cy="99" r="5" fill="#16120E" />
        <circle cx="245" cy="113" r="5" fill="#16120E" />
        <circle cx="259" cy="127" r="5" fill="#16120E" />
      </g>
      <g transform="rotate(14 300 130)">
        <rect x="282" y="112" width="38" height="38" rx="8" fill="var(--secondary)" stroke="#F0A23B" strokeWidth="2" />
        <circle cx="294" cy="124" r="3.5" fill="#F0A23B" />
        <circle cx="308" cy="138" r="3.5" fill="#F0A23B" />
      </g>
    </svg>
  );
}
