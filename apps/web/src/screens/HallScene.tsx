import { GAMES, LARGE_GAME_IDS, LARGE_SEATS, lookOr, MAFIA_COLORS, type MemberId, type PartyPerson, type PartyRoom, PLAYER_COLORS } from "@kwadrans/games";
import { CaretRight, Crown } from "@phosphor-icons/react";
import { Bust } from "./Bust.tsx";
import { hallCrowd, tableState } from "./hall.ts";
import { GameScene } from "./scenes.tsx";

/** Strój gościa na sali. Kolor gracza dostaje się dopiero przy stole, więc tu jest tylko ozdobą i stoi zawsze z nickiem. */
const outfit = (id: MemberId) => MAFIA_COLORS[(id - 1) % MAFIA_COLORS.length];

const [BLUE, , , VIOLET, , PINK] = PLAYER_COLORS;
const beam = (at: string, color: string, percent: number) => `radial-gradient(70% 62% at ${at}, color-mix(in srgb, ${color} ${percent}%, transparent), transparent)`;
/** Sznur wisi w trzech łukach (szerokość 360): w każdym siedem żarówek. */
const BULBS = Array.from({ length: 21 }, (_, i) => {
  const t = ((i % 7) + 0.5) / 7;
  return { x: (Math.floor(i / 7) + t) * 120, y: 5 + 72 * t * (1 - t), color: PLAYER_COLORS[(i * 5 + Math.floor(i / 7)) % PLAYER_COLORS.length] };
});

/** Światła sali: trzy nieruchome plamy na ścianie i girlanda. `cheer` zmienia się, gdy ktoś wejdzie albo skończy się partia; żarówki zapalają się wtedy raz od nowa. */
export function PartyLights({ cheer }: { cheer: string }) {
  return (
    <div className="pointer-events-none absolute top-0 left-1/2 -z-1 h-104 w-full max-w-md -translate-x-1/2 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_45%,transparent)]"
        style={{ background: [beam("8% 0%", VIOLET, 46), beam("94% 6%", PINK, 38), beam("50% 58%", BLUE, 20)].join(", ") }}
      />
      <svg viewBox="0 0 360 40" className="absolute inset-x-0 top-0 w-full">
        <path d="M0 3 Q60 39 120 3 Q180 39 240 3 Q300 39 360 3" fill="none" className="stroke-bg" strokeWidth="2" />
        <g key={cheer}>
          {BULBS.map(({ x, y, color }, i) => (
            <g key={x} className="origin-center animate-[stone-pop_0.35s_ease-out_backwards] [transform-box:fill-box]" style={{ animationDelay: `${i * 12}ms` }}>
              <circle cx={x} cy={y + 4} r="9" fill={color} opacity="0.22" />
              <rect x={x - 1.75} y={y - 3} width="3.5" height="4" className="fill-bg" />
              <circle cx={x} cy={y + 4} r="4" fill={color} />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/** Goście na sali jako ludzie, nie lista. Dotknięcie otwiera okno osoby, a „+12” listę wszystkich. */
export function Crowd({ people, me, leader, isNew, onPick, onMore }: { people: PartyPerson[]; me: MemberId; leader: Set<MemberId>; isNew: (id: MemberId) => boolean; onPick: (id: MemberId) => void; onMore: () => void }) {
  const { shown, more } = hallCrowd(people, me);
  if (!shown.length) return null;
  const cell = "flex w-full min-w-0 flex-col items-center press";
  return (
    <section aria-label="Na sali">
      <ul className="flex flex-wrap justify-center gap-y-1.5">
        {shown.map((p) => (
          <li key={p.id} className={`w-1/5 min-w-0 ${isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
            <button type="button" data-spot={`wolna-${p.id}`} className={cell} aria-label={`${p.nick}${p.id === me ? " (ty)" : ""}${leader.has(p.id) ? ", prowadzi" : ""}`} onClick={() => onPick(p.id)}>
              <span className="relative">
                <Bust look={lookOr(p.look, p.nick)} color={outfit(p.id)} className="size-14" />
                {leader.has(p.id) && <Crown size={18} weight="fill" className="absolute -top-2 left-1/2 -translate-x-1/2 text-gold" aria-hidden />}
              </span>
              {/* Tabliczka pod postacią trzyma kontrast nicku na każdym świetle. */}
              <span className={`max-w-full truncate rounded-pip px-1.5 text-xs leading-5 font-bold ${p.id === me ? "bg-fg text-bg" : "bg-bg"}`}>{p.id === me ? "ty" : p.nick}</span>
            </button>
          </li>
        ))}
        {more > 0 && (
          <li className="w-1/5 min-w-0">
            <button type="button" className={cell} aria-label={`Jeszcze ${more} na sali, pokaż wszystkich`} onClick={onMore}>
              <span className="grid size-14 place-items-center font-mono text-lg font-bold tabular-nums">+{more}</span>
              <span className="rounded-pip bg-bg px-1.5 text-xs leading-5 font-bold">wszyscy</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

/**
 * Duży stół widziany od przodu: ludzie siedzą za blatem, a blat mówi, w co grają i co zrobi dotknięcie.
 * Bez `table` nikt przy nim nie siedzi: puste krzesła i trzy gry do wyboru.
 */
export function BigTableTile({ table, people, arrived, disabled, onSit }: { table?: PartyRoom; people: PartyPerson[]; arrived?: boolean; disabled: boolean; onSit: () => void }) {
  const state = table && tableState(table);
  const looks = new Map(people.map((p) => [p.nick, p.look]));
  const seated = table?.players ?? [];
  const rows = seated.length > 7 ? [seated.slice(0, Math.ceil(seated.length / 2)), seated.slice(Math.ceil(seated.length / 2))] : [seated];
  const title = state?.title ?? "Duży stół";
  const note = state?.note ?? `Dla 4-${LARGE_SEATS} osób, grę wybieracie przy stole`;
  const open = !state || state.open;
  return (
    <button
      type="button"
      data-spot={table ? `stol-${table.code}` : "duzy-stol"}
      aria-label={[title, seated.map((p) => p.nick).join(", "), note, state?.action ?? "Usiądź pierwszy"].filter(Boolean).join(", ")}
      className={`flex w-full flex-col text-left press ${arrived ? "animate-[row-in_0.22s_var(--ease-settle)]" : ""} ${disabled ? "opacity-60" : ""}`}
      disabled={disabled || !open}
      onClick={onSit}
    >
      <span className="-mb-3 flex w-full flex-col items-center px-3">
        {seated.length === 0 ? (
          <span className="flex w-full justify-center gap-1.5">
            {Array.from({ length: 7 }, (_, i) => <span key={i} data-seat="free" className="h-9 min-w-0 flex-1 rounded-t-chip border-[1.5px] border-b-0 border-dashed border-line-2" />)}
          </span>
        ) : (
          rows.map((row, i) => (
            <span key={i} className={`flex w-full justify-center ${i ? "-mt-4" : ""}`}>
              {row.map((p) => (
                <span key={p.nick} data-seat="taken" className={`max-w-14 min-w-0 flex-1 ${p.connected ? "" : "opacity-40"}`}>
                  <Bust look={lookOr(looks.get(p.nick), p.nick)} color={p.color} className="w-full" />
                </span>
              ))}
            </span>
          ))
        )}
      </span>
      <svg viewBox="0 0 328 22" preserveAspectRatio="none" className="relative -mb-px h-5.5 w-full" aria-hidden>
        <path d="M0 22 Q4 9 30 7 Q164 -5 298 7 Q324 9 328 22 Z" className="fill-raised" />
        <path d="M3 15 Q8 9 30 7 Q164 -5 298 7 Q320 9 325 15" fill="none" className="stroke-accent" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="relative flex flex-col gap-3 rounded-b-sheet bg-raised px-4 pt-1 pb-4">
        <span className="flex items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[26px] leading-tight font-extrabold tracking-[-0.03em]">{title}</span>
            <span className={`text-[13px] leading-snug ${table?.phase === "playing" ? "font-semibold text-accent" : "text-fg-muted"}`}>{note}</span>
            {seated.length > 0 && <span className="line-clamp-2 text-[13px] leading-snug">{seated.map((p) => p.nick).join(", ")}</span>}
          </span>
          {table?.gameId && <GameScene id={table.gameId} className="w-20 shrink-0" />}
        </span>
        {!table?.gameId && (
          <span className="grid grid-cols-3 gap-2">
            {LARGE_GAME_IDS.map((id) => (
              <span key={id} className="flex min-w-0 flex-col gap-1">
                <GameScene id={id} />
                <span className="text-xs leading-tight font-semibold">{GAMES[id].name}</span>
              </span>
            ))}
          </span>
        )}
        <span className={`flex items-center justify-between gap-2 text-[15px] font-bold ${open ? "" : "text-fg-muted"}`}>
          {state?.action ?? "Usiądź i zbierz ludzi"}
          {open && <CaretRight size={18} weight="bold" className="text-accent" aria-hidden />}
        </span>
      </span>
    </button>
  );
}
