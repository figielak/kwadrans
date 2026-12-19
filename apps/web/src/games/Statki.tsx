import { ArrowCounterClockwise, ArrowsClockwise, Check, Crosshair, Drop, Fire, Shuffle, Skull, X } from "@phosphor-icons/react";
import {
  isValidFleet,
  type LobbyPlayer,
  randomFleet,
  type Ship,
  shipAround,
  shipCells,
  type Shot,
  STATKI_MODES,
  type StatkiRules as Rules,
  type StatkiView,
} from "@kwadrans/games";
import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { StickyBar, useFresh } from "../screens/ui.tsx";
import { useHarm, VIBRATE } from "../vibrate.ts";

type Move = { type: "place"; ships: Ship[] } | { type: "ready" } | { type: "unready" } | { type: "shoot"; x: number; y: number };
type Board = StatkiView["boards"][string];

interface Props {
  view: StatkiView;
  me: string;
  players: LobbyPlayer[];
  canMove: boolean;
  onMove: (move: Move) => void;
}

const LETTERS = "ABCDEFGHIJKL";
/** Indeks pola na planszy danego rozmiaru zamieniony na współrzędne. */
const cellAt = (size: number) => (i: number) => ({ x: i % size, y: Math.floor(i / size) });
const name = (s: { x: number; y: number }) => `${LETTERS[s.x]}${s.y + 1}`;
const shipAt = (ships: Ship[], x: number, y: number) =>
  ships.findIndex((s) => shipCells(s).some((c) => c.x === x && c.y === y));
const shotAt = (shots: Shot[], x: number, y: number) => shots.find((s) => s.x === x && s.y === y);
const isSunk = (ship: Ship, shots: Shot[]) => shipCells(ship).every((c) => shotAt(shots, c.x, c.y)?.result === "sunk");
/**
 * Statek: półprzezroczyste wypełnienie i obrys w pełnym kolorze. Sam przyciemniony kolor robił z żółtego oliwkowy.
 * `solid`: zaznaczony albo przeciągany, pełny kolor z poświatą.
 */
const hull = (color: string, solid = false): CSSProperties => ({
  backgroundColor: solid ? color : `color-mix(in srgb, ${color} 30%, transparent)`,
  border: `2px solid ${color}`,
  boxShadow: solid ? `0 0 12px ${color}` : undefined,
});
/** Tyle po pudle zostaje stary układ plansz: obaj mają zobaczyć, gdzie padł strzał, zanim plansze się zamienią. */
const SWAP_MS = 1200;
/** Ostatni prawdziwy strzał: pola „around” są dopisywane po zatopieniu, a „hit” zmienia się w „sunk” w miejscu. */
const lastShot = (shots: Shot[]) => shots.findLast((s) => s.result !== "around");

export function Statki({ view, me, players, canMove, onMove }: Props) {
  const seated = view.players.includes(me);
  const enemyId = seated ? view.players.find((p) => p !== me)! : view.players[1];
  const ownId = seated ? me : view.players[0];
  const color = (id: string) => players.find((p) => p.id === id)?.color ?? "var(--color-fg-muted)";
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "Gracz";
  const rules = STATKI_MODES.find((m) => m.id === view.mode) ?? STATKI_MODES[0];

  // W turze przeciwnika liczy się własna flota: jest duża, a cel to miniatura nad nią.
  // Obserwator widzi tak samo planszę, w którą właśnie się strzela (`ownId` to wtedy pierwszy gracz).
  const turn = view.phase === "battle" && view.shooter === enemyId;
  // Układ goni stan. Zamiana jest natychmiastowa: przelot plansz (view transition) nakładał je na siebie (S03).
  const [defending, setDefending] = useState(turn);
  // Tura przechodzi w bitwie tylko po pudle; start bitwy i koniec partii zamieniają układ od razu.
  const afterMiss = view.phase === "battle" && view.players.some((p) => view.boards[p].shots.length > 0);
  useEffect(() => {
    if (turn === defending) return;
    if (!afterMiss) return setDefending(turn);
    const id = setTimeout(() => setDefending(turn), SWAP_MS);
    return () => clearTimeout(id);
  }, [turn]);

  const incoming = seated ? lastShot(view.boards[me].shots) : undefined;
  // Trafienie albo zatopienie mojej floty to szkoda od rywala; pudło nie. Pole strzału jest kluczem zdarzenia.
  useHarm(incoming && incoming.result !== "miss" ? `${incoming.x},${incoming.y}` : null);

  if (view.phase === "placing" && seated) {
    return <Placement rules={rules} board={view.boards[me]} color={color(me)} enemyNick={nick(enemyId)} onMove={onMove} />;
  }

  const spot = incoming && name(incoming);
  const news =
    incoming &&
    (incoming.result === "miss"
      ? { icon: <Drop size={18} weight="fill" aria-hidden />, text: `Pudło! ${nick(enemyId)} → ${spot}` }
      : incoming.result === "hit"
        ? { icon: <Fire size={18} weight="fill" aria-hidden />, text: `Trafienie! ${nick(enemyId)} → ${spot}` }
        : { icon: <Skull size={20} weight="fill" aria-hidden />, text: `Zatopiony! ${nick(enemyId)} → ${spot}`, loud: true });

  const enemyTitle = seated ? `Cel: ${nick(enemyId)}` : nick(enemyId);
  const ownTitle = seated ? "Twoja flota" : nick(ownId);
  const big = defending
    ? { title: ownTitle, board: view.boards[ownId], color: color(ownId), last: incoming }
    : { title: enemyTitle, board: view.boards[enemyId], color: color(enemyId) };
  const thumb = defending
    ? { title: enemyTitle, board: view.boards[enemyId], color: color(enemyId) }
    : { title: ownTitle, board: view.boards[ownId], color: color(ownId), last: incoming };

  // Nad dużą planszą jeden wiersz: miniatura drugiej floty, tytuł dużej planszy i komunikat o ostatnim strzale rywala.
  // Miniatura mieści się więc na 360×640 także nad przyciskiem strzału (S01).
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Thumb rules={rules} {...thumb} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="label" style={{ color: big.color }}>
            {big.title}
          </h2>
          {news && (
            <p
              className={`flex items-center gap-1.5 ${news.loud ? "text-base font-semibold" : "text-sm font-medium"}`}
              style={{ color: color(enemyId) }}
              role="status"
            >
              {news.icon}
              {news.text}
            </p>
          )}
        </div>
      </div>
      <Battle
        key={defending ? "own" : "enemy"}
        rules={rules}
        {...big}
        shooterColor={color(me)}
        // Strzelać można dopiero po zamianie plansz: wcześniej cel jest jeszcze miniaturą.
        canShoot={!defending && canMove && view.phase === "battle"}
        onShoot={(x, y) => onMove({ type: "shoot", x, y })}
      />
    </div>
  );
}

/**
 * Miniatura drugiej planszy (SVG, bez opisów osi): statki, trafienia i pudła. Ramka w kolorze właściciela mówi, czyja to plansza;
 * nazwa jest dla czytnika ekranu, a widoczny tytuł ma duża plansza obok.
 */
function Thumb({ rules, title, board, color, last }: { rules: Rules; title: string; board: Board; color: string; last?: Shot }) {
  const SIZE = rules.size;
  return (
    <svg
      viewBox={`-0.25 -0.25 ${SIZE + 0.5} ${SIZE + 0.5}`}
      className="size-19 shrink-0 rounded-chip bg-surface"
      style={{ outline: `2px solid ${color}`, outlineOffset: -2 }}
      role="img"
      aria-label={title}
    >
      {Array.from({ length: SIZE + 1 }, (_, k) => (
        <g key={k} className="stroke-line-2" strokeWidth={0.06}>
          <line x1={k} y1={0} x2={k} y2={SIZE} />
          <line x1={0} y1={k} x2={SIZE} y2={k} />
        </g>
      ))}
      {board.ships.map((ship, k) => {
        const sunk = isSunk(ship, board.shots);
        return (
          <rect
            key={k}
            x={ship.x + 0.12}
            y={ship.y + 0.12}
            width={(ship.vertical ? 1 : ship.length) - 0.24}
            height={(ship.vertical ? ship.length : 1) - 0.24}
            rx={0.2}
            fill={`color-mix(in srgb, ${sunk ? WARN : color} 45%, transparent)`}
            stroke={sunk ? WARN : color}
            strokeWidth={0.12}
          />
        );
      })}
      {board.shots.map((shot) =>
        shot.result === "around" ? null : shot.result === "miss" ? (
          <circle key={`${shot.x},${shot.y}`} cx={shot.x + 0.5} cy={shot.y + 0.5} r={0.14} className="fill-fg-muted" />
        ) : (
          <rect key={`${shot.x},${shot.y}`} x={shot.x + 0.25} y={shot.y + 0.25} width={0.5} height={0.5} className="fill-warning-text" />
        ),
      )}
      {last && <rect x={last.x} y={last.y} width={1} height={1} fill="none" className="stroke-fg" strokeWidth={0.14} />}
    </svg>
  );
}

/**
 * Flota w nagłówku: sylwetka każdego statku (kwadracik na pole). Zatopione wygaszone i przekreślone.
 * Trafione segmenty na czerwono tylko tam, gdzie widać całą flotę (własna): u przeciwnika nie wiadomo, czyj to segment.
 */
export function FleetLeft({ board, color, lengths: all }: { board: Board; color: string; lengths: number[] }) {
  const hit = (c: { x: number; y: number }) => shotAt(board.shots, c.x, c.y) !== undefined;
  const known = board.ships.map((s) => ({ sunk: isSunk(s, board.shots), hits: shipCells(s).map(hit) }));
  // Widok przeciwnika ma tylko zatopione statki: reszta floty to nietknięte sylwetki.
  const lengths = known.map((k) => k.hits.length);
  const rest = all.filter((length) => {
    const k = lengths.indexOf(length);
    return k === -1 || !lengths.splice(k, 1);
  });
  const fleet = [...known, ...rest.map((length) => ({ sunk: false, hits: Array<boolean>(length).fill(false) }))].sort(
    (a, b) => b.hits.length - a.hits.length,
  );
  const afloat = fleet.filter((f) => !f.sunk).length;
  return (
    <span role="img" className="ml-2 flex flex-1 flex-wrap items-center justify-end gap-1" aria-label={`Statki na wodzie: ${afloat} z ${fleet.length}`}>
      {fleet.map((ship, i) => (
        <span key={i} className={`relative flex gap-px ${ship.sunk ? "opacity-40" : ""}`} aria-hidden>
          {ship.hits.map((h, j) => (
            <span key={j} className="size-1.5 rounded-none" style={{ backgroundColor: h ? WARN : color }} />
          ))}
          {ship.sunk && <span className="absolute inset-x-[-1px] top-1/2 h-px bg-fg" />}
        </span>
      ))}
    </span>
  );
}

/**
 * Ostrzeżenie: w rozstawianiu niedozwolone ustawienie (strefa wokół statku, zły duch), w bitwie trafienie i zatopiony statek.
 * Akcent w stylu G to brzoskwinia głównej akcji, więc czerwień trafienia przeszła na warning (zawsze z płomieniem albo przekreśleniem).
 */
const WARN = "var(--color-warning)";

/** Rozstawianie: przeciągnij statek albo dotknij go, a potem pola, gdzie ma się zaczynać. */
function Placement({
  rules,
  board,
  color,
  enemyNick,
  onMove,
}: {
  rules: Rules;
  board: Board;
  color: string;
  enemyNick: string;
  onMove: (m: Move) => void;
}) {
  const SIZE = rules.size;
  const at = cellAt(SIZE);
  const label = `Twoja flota · ${rules.name}`;
  const [ships, setShips] = useState(board.ships);
  const [selected, setSelected] = useState<number | null>(null);
  // Niedozwolona pozycja: przez chwilę statek w kolorze ostrzeżenia tam, gdzie miał stanąć.
  const [ghost, setGhost] = useState<Ship | null>(null);
  // Przeciągany statek w miejscu pod palcem (jeszcze niezatwierdzony).
  const [drag, setDrag] = useState<{ index: number; ship: Ship } | null>(null);
  // Chwycony statek i segment; przeciąganie zaczyna się dopiero po wyjściu z chwyconego pola.
  const grab = useRef<{ index: number; dx: number; dy: number; cell: number } | null>(null);
  // Po przeciągnięciu przeglądarka może jeszcze wysłać click: nie jest dotknięciem.
  const dragged = useRef(false);

  // Serwer jest źródłem prawdy: po „Losuj” albo odświeżeniu bierzemy jego ustawienie.
  useEffect(() => setShips(board.ships), [board.ships]);

  const replaced = (index: number, ship: Ship) => ships.map((s, i) => (i === index ? ship : s));

  function commit(next: Ship[], index?: number) {
    if (!isValidFleet(next, rules)) {
      navigator.vibrate?.(VIBRATE.mistake);
      if (index !== undefined) setGhost(next[index]);
      setTimeout(() => setGhost(null), 600);
      return;
    }
    setGhost(null);
    setShips(next);
    onMove({ type: "place", ships: next });
  }

  function tap(x: number, y: number) {
    if (dragged.current) return;
    const hit = shipAt(ships, x, y);
    // Inny statek: zaznacz go. Początek zaznaczonego: odznacz. Każde inne pole (także pod zaznaczonym): przenieś.
    if (hit !== -1 && hit !== selected) return setSelected(hit);
    if (selected === null) return;
    if (ships[selected].x === x && ships[selected].y === y) return setSelected(null);
    commit(replaced(selected, { ...ships[selected], x, y }), selected);
  }

  const pointer = {
    down(i: number | null) {
      dragged.current = false;
      const hit = i === null ? -1 : shipAt(ships, at(i).x, at(i).y);
      grab.current = hit === -1 ? null : { index: hit, dx: at(i!).x - ships[hit].x, dy: at(i!).y - ships[hit].y, cell: i! };
    },
    /** Zwraca true, gdy trwa przeciąganie (plansza przejmuje wtedy wskaźnik). */
    move(i: number | null) {
      const g = grab.current;
      if (!g || i === null || (!dragged.current && i === g.cell)) return dragged.current;
      const ship = ships[g.index];
      // Statek zostaje na planszy, nawet gdy palec wyjedzie nim za krawędź.
      const clamp = (v: number, long: boolean) => Math.max(0, Math.min(SIZE - (long ? ship.length : 1), v));
      dragged.current = true;
      setDrag({ index: g.index, ship: { ...ship, x: clamp(at(i).x - g.dx, !ship.vertical), y: clamp(at(i).y - g.dy, ship.vertical) } });
      return true;
    },
    up(cancel = false) {
      if (drag && !cancel) {
        commit(replaced(drag.index, drag.ship), drag.index);
        setSelected(drag.index);
      }
      grab.current = null;
      setDrag(null);
    },
  };

  const shown = drag ? replaced(drag.index, drag.ship) : ships;
  const active = drag?.index ?? selected;
  // Strefa zakazana: pola wokół pozostałych statków, gdzie ruszany statek nie może stanąć. W trybie ze stykaniem jej nie ma.
  const others = active === null || rules.touching ? [] : shown.filter((_, i) => i !== active);
  const blocked = new Set(others.flatMap((s) => shipAround(s, SIZE)).map((c) => c.y * SIZE + c.x));

  const shapes: Shape[] = shown.map((ship, i) => ({
    ship,
    style: drag?.index === i && !isValidFleet(shown, rules) ? hull(WARN, true) : hull(color, i === active),
    outline: i === active,
  }));
  if (ghost) shapes.push({ ship: ghost, style: hull(WARN, true) });

  if (board.ready) {
    return (
      <div className="flex flex-col gap-3">
        <Grid size={SIZE} label={label} color={color} shapes={ships.map((ship) => ({ ship, style: hull(color) }))} cell={() => ({})} bare />
        {/* Na kogo czekamy, mówi nagłówek („Czekamy na: Ola”); zdanie zostaje dla czytnika ekranu (W06). */}
        <p role="status" className="sr-only">
          Czekamy, aż {enemyNick} ustawi flotę…
        </p>
        <button type="button" className="btn btn-ghost" onClick={() => onMove({ type: "unready" })}>
          <ArrowCounterClockwise size={18} aria-hidden />
          Zmień ustawienie
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Grid
        size={SIZE}
        label={label}
        color={color}
        shapes={shapes}
        cell={(i) => ({ background: blocked.has(i) ? "color-mix(in srgb, var(--color-warning) 12%, transparent)" : undefined })}
        onTap={tap}
        pointer={pointer}
        // Nagłówek mówi „Ustaw statki”, a tryb wybrano na ekranie gry: tytuł planszy zostaje dla czytnika, miejsce dostaje rząd przycisków.
        bare
      />
      {/* Podpowiedź i mniejszy rząd „Obróć” / „Losuj” nad tacą; w tacy sama gotowość na całą szerokość (S02). */}
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-sm leading-snug text-fg-muted">
          {selected === null ? "Przeciągnij albo dotknij statku." : `Dotknij nowego miejsca.${rules.touching ? "" : " Czerwone są za blisko."}`}
        </p>
        <button
          type="button"
          className="btn btn-ghost h-12 min-h-12 shrink-0 gap-1 px-3 text-sm"
          disabled={selected === null}
          onClick={() => selected !== null && commit(replaced(selected, { ...ships[selected], vertical: !ships[selected].vertical }), selected)}
        >
          <ArrowsClockwise size={18} aria-hidden />
          Obróć
        </button>
        <button
          type="button"
          className="btn btn-ghost h-12 min-h-12 shrink-0 gap-1 px-3 text-sm"
          onClick={() => {
            setSelected(null);
            commit(randomFleet(Math.random, rules));
          }}
        >
          <Shuffle size={18} aria-hidden />
          Losuj
        </button>
      </div>
      <StickyBar>
        <button
          type="button"
          className="btn h-14 w-full text-lg font-semibold btn-player"
          style={{ backgroundColor: color }}
          onClick={() => {
            setSelected(null);
            onMove({ type: "ready" });
          }}
        >
          <Check size={20} weight="bold" aria-hidden />
          Zgłaszam gotowość
        </button>
      </StickyBar>
    </div>
  );
}

/** Plansza w bitwie: statki (własne albo zatopione), trafienia, pudła i pola wokół zatopionych. */
function Battle({
  rules,
  title,
  board,
  color,
  shooterColor,
  last,
  canShoot = false,
  onShoot,
}: {
  rules: Rules;
  title: string;
  board: Board;
  color: string;
  shooterColor?: string;
  last?: Shot;
  canShoot?: boolean;
  onShoot?: (x: number, y: number) => void;
}) {
  const SIZE = rules.size;
  const at = cellAt(SIZE);
  const [picked, setPicked] = useState<number | null>(null);
  const free = (i: number) => !shotAt(board.shots, at(i).x, at(i).y);
  const pickedFree = picked !== null && canShoot && free(picked) ? picked : null;
  const lastIndex = last && last.y * SIZE + last.x;
  // Najświeższy strzał w tę planszę wskakuje na pole: widać, gdzie padł, nie tylko w tekście.
  const fresh = lastShot(board.shots);
  // Strzały zastane po odświeżeniu stoją od razu; wskakuje tylko strzał oddany po wejściu.
  const { isNew } = useFresh(board.shots.map((s) => s.y * SIZE + s.x));
  const pop = (i: number) => (fresh && fresh.y * SIZE + fresh.x === i && isNew(i) ? "animate-[stone-pop_0.35s_ease-out]" : "");

  function fire(i: number) {
    setPicked(null);
    onShoot?.(at(i).x, at(i).y);
  }

  return (
    <div className="flex flex-col gap-3">
      <Grid
        size={SIZE}
        label={title}
        color={color}
        // Tytuł dużej planszy stoi w wierszu z miniaturą.
        bare
        cross={pickedFree}
        // Zatopiony: kształt w warning. Pozostałe (tylko własne): w kolorze gracza.
        shapes={board.ships.map((ship) => ({ ship, style: hull(isSunk(ship, board.shots) ? WARN : color) }))}
        cell={(i) => {
          const { x, y } = at(i);
          const shot = shotAt(board.shots, x, y);
          const ring = pickedFree === i || lastIndex === i;
          // Trafienie to płomień, pudło to kropka: różnią się kształtem, a płomień nie krzyczy tak jak pełne czerwone pole.
          if (shot?.result === "hit") return { content: <Fire size={18} weight="fill" className={`text-warning-text ${pop(i)}`} aria-hidden />, ring, state: "trafiony" };
          if (shot?.result === "miss") return { content: <span className={`size-1.5 rounded-full bg-fg-muted ${pop(i)}`} aria-hidden />, ring, state: "pudło" };
          // Pole wykluczone wokół zatopionego: przygaszony ×.
          if (shot?.result === "around") return { content: <X size={12} className="text-fg-subtle" aria-hidden />, state: "obok zatopionego" };
          if (shot?.result === "sunk") return { ring, state: "zatopiony" };
          return { ring };
        }}
        onTap={canShoot ? (x, y) => (pickedFree === y * SIZE + x ? fire(pickedFree) : setPicked(y * SIZE + x)) : undefined}
        disabled={(i) => !free(i)}
      />
      {canShoot && (
        <StickyBar>
          <button
            type="button"
            className="btn h-14 w-full text-lg font-semibold btn-player disabled:opacity-40"
            style={{ backgroundColor: shooterColor }}
            disabled={pickedFree === null}
            onClick={() => pickedFree !== null && fire(pickedFree)}
          >
            <Crosshair size={20} weight="bold" aria-hidden />
            {pickedFree === null ? "Wybierz pole" : `Strzel w ${name(at(pickedFree))}`}
          </button>
        </StickyBar>
      )}
    </div>
  );
}

type Shape = { ship: Ship; style: CSSProperties; outline?: boolean };

/** Pole planszy pod wskaźnikiem (także gdy wskaźnik jest przechwycony przez planszę). */
const cellUnder = (e: PointerEvent) => {
  const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-cell]")?.dataset.cell;
  return cell === undefined ? null : Number(cell);
};

/**
 * Plansza (10×10 albo 12×12, zależnie od trybu) w ramce, z opisami liter nad i liczb z boku. Statki to kształty pod polami (jeden zaokrąglony prostokąt
 * na statek), a pola nad nimi są przezroczyste, więc ich linie dzielą statek na segmenty. Wszystko ma jawne miejsce
 * w siatce: auto-placement omijałby komórki zajęte przez kształty.
 * Linie to obramowania pól, nie odstępy siatki (jak w Gomoku): mają zawsze równy piksel.
 */
function Grid({
  size: SIZE,
  label,
  cell,
  shapes,
  onTap,
  pointer,
  disabled,
  color,
  bare = false,
  cross = null,
}: {
  size: number;
  label: string;
  /** Kolor właściciela planszy: nagłówek od razu mówi, czyja to plansza. */
  color: string;
  /** Bez widocznego tytułu (nazwa zostaje dla czytnika): tytuł stoi obok, w wierszu nad planszą. */
  bare?: boolean;
  /** Wybrane pole: celownik z wiersza i kolumny (jak w Gomoku) i pogrubione opisy osi. */
  cross?: number | null;
  /** `state`: stan pola dla czytnika („pudło”, „trafiony”…), dopisywany do nazwy pola. */
  cell: (i: number) => { background?: string; content?: ReactNode; ring?: boolean; state?: string };
  shapes: Shape[];
  onTap?: (x: number, y: number) => void;
  /** Przeciąganie (rozstawianie): pole pod wskaźnikiem; `move` zwraca true, gdy plansza ma przejąć wskaźnik. */
  pointer?: { down: (i: number | null) => void; move: (i: number | null) => boolean; up: (cancel?: boolean) => void };
  disabled?: (i: number) => boolean;
}) {
  const at = cellAt(SIZE);
  const text = "font-mono text-[11px] tabular-nums";
  const axis = (on: boolean) => `${text} ${on ? "font-semibold text-fg" : "text-fg-muted"}`;
  const px = cross === null ? null : at(cross).x;
  const py = cross === null ? null : at(cross).y;
  return (
    <section aria-label={label}>
      {!bare && (
        <h2 className="label mb-2" style={{ color }}>
          {label}
        </h2>
      )}
      <div
        className={`grid rounded-chip bg-surface p-1.5 ${pointer ? "touch-none select-none" : ""}`}
        style={{ gridTemplateColumns: `1.25rem repeat(${SIZE}, minmax(0, 1fr))` }}
        onPointerDown={pointer && ((e) => pointer.down(cellUnder(e)))}
        onPointerMove={pointer && ((e) => pointer.move(cellUnder(e)) && e.currentTarget.setPointerCapture(e.pointerId))}
        onPointerUp={pointer && (() => pointer.up())}
        onPointerCancel={pointer && (() => pointer.up(true))}
      >
        {Array.from({ length: SIZE }, (_, k) => (
          <span key={`c${k}`} className={`pb-0.5 text-center ${axis(k === px)}`} style={{ gridColumn: k + 2, gridRow: 1 }}>
            {LETTERS[k]}
          </span>
        ))}
        {Array.from({ length: SIZE }, (_, k) => (
          <span key={`r${k}`} className={`flex items-center justify-center ${axis(k === py)}`} style={{ gridColumn: 1, gridRow: k + 2 }}>
            {k + 1}
          </span>
        ))}
        {shapes.map(({ ship, style, outline }, k) => {
          // Duch niedozwolonej pozycji może wystawać poza planszę: przycinamy, żeby siatka nie dostała nowych kolumn.
          const span = Math.min(ship.length, SIZE - (ship.vertical ? ship.y : ship.x));
          return (
            <span
              key={`s${k}`}
              className={`pointer-events-none rounded-pip transition-colors duration-100 ${outline ? "outline-2 -outline-offset-2 outline-fg" : ""}`}
              style={{
                gridColumn: `${ship.x + 2} / span ${ship.vertical ? 1 : span}`,
                gridRow: `${ship.y + 2} / span ${ship.vertical ? span : 1}`,
                ...style,
              }}
              aria-hidden
            />
          );
        })}
        {Array.from({ length: SIZE * SIZE }, (_, i) => {
          const { x, y } = at(i);
          const { background, content, ring, state } = cell(i);
          const label = `${name({ x, y })}${state ? `, ${state}` : ""}`;
          const crossed = x === px || y === py ? "color-mix(in srgb, var(--color-fg) 6%, transparent)" : undefined;
          const style = { gridColumn: x + 2, gridRow: y + 2, background: background ?? crossed };
          const className = `grid aspect-square place-items-center border-r border-b border-line-2 ${x === 0 ? "border-l" : ""} ${
            y === 0 ? "border-t" : ""
          } ${ring ? "outline-2 -outline-offset-2 outline-fg" : ""}`;
          return onTap ? (
            <button
              key={i}
              type="button"
              data-cell={i}
              aria-label={label}
              className={className}
              style={style}
              disabled={disabled?.(i)}
              onClick={() => onTap(x, y)}
            >
              {content}
            </button>
          ) : (
            <span role="img" key={i} aria-label={label} className={className} style={style}>
              {content}
            </span>
          );
        })}
      </div>
    </section>
  );
}
