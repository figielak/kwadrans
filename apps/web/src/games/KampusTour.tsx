import {
  Backpack,
  Bed,
  Books,
  Bus,
  Cards,
  Confetti,
  Crown,
  DiceFive,
  DiceFour,
  DiceOne,
  DiceSix,
  DiceThree,
  DiceTwo,
  Exam,
  FilmSlate,
  Flask,
  Warning,
  ForkKnife,
  Buildings,
  Coffee,
  GraduationCap,
  Headphones,
  Laptop,
  Scooter,
  type Icon,
  Star,
  Printer,
  ShoppingBag,
  SoccerBall,
  Sun,
  SunHorizon,
  Tree,
  WifiSlash,
  X,
} from "@phosphor-icons/react";
import {
  KAMPUS_ALLOWANCE as ALLOWANCE,
  KAMPUS_BOARD as BOARD,
  KAMPUS_CARDS as CARDS,
  KAMPUS_CHARACTERS as CHARACTERS,
  KAMPUS_GROUPS as GROUPS,
  KAMPUS_ROUNDS as ROUNDS,
  KAMPUS_UTILITY_RATES as UTILITY_RATES,
  type KampusEvent,
  type KampusMove,
  type KampusTourView,
  kampusBaseRent as baseRent,
  kampusBuildCost as buildCost,
  KAMPUS_LANDMARK as LANDMARK,
  KAMPUS_LEVEL_RENT as LEVEL_RENT,
  kampusMaxLevel as maxLevel,
  kampusSetOf as setOf,
  type GameResult,
  type LobbyPlayer,
} from "@kwadrans/games";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useHarm } from "../vibrate.ts";
import { createMomentStore, momentFrom } from "../moments.ts";
import { Moment } from "../screens/ui.tsx";
import { KampusSummary } from "./KampusSummary.tsx";
import { KAMPUS_CORNERS, KAMPUS_GROUPS } from "./colors.ts";

interface Props {
  view: KampusTourView;
  me: string;
  players: LobbyPlayer[];
  dropped: boolean;
  seated: boolean;
  canMove: boolean;
  /** Wynik partii (także walkower bez rankingu); null w trakcie gry. */
  result: GameResult | null;
  /** Trwa głosowanie „Inna gra”: trzy karty potrzebują szerokości okna. */
  voting?: boolean;
  /** Powód końca partii, linia pod tytułem podsumowania. */
  reason?: string | null;
  /** Miejsca graczy w podsumowaniu partii. */
  hero: ReactNode;
  /** Jedna linia o wieczorze pod miejscami („Prowadzisz w wieczorze”). */
  evening?: string | null;
  /** Wygrana na moich oczach: podbicie tytułu podsumowania. */
  pop?: boolean;
  onMove: (move: KampusMove) => void;
  /** Ważna chwila ogłoszona na planszy, po dojściu pionka. */
  onMoment?: () => void;
  timer: ReactNode;
  actions: ReactNode;
}

/** Ikony postaci (kolejność jak KAMPUS_CHARACTERS); celowo inne niż ikony grup. */
const CHARACTER_ICONS: Icon[] = [Backpack, Coffee, Scooter, Laptop, Headphones, GraduationCap];
const DICE = [DiceOne, DiceTwo, DiceThree, DiceFour, DiceFive, DiceSix];
/** Rogi ekranu w kolejności miejsc, zgodnie z ruchem wskazówek zegara. */
const SEAT_CORNERS = ["top-0 left-0", "top-0 right-0", "bottom-0 right-0", "bottom-0 left-0"];

/**
 * Paski grup: nasycone, sąsiednie grupy w wyraźnie różnych barwach, bez czerwieni (akcent, przycisk Kup).
 * Mogą się powtarzać z kolorami graczy, bo właściciela pokazuje dolny pasek pola, nie górny.
 * Ikona grupy odróżnia je bez rozpoznawania barw.
 */
const GROUP_COLORS: readonly string[] = KAMPUS_GROUPS;
const GROUP_NAMES = ["Rano", "Kampus", "Zajęcia", "Po zajęciach", "Na mieście", "Wieczór", "Spacer", "Noc w centrum"];
const GROUP_ICONS: Icon[] = [SunHorizon, Books, Flask, SoccerBall, ShoppingBag, FilmSlate, Tree, Crown];
/** Pola specjalne (Dziekanat, Ksero, Stołówka, Akademik): neutralne, w ukośne paski zamiast koloru. */
const SPECIAL_COLOR = "var(--color-fg)";
const SPECIAL_BACKGROUND =
  "repeating-linear-gradient(135deg, var(--color-raised) 0 6px, color-mix(in srgb, var(--color-raised) 50%, var(--color-surface)) 6px 12px)";

/** Krótkie podpisy na planszy; pełna nazwa jest w okienku po stuknięciu. */
const SHORT: Record<number, string> = {
  1: "Kawa",
  2: "Przekąski",
  3: "Biblioteka",
  4: "Hala PRz",
  6: "Rektorat",
  8: "Mechanik",
  9: "Elektryk",
  10: "Chemia",
  12: "Podpromie",
  14: "Stal",
  15: "Zalew",
  17: "3 Maja",
  18: "Galeria",
  19: "Millenium",
  20: "Kino",
  22: "Kręgielnia",
  23: "Klub",
  24: "Bulwary",
  25: "Kładka",
  26: "Pomnik",
  28: "Akademik",
  30: "Zamek",
  31: "Rynek",
};

/**
 * Rogi: neutralne tło (żeby nie myliły się z polami graczy i Dziekanatu), duża kolorowa ikona,
 * krótki podpis działania (przy Juwenaliach aktualny mnożnik).
 */
const CORNERS: Record<string, { icon: Icon; color: string; sub: string; info: string }> = {
  start: { icon: Sun, color: KAMPUS_CORNERS.start, sub: `+${ALLOWANCE} zł`, info: `Za każde przejście dostajesz ${ALLOWANCE} zł kieszonkowego.` },
  kolokwium: {
    icon: Exam,
    color: KAMPUS_CORNERS.kolokwium,
    sub: "dublet albo 1 tura",
    info: "Trafiasz tu przez trzeci dublet z rzędu albo kartę Spóźnienie. W swojej turze rzucasz: dublet = zdajesz i od razu idziesz dalej, bez dubletu czekasz jedną turę. Karta Zaliczenie wyprowadza bez rzutu. Samo stanięcie tutaj nic nie robi.",
  },
  juwenalia: {
    icon: Confetti,
    color: KAMPUS_CORNERS.juwenalia,
    sub: "×2 czynsz",
    info: "Wybierasz jedno ze swoich pól: czynsz na nim rośnie. Pierwsze Juwenalia ×2, kolejne ×3, ×4 itd. Juwenalia są tylko na jednym polu naraz, nowe przenoszą je z poprzedniego.",
  },
  mpk: {
    icon: Bus,
    color: KAMPUS_CORNERS.mpk,
    sub: "dowolne pole",
    info: "Tura się kończy, a w następnej zamiast rzutu możesz pojechać na dowolne pole (bez kieszonkowego za Początek). Zwykły rzut zużywa bilet.",
  },
};
/** Rodzaj pola specjalnego w okienku (pola bez paska grupy). */
const SPECIAL_KINDS: Record<string, string> = { utility: "Pole usługowe", tax: "Opłata", karty: "Karta Dziekanatu" };
const UTILITY_ICONS: Record<string, Icon> = { Ksero: Printer, Stołówka: ForkKnife };

/** Kwota: liczba w mono, „zł” mniejsze i tuż przy niej. */
const zl = (n: number | string) => (
  <span className="font-mono tabular-nums whitespace-nowrap">
    {n}
    <span className="ml-px text-[0.75em]">zł</span>
  </span>
);

/** Grupa: kwadracik w jej kolorze z ikoną i nazwa. */
const groupChip = (group: number) => {
  const GroupIcon = GROUP_ICONS[group];
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <span className="grid size-4 place-items-center rounded-sm text-bg" style={{ backgroundColor: GROUP_COLORS[group] }}>
        <GroupIcon size={11} weight="fill" aria-hidden />
      </span>
      {GROUP_NAMES[group]}
    </span>
  );
};

/** Status gracza w panelu: zaokrąglony znaczek z ikoną. */
const badge = (BadgeIcon: Icon, text: string, color: string) => (
  <span
    className="flex max-w-full items-center gap-0.5 rounded-full px-1 py-px text-[9px] leading-tight font-medium whitespace-nowrap text-fg"
    style={{ backgroundColor: `color-mix(in srgb, ${color} 22%, var(--color-surface))`, boxShadow: `inset 0 0 0 1px ${color}` }}
  >
    <BadgeIcon size={10} weight="fill" className="shrink-0" style={{ color }} aria-hidden />
    {text}
  </span>
);

const mix = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, var(--color-bg))`;
const price = (tile: number) => {
  const t = BOARD[tile];
  return t.kind === "property" || t.kind === "utility" ? t.price : t.kind === "tax" ? t.amount : 0;
};
const levelName = (level: number) => (level === LANDMARK ? "landmark" : `poziom ${level}`);
const levelRent = (tile: number, level: number) => Math.round(LEVEL_RENT[level - 1] * price(tile));
/** „1 pole”, „3 pola”, „5 pól”. */
function fields(n: number) {
  if (n === 1) return "1 pole";
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return `${n} ${few ? "pola" : "pól"}`;
}

/** Pochylenie planszy (2.5D): kąt, perspektywa i pomniejszenie, żeby bliższa krawędź nie wychodziła poza ekran. */
const TILT = 10;
const PERSPECTIVE = "1000px";
const TILT_SCALE = 0.95;
const BOARD_WIDTH = "min(100cqw, calc(100cqh * 13 / 7))";
/** Płaska nakładka na środek planszy: mniej więcej obszar wewnątrz pochylonego pierścienia pól. */
const CENTER_WIDTH = `calc(${BOARD_WIDTH} * 0.72)`;
const CENTER_HEIGHT = `calc(${BOARD_WIDTH} * 0.27)`;
/** Grubość pola (krawędź od spodu, wyjątek 2.5D z DESIGN §6). */
const TILE_EDGE = "0 3px 0 var(--color-bg)";
/** Obrys wolnego pola: `fg-subtle` ma 3,9:1 na podstawie planszy (`surface`), więc granica pola jest czytelna. */
const TILE_RING = "inset 0 0 0 1px var(--color-fg-subtle)";
/** Tło rogów: o stopień jaśniejsze od zwykłego pola (`raised`), neutralne. */
const CORNER_BACKGROUND = "var(--color-line)";

/** Tempo animacji: krok pionka o jedno pole i czas turlania kostek. */
const STEP_MS = 220;
const ROLL_MS = 700;
const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Pozycje pionków do wyświetlenia: po rzucie pionek idzie pole po polu do pozycji z serwera.
 * Długie skoki (powrót po zerwanym połączeniu) i ograniczony ruch w systemie: bez animacji.
 */
/**
 * Scena gry o stałej wysokości STAGE_H (szerokość z proporcji ekranu, w granicach), skalowana do ekranu.
 * Dzięki temu tekst, kostki i panele rosną razem z planszą (monitor) i nie ucinają się na wąskim telefonie.
 * W pionie gra jest obrócona (.landscape), więc szerokość i wysokość ekranu się zamieniają.
 */
const STAGE_H = 390;
const STAGE_MIN_W = 800;
const STAGE_MAX_W = 1000;
function useStage() {
  const read = () => {
    const portrait = innerHeight > innerWidth;
    // Pasek stanu skraca `.landscape`, a jej rozmiar sprzed obrotu to już szerokość i wysokość sceny.
    const box = document.querySelector<HTMLElement>("main.landscape");
    const vw = box?.offsetWidth || (portrait ? innerHeight : innerWidth);
    const vh = box?.offsetHeight || (portrait ? innerWidth : innerHeight);
    const width = Math.min(STAGE_MAX_W, Math.max(STAGE_MIN_W, (vw * STAGE_H) / vh));
    return { width, scale: Math.min(vw / width, vh / STAGE_H) };
  };
  const [stage, setStage] = useState(read);
  useLayoutEffect(() => {
    const update = () => setStage(read());
    update();
    // Przy wejściu do gry telefon potrafi na jedną klatkę poszerzyć okno i wrócić bez `resize`; scena zmierzona wtedy wychodziła za ekran.
    const size = new ResizeObserver(update);
    size.observe(document.documentElement);
    addEventListener("resize", update);
    return () => {
      size.disconnect();
      removeEventListener("resize", update);
    };
  }, []);
  return stage;
}

/** Istniejący widok wystarcza do odróżnienia rzutu od podróży i efektu karty. */
function isRoll(before: KampusTourView, after: KampusTourView): boolean {
  if (before.phase !== "roll" || !before.turn || !after.dice) return false;
  const oldEvents = before.events.map((e) => JSON.stringify(e));
  const newEvents = after.events.map((e) => JSON.stringify(e));
  let overlap = Math.min(oldEvents.length, newEvents.length);
  while (overlap && oldEvents.slice(-overlap).join("|") !== newEvents.slice(0, overlap).join("|")) overlap--;
  if (after.events.slice(overlap).some((e) => e.type === "travel")) return false;
  return JSON.stringify(before.positions) !== JSON.stringify(after.positions)
    || JSON.stringify(before.dice) !== JSON.stringify(after.dice)
    || before.stats.doubles[before.turn] !== after.stats.doubles[before.turn]
    || (before.kolokwium.includes(before.turn) && !after.kolokwium.includes(before.turn));
}

/** Jeden przerywalny pokaz: kostki, potem krok po kroku; nowa wiadomość zastępuje poprzedni pokaz. */
function useMoveAnimation(view: KampusTourView) {
  const [frame, setFrame] = useState({ view, shown: view.positions, rolling: false });
  if (frame.view !== view) {
    const rolling = !reducedMotion && isRoll(frame.view, view);
    // Nowy rzut zaczyna się w ostatniej pozycji serwera, nawet gdy poprzedni pokaz jeszcze trwał.
    setFrame({ view, shown: rolling ? frame.view.positions : view.positions, rolling });
  }
  useEffect(() => {
    if (frame.view !== view) return;
    if (frame.rolling) {
      const id = setTimeout(() => setFrame({ ...frame, rolling: false }), ROLL_MS);
      return () => clearTimeout(id);
    }
    const behind = view.players.filter((p) => frame.shown[p] !== view.positions[p]);
    if (!behind.length) return;
    const far = behind.some((p) => frame.shown[p] === undefined || (view.positions[p] - frame.shown[p] + BOARD.length) % BOARD.length > 12);
    if (reducedMotion || far) {
      setFrame({ view, shown: view.positions, rolling: false });
      return;
    }
    const id = setTimeout(() => {
      const shown = { ...frame.shown };
      for (const p of behind) shown[p] = (shown[p] + 1) % BOARD.length;
      setFrame({ view, shown, rolling: false });
    }, STEP_MS);
    return () => clearTimeout(id);
  }, [frame, view]);
  return {
    shown: frame.shown,
    rolling: frame.rolling,
    settled: !frame.rolling && view.players.every((p) => frame.shown[p] === view.positions[p]),
    finish: () => setFrame({ view, shown: view.positions, rolling: false }),
  };
}

/** Kostki: w trakcie turlania co chwilę losowe oczka i podskakiwanie, potem wynik z serwera. */
function Dice({ values, rolling }: { values: [number, number]; rolling: boolean }) {
  const [faces, setFaces] = useState(values);
  useEffect(() => {
    if (!rolling) return;
    const id = setInterval(() => setFaces([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]), 90);
    return () => clearInterval(id);
  }, [rolling]);
  const shown = rolling ? faces : values;
  return (
    <span role="img" className="flex gap-1" aria-label={rolling ? "Rzut kośćmi" : `Wyrzucono ${values[0]} i ${values[1]}`}>
      {shown.map((d, i) => {
        const Die = DICE[d - 1];
        return (
          <Die
            key={i}
            size={44}
            weight="fill"
            className={rolling ? "animate-[dice-tumble_0.3s_ease-in-out_infinite]" : ""}
            style={{ animationDelay: `${i * 80}ms` }}
            aria-hidden
          />
        );
      })}
    </span>
  );
}

/** Zmiany gotówki jako pływające kwoty (+8 zł, −8 zł) przy panelach graczy; znikają po animacji. */
function useFloats(ids: string[], cash: Record<string, number>) {
  const [floats, setFloats] = useState<{ key: number; player: string; amount: number }[]>([]);
  const prev = useRef(cash);
  const next = useRef(0);
  useEffect(() => {
    const before = prev.current;
    prev.current = cash;
    const added = ids.filter((p) => cash[p] !== before[p]).map((p) => ({ key: next.current++, player: p, amount: cash[p] - before[p] }));
    if (!added.length) return;
    setFloats((f) => [...f, ...added]);
    // Bez sprzątania w cleanupie: kolejna zmiana gotówki nie może zatrzymać usuwania poprzednich kwot.
    setTimeout(() => setFloats((f) => f.filter((x) => !added.includes(x))), 1700);
  }, [cash, ids]);
  return floats;
}

/** Gracz, który właśnie zebrał 2. pełną grupę (o krok od monopolu); dismiss chowa ostrzeżenie u tego gracza. */
function useMonopolyWarning(ids: string[], owners: Record<number, string>, monopoly: string | null) {
  const [player, setPlayer] = useState<string | null>(null);
  const key = JSON.stringify(owners);
  // null przy pierwszym renderze: po odświeżeniu strony stary stan nie wywołuje ostrzeżenia.
  const prev = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    const counts = Object.fromEntries(ids.map((p) => [p, GROUPS.filter((g) => g.every((i) => owners[i] === p)).length]));
    const before = prev.current;
    prev.current = counts;
    if (!before || monopoly) return;
    const warned = ids.find((p) => counts[p] === 2 && before[p] < 2);
    if (warned) setPlayer(warned);
  }, [key]);
  return { player, dismiss: () => setPlayer(null) };
}

/** Pole planszy 12×6 → [kolumna, wiersz], od lewego górnego rogu zgodnie z ruchem wskazówek zegara. */
function cell(i: number): [number, number] {
  if (i <= 11) return [i, 0];
  if (i <= 15) return [11, i - 11];
  if (i <= 27) return [27 - i, 5];
  return [0, 32 - i];
}

/** Pola, które były moje, a teraz ma je inny gracz (wykupienie); sprzedaż bankowi zostawia pole bez właściciela. */
export function boughtOut(before: Record<number, string>, after: Record<number, string>, me: string): number[] {
  return Object.keys(before)
    .map(Number)
    .filter((t) => before[t] === me && after[t] !== undefined && after[t] !== me);
}

export function KampusTour({ view, me, players, dropped, seated, canMove, result, onMove, onMoment, timer, actions, voting = false, hero, reason, evening, pop = false }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const stage = useStage();
  const { shown, rolling, settled, finish: finishAnimation } = useMoveAnimation(view);
  // Szczegóły starego pola nie mogą zostać nad decyzją z nowej wiadomości.
  useEffect(() => setSelected(null), [view]);
  // Podczas animacji widać zdarzenia sprzed rzutu; nowe pojawiają się po dojściu pionka.
  const settledEvents = useRef(view.events);
  if (settled) settledEvents.current = view.events;
  // Komplet ogłaszamy razem z resztą zdarzeń: po dojściu pionka, żeby nie uprzedzać rzutu.
  const [momentStore] = useState(createMomentStore);
  const momentEvents = useRef(settledEvents.current);
  useEffect(() => {
    const prev = momentEvents.current;
    momentEvents.current = settledEvents.current;
    const moment = momentFrom("kampus-tour", { events: prev }, { events: settledEvents.current }, me, (id) => players.find((p) => p.id === id)?.nick ?? "Gracz");
    if (!moment) return;
    momentStore.show(moment);
    onMoment?.();
  }, [settledEvents.current]);
  // Gotówka i pola tak samo: zmieniają się dopiero po dojściu pionka.
  const settledCash = useRef(view.cash);
  const settledOwners = useRef(view.owners);
  const settledLevels = useRef(view.levels);
  if (settled) {
    settledCash.current = view.cash;
    settledOwners.current = view.owners;
    settledLevels.current = view.levels;
  }
  // Plansza i panele pokazują właścicieli i zabudowę z tej samej chwili co gotówkę: po dojściu pionka.
  const owners = settledOwners.current;
  const levels = settledLevels.current;
  const cash = settledCash.current;
  // Wykupienie mojego pola to szkoda od rywala: wibruje raz, po dojściu pionka, licząc od chwili wejścia do gry.
  const ownersBefore = useRef(owners);
  const losses = useRef(0);
  if (owners !== ownersBefore.current) {
    if (boughtOut(ownersBefore.current, owners, me).length) losses.current++;
    ownersBefore.current = owners;
  }
  useHarm(losses.current ? String(losses.current) : null);
  const floats = useFloats(view.players, cash);
  const warning = useMonopolyWarning(view.players, owners, view.monopoly);
  const recent = settledEvents.current.slice(-1);
  // Świeżo zebrany komplet: jego pola chwilę pulsują w kolorze gracza.
  const lastEvent = settledEvents.current.at(-1);
  const fresh = lastEvent?.type === "set" ? setOf(lastEvent.tile!) : [];
  const complete = (i: number) => {
    const owner = owners[i];
    return !!owner && setOf(i).every((t) => owners[t] === owner);
  };
  const player = (id: string) => players.find((p) => p.id === id);
  const color = (id: string) => player(id)?.color ?? "var(--color-fg-muted)";
  // Akcje gracza w jego kolorze, nie w czerwieni akcentu.
  const mine = { backgroundColor: color(me), color: "var(--color-bg)" };
  const nick = (id: string) => player(id)?.nick ?? "Gracz";
  const seat = (id: string) => view.players.indexOf(id);
  const over = result !== null;
  // Podsumowanie otwiera się samo po każdej partii; „Plansza” je chowa.
  const [summaryHidden, setSummaryHidden] = useState(false);
  useEffect(() => {
    if (!over) setSummaryHidden(false);
  }, [over]);
  const ranking = result?.ranking ?? [];
  const selling = canMove && view.phase === "sell";
  /** Wybór pola na Juwenalia albo cel jazdy MPK: przycisk w okienku pola. */
  const festive = canMove && settled && view.phase === "juwenalia";
  const traveling = canMove && settled && view.phase === "roll" && view.mpk.includes(me);
  const nextFactor = view.festivals + 2;
  /** Czy pole można teraz wybrać; null, gdy nic się nie wybiera (wtedy nic nie przygasa). */
  const pickable = (i: number): boolean | null =>
    selling || festive ? owners[i] === me : traveling ? i !== view.positions[me] : null;

  const status = over
    ? result.winner === me
      ? `Wygrywasz${view.monopoly ? " przez monopol" : ""}!`
      : result.winner
        ? `Wygrywa ${nick(result.winner)}${view.monopoly ? " (monopol)" : ""}`
        : result.ranking?.length === 1
          ? "Koniec"
          : "Remis"
    : canMove
      ? "Twój ruch"
      : `Ruch: ${nick(view.turn!)}`;

  const describe = (e: KampusEvent) => {
    const who = nick(e.player);
    switch (e.type) {
      case "allowance":
        return `${who} dostaje ${e.amount} zł kieszonkowego`;
      case "buy":
        return `${who} kupuje ${BOARD[e.tile!].name} za ${e.amount} zł`;
      case "rent":
        return `${who} płaci ${e.amount} zł za ${BOARD[e.tile!].name} → ${nick(e.to!)}`;
      case "tax":
        return `${who} płaci ${e.amount} zł za akademik`;
      case "set":
        return `${who} ma komplet: ${setOf(e.tile!).map((t) => SHORT[t] ?? BOARD[t].name).join(" + ")}! ${
          BOARD[e.tile!].kind === "utility" ? `Czynsz: oczka × ${UTILITY_RATES[1]} zł` : "Czynsz ×2, można stawiać landmark"
        }`;
      case "build":
        return `${who} buduje ${BOARD[e.tile!].name}: ${levelName(e.level!)} za ${e.amount} zł`;
      case "card":
        return `${who} ciągnie kartę: ${CARDS[e.card!].title}`;
      case "kolokwium":
        return `${who} trafia na Kolokwium`;
      case "pass":
        return e.card === undefined ? `${who} zdaje Kolokwium dubletem` : `${who} zdaje dzięki Zaliczeniu`;
      case "fail":
        return `${who} oblewa i czeka turę`;
      case "skip":
        return `${who} pomija ${BOARD[e.tile!].name}`;
      case "sell":
        return `${who} sprzedaje ${BOARD[e.tile!].name} za ${e.amount} zł`;
      case "bankrupt":
        return `${who} bankrutuje`;
      case "juwenalia":
        return `${who} ogłasza Juwenalia: ${BOARD[e.tile!].name}, czynsz ×${e.amount}`;
      case "mpk":
        return `${who} ma Bilet MPK na następną turę`;
      case "travel":
        return `${who} jedzie MPK: ${BOARD[e.tile!].name}`;
      case "buyout":
        return `${who} wykupuje ${BOARD[e.tile!].name} od ${nick(e.to!)} za ${e.amount} zł`;
      case "monopoly":
        return `${who} ma 3 pełne grupy: monopol!`;
    }
  };

  const here = view.turn ? view.positions[view.turn] : 0;
  /** Pole, o którego kupnie właśnie się decyduje: unosi się i świeci kolorem gracza (reszta planszy zostaje czytelna). */
  const deciding = settled && !over && (view.phase === "buy" || view.phase === "build" || view.phase === "buyout") ? here : null;
  const level = (tile: number) => levels[tile] ?? 0;
  /** Sprzedaż bankowi: połowa ceny pola z budynkami. */
  const value = (tile: number) => price(tile) + buildCost(tile, 0, level(tile));
  const saleValue = (tile: number) => Math.floor(value(tile) / 2);
  /** Pola gracza w panelu: ten sam moment co gotówka (po dojściu pionka), żeby liczby do siebie pasowały. */
  const ownedBy = (id: string) => Object.keys(owners).map(Number).filter((i) => owners[i] === id);
  /** Majątek jak w rankingu po ostatniej rundzie: gotówka + ceny pól + koszt budynków. */
  const wealth = (id: string) =>
    cash[id] + ownedBy(id).reduce((sum, i) => sum + value(i), 0);
  /** Ile zapłaci ten, kto stanie na cudzym polu (z kompletem, budynkami i Juwenaliami); Ksero i Stołówka: mnożnik oczek. */
  const rentNow = (i: number): ReactNode => {
    const t = BOARD[i];
    const owner = owners[i];
    if (t.kind === "utility") {
      const count = BOARD.filter((b, j) => b.kind === "utility" && owners[j] === owner).length;
      return (
        <span className="inline-flex items-center gap-px font-mono tabular-nums">
          <DiceFive size={12} weight="fill" aria-label="oczka" />×{UTILITY_RATES[count - 1]}
        </span>
      );
    }
    if (t.kind !== "property") return zl(price(i));
    const rent = level(i) ? levelRent(i, level(i)) : baseRent(t.price) * (complete(i) ? 2 : 1);
    return zl(rent * (view.juwenalia?.tile === i ? view.juwenalia.factor : 1));
  };
  /** Poziomy, które gracz na turze może teraz zbudować na swoim polu. */
  const buildChoices = () => {
    const from = level(here);
    const options: number[] = [];
    for (let l = from + 1; l <= maxLevel(owners, here); l++) if (buildCost(here, from, l) <= view.cash[view.turn!]) options.push(l);
    return options;
  };

  /** Co daje kupno: czynsz i ile pól z grupy gracz już ma. */
  function buyInfo(i: number) {
    const t = BOARD[i];
    const owns = (match: (j: number) => boolean) => BOARD.filter((_, j) => match(j) && owners[j] === view.turn).length;
    if (t.kind === "utility") {
      const utilities = BOARD.map((b, j) => (b.kind === "utility" ? j : -1)).filter((j) => j >= 0);
      return `Czynsz: oczka × ${UTILITY_RATES[0]} zł · z obiema: oczka × ${UTILITY_RATES[1]} zł · masz ${owns((j) => utilities.includes(j))}/${utilities.length}`;
    }
    if (t.kind !== "property") return null;
    const group = BOARD.map((b, j) => (b.kind === "property" && b.group === t.group ? j : -1)).filter((j) => j >= 0);
    return (
      <>
        {groupChip(t.group)} · Czynsz: {baseRent(t.price)} zł · za całą grupę: {baseRent(t.price) * 2} zł · masz {owns((j) => group.includes(j))}/
        {group.length} pól z grupy
      </>
    );
  }

  /** Postać gracza; przed wyborem (i w starych partiach) zastępczo według miejsca przy stole. */
  const character = (p: string) => view.characters?.[p] ?? seat(p);
  /** Żeton gracza: kółko w jego kolorze z ciemną ikoną postaci i białą obwódką, widoczne na każdym polu. */
  const token = (p: string, size: number, first: boolean) => {
    const Pawn = CHARACTER_ICONS[character(p)];
    return (
      <span
        key={p}
        role="img"
        aria-label={nick(p)}
        className="grid shrink-0 place-items-center rounded-full border-2 border-fg text-bg kampus-pawn"
        style={{ width: size, height: size, marginLeft: first ? 0 : -size * 0.45, backgroundColor: color(p) }}
      >
        <Pawn size={size * 0.6} weight="fill" />
      </span>
    );
  };
  /** Pionki na polu: rząd zachodzących na siebie żetonów; przy 3-4 graczach mniejsze, żeby zmieścić się w polu. */
  const tokens = (tile: number, size: number) => {
    const here = view.players.filter((p) => shown[p] === tile && !view.bankrupt.includes(p));
    const s = here.length > 2 ? Math.round(size * 0.75) : size;
    return (
      <span className="flex shrink-0 items-center justify-center" style={{ height: size }}>
        {here.map((p, i) => token(p, s, i === 0))}
      </span>
    );
  };

  /** Zawartość pola na planszy, zależnie od rodzaju. */
  function tileFace(i: number) {
    const tile = BOARD[i];
    const sellable = selling && owners[i] === me;

    if (tile.kind in CORNERS) {
      const corner = CORNERS[tile.kind];
      // Pionki stoją obok ikony, więc przy tłoku ikona maleje.
      const pawns = view.players.filter((p) => shown[p] === i && !view.bankrupt.includes(p)).length;
      return (
        <>
          <span className="flex items-center gap-1">
            <corner.icon size={pawns >= 3 ? 22 : pawns ? 28 : 36} weight="fill" style={{ color: corner.color }} aria-hidden />
            {pawns > 0 && tokens(i, 26)}
          </span>
          <span className="px-1 text-center text-[11px] leading-none font-semibold text-fg">{tile.name}</span>
          <span className="mt-0.5 px-0.5 text-center text-[9px] leading-[1.15] font-medium text-fg">
            {tile.kind === "juwenalia" ? `×${nextFactor} czynsz` : corner.sub}
          </span>
        </>
      );
    }

    const label = tile.kind === "karty" ? "Dziekanat" : (SHORT[i] ?? tile.name);
    const side = cell(i)[0] === 0 || cell(i)[0] === 11;
    const priceTag = (
      <span className="text-xs leading-none font-semibold text-fg">
        {/* Wolne pole: cena kupna; czyjeś: czynsz za stanięcie. */}
        {tile.kind === "karty" ? "\u00a0" : sellable ? zl(`+${saleValue(i)}`) : owners[i] ? rentNow(i) : zl(price(i))}
      </span>
    );
    // Pola specjalne: duża ikona zamiast paska grupy.
    const SpecialIcon = tile.kind === "utility" ? UTILITY_ICONS[tile.name] : tile.kind === "karty" ? Cards : tile.kind === "tax" ? Bed : null;
    const GroupIcon = tile.kind === "property" ? GROUP_ICONS[tile.group] : null;
    return (
      <>
        {tile.kind === "property" ? (
          <span
            className="flex h-[26%] w-full shrink-0 items-center justify-between rounded-t-sm px-1 text-bg"
            style={{ backgroundColor: GROUP_COLORS[tile.group] }}
          >
            {GroupIcon && <GroupIcon size={11} weight="fill" aria-label={GROUP_NAMES[tile.group]} />}
            {/* Zabudowa: kwadraciki za poziomy 1-3, budynek za landmark. */}
            {level(i) === LANDMARK ? (
              <Buildings size={11} weight="fill" aria-label="Landmark" />
            ) : (
              level(i) > 0 && (
                <span role="img" className="flex gap-[2px]" aria-label={`Poziom ${level(i)}`}>
                  {Array.from({ length: level(i) }, (_, k) => (
                    <span key={k} className="size-[5px] rounded-xs bg-bg" />
                  ))}
                </span>
              )
            )}
          </span>
        ) : (
          SpecialIcon && <SpecialIcon size={side ? 14 : 20} weight="fill" className="mt-1 shrink-0" style={{ color: SPECIAL_COLOR }} aria-hidden />
        )}
        {/* Długie nazwy (Kręgielnia, Przekąski) mniejsze, żeby nie dotykały krawędzi wąskiego pola. */}
        <span
          className={`flex min-h-0 flex-1 items-center justify-center px-1 text-center leading-[1.1] font-medium text-fg ${label.length > 8 ? "text-[9px]" : "text-[10px]"}`}
        >
          {label}
        </span>
        <span className="mb-1.5 flex">{priceTag}</span>
        {/* Pionki stoją na środku pola, nad nazwą (pełna nazwa jest w okienku po stuknięciu); duże, żeby je było widać. */}
        {view.players.some((p) => shown[p] === i && !view.bankrupt.includes(p)) && (
          <span className="pointer-events-none absolute inset-0 z-10 grid place-items-center">{tokens(i, side ? 28 : 32)}</span>
        )}
      </>
    );
  }

  /** Szczegóły pola w okienku: pełna nazwa, zasady, czynsze i właściciel. */
  function tileInfo(i: number) {
    const tile = BOARD[i];
    const owner = owners[i];
    const rows: [string, string][] = [];
    let text: string | null = null;
    let accent = SPECIAL_COLOR;

    if (tile.kind === "property") {
      accent = GROUP_COLORS[tile.group];
      rows.push(
        ["Cena", `${tile.price} zł`],
        ["Czynsz", `${baseRent(tile.price)} zł (komplet ${baseRent(tile.price) * 2} zł)`],
        ...LEVEL_RENT.map((_, k): [string, string] => [
          k + 1 === LANDMARK ? "Landmark" : `Poziom ${k + 1}`,
          `${levelRent(i, k + 1)} zł (budowa ${buildCost(i, k, k + 1)} zł)`,
        ]),
        ["Zabudowa", level(i) ? levelName(level(i)) : "brak"],
      );
      if (view.juwenalia?.tile === i) rows.push(["Juwenalia", `czynsz ×${view.juwenalia.factor}`]);
      text = "Budujesz po staniu na swoim polu. Bez kompletu grupy do poziomu 2.";
    } else if (tile.kind === "utility") {
      text = "Pole usługowe: można je kupić, ale nie można na nim budować. Czynsz zależy od rzutu, a z oboma (Ksero i Stołówka) jest wyższy.";
      rows.push(
        ["Cena", `${tile.price} zł`],
        ["Czynsz", `oczka × ${UTILITY_RATES[0]} zł`],
        ["Ksero i Stołówka", `oczka × ${UTILITY_RATES[1]} zł`],
      );
    } else if (tile.kind === "tax") {
      text = `Opłata: tego pola nie można kupić. Kto na nim stanie, płaci ${tile.amount} zł do banku.`;
    } else if (tile.kind === "karty") {
      text = `Ciągniesz kartę z talii Dziekanatu: stypendia, opłaty, wycieczki po Rzeszowie i Kolokwium. W talii: ${view.deckSize} kart.`;
    } else {
      accent = CORNERS[tile.kind].color;
      text = CORNERS[tile.kind].info;
    }
    const sellable = selling && owner === me;

    return (
      <div
        role="dialog"
        aria-label={`Szczegóły: ${tile.name}`}
        className="absolute inset-x-0 top-1/2 z-10 flex max-h-[calc(100cqh-1rem)] -translate-y-1/2 flex-col gap-2 overflow-auto rounded-tile bg-surface p-3"
        style={{ borderTop: `6px solid ${accent}` }}
      >
        <div className="sticky -top-3 z-10 flex items-start justify-between gap-2 bg-surface py-1">
          <div>
            <h2 className="font-semibold">{tile.name}</h2>
            {tile.kind === "property" && <p className="text-xs text-fg-muted">{groupChip(tile.group)}</p>}
            {SPECIAL_KINDS[tile.kind] && <p className="text-xs text-fg-muted">{SPECIAL_KINDS[tile.kind]}</p>}
          </div>
          <button type="button" className="btn btn-ghost shrink-0 px-2 text-fg-muted" aria-label="Zamknij" onClick={() => setSelected(null)}>
            <X size={18} weight="bold" aria-hidden />
          </button>
        </div>
        {text && <p className="text-sm">{text}</p>}
        {rows.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-fg-muted">{k}</dt>
                <dd className="font-mono tabular-nums">{v}</dd>
              </div>
            ))}
            <dt className="text-fg-muted">Właściciel</dt>
            <dd>{owner ? `${nick(owner)}${owner === me ? " (ty)" : ""}` : "wolne"}</dd>
          </dl>
        )}
        {canMove && settled && view.phase === "build" && i === here && (
          <div className="grid grid-cols-2 gap-2">
            {buildChoices().map((l) => (
              <button key={l} type="button" className="btn flex-col gap-0 px-2 text-sm" style={mine} onClick={() => { onMove({ type: "build", level: l }); setSelected(null); }}>
                {l === LANDMARK ? "Landmark" : `Poziom ${l}`}
                <span className="text-xs">{buildCost(here, level(here), l)} zł · czynsz {levelRent(here, l)}</span>
              </button>
            ))}
          </div>
        )}
        {sellable && (
          <button
            type="button"
            style={mine} className="btn self-start"
            onClick={() => {
              onMove({ type: "sell", tile: i });
              setSelected(null);
            }}
          >
            Sprzedaj za {saleValue(i)} zł
          </button>
        )}
        {festive && owner === me && (
          <button
            type="button"
            style={mine} className="btn self-start"
            onClick={() => {
              onMove({ type: "juwenalia", tile: i });
              setSelected(null);
            }}
          >
            Juwenalia tutaj (×{nextFactor})
          </button>
        )}
        {traveling && i !== view.positions[me] && (
          <button
            type="button"
            style={mine} className="btn self-start"
            onClick={() => {
              onMove({ type: "travel", tile: i });
              setSelected(null);
            }}
          >
            Jedź tutaj MPK
          </button>
        )}
      </div>
    );
  }

  return (
    <main className="landscape grid place-items-center overflow-hidden">
      <Moment store={momentStore} color={(id) => players.find((p) => p.id === id)?.color} />
      <div
        className="relative flex items-center justify-center p-2 px-21 [&_.btn]:min-h-[var(--kampus-touch)] [&_.btn]:min-w-[var(--kampus-touch)]"
        style={{ width: stage.width, height: STAGE_H, zoom: stage.scale, "--kampus-touch": `${Math.ceil(48 / stage.scale) + 1}px` } as CSSProperties}
      >
        {view.players.map((id, i) => {
          const Pawn = CHARACTER_ICONS[character(id)];
          const active = !over && view.turn === id;
          const out = view.bankrupt.includes(id);
          return (
            <div
              key={id}
              className={`absolute flex w-20 flex-col items-center gap-0.5 rounded-chip border-2 bg-surface p-1.5 text-center text-xs ${SEAT_CORNERS[i]} ${
                active ? "" : "border-transparent"
              } ${out ? "opacity-40" : ""}`}
              // Wszystkie panele mają ten sam kształt; gracz na turze tylko obwódkę i poświatę w swoim kolorze.
              style={active ? { borderColor: color(id), boxShadow: `0 0 14px ${mix(color(id), 55)}` } : undefined}
            >
              <Pawn size={26} weight="fill" className="shrink-0" style={{ color: color(id) }} aria-hidden />
              <span className={`line-clamp-2 w-full leading-tight break-words ${out ? "line-through" : ""}`}>
                {nick(id)}
                {id === me && " (ty)"}
              </span>
              <span className="text-sm">{out ? "bankrut" : zl(cash[id])}</span>
              {!out && (
                <span className="text-fg-muted" title="Majątek: gotówka + ceny pól + koszt budynków">
                  majątek <span className="text-fg">{zl(wealth(id))}</span>
                </span>
              )}
              {!out && <span className="text-fg-muted">{fields(ownedBy(id).length)}</span>}
              {view.kolokwium.includes(id) && badge(Exam, "Kolokwium", CORNERS.kolokwium.color)}
              {(view.passes[id] ?? 0) > 0 && badge(Cards, view.passes[id] > 1 ? `Zaliczenie ×${view.passes[id]}` : "Zaliczenie", SPECIAL_COLOR)}
              {view.mpk.includes(id) && badge(Bus, "Bilet MPK", CORNERS.mpk.color)}
              {ranking.includes(id) && <span className="font-mono tabular-nums">{ranking.indexOf(id) + 1}. miejsce</span>}
              {floats
                .filter((f) => f.player === id)
                .map((f) => (
                  <span
                    key={f.key}
                    className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 animate-[float-up_1.6s_ease-out_forwards] font-mono tabular-nums text-base font-semibold whitespace-nowrap kampus-halo"
                    style={{ color: f.amount > 0 ? "var(--color-success)" : "var(--color-warning-text)" }}
                    aria-hidden
                  >
                    {zl(`${f.amount > 0 ? "+" : "−"}${Math.abs(f.amount)}`)}
                  </span>
                ))}
            </div>
          );
        })}

        {/* Plansza 13:7 (rogi 1,5 raza większe) możliwie duża w dostępnym miejscu (jednostki kontenera), lekko pochylona. */}
        <div className="relative grid h-full w-full place-items-center" style={{ containerType: "size", perspective: PERSPECTIVE }}>
          <div
            className="kampus-table grid gap-[3px] rounded-card p-[3px]"
            style={{
              width: BOARD_WIDTH,
              aspectRatio: "13 / 7",
              gridTemplateColumns: "1.5fr repeat(10, 1fr) 1.5fr",
              gridTemplateRows: "1.5fr repeat(4, 1fr) 1.5fr",
              transform: `rotateX(${TILT}deg) scale(${TILT_SCALE})`,
            }}
          >
            {BOARD.map((tile, i) => {
              const [x, y] = cell(i);
              const owner = owners[i];
              const sellable = (selling || festive) && owner === me;
              const background =
                tile.kind in CORNERS
                  ? CORNER_BACKGROUND
                  : tile.kind === "property"
                    ? undefined
                    : SPECIAL_BACKGROUND;
              // Właściciel: dolny pasek i cienka obwódka w jego kolorze (przy komplecie grubszy pasek).
              const ownerEdge = owner ? `inset 0 ${complete(i) ? -7 : -5}px 0 ${color(owner)}, inset 0 0 0 3px ${color(owner)}` : null;
              const edges = [TILE_EDGE, ownerEdge ?? TILE_RING, deciding === i && `0 0 16px ${color(view.turn!)}`].filter(Boolean).join(", ");
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={tile.name}
                  aria-pressed={selected === i}
                  className={`relative flex min-h-0 min-w-0 flex-col items-center justify-center rounded-sm bg-raised transition-[opacity,translate] duration-180 ${
                    sellable ? "z-10 outline-2" : deciding === i ? "z-10 -translate-y-0.5 outline-2" : selected === i ? "outline-2 outline-fg" : ""
                  } ${pickable(i) === false ? "opacity-40" : ""} ${fresh.includes(i) ? "animate-[set-glow_0.9s_ease-in-out_4]" : ""}`}
                  style={{
                    gridColumn: x + 1,
                    gridRow: y + 1,
                    backgroundColor: background,
                    ["--glow" as string]: owner ? color(owner) : undefined,
                    // Grubość pola (krawędź od spodu); poświata tylko dla pola, na którym dzieje się akcja.
                    // Pole decyzji świeci kolorem gracza, który decyduje (czerwień to akcent i dług).
                    outlineColor: sellable ? color(me) : deciding === i ? color(view.turn!) : undefined,
                    boxShadow: edges,
                  }}
                  onClick={() => setSelected(selected === i ? null : i)}
                >
                  {tileFace(i)}
                  {view.juwenalia?.tile === i && (
                    <span
                      role="img"
                      className="absolute top-0 left-0 flex items-center rounded-br-sm bg-bg/80 px-0.5 font-mono tabular-nums text-[10px] leading-none font-semibold"
                      style={{ color: CORNERS.juwenalia.color }}
                      aria-label={`Juwenalia: czynsz ×${view.juwenalia.factor}`}
                    >
                      <Confetti size={11} weight="fill" aria-hidden />
                    </span>
                  )}
                  {/* Właściciel (pasek i obwódka są w boxShadow); przy komplecie gwiazdka w jego kolorze. */}
                  {owner &&
                    (complete(i) ? (
                      <Star
                        size={16}
                        weight="fill"
                        className="kampus-halo absolute -top-1.5 -right-1.5"
                        style={{ color: color(owner) }}
                        aria-label={`Komplet: ${nick(owner)}`}
                      />
                    ) : (
                      // Drugi znak oprócz koloru paska: mała ikona postaci właściciela (z nickiem w etykiecie).
                      <span className="absolute -top-1 -right-1">{token(owner, 14, true)}</span>
                    ))}
                </button>
              );
            })}

            {/* Środek planszy pusty: treść leży w płaskiej nakładce poniżej, żeby tekst i przyciski nie były pochylone. */}
            <div style={{ gridColumn: "2 / 12", gridRow: "2 / 6" }} />
          </div>

          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="pointer-events-auto relative" style={{ width: CENTER_WIDTH, height: CENTER_HEIGHT }}>
              <div className="flex h-full min-h-0 flex-col items-center gap-1 p-1">
                <div className="flex w-full shrink-0 items-center gap-2">
                  <span className="label shrink-0">
                    Runda {view.round}/{ROUNDS}
                  </span>
                  {timer && <div className="flex-1">{timer}</div>}
                </div>
                {/* Kto jest na turze: duży nagłówek w jego kolorze. Koniec: kolor zwycięzcy, podbicie tylko u niego (jak w Game.tsx). */}
                <h1
                  className={`flex w-full shrink-0 items-center justify-center gap-2 text-base leading-tight font-semibold ${over && result?.winner === me ? "animate-[title-pop_0.5s_cubic-bezier(0.2,0.8,0.4,1)]" : ""}`}
                  style={over ? (result?.winner ? { color: color(result.winner) } : undefined) : { color: color(view.turn!) }}
                >
                  {!over && token(view.turn!, 20, true)}
                  <span className="min-w-0 truncate" title={status}>{status}</span>
                  {!seated && <span className="text-xs font-normal text-fg-muted">Oglądasz</span>}
                </h1>
                {dropped && (
                  <p role="status" className="flex items-center gap-2 rounded-chip bg-raised px-3 py-1.5 text-sm">
                    <WifiSlash size={16} className="text-accent" aria-hidden />
                    Łączenie ponownie…
                  </p>
                )}

                <div className={`shrink-0 items-center gap-2 ${selected !== null ? "hidden" : "flex"}`}>
                  {/* Przy budowie kostki ustępują miejsca przyciskom poziomów. */}
                  {view.dice && !over && !(settled && canMove && view.phase === "build") && <Dice values={view.dice} rolling={rolling} />}
                  {settled && canMove && view.phase === "roll" && (
                    <button type="button" style={mine} className="btn" onClick={() => onMove({ type: "roll" })}>
                      {!view.kolokwium.includes(me)
                        ? "Rzuć kośćmi"
                        : (view.passes[me] ?? 0) > 0
                          ? "Rzuć (użyjesz Zaliczenia)"
                          : "Rzuć (potrzebny dublet)"}
                    </button>
                  )}
                  {settled && canMove && view.phase === "buy" && (
                    <>
                      <button type="button" style={mine} className="btn" onClick={() => onMove({ type: "buy" })}>
                        Kup {SHORT[here] ?? BOARD[here].name} za {price(here)} zł
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={() => onMove({ type: "skip" })}>
                        Pomiń
                      </button>
                    </>
                  )}
                  {settled && canMove && view.phase === "build" && (
                    <>
                      <button type="button" style={mine} className="btn px-3" onClick={() => setSelected(here)}>
                        Rozbuduj pole
                      </button>
                      <button type="button" className="btn btn-ghost min-h-11 px-4" onClick={() => onMove({ type: "skip" })}>
                        Pomiń
                      </button>
                    </>
                  )}
                  {settled && canMove && view.phase === "buyout" && (
                    <>
                      <button type="button" style={mine} className="btn" onClick={() => onMove({ type: "buyout" })}>
                        Wykup {SHORT[here] ?? BOARD[here].name} za {2 * value(here)} zł
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={() => onMove({ type: "skip" })}>
                        Pomiń
                      </button>
                    </>
                  )}
                  {settled && !over && !canMove && view.phase === "buy" && <p className="text-sm text-fg-muted">Decyzja o zakupie</p>}
                  {settled && !over && !canMove && view.phase === "buyout" && <p className="text-sm text-fg-muted">Decyzja o wykupie</p>}
                  {settled && !over && view.phase === "juwenalia" && (
                    <p className="text-center text-sm">
                      {canMove
                        ? `Juwenalia! Dotknij swoje pole: czynsz ×${nextFactor}`
                        : `${nick(view.turn!)} wybiera pole na Juwenalia (×${nextFactor})`}
                    </p>
                  )}
                  {settled && !over && !canMove && view.phase === "build" && <p className="text-sm text-fg-muted">Decyzja o budowie</p>}
                </div>
                <div className="min-h-0 w-full flex-1 overflow-y-auto">
                  {settled && canMove && view.phase === "buy" && <p className="text-center text-sm font-medium">{buyInfo(here)}</p>}
                  {settled && canMove && view.phase === "buyout" && (
                    <p className="text-center text-sm font-medium">
                      2× wartość pola · pieniądze dostaje {nick(owners[here])}
                    </p>
                  )}
                  {traveling && <p className="text-center text-sm font-medium">MPK: dotknij pole i jedź albo rzuć kośćmi</p>}
                  {settled && canMove && view.phase === "build" && (
                    // Jedna linia: uwaga o komplecie jest przy wyborze poziomu (T02).
                    <p className="truncate text-center text-sm font-medium">
                      Budujesz: {BOARD[here].name}
                    </p>
                  )}

                  {!over && view.phase === "sell" && view.debt && (
                    <p className="text-center text-sm">
                      {selling
                        ? `Brakuje ${view.debt.amount - view.cash[me]} zł. Dotknij swoje pole i sprzedaj je za pół ceny.`
                        : `${nick(view.turn!)} sprzedaje pola, żeby spłacić ${view.debt.amount} zł`}
                    </p>
                  )}
                </div>
                {/* Ostatnie zdarzenie pozostaje widoczne poza przewijanym opisem. */}
                {recent.length > 0 && (
                  <ul className="flex w-full shrink-0 flex-col items-center text-xs" aria-label="Ostatnie zdarzenia">
                    {recent.map((e, i) => (
                      <li
                        key={i}
                        className={`flex items-center gap-1.5 ${e.type === "set" ? "font-semibold" : ""}`}
                        style={{ color: e.type === "set" ? color(e.player) : undefined }}
                      >
                        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color(e.player) }} aria-hidden />
                        {describe(e)}
                      </li>
                    ))}
                  </ul>
                )}
                {over && (summaryHidden || !view.stats) && selected === null && (
                  <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-2">
                    {actions}
                    {over && summaryHidden && view.stats && (
                      <button type="button" className="btn btn-ghost px-3 text-sm" onClick={() => setSummaryHidden(false)}>
                        Podsumowanie
                      </button>
                    )}
                  </div>
                )}
              </div>

              {selected !== null && tileInfo(selected)}
            </div>
          </div>
        </div>

        {!settled && (
          <button
            type="button"
            className="absolute inset-0 z-40 cursor-pointer"
            aria-label="Pomiń animację"
            onClick={(e) => { e.stopPropagation(); finishAnimation(); }}
          />
        )}

        {/* Wybór postaci na starcie: wszyscy naraz, zajęte postaci w kolorze i z nickiem właściciela. */}
        {!over && view.phase === "pick" && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-bg/75">
            <div
              role="dialog"
              aria-label="Wybór postaci"
              className="flex w-[30rem] animate-[card-in_0.35s_ease-out] flex-col gap-3 rounded-sheet bg-surface p-4"
            >
              <h2 className="text-center text-lg font-semibold">{canMove ? "Wybierz postać" : "Czekamy na wybór postaci"}</h2>
              <div className="grid grid-cols-6 gap-2">
                {CHARACTERS.map((name, k) => {
                  const owner = view.players.find((p) => view.characters[p] === k);
                  const Pawn = CHARACTER_ICONS[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!canMove || !!owner}
                      aria-label={owner ? `${name}: ${nick(owner)}` : name}
                      className="flex flex-col items-center gap-1 rounded-chip p-1 text-center text-[11px] leading-tight enabled:hover:bg-line disabled:cursor-default"
                      onClick={() => onMove({ type: "pick", character: k })}
                    >
                      <span
                        className="grid size-14 place-items-center rounded-full border-2"
                        style={
                          owner
                            ? { backgroundColor: color(owner), borderColor: "var(--color-fg)", color: "var(--color-bg)" }
                            : { borderColor: "var(--color-line-2)", color: canMove ? color(me) : "var(--color-fg-muted)" }
                        }
                      >
                        <Pawn size={30} weight="fill" aria-hidden />
                      </span>
                      <span className={owner ? "font-semibold" : "text-fg-muted"}>{owner ? nick(owner) : name}</span>
                    </button>
                  );
                })}
              </div>
              {!canMove && (
                <p className="text-center text-sm text-fg-muted">
                  Wybierają: {view.players.filter((p) => view.characters[p] === undefined).map(nick).join(", ")}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Karta Dziekanatu: plansza się rozmywa, karta na środku, efekt dopiero po kliknięciu. */}
        {settled && !over && view.phase === "card" && view.card !== null && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-bg/75">
            <div
              role="dialog"
              aria-label="Karta Dziekanatu"
              className="flex w-72 animate-[card-in_0.35s_ease-out] flex-col overflow-hidden rounded-sheet bg-surface"
            >
              <div className="flex items-center gap-2 px-4 py-2.5 text-bg" style={{ backgroundColor: SPECIAL_COLOR }}>
                <Cards size={22} weight="fill" aria-hidden />
                <span className="label text-bg">Karta Dziekanatu · {nick(view.turn!)}</span>
              </div>
              <div className="flex flex-col gap-2 p-4 text-center">
                <h2 className="text-lg font-semibold">{CARDS[view.card].title}</h2>
                <p className="text-sm text-fg-muted">{CARDS[view.card].text}</p>
                {canMove ? (
                  <button type="button" style={mine} className="btn mt-2" autoFocus onClick={() => onMove({ type: "card" })}>
                    Dalej
                  </button>
                ) : (
                  <p className="mt-2 text-sm text-fg-muted">{nick(view.turn!)} czyta kartę…</p>
                )}
              </div>
            </div>
          </div>
        )}

        {over && settled && !summaryHidden && view.stats && (
          <KampusSummary
            title={seated ? status : `${status} · Oglądasz`}
            winner={result?.winner}
            stats={view.stats}
            players={ranking.length ? ranking : view.players}
            nick={nick}
            color={color}
            finalWealth={wealth}
            actions={actions}
            voting={voting}
            hero={hero}
            reason={reason}
            evening={evening}
            pop={pop}
            onClose={() => setSummaryHidden(true)}
          />
        )}

        {/* Ostrzeżenie: ktoś ma 2 pełne grupy, trzecia to monopol i koniec gry. */}
        {warning.player && !over && (
          <div className="absolute inset-0 z-30 grid place-items-center bg-bg/75">
            <div
              role="alertdialog"
              aria-label="Groźba monopolu"
              className="flex w-80 animate-[card-in_0.35s_ease-out] flex-col overflow-hidden rounded-sheet bg-surface"
            >
              <div className="flex items-center gap-2 px-4 py-2.5 text-bg" style={{ backgroundColor: color(warning.player) }}>
                <Warning size={22} weight="fill" aria-hidden />
                <span className="label text-bg">Groźba monopolu</span>
              </div>
              <div className="flex flex-col gap-2 p-4 text-center">
                <h2 className="text-lg font-semibold">
                  {warning.player === me ? "Masz 2 pełne grupy!" : `${nick(warning.player)} ma 2 pełne grupy!`}
                </h2>
                <p className="text-sm text-fg-muted">
                  {warning.player === me ? "Jeszcze jedna i wygrywasz przez monopol." : "Jeszcze jedna i wygrywa przez monopol. Nie oddawaj pól z grup, które zaczął zbierać."}
                </p>
                {/* Grupy, które zaczął zbierać: ile pól już ma. */}
                <ul className="flex flex-wrap justify-center gap-1.5 text-xs">
                  {GROUPS.map((g, k) => ({ k, mine: g.filter((i) => owners[i] === warning.player).length, total: g.length }))
                    .filter(({ mine, total }) => mine > 0 && mine < total)
                    .map(({ k, mine, total }) => (
                      <li key={k} className="rounded-full border px-1.5 py-0.5" style={{ borderColor: GROUP_COLORS[k] }}>
                        {groupChip(k)} {mine}/{total}
                      </li>
                    ))}
                </ul>
                <button type="button" style={mine} className="btn mt-2" autoFocus onClick={warning.dismiss}>
                  Dalej
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
