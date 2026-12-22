import type { Icon } from "@phosphor-icons/react";
import { CaretRight, ChartLineUp, House, Lightning, Medal, ShareNetwork, Trophy } from "@phosphor-icons/react";
import type { RoomView } from "@kwadrans/games";
import { type CSSProperties, Fragment, useEffect, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { Confetti } from "./Confetti.tsx";
import { champions, gamesWord, PODIUM_MAX, podiumDelays, shareText, titleBlocks } from "./evening.ts";
import { calm } from "./motion.ts";
import { Profile } from "./Profile.tsx";
import { useShare } from "./share.tsx";
import { Screen, StickyBar } from "./ui.tsx";

/** Ikona tytułu wieczoru; tytuł spoza listy dostaje medal. */
const TITLE_ICONS: Record<string, Icon> = {
  "Najwięcej zwycięstw": Medal,
  "Najlepsza seria": Lightning,
  "Największy powrót": ChartLineUp,
};

/** Kto wyszedł z pokoju przed jego końcem, nie ma już koloru w ostatnim widoku. */
const NO_COLOR = "var(--color-fg-muted)";

/**
 * Zakończenie wieczoru po własnym wyjściu z pokoju (DESIGN §3.6): medal i imię mistrza w jego kolorze, podium z punktami, tytuły i tekst do udostępnienia.
 * Pokój już nie istnieje, więc to tylko ostatni widok trzymany w `App`; `colors` to kolory graczy po `nickKey` z tego widoku.
 */
export function Evening({ evening, meKey, colors, onDone }: { evening: RoomView["evening"]; meKey: string; colors: Record<string, string>; onDone: () => void }) {
  const { element, share } = useShare();
  /** Profil z podium; „Wróć” wraca do podsumowania. */
  const [profile, setProfile] = useState<string | null>(null);
  /** Odsłona gra raz: po powrocie z profilu i przy ograniczonym ruchu wszystko stoi od razu. */
  const [still, setStill] = useState(calm);
  const openProfile = (nick: string) => {
    setStill(true);
    setProfile(nick);
  };
  const top = champions(evening);
  const text = shareText(evening);
  const colorOf = (key: string) => colors[key] ?? NO_COLOR;
  const keyOf = (nick: string) => evening.table.find((row) => row.nick === nick)?.key ?? "";
  // Jeden mistrz: medal i poświata w jego kolorze; remis na szczycie nie ma jednego koloru, więc zostaje akcent.
  const champColor = top.length === 1 ? colorOf(top[0].key) : undefined;
  const max = Math.max(1, ...evening.table.map((row) => row.points));
  const delays = podiumDelays(evening.table.map((row) => row.points));
  // Mistrz wskakuje, gdy jego słupek dorasta. Samo CSS, więc taca i słupki działają od pierwszej chwili.
  const crownAt = Math.max(0, ...delays) + 400;
  const crowned = { animationDelay: `${crownAt}ms` };
  const last = Math.max(0, ...delays);
  // Mistrz czuje swoją chwilę razem z medalem; pozostałym wystarcza obraz.
  const iWon = top.some((row) => row.key === meKey);
  useEffect(() => {
    if (!iWon) return;
    const timer = setTimeout(() => navigator.vibrate?.(VIBRATE.record), still ? 0 : crownAt + 200);
    return () => clearTimeout(timer);
  }, []);
  const pop = still ? "" : "animate-[stone-pop_0.35s_ease-out_backwards]";

  if (profile) {
    const me = evening.table.find((row) => row.key === meKey)?.nick ?? null;
    return <Profile nick={profile} me={me} onBack={() => setProfile(null)} />;
  }

  return (
    <Screen name="evening" dropped={false} glow={champColor}>
      {element}
      <section className="flex w-full min-w-0 flex-col items-center gap-1 pt-2 text-center">
        <span className="relative mb-1.5">
          {!still && <Confetti color={champColor ?? "var(--color-accent)"} delay={crownAt + 200} />}
          <span
            className={`grid size-14 place-items-center rounded-btn ${still ? "" : "animate-[medal-slam_0.6s_ease-out_backwards]"} ${champColor ? "text-bg" : "bg-accent text-accent-ink"}`}
            style={{ ...crowned, "--glow": champColor ?? "var(--color-accent)", ...(champColor && { backgroundColor: champColor }) } as CSSProperties}
            aria-hidden
          >
            <Trophy size={28} weight="fill" />
          </span>
        </span>
        <h1 className="label">{top.length === 1 ? "Mistrz wieczoru" : "Remis na szczycie"}</h1>
        {/* Nick do 16 znaków bez spacji: akapit trzyma szerokość ekranu i łamie się w środku słowa (L-64). */}
        <p className={`w-full min-w-0 leading-[1.05] font-extrabold tracking-[-0.03em] wrap-anywhere ${top.length > 3 ? "text-[28px]" : "text-[40px]"} ${pop}`} style={crowned}>
          {top.map((row, i) => (
            <Fragment key={row.key}>
              {i > 0 && <span className="text-fg-muted">{i === top.length - 1 ? " i " : ", "}</span>}
              <span style={{ color: colorOf(row.key) }}>{row.nick}</span>
            </Fragment>
          ))}
        </p>
        <p className="font-mono text-xs text-fg-muted tabular-nums">
          {gamesWord(evening.games)} · {top[0]?.points ?? 0} pkt
        </p>
      </section>

      {evening.table.length > PODIUM_MAX ? (
        // Długa tabela (ktoś wyszedł, ktoś doszedł): wiersze z poziomym słupkiem, bo pionowe byłyby węższe niż palec.
        <ol className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5" aria-label="Tabela wieczoru">
          {evening.table.map((row) => (
            <li key={row.key}>
              <button type="button" data-spot={row.key} className="flex min-h-12 w-full items-center gap-3 text-left text-sm" aria-label={`Profil: ${row.nick}, ${row.points} pkt`} onClick={() => openProfile(row.nick)}>
                <span className={`w-24 shrink-0 truncate ${row.key === meKey ? "font-bold" : ""}`}>{row.nick}</span>
                <span className="min-w-0 flex-1" aria-hidden>
                  <span className="block h-3 rounded-full" style={{ width: `${Math.max(4, (row.points / max) * 100)}%`, backgroundColor: colorOf(row.key) }} />
                </span>
                <span className="font-mono font-bold tabular-nums">{row.points}</span>
                <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        // Podium: słupki w kolorach graczy rosną od ostatniego miejsca, punkty nad słupkiem, nick pod nim; dotknięcie otwiera profil.
        <div className="flex flex-col gap-1.5">
          <ol className="flex h-40 items-end gap-2" aria-label="Tabela wieczoru">
            {evening.table.map((row, i) => (
              <li key={row.key} className="h-full min-w-0 flex-1">
                <button
                  type="button"
                  data-spot={row.key}
                  className="relative flex h-full w-full min-w-0 flex-col items-center justify-end gap-1 press"
                  aria-label={`Profil: ${row.nick}, ${row.points} pkt`}
                  onClick={() => openProfile(row.nick)}
                >
                  <span className="font-mono text-base font-bold tabular-nums">{row.points}</span>
                  <span
                    className={`w-full origin-bottom rounded-t-chip rounded-b-md ${still ? "" : delays[i] === last ? "animate-[bar-crown_0.6s_ease-out_backwards]" : "animate-[bar-grow_0.6s_ease-out_backwards]"}`}
                    style={{ height: `${Math.max(6, (row.points / max) * 70)}%`, backgroundColor: colorOf(row.key), animationDelay: `${delays[i]}ms` }}
                    aria-hidden
                  />
                  <span className={`w-full truncate text-xs ${row.key === meKey ? "font-bold text-fg" : "text-fg-muted"}`}>{row.nick}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="text-center text-xs text-fg-muted" aria-hidden>
            Dotknij słupka, żeby zobaczyć profil
          </p>
        </div>
      )}

      {evening.titles.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Tytuły wieczoru">
          {titleBlocks(evening).map(({ nick, title, feat, rest }) => {
            const TitleIcon = TITLE_ICONS[title] ?? Medal;
            const color = colorOf(keyOf(nick));
            return (
              <div key={nick} className="flex items-center gap-3 rounded-tile bg-surface px-3.5 py-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-chip text-bg" style={{ backgroundColor: color }} aria-hidden>
                  <TitleIcon size={24} weight="fill" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                  <p className="label text-xs">
                    {title} · <b className="wrap-anywhere" style={{ color }}>{nick}</b>
                  </p>
                  <p className="font-bold">{feat}</p>
                  {rest.length > 0 && <p className="text-xs text-fg-muted">{rest.map((t) => `${t.title}: ${t.detail}`).join(" · ")}</p>}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          <House size={18} weight="bold" aria-hidden />
          Na start
        </button>
        <button type="button" className="btn btn-primary flex-1" onClick={() => share({ title: "Kwadrans", text }, "Skopiowano podsumowanie")}>
          <ShareNetwork size={18} weight="bold" aria-hidden />
          Udostępnij
        </button>
      </StickyBar>
    </Screen>
  );
}
