import { lookOr, type MemberId, type PartySummary, type PartyTitle } from "@kwadrans/games";
import { Crown, GameController, HandFist, Handshake, type Icon, Medal, UsersThree } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Bust } from "./Bust.tsx";
import { podium, titleView } from "./partySummary.ts";

const RETRY_MS = 3000;
/** Podsumowanie skończonej imprezy; po restarcie serwera pytamy dalej, aż odpowie. */
export function useSummary(load: () => Promise<PartySummary | null>) {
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
      if (!next) retry = setTimeout(() => setTries((n) => n + 1), RETRY_MS);
    });
    return () => {
      live = false;
      clearTimeout(retry);
    };
  }, [tries]);
  return { summary, failed };
}

/** Podium imprezy: słupki rosną od trzeciego miejsca. Osoby nie mają tu kolorów, więc wyróżnia się tylko pierwsze miejsce: na końcu akcentem, a w trakcie (`live`) samą koroną. `still`: słupki stoją od razu. `color`: kolory postaci na TV, te same co przez całą imprezę. */
export function Podium({ standings, live, still, color, className = "" }: { standings: PartySummary["standings"]; live?: boolean; still?: boolean; color?: (id: MemberId) => string; className?: string }) {
  return (
    <ol className={`flex items-end justify-center gap-2 ${className}`} aria-label="Podium">
      {podium(standings).map(({ row, height }) => {
        const first = row.place === 1;
        return (
          <li key={row.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className={`w-full truncate text-center text-sm ${first ? "font-bold" : ""}`}>{row.nick}</span>
            {/* Osoby stoją na słupkach. Korona wisi obok głowy, żeby nie zasłaniała czapki. */}
            <span className="relative -mb-1 flex h-[26%] shrink-0 justify-center">
              <Bust look={lookOr(row.look, row.nick)} color={color?.(row.id) ?? (first ? "var(--color-accent)" : "var(--color-fg-muted)")} className="h-full w-auto" />
              {live && first && <Crown size={18} weight="fill" className="absolute -top-1 -right-3 text-gold" aria-hidden />}
            </span>
            <span
              className={`flex min-h-12 w-full shrink-0 origin-bottom flex-col items-center justify-center rounded-t-chip rounded-b-md ${still ? "" : first ? "animate-[bar-crown_0.6s_ease-out_backwards]" : "animate-[bar-grow_0.6s_ease-out_backwards]"} ${first ? (live ? "bg-raised" : "bg-accent text-accent-ink") : live ? "bg-surface" : "bg-raised"}`}
              style={{ height: `${height * 0.52}%`, animationDelay: `${(3 - Math.min(3, row.place)) * 120}ms` }}
            >
              <span className="font-mono text-2xl font-bold tabular-nums">{row.points}</span>
              <span className="text-xs">{row.place}. miejsce</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const ICONS: Record<PartyTitle["kind"], Icon> = { wins: Medal, matches: HandFist, rivals: UsersThree, pair: Handshake, game: GameController };

/** `wide`: liczba obok nazwy tytułu zamiast pod nickiem, żeby pięć tytułów zmieściło się na ekranie TV. */
export function Titles({ titles, wide, className = "" }: { titles: PartyTitle[]; wide?: boolean; className?: string }) {
  if (!titles.length) return null;
  return (
    <ul className={`grid gap-2 ${className}`} aria-label="Tytuły">
      {titles.map((title) => {
        const { title: name, who, detail } = titleView(title);
        const TitleIcon = ICONS[title.kind];
        return (
          <li key={title.kind} className="flex items-center gap-3 rounded-tile bg-surface px-3.5 py-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-chip bg-raised" aria-hidden>
              <TitleIcon size={24} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="flex justify-between gap-3">
                <span className="label text-xs">{name}</span>
                {wide && <span className="text-sm text-fg-muted">{detail}</span>}
              </span>
              <span className="font-bold wrap-anywhere">{who}</span>
              {!wide && <span className="text-sm text-fg-muted">{detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
