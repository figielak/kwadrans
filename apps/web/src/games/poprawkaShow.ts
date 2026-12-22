import { POPRAWKA_CARDS, type PoprawkaEvent, type PoprawkaView } from "@kwadrans/games";

// Pokaz Poprawki: gdzie kto siedzi, co skąd leci i ile trwa seria. Liczone tylko z jawnego widoku, nic nie zmienia w grze.

/** Miejsce na stole w procentach jego szerokości i wysokości. */
export type Spot = { x: number; y: number };
export const PILE: Spot = { x: 53, y: 60 };
export const DECK: Spot = { x: 32, y: 60 };
/** Moja ręka jest w tacy pod stołem. */
export const HAND: Spot = { x: 50, y: 125 };

/** Rywale po kolei od mojej lewej, zgodnie z ruchem wskazówek zegara, więc strzałki kierunku pokazują prawdę. */
const SEATS: Record<number, [number, number][]> = {
  1: [[50, 15]],
  2: [[17, 22], [83, 22]],
  3: [[12, 52], [50, 15], [88, 52]],
  4: [[12, 62], [29, 15], [71, 15], [88, 62]],
  5: [[12, 66], [17, 17], [50, 15], [83, 17], [88, 66]],
};

/** Gdzie siedzi każdy. Obserwator widzi pierwszą osobę na dole stołu. */
export function seatSpots(players: string[], me: string): Record<string, Spot> {
  const seated = players.includes(me);
  const start = seated ? players.indexOf(me) : 0;
  const order = players.map((_, i) => players[(start + i) % players.length]);
  return Object.fromEntries(order.map((id, i) => [id, i === 0 ? (seated ? HAND : { x: 80, y: 86 }) : { x: SEATS[order.length - 1][i - 1][0], y: SEATS[order.length - 1][i - 1][1] }]));
}

export type Memo = {
  nonce: number;
  seq: number;
  phase: PoprawkaView["phase"];
  current: string;
  /** Ostatnie wierzchy stosu, najnowszy na końcu. */
  pile: { id: number; seq: number }[];
  /** Zagrania w tej samej turze (Termin zerowy). */
  combo: number;
  /** Moje zagrania z rzędu bez dobierania. */
  streak: number;
};
const PILE_SHOWN = 4;

/** Pamięć ekranu po kolejnym widoku. Ten sam widok drugi raz nic nie zmienia, więc podwójny render jej nie psuje. */
export function advance(memo: Memo | null, view: PoprawkaView, me: string): Memo {
  const e = view.event;
  const seq = e?.seq ?? 0;
  if (memo && memo.nonce === view.nonce && memo.seq === seq) return memo;
  const old = memo?.nonce === view.nonce ? memo : null;
  const played = e?.action === "play";
  const base = { nonce: view.nonce, seq, phase: view.phase, current: view.current };
  if (!old) return { ...base, pile: [{ id: view.top, seq }], combo: played ? 1 : 0, streak: played && e.player === me ? 1 : 0 };
  const again = old.phase === "extra" && old.seq === seq - 1 && old.current === e!.player;
  return {
    ...base,
    pile: played ? [...old.pile, { id: view.top, seq }].slice(-PILE_SHOWN) : old.pile,
    combo: played ? (again ? old.combo + 1 : 1) : 0,
    streak: e!.player !== me || e!.action === "pass" ? old.streak : played ? old.streak + 1 : 0,
  };
}

/** Stały, ale nierówny kąt i przesunięcie karty na stosie. */
export const scatter = ({ id, seq }: { id: number; seq: number }) => ({ angle: ((id * 37 + seq * 53) % 29) - 14, x: ((id * 13 + seq * 7) % 11) - 5, y: ((id * 5 + seq * 17) % 9) - 4 });

export type Mark = "draw" | "skip" | "turn" | "extra" | "swap";
export type Show = {
  /** Skąd przylatuje karta na stos; null, gdy nikt nie zagrał. */
  from: Spot | null;
  flights: { from: Spot; to: Spot; delay: number }[];
  marks: { at: Spot; mark: Mark; text?: string; delay: number }[];
  /** Komu dostało się od innej osoby: jego miejsce się trzęsie. */
  hit: string[];
};

/** Karta spada na stos w tym czasie, a skutki ruszają tuż po uderzeniu. */
export const LAND_MS = 280;
const STEP_MS = 90;

/** Co pokazać po zdarzeniu. */
export function showOf(event: PoprawkaEvent, players: string[], me: string): Show {
  const spots = seatSpots(players, me);
  const played = event.action === "play";
  const start = played ? LAND_MS : 0;
  // Znaczek osoby na dole stoi nad ręką, nie pod tacą.
  const over = (id: string): Spot => (id === me ? { x: 50, y: 92 } : spots[id]);
  const drew = Object.entries(event.drew);
  const flights: Show["flights"] = [];
  drew.forEach(([id, n], i) => {
    for (let k = 0; k < n; k++) flights.push({ from: DECK, to: spots[id], delay: start + (i + k) * STEP_MS });
  });
  const marks: Show["marks"] = played ? drew.map(([id, n], i) => ({ at: over(id), mark: "draw", text: `+${n}`, delay: start + i * STEP_MS })) : [];
  const symbol = event.card === undefined ? null : POPRAWKA_CARDS[event.card].symbol;
  if (event.swap) {
    const [a, b] = event.swap;
    for (let k = 0; k < 3; k++) {
      flights.push({ from: spots[a], to: spots[b], delay: start + k * STEP_MS }, { from: spots[b], to: spots[a], delay: start + k * STEP_MS });
    }
    marks.push({ at: PILE, mark: "swap", delay: start });
  }
  if (event.skipped) marks.push({ at: over(event.skipped), mark: "skip", delay: start });
  if (symbol === "zmiana") marks.push({ at: PILE, mark: "turn", delay: start });
  if (symbol === "termin") marks.push({ at: PILE, mark: "extra", delay: start });
  const hit = played ? [...new Set([...drew.map(([id]) => id), ...(event.skipped ? [event.skipped] : []), ...(event.swap ?? [])])].filter((id) => id !== event.player) : [];
  return { from: played ? spots[event.player] : null, flights, marks, hit };
}

/** Klucz mojego uderzenia w rywala: krótka wibracja, gdy moja karta z efektem kogoś trafia. */
export function strikeKey(view: PoprawkaView, me: string): string | null {
  const e = view.event;
  if (!e || e.player !== me || e.action !== "play" || view.phase === "over") return null;
  return showOf(e, view.players, me).hit.length ? `${view.nonce}:${e.seq}` : null;
}
