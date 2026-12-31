import { LARGE_SEATS, lookOr, MAFIA_COLORS, type MemberId, type PartyPerson, type PartyRoom, PLAYER_COLORS } from "@kwadrans/games";
import { Crown } from "@phosphor-icons/react";
import { PARTY_TABLE } from "../games/colors.ts";
import { Bust } from "./Bust.tsx";
import { hallCrowd, tableState } from "./hall.ts";

/** Strój gościa na sali. Kolor gracza dostaje się dopiero przy stole, więc tu jest tylko ozdobą i stoi zawsze z nickiem. */
export const outfit = (id: MemberId) => MAFIA_COLORS[(id - 1) % MAFIA_COLORS.length];

const [BLUE, , , VIOLET, , PINK] = PLAYER_COLORS;
const beam = (at: string, color: string, percent: number) => `radial-gradient(70% 62% at ${at}, color-mix(in srgb, ${color} ${percent}%, transparent), transparent)`;
/** Sznur wisi w łukach po 120: na telefonie w trzech, na telewizorze w ośmiu, a w każdym jest siedem żarówek. */
const bulbs = (arcs: number) => Array.from({ length: arcs * 7 }, (_, i) => {
  const t = ((i % 7) + 0.5) / 7;
  return { x: (Math.floor(i / 7) + t) * 120, y: 5 + 72 * t * (1 - t), color: PLAYER_COLORS[(i * 5 + Math.floor(i / 7)) % PLAYER_COLORS.length] };
});
const STRINGS = { phone: { arcs: 3, bulbs: bulbs(3) }, tv: { arcs: 8, bulbs: bulbs(8) } };

/** Światła sali: trzy nieruchome plamy na ścianie i girlanda. `cheer` zmienia się, gdy ktoś wejdzie albo skończy się partia; żarówki zapalają się wtedy raz od nowa. `wide`: cała ściana telewizora. */
export function PartyLights({ cheer, wide = false }: { cheer: string; wide?: boolean }) {
  const { arcs, bulbs } = STRINGS[wide ? "tv" : "phone"];
  return (
    <div className={`pointer-events-none top-0 left-1/2 -z-1 w-full -translate-x-1/2 overflow-hidden ${wide ? "fixed h-full" : "absolute h-104 max-w-md"}`} aria-hidden>
      <div
        className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_45%,transparent)]"
        style={{ background: [beam("8% 0%", VIOLET, 46), beam("94% 6%", PINK, 38), beam("50% 58%", BLUE, 20)].join(", ") }}
      />
      <svg viewBox={`0 0 ${arcs * 120} 40`} className="absolute inset-x-0 top-0 w-full">
        <path d={`M0 3 ${Array.from({ length: arcs }, (_, i) => `Q${i * 120 + 60} 39 ${(i + 1) * 120} 3`).join(" ")}`} fill="none" className="stroke-bg" strokeWidth="2" />
        <g key={cheer}>
          {bulbs.map(({ x, y, color }, i) => (
            <g key={x} className="origin-center animate-[stone-pop_0.35s_ease-out_backwards] [transform-box:fill-box]" style={{ animationDelay: `${(i * 252) / bulbs.length}ms` }}>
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

/** Miejsca dookoła owalu (328×312) w równych odstępach po obwodzie, w kolejności siadania: od środka tylnego rzędu na przemian w obie strony, więc ekipa siedzi razem. */
const ROOM = { width: 328, height: 312 };
const SPOTS = (() => {
  const at = (t: number) => ({ x: ROOM.width / 2 + 136 * Math.sin(t), y: ROOM.height / 2 - 126 * Math.cos(t) });
  const path = Array.from({ length: 721 }, (_, i) => at((i * Math.PI) / 360));
  const run = path.map(() => 0);
  for (let i = 1; i < path.length; i++) run[i] = run[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  const ring = Array.from({ length: LARGE_SEATS }, (_, i) => path[run.findIndex((d) => d >= (run[720] * i) / LARGE_SEATS)]);
  return ring.map((_, i) => ring[(i % 2 ? (i + 1) / 2 : LARGE_SEATS - i / 2) % LARGE_SEATS]);
})();

/**
 * Duży stół: owalny blat, a dookoła piętnaście miejsc. Kto usiadł, siedzi tam z nickiem, wolne miejsce to stołek; miejsca są stałe, więc dosiadanie nikogo nie przesuwa.
 * Bez `table` nikt przy nim jeszcze nie siedzi.
 */
export function BigTableTile({ table, people, arrived, isNew, disabled, onSit }: { table?: PartyRoom; people: PartyPerson[]; arrived?: boolean; isNew?: (nick: string) => boolean; disabled: boolean; onSit: () => void }) {
  const state = table && tableState(table);
  const looks = new Map(people.map((p) => [p.nick, p.look]));
  const seated = table?.players ?? [];
  const title = state?.title ?? "Duży stół";
  const note = state?.note ?? `4-${LARGE_SEATS} osób`;
  const action = state?.action ?? "Zajmij miejsce";
  const open = !state || state.open;
  return (
    <button
      type="button"
      data-spot={table ? `stol-${table.code}` : "duzy-stol"}
      aria-label={[title, seated.map((p) => p.nick).join(", "), note, action].filter(Boolean).join(", ")}
      className={`relative mx-auto block aspect-[328/312] w-full max-w-96 press ${arrived ? "animate-[row-in_0.22s_var(--ease-settle)]" : ""} ${disabled ? "opacity-60" : ""}`}
      disabled={disabled || !open}
      onClick={onSit}
    >
      <svg viewBox={`0 0 ${ROOM.width} ${ROOM.height}`} className="absolute inset-0 size-full" aria-hidden>
        <ellipse cx="164" cy="166" rx="104" ry="86" fill={PARTY_TABLE.edge} />
        <ellipse cx="164" cy="156" rx="104" ry="86" fill={PARTY_TABLE.top} />
        <ellipse cx="164" cy="156" rx="95" ry="77.5" fill="none" stroke={PARTY_TABLE.edge} strokeWidth="1.5" />
      </svg>
      {SPOTS.map(({ x, y }, i) => {
        const p = seated[i];
        return (
          <span key={i} data-seat={p ? "taken" : "free"} className="absolute flex w-[17%] -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${(x / ROOM.width) * 100}%`, top: `${(y / ROOM.height) * 100}%` }}>
            {p ? (
              <span className={`flex w-full flex-col items-center ${isNew?.(p.nick) ? "animate-[stone-pop_0.35s_ease-out]" : ""} ${p.connected ? "" : "opacity-40"}`}>
                <Bust look={lookOr(looks.get(p.nick), p.nick)} color={p.color} className="w-11" />
                <span className="max-w-full truncate rounded-pip bg-bg px-1 text-[11px] leading-4 font-bold">{p.nick}</span>
              </span>
            ) : (
              <span className="size-7 rounded-full border border-line-2 bg-raised" />
            )}
          </span>
        );
      })}
      <span className="absolute inset-x-[27%] top-1/2 flex -translate-y-1/2 flex-col items-center text-center">
        <span className="text-2xl leading-none font-extrabold tracking-[-0.03em] text-balance">{title}</span>
        <span className="pt-1 text-[13px] leading-tight font-semibold">{note}</span>
        <span className={`mt-2.5 rounded-full px-4 text-[15px] leading-10 font-bold whitespace-nowrap ${open ? "bg-fg text-bg" : ""}`}>{action}</span>
      </span>
    </button>
  );
}
