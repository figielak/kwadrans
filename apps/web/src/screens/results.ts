import { compareRecords, type GameResult, nickKey, type RecordOrder, type RecordRow, type RoomView, standing } from "@kwadrans/games";

type Phase = RoomView["phase"];

export const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface HeroScore {
  best: number;
  tie: number | null;
}

export interface HeroRow {
  id: string;
  place: number;
  score?: string;
  gap?: string;
}

export interface Hero {
  title: string;
  rows: HeroRow[];
}

interface HeroInput {
  result: GameResult | null;
  /** Miejsca z serwera (`game.places`); bez nich `result.places`, potem pozycja. */
  places: Record<string, number> | null;
  seats: string[];
  /** Wynik gracza w jednostkach rekordu. Czytany tylko przy rankingu: w walkowerze gracz mógł wyniku nie oddać. */
  scoreOf?: (id: string) => HeroScore;
  gap?: (gap: { gap: number; onTie: boolean }) => string;
  format?: (best: number) => string;
  me: string;
  nick: (id: string) => string;
}

/** Różnica do osoby wyżej: w głównym wyniku, przy równym w drugim kryterium. Brak liczby po którejś stronie to brak różnicy. */
function gapBetween(above: HeroScore | null, below: HeroScore | null) {
  if (!above || !below) return null;
  if (above.best !== below.best) return { gap: Math.abs(above.best - below.best), onTie: false };
  if (above.tie === null || below.tie === null || above.tie === below.tie) return null;
  return { gap: Math.abs(above.tie - below.tie), onTie: true };
}

/**
 * Wynik partii do pokazania ludziom: tytuł i po wierszu na gracza, wyłącznie ze stanu.
 * null: partia jednoosobowa. Warunek patrzy na wynik, nie na `seats`, bo po walkowerze też zostaje jedna osoba, a bohater ma być.
 */
export function heroResult({ result, places, seats, scoreOf, gap, format, me, nick }: HeroInput): Hero | null {
  if (!result) return null;
  const { winner, ranking } = result;
  if (!winner && ranking?.length === 1) return null;

  const order = ranking ?? (winner ? [winner, ...seats.filter((id) => id !== winner)] : []);
  const placeOf = (id: string, i: number) => places?.[id] ?? result.places?.[id] ?? (ranking ? i + 1 : id === winner ? 1 : 2);
  const entries = order
    .map((id, i) => {
      const score = ranking && scoreOf ? scoreOf(id) : null;
      return { id, place: placeOf(id, i), score: score && Number.isFinite(score.best) ? score : null };
    })
    .sort((a, b) => a.place - b.place);

  const rows = entries.map(({ id, place, score }, i): HeroRow => {
    const above = entries[i - 1];
    const between = above && above.place !== place ? gapBetween(above.score, score) : null;
    const text = between && (gap?.(between) ?? String(between.gap));
    return {
      id,
      place,
      ...(score && { score: format?.(score.best) ?? String(score.best) }),
      // Zaokrąglenie potrafi dać „0,0 s”: różnicy bez niezerowej cyfry nie pokazujemy.
      ...(text && /[1-9]/.test(text) && { gap: text.startsWith("o ") ? text : `o ${text}` }),
    };
  });

  return { title: winner ? (winner === me ? "Wygrywasz!" : `Wygrywa ${nick(winner)}`) : "Remis", rows };
}

/** Kolejność odsłony: od ostatniego miejsca do pierwszego. */
export const revealOrder = <R,>(rows: R[]): R[] => [...rows].reverse();

/** Odsłona tylko, gdy partia skończyła się na oczach gracza i jest co odsłaniać: odświeżenie w `over` pokazuje całość od razu. */
export const shouldReveal = (prev: Phase | null, phase: Phase, count: number) => prev === "playing" && phase === "over" && count >= 3;

/** Najmniejszy błąd partii, ze wszystkich rund i graczy; przy remisie (także u jednej osoby) nie ma jednej najlepszej chwili. */
export function bestRound(rows: { id: string; errors: number[] }[]) {
  const cells = rows.flatMap(({ id, errors }) => errors.map((error, round) => ({ round, id, error })));
  const lowest = Math.min(...cells.map((c) => c.error));
  const best = cells.filter((c) => c.error === lowest);
  return best.length === 1 ? best[0] : null;
}

/** Porównanie partii z rankingiem sprzed niej. `before` null: strona odświeżona albo rekordy nie zdążyły dojść, więc o rekordzie nie wiadomo. */
export function recordChange(before: RecordRow[] | null, nick: string, order: RecordOrder, now: { best: number; tie: number | null }, score: HeroScore) {
  const was = before && standing(before, nick, order);
  return {
    was,
    fresh: !!before && (!was || compareRecords(order)(now, was) < 0),
    // Ile zabrakło do własnego rekordu: w głównym wyniku albo, przy równym, w drugim kryterium.
    missed: gapBetween(now, score),
  };
}

/** Twarda spacja między liczbą a jednostką: linia celu łamie się przed „103 ms”, nie w środku. */
export const keepUnits = (text: string) => text.replace(/(\d) (?=[^\d\s])/g, "$1\u00a0");

export type GoalKind = "new" | "first" | "promo" | "gap" | "own" | "equal" | "lead";

export interface ResultModel {
  /** Jedna linia celu pod bohaterem; null: obserwator, wynik spoza rankingu albo nie ma czego powiedzieć bez powtarzania liczb. */
  goal: { kind: GoalKind; text: string } | null;
  /** Krótki ranking: ja, osoba tuż wyżej i lider, bez powtórek, w kolejności rankingu. Bez mojego wiersza: pierwsza trójka. */
  rows: RecordRow[];
  /** Chwila nagrody (`record-pop`, `VIBRATE.record`): nowy rekord, awans, pierwszy wynik w grze, w którą grał już ktoś inny. */
  celebrate: boolean;
}

/**
 * Model panelu rekordów po partii mini-gry. Cel w kolejności: nowy rekord albo pierwszy wynik, awans, brak do osoby wyżej
 * (lider: przewaga), brak do własnego rekordu, wyrównany rekord. Liczba z bohatera (wynik partii) w celu się nie powtarza.
 */
export function resultModel({ before, after, nick, order, score, format, gap }: {
  before: RecordRow[] | null;
  after: RecordRow[];
  nick: string;
  order: RecordOrder;
  score: HeroScore | undefined;
  format: (score: HeroScore) => string;
  gap: (gap: { gap: number; onTie: boolean }) => string;
}): ResultModel {
  const now = score ? standing(after, nick, order) : null;
  if (!now || !score) return { goal: null, rows: after.slice(0, 3), celebrate: false };

  // Lider nie ma nikogo wyżej, więc zamiast tego widzi osobę tuż za sobą (cel ją wymienia).
  const neighbour = now.ahead ?? (now.place === 1 ? now.behind : null);
  const keep = new Set([nickKey(nick), ...(neighbour ? [nickKey(neighbour.nick)] : []), ...(after[0] ? [nickKey(after[0].nick)] : [])]);
  const rows = after.filter((r) => keep.has(nickKey(r.nick)));
  // Zaokrąglenie potrafi dać „0,0 s”: różnicy bez niezerowej cyfry nie pokazujemy.
  const shown = (g: { gap: number; onTie: boolean } | null | undefined) => {
    const text = g && gap(g);
    return text && /[1-9]/.test(text) ? text : null;
  };
  const goal = (kind: GoalKind, text: string) => ({ goal: { kind, text }, rows, celebrate: kind === "new" || kind === "promo" || (kind === "first" && now.of > 1) });

  const { was, fresh, missed } = recordChange(before, nick, order, now, score);
  // Numer miejsca stoi w wierszu rankingu: cel mówi tylko, skąd przyszedł awans.
  // Awans na prowadzenie mówi, kogo gracz wyprzedził: „z 5. miejsca” przy koronie nic by nie znaczyło.
  const promoted = !was || was.place <= now.place ? null : now.place === 1 && now.behind ? `Awans na 1. miejsce, przed: ${now.behind.nick}` : `Awans z ${was.place}. miejsca`;
  const ahead = shown(now.ahead);
  const lead = now.place === 1 && shown(now.behind);
  const race = ahead ? `Wyżej: ${now.ahead!.nick}, brakuje ${ahead}` : lead ? `Prowadzisz, przewaga ${lead} nad: ${now.behind!.nick}` : null;
  if (fresh && !was) return goal("first", now.of === 1 ? "Na razie jedyny wynik w tej grze" : (race ?? `${now.place}. miejsce z ${now.of}`));
  if (fresh) return goal("new", promoted ?? `Poprzedni rekord: ${format(was!)}`);
  if (promoted) return goal("promo", promoted);
  if (race) return goal(ahead ? "gap" : "lead", race);
  const own = shown(missed);
  if (own) return goal("own", `Do Twojego rekordu zabrakło ${own}`);
  if (before && !missed) return goal("equal", "Wyrównany rekord");
  return { goal: null, rows, celebrate: false };
}

/**
 * Jedna linia wieczoru pod bohaterem gry głównej (22-04): czy prowadzę i o ile, albo ile brakuje do lidera.
 * Od drugiej partii, jak tabela wieczoru; null dla osoby spoza tabeli i gdy wszyscy mają zero.
 */
export function eveningLine(evening: RoomView["evening"], meKey: string): string | null {
  if (evening.games < 2) return null;
  const mine = evening.table.find((r) => r.key === meKey);
  if (!mine) return null;
  const top = Math.max(...evening.table.map((r) => r.points));
  if (top === 0) return null;
  if (mine.points < top) return `Do lidera wieczoru: ${top - mine.points} pkt`;
  const rest = evening.table.filter((r) => r.key !== meKey).map((r) => r.points);
  const second = rest.length ? Math.max(...rest) : 0;
  return second === top ? "Remis na prowadzeniu wieczoru" : `Prowadzisz w wieczorze o ${top - second} pkt`;
}

/** Krok odsłony wyniku: 0,6 s, ale cała odsłona nie dłuższa niż około 2 s (przy 6 osobach pusty kafel trwał 4 s, W03). */
export const revealStep = (count: number) => Math.min(600, Math.floor(2000 / Math.max(1, count)));
