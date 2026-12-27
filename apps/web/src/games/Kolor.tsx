import { type Hsb, KOLOR_COUNT, KOLOR_SHOW_MS, kolorDistance, kolorHints, type KolorView, type LobbyPlayer } from "@kwadrans/games";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { calm } from "../screens/motion.ts";
import { Intro, NO_ANSWER, Scores, Stats, TimeUp } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { hsbCss as css, KOLOR_PREVIEW } from "./colors.ts";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: KolorView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; guesses: Hsb[] }) => void;
}

const rand = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
/** Losowy start suwaków (stałe położenie podpowiadałoby wartości); bez skrajności, żeby tory suwaków były czytelne. */
const randomStart = (): Hsb => ({ h: rand(0, 359), s: rand(20, 80), b: rand(30, 80) });

/** Wzór i podgląd mają ten sam rozmiar: duże pole wydaje się jaśniejsze i bardziej nasycone niż małe. */
// Reszta ekranu z suwakami zajmuje 35,5rem, więc na 360×640 zostają 72 px, a na wyższych ekranach pole rośnie.
const SWATCH = "h-[clamp(4.5rem,calc(var(--view-h)-35.5rem),9rem)] rounded-tile border border-line";

/** Tyle dobiega procent zgodności. */
const COUNT_MS = 500;
/** Tyle widać ocenę ostatniego koloru, zanim wynik sam pójdzie na serwer. */
const LAST_MS = 2500;
/** Przez tyle ms „Dalej” nie działa: stoi w miejscu „Zatwierdź kolor”, więc podwójne stuknięcie pominęłoby ocenę. */
const GUARD_MS = 300;
/** Odległości w punktach: do SAME kolorów nie da się odróżnić na oko, do NEAR jest bardzo blisko. */
const SAME = 4;
const NEAR = 10;

/** Wszędzie jedno miejsce po przecinku: „87,3%”. */
const percent = (value: number) => `${value.toFixed(1).replace(".", ",")}%`;
/** Zgodność jednego koloru (odległość jest ucięta do 100). */
const match = (target: Hsb, guess: Hsb) => percent(100 - kolorDistance(target, guess));
/** Wynik (suma odległości w dziesiątych częściach) → średnia zgodność. */
const points = (tenths: number) => percent(100 - tenths / (10 * KOLOR_COUNT));

const SLIDERS: { key: keyof Hsb; label: string; max: number; track: (c: Hsb) => string }[] = [
  {
    key: "h",
    label: "Barwa",
    max: 359,
    track: (c) => `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360].map((h) => css({ ...c, h: h % 360 })).join(", ")})`,
  },
  { key: "s", label: "Nasycenie", max: 100, track: (c) => `linear-gradient(to right, ${css({ ...c, s: 0 })}, ${css({ ...c, s: 100 })})` },
  { key: "b", label: "Jasność", max: 100, track: (c) => `linear-gradient(to right, ${css({ ...c, b: 0 })}, ${css({ ...c, b: 100 })})` },
];

/** Pary cel | odpowiedź ze zgodnością pod spodem; stara rekordowa partia była liczona innym wzorem, więc bez procentów. */
function Pairs({ targets, guesses, old }: { targets: Hsb[]; guesses: Hsb[]; old: boolean }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      <span className="col-span-5 text-xs text-fg-muted">wzór | odpowiedź</span>
      {targets.map((t, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="flex h-14 w-full overflow-hidden rounded-chip border border-line">
            <span className="flex-1" style={{ backgroundColor: css(t) }} />
            {/* Po limicie czasu ostatnie kolory nie mają odpowiedzi. */}
            <span className="flex-1" style={guesses[i] && { backgroundColor: css(guesses[i]) }} />
          </div>
          {!old && <span className="font-mono text-xs text-fg-muted tabular-nums">{guesses[i] ? match(t, guesses[i]) : NO_ANSWER}</span>}
        </div>
      ))}
    </div>
  );
}

/** Procent dobiega do wyniku; przy ograniczonym ruchu stoi od razu. */
function Counting({ value }: { value: number }) {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (calm()) return;
    const start = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const t = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      if (text.current) text.current.textContent = percent(value * (1 - (1 - t) ** 3));
      if (t < 1) id = requestAnimationFrame(frame);
    });
    if (text.current) text.current.textContent = percent(0);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <span ref={text}>{percent(value)}</span>;
}

/** Miejsce wartości na torze: środek gałki (18 px) nie dochodzi do brzegów (obrys 1 px). */
const place = (part: number) => `calc(10px + ${part} * (100% - 20px))`;

/** Znak wzoru na suwaku i pasek pomyłki rosnący od gałki gracza. Barwa jest kołem: przy krótszej drodze przez brzeg pasek ma dwa kawałki. */
function Truth({ from, to, wraps }: { from: number; to: number; wraps: boolean }) {
  const near = from < to ? 0 : 1;
  const parts = wraps ? [[from, near], [1 - near, to]] : [[from, to]];
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden>
      {parts.map(([a, b], i) => (
        <span
          key={i}
          className="absolute top-1/2 h-1.5 -translate-y-1/2 animate-[kolor-gap_0.4s_ease-out] bg-fg ring-1 ring-bg"
          style={{ left: place(Math.min(a, b)), width: `calc(${Math.abs(b - a)} * (100% - 20px))`, transformOrigin: a <= b ? "left" : "right" }}
        />
      ))}
      <span className="absolute -inset-y-0.5 w-1.5 -translate-x-1/2 rounded-full bg-fg ring-2 ring-bg" style={{ left: place(to) }} />
    </span>
  );
}

/** Kafel i ekran instrukcji: wzór, mój kolor i suwak barwy, którym go szukam. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={10} y={6} width={68} height={50} rx={10} fill={KOLOR_PREVIEW.target} />
      <rect x={82} y={6} width={68} height={50} rx={10} className="fill-raised" />
      <rect x={82} y={6} width={68} height={50} rx={10} fill={KOLOR_PREVIEW.guess} className={FIRST} />
      {Array.from({ length: 35 }, (_, i) => (
        <rect key={i} x={10 + i * 4} y={68} width={4.5} height={22} fill={css({ h: (i / 35) * 360, s: 75, b: 90 })} />
      ))}
      <rect x={90} y={63} width={13} height={32} rx={5} className="fill-none stroke-bg" strokeWidth={8} />
      <rect x={90} y={63} width={13} height={32} rx={5} className="fill-none stroke-fg" strokeWidth={4} />
    </Art>
  );
}

type Phase = "intro" | "show" | "pick" | "reveal" | "sent";

export function Kolor({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [guesses, setGuesses] = useState<Hsb[]>([]);
  const [current, setCurrent] = useState<Hsb>(randomStart);
  useLive(guesses.length);
  const index = phase === "reveal" ? guesses.length - 1 : guesses.length;
  const color = players.find((p) => p.id === me)?.color;

  useEffect(() => {
    if (phase !== "show") return;
    const id = setTimeout(() => setPhase("pick"), KOLOR_SHOW_MS);
    return () => clearTimeout(id);
  }, [phase, index]);

  const last = guesses.length === KOLOR_COUNT;
  const confirmed = useRef(0);
  const [counted, setCounted] = useState(false);

  useEffect(() => {
    if (phase !== "reveal") return;
    const id = setTimeout(() => {
      setCounted(true);
      if (kolorDistance(view.targets[index], guesses[index]) <= SAME) navigator.vibrate?.(VIBRATE.line);
    }, calm() ? 0 : COUNT_MS);
    const end = last ? setTimeout(send, LAST_MS) : undefined;
    return () => {
      clearTimeout(id);
      clearTimeout(end);
    };
  }, [phase, index]);

  function confirm() {
    confirmed.current = performance.now();
    setCounted(false);
    const all = [...guesses, current];
    setGuesses(all);
    // Po limicie czasu serwer liczy wynik z ostatniego postępu, więc idzie też ostatnia runda.
    onMove({ type: "progress", guesses: all });
    setPhase("reveal");
  }

  function send() {
    setPhase("sent");
    onMove({ type: "result", guesses });
  }

  function next() {
    if (performance.now() - confirmed.current < GUARD_MS) return;
    if (last) return send();
    setCurrent(randomStart());
    setPhase("show");
  }

  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? points(view.results[id]) : null };
  });

  if (!playing || phase === "sent") {
    // Na koniec pary wszystkich; w trakcie tylko własne (cudze odpowiedzi podpowiadałyby kolory).
    const shown = (over ? (ranking ?? []) : [me]).filter((id) => view.guesses[id]);
    return (
      <>
        <Scores rows={rows} />
        <p className="text-sm text-fg-muted">Średnia zgodność z wzorami, więcej znaczy lepiej.</p>
        <TimeUp answered={view.guesses[view.players.length === 1 ? view.players[0] : me]?.length} rounds={KOLOR_COUNT} cost="każda ze zgodnością 0%" />
        {shown.map((id) => (
          <section key={id} className="tile flex flex-col gap-2 p-3">
            <span className="text-sm">
              {rows.find((r) => r.id === id)?.nick}
              {id === me && <span className="text-fg-muted"> (ty)</span>}
            </span>
            {view.guesses[id].length ? <Pairs targets={view.targets} guesses={view.guesses[id]} old={!view.decoys} /> : <span className="text-sm text-fg-muted">Bez odpowiedzi</span>}
          </section>
        ))}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${KOLOR_COUNT} kolorów, każdy widać przez ${KOLOR_SHOW_MS / 1000} sekundy`}
        task="Odtwórz kolor suwakami barwy, nasycenia i jasności. W dwóch ostatnich rundach widać dwa kolory naraz"
        score="Liczy się średnia zgodność z oryginałami, więcej znaczy lepiej"
        onStart={() => setPhase("show")}
      />
    );
  }

  const target = view.targets[index];
  const pair = view.decoys[index];
  const reveal = phase === "reveal";
  const off = reveal ? kolorDistance(target, guesses[index]) : 0;
  const done = reveal ? guesses.slice(0, -1) : guesses;
  const mean = done.length ? percent(100 - done.reduce((s, g, i) => s + kolorDistance(view.targets[i], g), 0) / done.length) : "brak";
  const verdict =
    off <= SAME ? "Nie do odróżnienia!"
    : pair && kolorDistance(pair.color, guesses[index] ?? current) < off ? "Bliżej drugiego koloru"
    : off <= NEAR ? "Bardzo blisko"
    : "Zgodność";

  // Liczby nad polem gry to zawsze pasek Stats (DESIGN §5); w odsłonie obok licznika staje wynik tej samej wysokości.
  const counter = (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-1.5">
      <Stats items={[{ label: "Kolor", value: `${index + 1}/${KOLOR_COUNT}` }]} />
      {reveal ? (
        <p className="flex items-center justify-between gap-2 rounded-chip bg-surface px-2.5" role="status">
          <span className={`text-sm leading-tight ${off <= SAME ? "font-semibold text-success" : "text-fg-muted"} ${counted ? "" : "invisible"}`}>{verdict}</span>
          <span className={`font-mono text-3xl leading-none font-semibold tabular-nums ${off <= SAME && counted ? "text-success" : ""}`}>
            <Counting key={index} value={100 - off} />
          </span>
        </p>
      ) : (
        <Stats items={[{ label: "Średnia zgodność", value: mean }]} />
      )}
    </div>
  );

  const field = (c: Hsb) => <div className={`${SWATCH} min-w-0 flex-1`} style={{ backgroundColor: css(c) }} />;
  /** Dwa pola obok siebie; `null` to puste miejsce po kolorze, o który gra nie pyta. */
  const fields = (mine: Hsb, other: Hsb | null) => {
    if (!pair) return field(mine);
    const rest = other ? field(other) : <div className={`${SWATCH} min-w-0 flex-1 border-dashed`} />;
    return (
      <div className="flex gap-2">
        {pair.left ? field(mine) : rest}
        {pair.left ? rest : field(mine)}
      </div>
    );
  };
  const caption = "flex h-4 items-center justify-center text-xs text-fg-muted";

  if (phase === "show") {
    return (
      <section className="flex flex-1 flex-col gap-2">
        {counter}
        {fields(target, pair?.color ?? null)}
        <p className={caption}>{pair ? "Zapamiętaj oba kolory" : "Zapamiętaj kolor"}</p>
      </section>
    );
  }

  const shown = reveal ? guesses[index] : current;
  return (
    <section className="flex flex-1 flex-col gap-2">
      {counter}
      {reveal ? (
        <div className={`${SWATCH} relative flex overflow-hidden`}>
          <span className="flex-1" style={{ backgroundColor: css(target) }} />
          <span className="flex-1" style={{ backgroundColor: css(shown) }} />
          {counted && off <= SAME && <span className="absolute inset-0 animate-[tort-shine_0.5s_ease-out_both] bg-fg" aria-hidden />}
        </div>
      ) : (
        fields(current, null)
      )}
      {reveal ? (
        // Znaki przy podpisach są takie same jak na suwakach.
        <div className={caption}>
          <span className="flex flex-1 items-center justify-center gap-1.5">
            <span className="h-3.5 w-1.5 rounded-full bg-fg" aria-hidden />
            Wzór
          </span>
          <span className="flex flex-1 items-center justify-center gap-1.5">
            <span className="h-3.5 w-2.5 border-2 border-fg" aria-hidden />
            Twój kolor
          </span>
        </div>
      ) : (
        <p className={caption}>{pair ? `Odtwórz ${pair.left ? "lewy" : "prawy"} kolor` : "Odtwórz kolor"}</p>
      )}
      {SLIDERS.map(({ key, label, max, track }) => (
        <label key={key} className="flex flex-col gap-0.5">
          <span className="flex justify-between text-xs text-fg-muted">
            {label}
            {/* Podpowiedź tylko o tym suwaku: reszta składowych jak we wzorze. */}
            {reveal && <span className="text-fg">{kolorHints(target, { ...target, [key]: shown[key] })[0] ?? "blisko"}</span>}
          </span>
          <span className="relative flex">
            <input
              type="range"
              min={0}
              max={max}
              value={shown[key]}
              disabled={reveal}
              onChange={(e) => setCurrent({ ...current, [key]: Number(e.target.value) })}
              className="swatch-range"
              style={{ background: track(shown) }}
            />
            {reveal && <Truth from={shown[key] / max} to={target[key] / max} wraps={key === "h" && Math.abs(shown.h - target.h) > 180} />}
          </span>
        </label>
      ))}
      <button type="button" className="btn mt-auto w-full btn-player" style={{ backgroundColor: color }} onClick={reveal ? next : confirm}>
        {reveal ? (last ? "Zobacz wynik" : "Dalej") : "Zatwierdź kolor"}
      </button>
    </section>
  );
}
