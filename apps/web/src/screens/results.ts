import { resultWinners, compareRecords, type GameResult, KAMPUS_ROUNDS, type KampusTourView, nickKey, PARTY_PLAY_POINTS, type PartyMine, type RecordOrder, type RecordRow, type RoomView, standing, standings, tablePlaces, type Tournament, winner as tournamentWinner } from "@kwadrans/games";
import { plural } from "./format.ts";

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
  /** Dopisek zamiast różnicy (finał serii: wygrane gry, bo rozstrzygają równe punkty). */
  note?: string;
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

  if (result.winners) {
    const ids = resultWinners(result);
    const names = ids.map(nick);
    const who = names.length > 1 ? `${names.slice(0, -1).join(", ")} i ${names.at(-1)}` : names[0];
    return { title: ids.includes(me) ? "Wygrywacie!" : `Wygrywają ${who}`, rows };
  }
  return { title: winner ? (winner === me ? "Wygrywasz!" : `Wygrywa ${nick(winner)}`) : "Remis", rows };
}

/** Tytuł końca serii; sam gracz nie ma z kim wygrać. */
export function seriesTitle(t: Tournament, seats: string[], me: string, nick: (id: string) => string): string {
  const champion = tournamentWinner(t, seats);
  if (champion === me) return t.cup ? "Wygrywasz Igrzyska!" : "Wygrywasz turniej!";
  if (champion) return `${t.cup ? "Igrzyska" : "Turniej"} wygrywa ${nick(champion)}`;
  if (seats.length > 1) return t.cup ? "Igrzyska: remis" : "Turniej: remis";
  return t.cup ? "Koniec Igrzysk" : "Koniec turnieju";
}

/** Finał Turnieju i Igrzysk: bohaterem jest tabela całej serii, nie ostatnia gra (L-36). */
export function seriesHero(t: Tournament, seats: string[], me: string, nick: (id: string) => string): Hero {
  const table = standings(t, seats);
  const places = tablePlaces(table);
  return {
    title: seriesTitle(t, seats, me, nick),
    rows: table.map((r, i) => ({ id: r.id, place: places[i], score: `${r.total} pkt`, note: plural(r.wins, "wygrana", "wygrane", "wygranych") })),
  };
}

/** Między grami serii jedna linia: co ta gra zmieniła w tabeli (L-37). Null dla obserwatora i samotnego gracza. */
export function seriesLine(t: Tournament, seats: string[], me: string): string | null {
  if (!seats.includes(me) || seats.length < 2 || t.points.length === 0) return null;
  const at = (points: Tournament["points"]) => {
    const table = standings({ ...t, points }, seats);
    const places = tablePlaces(table);
    const i = table.findIndex((r) => r.id === me);
    return { place: places[i], tied: places.filter((p) => p === places[i]).length > 1, last: table[i].last };
  };
  const now = at(t.points);
  const was = t.points.length > 1 ? at(t.points.slice(0, -1)) : null;
  const move = now.tied
    ? `remis na ${now.place}. miejscu`
    : !was
      ? `${now.place}. miejsce`
      : now.place < was.place
        ? `awans na ${now.place}. miejsce`
        : now.place > was.place
          ? `spadek na ${now.place}. miejsce`
          : `nadal ${now.place}. miejsce`;
  return `${t.cup ? "Igrzyska" : "Turniej"}: ${now.last > 0 ? `+${now.last} pkt` : "bez punktów"}, ${move}`;
}

/** Kampus Tour: majątek rozstrzyga tylko po limicie rund, gdy w grze zostały co najmniej dwie osoby i nikt nie ma monopolu. */
export const kampusByWealth = (view: Pick<KampusTourView, "phase" | "monopoly" | "players" | "bankrupt">) =>
  view.phase === "over" && !view.monopoly && view.players.length - view.bankrupt.length > 1;

/** Powód końca partii Kampus Tour, jedna linia pod tytułem; null po walkowerze i przerwaniu. */
export function kampusReason(view: Pick<KampusTourView, "phase" | "monopoly" | "players" | "bankrupt">, tied: boolean): string | null {
  if (view.phase !== "over") return null;
  if (view.monopoly) return "Trzy pełne grupy pól";
  if (kampusByWealth(view)) return `${tied ? "Równy" : "Największy"} majątek po ${KAMPUS_ROUNDS} rundach`;
  return view.players.length === 2 ? "Wygrana przez bankructwo rywala" : "Wszyscy pozostali zbankrutowali";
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

/** Oznaczenie mojego wyniku: `game` to najlepszy wynik wszystkich, `own` tylko mój (L-38). */
export type RecordBadge = "game" | "own" | "first";
export const BADGE_TEXT: Record<RecordBadge, string> = { game: "Rekord gry!", own: "Twój rekord", first: "Pierwszy wynik" };

export interface ResultModel {
  badge: RecordBadge | null;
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
  if (!now || !score) return { badge: null, goal: null, rows: after.slice(0, 3), celebrate: false };

  // Lider nie ma nikogo wyżej, więc zamiast tego widzi osobę tuż za sobą (cel ją wymienia).
  const neighbour = now.ahead ?? (now.place === 1 ? now.behind : null);
  const keep = new Set([nickKey(nick), ...(neighbour ? [nickKey(neighbour.nick)] : []), ...(after[0] ? [nickKey(after[0].nick)] : [])]);
  const rows = after.filter((r) => keep.has(nickKey(r.nick)));
  // Zaokrąglenie potrafi dać „0,0 s”: różnicy bez niezerowej cyfry nie pokazujemy.
  const shown = (g: { gap: number; onTie: boolean } | null | undefined) => {
    const text = g && gap(g);
    return text && /[1-9]/.test(text) ? text : null;
  };
  const { was, fresh, missed } = recordChange(before, nick, order, now, score);
  // Rekord gry tylko przy wyniku ściśle lepszym od wszystkich pozostałych; w pustej grze to po prostu pierwszy wynik.
  const others = after.filter((r) => nickKey(r.nick) !== nickKey(nick));
  const best = others.length > 0 && others.every((r) => compareRecords(order)(now, r) < 0);
  const badge: RecordBadge | null = !fresh ? null : best ? "game" : was ? "own" : "first";
  const goal = (kind: GoalKind, text: string) => ({ badge, goal: { kind, text }, rows, celebrate: kind === "new" || kind === "promo" || (kind === "first" && now.of > 1) });

  // Numer miejsca stoi w wierszu rankingu: cel mówi tylko, skąd przyszedł awans.
  // Awans na prowadzenie mówi, kogo gracz wyprzedził: „z 5. miejsca” przy koronie nic by nie znaczyło.
  const promoted = !was || was.place <= now.place ? null : now.place === 1 && now.behind ? `Awans na 1. miejsce, przed: ${now.behind.nick}` : `Awans z ${was.place}. miejsca`;
  const ahead = shown(now.ahead);
  const lead = now.place === 1 && shown(now.behind);
  // Mowa o rekordach, nie o tej próbie (L-39); nick bez odmiany. Zapis z własnym „o” („o 2”) nie dostaje dopełnienia.
  const by = (text: string, what: string) => (text.startsWith("o ") ? text : `${text} ${what}`);
  const race = ahead ? `Przed twoim rekordem: ${now.ahead!.nick}, ${by(ahead, "różnicy")}` : lead ? `Twój rekord prowadzi, ${by(lead, "przewagi")}` : null;
  if (fresh && !was) return goal("first", now.of === 1 ? "Na razie jedyny wynik w tej grze" : (race ?? `${now.place}. miejsce z ${now.of}`));
  if (fresh) return goal("new", promoted ?? `Twój poprzedni rekord: ${format(was!)}`);
  if (promoted) return goal("promo", promoted);
  if (race) return goal(ahead ? "gap" : "lead", race);
  const own = shown(missed);
  if (own) return goal("own", `Do twojego rekordu zabrakło ${own}`);
  if (before && !missed) return goal("equal", "Wyrównany rekord");
  return { badge, goal: null, rows, celebrate: false };
}

/**
 * Jedna linia nad tabelą wieczoru (22-04, L-46): czy prowadzę i o ile, albo ile brakuje do lidera.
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

/**
 * Punkty imprezy po partii: ile za nią i jak stoję w całości. `won`: byłem pierwszy, ale nie razem ze wszystkimi;
 * wygrana bez premii wygląda jak błąd, więc dostaje wyjaśnienie (powtórka tej samej gry w tym samym składzie).
 */
export function partyLine({ points, place, gained, was }: PartyMine, won: boolean): { total: string; move: string; climbed: boolean; note: string | null } {
  const climbed = was !== null && place < was;
  return {
    total: `Razem ${points} pkt`,
    move: climbed ? `Awans z ${was}. na ${place}. miejsce` : `${place}. miejsce na imprezie`,
    climbed,
    note: won && gained === PARTY_PLAY_POINTS ? "Gracie to już kolejny raz w tym samym składzie, więc bez premii za wygraną." : null,
  };
}

/** Krok odsłony wyniku: 0,6 s, ale cała odsłona nie dłuższa niż około 2 s (przy 6 osobach pusty kafel trwał 4 s, W03). */
export const revealStep = (count: number) => Math.min(600, Math.floor(2000 / Math.max(1, count)));

/** Cisza przed zwycięzcą: ostatni wiersz odsłony czeka 0,3 s dłużej, a całość dalej mieści się w około 2 s. */
export const revealDelay = (count: number, shown: number) => revealStep(count) + (count > 2 && shown === count - 1 ? 300 : 0);
