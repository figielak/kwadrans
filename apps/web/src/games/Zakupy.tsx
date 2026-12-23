import { Check, X } from "@phosphor-icons/react";
import { initials, type LobbyPlayer, ZAKUPY_LIST, ZAKUPY_MAX_MS, ZAKUPY_SHOW_MS, zakupyScore, type ZakupyView } from "@kwadrans/games";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { reducedMotion } from "../screens/results.ts";
import { Intro, Scores, Stats, tenth, TimeBar } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { Art, Cell, THEN } from "./art.tsx";

interface Props {
  view: ZakupyView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; picked: number[]; ms: number }) => void;
}

/** `count`: kasa, czyli podliczanie zaznaczonych; czas jest już zmierzony. */
type Phase = "intro" | "show" | "pick" | "count";

/** Kasa: krok na przedmiot (przy wielu krótszy, razem najwyżej `COUNT_MS`), potem chwila na zapomniane, dłuższa przy komplecie. */
const STEP_MS = 140;
const COUNT_MS = 1200;
const REST_MS = 400;
const PERFECT_MS = 900;
/** Przy ograniczonym ruchu wszystko stoi od razu. */
const STILL_MS = 600;

/** Co się stało z przedmiotem: trafiony, zły, zapomniany albo słusznie zostawiony. */
type Fate = "hit" | "wrong" | "missed" | "left";
const fate = (onList: boolean, picked: boolean): Fate => (picked ? (onList ? "hit" : "wrong") : onList ? "missed" : "left");
const FATE_LABEL: Record<Fate, string> = { hit: "trafiony", wrong: "zły", missed: "zapomniany", left: "nie z listy" };
/** Ramki kafli; żadna nie jest samym kolorem: trafiony i zły mają znak, zapomniany przerywaną ramkę. */
const FATE_FRAME: Record<Fate, string> = {
  hit: "border-success bg-surface",
  wrong: "border-warning bg-warning-soft",
  missed: "border-2 border-dashed border-fg bg-surface",
  left: "border-line opacity-40",
};

function Mark({ kind }: { kind: Fate }) {
  if (kind !== "hit" && kind !== "wrong") return null;
  const Icon = kind === "hit" ? Check : X;
  return (
    <span className={`absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full text-bg ${kind === "hit" ? "bg-success" : "bg-warning-text"}`} aria-hidden>
      <Icon size={11} weight="bold" />
    </span>
  );
}

/** Kafel i ekran instrukcji: półka z podobnymi przedmiotami, zaznaczone te z listy. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      {["🍋", "🍌", "🥛", "🍞", "🧀", "🍎"].map((emoji, i) => {
        const [x, y] = [(i % 3) * 50 + 8, Math.floor(i / 3) * 47 + 5];
        const mine = i % 5 === 0 || i === 2;
        return (
          <g key={emoji}>
            <Cell x={x} y={y} w={44} h={43} size={28} ring={mine}>
              {emoji}
            </Cell>
            {i === 4 && (
              <g className={THEN}>
                <Cell x={x} y={y} w={44} h={43} size={28} ring>
                  {emoji}
                </Cell>
              </g>
            )}
          </g>
        );
      })}
    </Art>
  );
}

export function Zakupy({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [picked, setPicked] = useState<number[]>([]);
  useLive(picked.length);
  const [elapsed, setElapsed] = useState(0);
  /** Pasek pokazu startuje od pełnego i po zamontowaniu przechodzi do zera. */
  const start = useRef(0);
  // Synchroniczne dane dla timera i zdarzeń z tej samej klatki, zanim React odmaluje ekran.
  const selected = useRef<number[]>([]);
  const submitted = useRef(false);
  /** Czas z chwili „Gotowe”; kasa go nie zmienia. */
  const finalMs = useRef(0);
  /** Ile zaznaczonych kasa już podliczyła i czy pokazuje zapomniane. */
  const [counted, setCounted] = useState(0);
  const [closing, setClosing] = useState(false);
  const sent = useRef(false);
  const color = players.find((p) => p.id === me)?.color;

  function toShelf() {
    start.current = performance.now();
    setPhase("pick");
  }

  useEffect(() => {
    if (phase !== "show") return;
    const id = setTimeout(toShelf, ZAKUPY_SHOW_MS);
    return () => clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "pick" || !playing) return;
    const id = setInterval(() => setElapsed(performance.now() - start.current), 200);
    const deadline = setTimeout(() => done(), Math.max(0, ZAKUPY_MAX_MS - (performance.now() - start.current)));
    return () => {
      clearInterval(id);
      clearTimeout(deadline);
    };
  }, [phase, playing]);

  useEffect(() => {
    if (phase !== "count") return;
    const list = selected.current;
    const { score, wrong } = zakupyScore(view.listed, list);
    if (reducedMotion) {
      setCounted(list.length);
      setClosing(true);
      if (wrong) navigator.vibrate?.(VIBRATE.mistake);
      const id = setTimeout(send, STILL_MS);
      return () => clearTimeout(id);
    }
    const step = Math.min(STEP_MS, COUNT_MS / Math.max(1, list.length));
    const firstWrong = list.findIndex((i) => !view.listed.includes(i));
    const end = list.length * step;
    const ids = list.map((_, n) =>
      setTimeout(() => {
        setCounted(n + 1);
        if (n === firstWrong) navigator.vibrate?.(VIBRATE.mistake);
      }, n * step),
    );
    ids.push(setTimeout(() => setClosing(true), end), setTimeout(send, end + (score === ZAKUPY_LIST ? PERFECT_MS : REST_MS)));
    return () => ids.forEach(clearTimeout);
  }, [phase]);

  /** Wysyła raz: po kasie albo od razu, gdy ktoś jej nie chce oglądać. */
  function send() {
    if (sent.current || !playing) return;
    sent.current = true;
    onMove({ type: "result", picked: selected.current, ms: finalMs.current });
  }

  function toggle(i: number) {
    if (phase !== "pick" || !playing || submitted.current) return;
    const list = selected.current;
    selected.current = list.includes(i) ? list.filter((n) => n !== i) : [...list, i];
    setPicked(selected.current);
  }

  function done() {
    if (phase !== "pick" || !playing || submitted.current) return;
    submitted.current = true;
    finalMs.current = Math.min(ZAKUPY_MAX_MS, Math.round(performance.now() - start.current));
    setElapsed(finalMs.current);
    setPhase("count");
  }

  if (!playing) {
    const all = (ranking ?? view.players).map((id) => {
      const p = players.find((pl) => pl.id === id);
      const r = view.results[id];
      return {
        id,
        nick: p?.nick ?? "Gracz",
        color: p?.color,
        me: id === me,
        score: r ? `${r.score} pkt · ${tenth(r.ms / 1000)} s` : null,
      };
    });
    // Kto zaznaczył: kropka z inicjałem (sam kolor nie wystarcza do rozpoznania gracza).
    const labels = initials(view.players.map((id) => players.find((p) => p.id === id)?.nick ?? "?"));
    const who = view.players.map((id, i) => ({ id, color: players.find((p) => p.id === id)?.color, label: labels[i] }));
    const solo = view.players.length === 1;
    // Czyja półka: moja, a w rekordowej partii jej jedynego gracza. Obserwator widzi samą listę.
    const owner = solo ? view.players[0] : me;
    const mine = view.picked[owner];
    const sum = mine && zakupyScore(view.listed, mine);
    return (
      <div className="flex flex-col gap-2">
        <Scores rows={all} />
        <section className="tile flex flex-col gap-2 p-3">
          {sum ? (
            <p className="text-sm font-semibold">
              <span className="text-success">{plural(sum.hits, "trafiony", "trafione", "trafionych")}</span>, <span className="text-warning-text">{plural(sum.wrong, "zły", "złe", "złych")}</span>,{" "}
              {plural(ZAKUPY_LIST - sum.hits, "zapomniany", "zapomniane", "zapomnianych")}
            </p>
          ) : (
            <span className="label">Lista zakupów</span>
          )}
          <div className={`grid gap-1 ${solo ? "grid-cols-7" : "grid-cols-5"}`}>
            {view.items.map((item, i) => {
              const onList = view.listed.includes(i);
              const kind = fate(onList, mine ? mine.includes(i) : onList);
              // Solo: bez przedmiotów słusznie zostawionych na półce, żeby wynik z rekordami mieścił się na ekranie.
              if (solo && kind === "left") return null;
              return (
                <span
                  role="img"
                  key={i}
                  className={`relative flex aspect-square items-center justify-center rounded-chip border text-2xl ${FATE_FRAME[kind]}`}
                  aria-label={mine ? `${item}, ${FATE_LABEL[kind]}` : onList ? `${item}, z listy` : item}
                >
                  {item}
                  {mine && <Mark kind={kind} />}
                  {!solo && (
                    <span className="absolute bottom-0.5 flex gap-0.5">
                      {who.filter((w) => view.picked[w.id]?.includes(i)).map((w) => (
                        <span key={w.id} className="grid size-3.5 place-items-center rounded-full font-mono tabular-nums text-[8px] leading-none font-semibold text-bg" style={{ backgroundColor: w.color }} aria-hidden>
                          {w.label}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </section>
        {!solo && <p className="text-sm text-fg-muted">Trafienia minus zaznaczenia spoza listy. Przy remisie wygrywa szybszy. Kropki: kto zaznaczył.</p>}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview color={color} />}
        time="Najwyżej 10 s na zapamiętanie, potem zaznaczasz"
        task={`Zapamiętaj ${ZAKUPY_LIST} przedmiotów z listy, potem wskaż je na półce pełnej podobnych`}
        score="Trafienia minus pomyłki, przy remisie wygrywa szybszy"
        onStart={() => setPhase("show")}
      />
    );
  }

  if (phase === "show") {
    return (
      <section className="flex flex-col gap-2">
        <TimeBar ms={ZAKUPY_SHOW_MS} color={color} />
        <div className="tile grid grid-cols-5 gap-1 p-3">
          {view.listed.map((i) => (
            <span key={i} className="flex aspect-square items-center justify-center rounded-chip border border-line text-3xl">
              {view.items[i]}
            </span>
          ))}
        </div>
        {/* `onClick`, nie dotyk: półka pojawia się dopiero po puszczeniu palca, więc nic na niej nie zaznaczy się samo. */}
        <button type="button" className="btn btn-player" style={{ backgroundColor: color }} onClick={toShelf}>
          Mam!
        </button>
        <p className="text-center text-sm text-fg-muted">Zapamiętaj dokładnie: na półce będą też podobne.</p>
      </section>
    );
  }

  const counting = phase === "count";
  const done10 = counting && closing && zakupyScore(view.listed, picked).score === ZAKUPY_LIST;

  return (
    // Dotknięcie w trakcie kasy kończy pokaz; samo „Gotowe” go nie kończy, bo wtedy faza jest jeszcze „pick”.
    <section className="flex flex-col gap-2" onPointerDown={counting ? send : undefined}>
      <Stats
        items={[
          counting
            ? { label: "Punkty", value: zakupyScore(view.listed, picked.slice(0, counted)).score }
            : { label: "Zaznaczone", value: `${picked.length}/${ZAKUPY_LIST}` },
          { label: "Czas", value: `${tenth(elapsed / 1000)} s` },
        ]}
      />
      <div className="tile grid touch-none grid-cols-5 gap-1 p-3 select-none">
        {view.items.map((item, i) => {
          const at = picked.indexOf(i);
          const on = at >= 0;
          const kind = fate(view.listed.includes(i), on);
          // Przy kasie: podliczony kafel dostaje wynik, zapomniane pokazują się na końcu.
          const settled = counting && (on ? at < counted : closing);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              // Bez `disabled`: dotknięcie nieaktywnego przycisku nie dociera do sekcji, a przy kasie ma kończyć pokaz.
              aria-disabled={counting}
              className={`relative flex aspect-square min-h-12 items-center justify-center rounded-chip border text-2xl ${settled ? FATE_FRAME[kind] : "border-transparent bg-raised"} ${settled && kind === "wrong" ? "animate-[tile-miss_0.35s_ease-out]" : ""} ${done10 && kind === "hit" ? "animate-[set-glow_0.9s_ease-in-out]" : ""}`}
              style={settled ? ({ "--glow": color } as CSSProperties) : on ? { borderColor: color, boxShadow: `0 0 0 2px ${color}` } : undefined}
              onPointerDown={() => toggle(i)}
              // Klawiatura (Enter, spacja) daje click bez wskaźnika; dotyk i mysz obsługuje już pointerdown.
              onClick={(e) => e.detail === 0 && toggle(i)}
            >
              {/* Klucz ze stanu: przedmiot odbija się od nowa przy każdym zaznaczeniu i przy kasie. */}
              <span key={settled ? "counted" : on ? "on" : "off"} className={settled ? (kind === "hit" ? "animate-[zakupy-scan_0.35s_var(--ease-settle)]" : "") : on ? "animate-[simon-tap_0.2s_var(--ease-settle)]" : ""}>
                {item}
              </span>
              {settled && on && (
                <span
                  className={`absolute -top-1 -right-1 animate-[stone-pop_0.35s_ease-out] rounded-full px-1 font-mono text-xs font-bold tabular-nums text-bg ${kind === "hit" ? "bg-success" : "bg-warning-text"}`}
                  aria-hidden
                >
                  {kind === "hit" ? "+1" : "−1"}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button type="button" className={`btn btn-player ${counting ? "pointer-events-none" : ""}`} style={{ backgroundColor: color }} disabled={counting} onPointerDown={done} onClick={(e) => e.detail === 0 && done()}>
        Gotowe
      </button>
      <p className={`text-center text-sm ${done10 ? "font-semibold text-success" : "text-fg-muted"}`}>
        {done10 ? "Komplet bez błędu!" : counting ? "Podliczamy koszyk" : "Zaznacz przedmioty z listy. Każdy zły zabiera punkt."}
      </p>
    </section>
  );
}
