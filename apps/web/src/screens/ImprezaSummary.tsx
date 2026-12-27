import type { PartySummary } from "@kwadrans/games";
import { House, ShareNetwork, Trophy } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useState } from "react";
import { finalSeen, keepFinal } from "../net.ts";
import { VIBRATE } from "../vibrate.ts";
import { Confetti } from "./Confetti.tsx";
import { plural } from "./format.ts";
import { calm } from "./motion.ts";
import { championLine, shareParty, totals } from "./partySummary.ts";
import { Podium, Titles, useSummary } from "./Podium.tsx";
import { useShare } from "./share.tsx";
import { Screen, StickyBar } from "./ui.tsx";

/** Medal i nazwisko wpadają, gdy słupek mistrza (`Podium`) dorasta, a uderzenie medalu daje konfetti i wibrację. */
const CROWN_MS = 640;
const HIT_MS = CROWN_MS + 200;

/** Koniec imprezy w telefonie; otwiera się sam po końcu, a przez dobę także z ekranu głównego. */
export function ImprezaSummary({ load, onDone }: { load: () => Promise<PartySummary | null>; onDone: () => void }) {
  const { summary, failed } = useSummary(load);
  if (summary) return <SummaryScreen summary={summary} onDone={onDone} />;
  return (
    <Screen name="party-summary" dropped={failed}>
      <p role="status" className="py-6 text-center text-fg-muted">Wczytywanie wyników…</p>
      <Tray onDone={onDone} />
    </Screen>
  );
}

function Tray({ onDone, onShare }: { onDone: () => void; onShare?: () => void }) {
  return (
    <StickyBar className="mt-auto">
      <button type="button" className={`btn ${onShare ? "btn-ghost" : "btn-primary flex-1"}`} onClick={onDone}>
        <House size={18} weight="bold" aria-hidden />
        Na start
      </button>
      {onShare && (
        <button type="button" className="btn btn-primary flex-1" onClick={onShare}>
          <ShareNetwork size={18} weight="bold" aria-hidden />
          Udostępnij
        </button>
      )}
    </StickyBar>
  );
}

/** Finał gra raz na imprezę w tym telefonie; przy kolejnym otwarciu i przy ograniczonym ruchu wszystko stoi od razu. */
export function SummaryScreen({ summary, onDone }: { summary: PartySummary; onDone: () => void }) {
  const { element, share } = useShare();
  const { label, names } = championLine(summary.standings);
  const mine = summary.standings.find((row) => row.id === summary.me);
  const played = summary.matches > 0;
  const iWon = played && mine?.place === 1;
  const [seen] = useState(() => finalSeen(summary.code));
  const [still] = useState(() => seen || calm());
  useEffect(() => {
    keepFinal(summary.code);
    if (!iWon || seen) return;
    const timer = setTimeout(() => navigator.vibrate?.(VIBRATE.record), still ? 0 : HIT_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!played) {
    return (
      <Screen name="party-summary" dropped={false}>
        <h1 className="screen-title wrap-anywhere">{summary.name || "Impreza"}</h1>
        <p className="text-fg-muted">Impreza się skończyła. Nie było żadnej ukończonej partii, więc nie ma czego podsumować.</p>
        <Tray onDone={onDone} />
      </Screen>
    );
  }
  return (
    <Screen name="party-summary" dropped={false}>
      {element}
      <header className="flex flex-col items-center gap-1 pt-2 text-center">
        <span className="relative mb-1.5">
          {!still && <Confetti color="var(--color-accent)" delay={HIT_MS} />}
          <span
            className={`grid size-14 place-items-center rounded-btn bg-accent text-accent-ink ${still ? "" : "animate-[medal-slam_0.6s_ease-out_backwards]"}`}
            style={{ animationDelay: `${CROWN_MS}ms`, "--glow": "var(--color-accent)" } as CSSProperties}
            aria-hidden
          >
            <Trophy size={28} weight="fill" />
          </span>
        </span>
        <p className="label">{label}</p>
        <h1 className={`w-full text-[34px] leading-[1.05] font-extrabold tracking-[-0.03em] wrap-anywhere ${still ? "" : "animate-[stone-pop_0.35s_ease-out_backwards]"}`} style={{ animationDelay: `${CROWN_MS}ms` }}>{names}</h1>
        <p className="text-sm text-fg-muted wrap-anywhere">
          {summary.name && `${summary.name} · `}Impreza się skończyła
        </p>
        <p className="font-mono text-xs text-fg-muted tabular-nums">{totals(summary)}</p>
      </header>

      <Podium standings={summary.standings} still={still} className="h-44" />

      {mine && (
        <section className="tile px-4 py-3" aria-labelledby="my-result">
          <h2 id="my-result" className="label">Twój wynik</h2>
          <p className="text-lg font-bold tabular-nums">
            {mine.place}. miejsce · {mine.points} pkt
          </p>
          <p className="text-sm text-fg-muted">
            {plural(mine.matches, "partia", "partie", "partii")} · {plural(mine.wins, "wygrana", "wygrane", "wygranych")}
          </p>
          {summary.buddy && (
            <p className="text-sm text-fg-muted">
              Najczęściej z: {summary.buddy.nick} ({plural(summary.buddy.matches, "partia", "partie", "partii")})
            </p>
          )}
        </section>
      )}

      <Titles titles={summary.titles} />

      <section aria-labelledby="party-table" className="flex flex-col gap-2">
        <h2 id="party-table" className="section-title">Tabela</h2>
        <ol className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
          {summary.standings.map((row) => (
            <li key={row.id} className={`flex min-h-11 items-center gap-3 text-sm ${row.id === summary.me ? "font-bold" : ""}`}>
              <span className="w-7 shrink-0 font-mono text-fg-muted tabular-nums">{row.place}.</span>
              <span className="min-w-0 flex-1 truncate">
                {row.nick}
                {row.id === summary.me && " (ty)"}
              </span>
              <span className="font-mono font-bold tabular-nums">{row.points}</span>
            </li>
          ))}
        </ol>
      </section>
      <Tray onDone={onDone} onShare={() => share({ title: "Kwadrans", text: shareParty(summary) }, "Skopiowano podsumowanie")} />
    </Screen>
  );
}
