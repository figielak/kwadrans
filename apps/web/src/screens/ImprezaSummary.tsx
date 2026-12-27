import type { PartySummary } from "@kwadrans/games";
import { House } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Screen, StickyBar } from "./ui.tsx";

/** Podsumowanie skończonej imprezy: tabela punktów. Podstawowa wersja z 35-07; pełny ekran to 35-13. */
export function ImprezaSummary({ load, onDone }: { load: () => Promise<PartySummary | null>; onDone: () => void }) {
  const [summary, setSummary] = useState<PartySummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    void load().then((next) => {
      if (!live) return;
      setSummary(next);
      setFailed(!next);
      // Serwer mógł się właśnie restartować: pytamy dalej, aż odpowie.
      if (!next) retry = setTimeout(() => setTries((n) => n + 1), 3000);
    });
    return () => {
      live = false;
      clearTimeout(retry);
    };
  }, [tries]);
  return (
    <Screen name="party-summary" dropped={failed}>
      <header>
        <h1 className="text-2xl font-extrabold wrap-anywhere">{summary?.name || "Impreza"}</h1>
        <p className="text-sm text-fg-muted">Impreza się skończyła.</p>
      </header>
      {summary && (
        <ol className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5" aria-label="Tabela imprezy">
          {summary.standings.map((row) => (
            <li key={row.id} className="flex min-h-12 items-center gap-3 text-sm">
              <span className="w-6 font-mono text-fg-muted tabular-nums">{row.place}.</span>
              <span className={`min-w-0 flex-1 truncate ${row.id === summary.me ? "font-bold" : ""}`}>{row.nick}</span>
              <span className="font-mono font-bold tabular-nums">{row.points}</span>
            </li>
          ))}
        </ol>
      )}
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary flex-1" onClick={onDone}>
          <House size={18} weight="bold" aria-hidden />
          Na start
        </button>
      </StickyBar>
    </Screen>
  );
}
