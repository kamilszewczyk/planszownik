import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Polityka prywatności · Planszownik",
};

const ADMIN_EMAIL = "kamil@szewczyk.org";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-12 leading-relaxed">
      <h1 className="font-heading text-3xl font-bold tracking-tight">Polityka prywatności</h1>
      <p className="text-muted-foreground">
        Planszownik to prywatna aplikacja do zapisywania wyników gier planszowych, dostępna tylko dla osób
        zaakceptowanych przez administratora. Administratorem danych jest właściciel aplikacji, kontakt:{" "}
        <a className="text-highlight underline" href={`mailto:${ADMIN_EMAIL}`}>{ADMIN_EMAIL}</a>.
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-xl font-semibold">Jakie dane zbieramy</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Z konta Google lub Facebook: imię i nazwisko, adres e-mail i zdjęcie profilowe.</li>
          <li>Dane wpisane w aplikacji: kolekcja gier, rozgrywki, wyniki, notatki i dodane zdjęcia.</li>
          <li>Plik cookie sesji, potrzebny tylko do utrzymania zalogowania.</li>
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-xl font-semibold">Do czego ich używamy</h2>
        <p>
          Wyłącznie do działania aplikacji: logowania, pokazywania wyników i statystyk członkom grupy. Nie
          wyświetlamy reklam, nie sprzedajemy ani nie udostępniamy danych innym firmom.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-xl font-semibold">Gdzie są przechowywane</h2>
        <p>
          Aplikacja działa na Vercel, a dane są przechowywane w bazie Neon w regionie Frankfurt (UE). Zdjęcia
          trafiają do magazynu plików Vercel.
        </p>
      </section>

      <section id="usuwanie-danych" className="flex flex-col gap-2">
        <h2 className="font-heading text-xl font-semibold">Usuwanie danych</h2>
        <p>
          Aby usunąć konto i powiązane dane, napisz na{" "}
          <a className="text-highlight underline" href={`mailto:${ADMIN_EMAIL}`}>{ADMIN_EMAIL}</a>. Usuniemy je w
          ciągu 30 dni. Twoje wyniki we wspólnych rozgrywkach mogą zostać zachowane jako anonimowy gracz, żeby
          nie psuć statystyk pozostałych osób.
        </p>
        <p>
          Dostęp aplikacji możesz też w każdej chwili cofnąć w ustawieniach konta Google lub Facebook.
        </p>
      </section>
    </main>
  );
}
