import type { Icon } from "@phosphor-icons/react";
import { ChartLineUp, Check, House, Lightning, Medal, ShareNetwork, Trophy } from "@phosphor-icons/react";
import type { RoomView } from "@kwadrans/games";
import { Fragment, useState } from "react";
import { champions, gamesWord, shareText } from "./evening.ts";
import { Profile } from "./Profile.tsx";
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
  const [copied, setCopied] = useState(false);
  /** Profil z podium; „Wróć” wraca do podsumowania. */
  const [profile, setProfile] = useState<string | null>(null);
  const top = champions(evening);
  const text = shareText(evening);
  // Bez navigator.share przycisk kopiuje; bez schowka znika.
  const canShare = typeof navigator !== "undefined" && (!!navigator.share || !!navigator.clipboard);
  const colorOf = (key: string) => colors[key] ?? NO_COLOR;
  const keyOf = (nick: string) => evening.table.find((row) => row.nick === nick)?.key ?? "";
  // Jeden mistrz: medal i poświata w jego kolorze; remis na szczycie nie ma jednego koloru, więc zostaje akcent.
  const champColor = top.length === 1 ? colorOf(top[0].key) : undefined;
  const max = Math.max(1, ...evening.table.map((row) => row.points));

  async function share() {
    if (navigator.share) {
      // Anulowanie arkusza udostępniania to nie błąd.
      await navigator.share({ title: "Kwadrans", text }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (profile) {
    const me = evening.table.find((row) => row.key === meKey)?.nick ?? null;
    return <Profile nick={profile} me={me} onBack={() => setProfile(null)} />;
  }

  return (
    <Screen dropped={false} glow={champColor}>
      <section className="flex flex-col items-center gap-1 pt-2 text-center">
        <span
          className={`mb-1.5 grid size-14 animate-[stone-pop_0.35s_ease-out] place-items-center rounded-btn ${champColor ? "text-bg" : "bg-accent text-accent-ink"}`}
          style={champColor ? { backgroundColor: champColor } : undefined}
          aria-hidden
        >
          <Trophy size={28} weight="fill" />
        </span>
        <h1 className="label">{top.length === 1 ? "Mistrz wieczoru" : "Remis na szczycie"}</h1>
        <p className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em] break-words">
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

      {/* Podium: słupki w kolorach graczy rosną od dołu, punkty nad słupkiem, nick pod nim; dotknięcie otwiera profil. */}
      <ol className="flex h-40 items-end gap-2" aria-label="Tabela wieczoru">
        {evening.table.map((row) => (
          <li key={row.key} className="h-full min-w-0 flex-1">
            <button
              type="button"
              className="flex h-full w-full min-w-0 flex-col items-center justify-end gap-1"
              aria-label={`Profil: ${row.nick}, ${row.points} pkt`}
              onClick={() => setProfile(row.nick)}
            >
              <span className="font-mono text-base font-bold tabular-nums">{row.points}</span>
              <span
                className="w-full origin-bottom animate-[bar-grow_0.6s_ease-out] rounded-t-chip rounded-b-md"
                style={{ height: `${Math.max(6, (row.points / max) * 70)}%`, backgroundColor: colorOf(row.key) }}
                aria-hidden
              />
              <span className={`w-full truncate text-xs ${row.key === meKey ? "font-bold text-fg" : "text-fg-muted"}`}>{row.nick}</span>
            </button>
          </li>
        ))}
      </ol>

      {evening.titles.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Tytuły wieczoru">
          {evening.titles.map((t) => {
            const TitleIcon = TITLE_ICONS[t.title] ?? Medal;
            const color = colorOf(keyOf(t.nick));
            return (
              <div key={t.title} className="flex items-center gap-3 rounded-tile bg-surface px-3 py-2.5 text-sm" style={{ boxShadow: `inset 4px 0 0 ${color}` }}>
                <span className="ml-1 grid size-9 shrink-0 place-items-center rounded-chip bg-raised" aria-hidden>
                  <TitleIcon size={20} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="label text-xs">{t.title}</span>
                  <span className="truncate">
                    <b style={{ color }}>{t.nick}</b> <span className="font-mono text-xs text-fg-muted tabular-nums">{t.detail}</span>
                  </span>
                </span>
              </div>
            );
          })}
        </section>
      )}

      <StickyBar className="mt-auto">
        <button type="button" className={`btn ${canShare ? "btn-ghost" : "btn-primary flex-1"}`} onClick={onDone}>
          <House size={18} weight="bold" aria-hidden />
          Na start
        </button>
        {canShare && (
          <button type="button" className="btn btn-primary flex-1" onClick={share}>
            {copied ? <Check size={18} weight="bold" aria-hidden /> : <ShareNetwork size={18} weight="bold" aria-hidden />}
            {copied ? "Skopiowano!" : "Udostępnij"}
          </button>
        )}
      </StickyBar>
    </Screen>
  );
}
