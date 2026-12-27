import { RYBY_CONTEST, rybySpecies, type RybyContestView } from "@kwadrans/games";
import { useEffect, useMemo, useRef, useState } from "react";
import { StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { drawFx } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { createFx, reducedMotion } from "./rybyFx.ts";
import { sceneTime } from "./rybyKamera.ts";
import { type Kept, More } from "./RybyKoniec.tsx";
import { drawPlace } from "./rybyKrajobraz.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { hangBoot, hangFish, railSpot } from "./rybyPomost.ts";
import { money } from "./rybySklep.ts";
import { rack } from "./rybyShow.ts";
import { createNeedle, drawScale } from "./rybyWaga.ts";
import { bestOf, chaseLine, dial, mine, points } from "./rybyZawodyShow.ts";

/** Pokaz: ryby wpadają na haki, każda popycha wskazówkę, najcenniejsza na końcu po dłuższej przerwie. */
const START_S = 0.4;
const NEXT_S = 0.32;
const PAUSE_S = 0.35;
/** Tyle ryba spada, zanim szarpnie wagą. */
const DROP_S = 0.2;
/** Wskazówka uspokaja się, zanim pojawi się miejsce. */
const SETTLE_S = 0.8;
/** Miejsce na ryby pod belką i na podpisy nad tarczą, w px. */
const HANG = 146;
const HEAD = 52;
/** Zegar pokazu żyje w pętli klatek, a ukryta karta go zatrzymuje; po tym czasie wynik stoi i bez niego. */
const LATEST_MS = 5000;

/** Koniec podejścia: waga sumuje ryby i mija rywali, a potem mówi, które to miejsce. Dotknięcie sceny pomija pokaz. */
export function Waga({ view, no, kept, onDone }: { view: RybyContestView; no: number; kept: readonly Kept[]; onDone: () => void }) {
  const run = view.attempts.find((attempt) => attempt.no === no);
  const result = run?.points ?? 0;
  const others = view.attempts.filter((attempt) => attempt.no !== no);
  const before = bestOf(others);
  const [{ hung, more }] = useState(() => rack(kept, null, run?.landed ?? 0));
  const [{ from, to }, setSum] = useState(reducedMotion ? { from: result, to: result } : { from: 0, to: 0 });
  const [done, setDone] = useState(reducedMotion);
  const skip = useRef(false);

  const draw = useMemo<Frame>(() => {
    const fx = createFx();
    const needle = createNeedle();
    const { max, marks } = dial(view.table, result);
    const main = Math.floor(hung.length / 2);
    const order = [...hung.keys()].filter((i) => i !== main);
    if (hung.length) order.push(main);
    const at = order.map((i, n) => START_S + n * NEXT_S + (i === main && n ? PAUSE_S : 0));
    // Strona wczytana od nowa nie zna wszystkich ryb, więc ostatnia zawsze dobija do wyniku z serwera.
    let total = 0;
    const sums = order.map((i, n) => (total = n === order.length - 1 ? result : total + hung[i].coins));
    const end = (at.at(-1) ?? START_S) + SETTLE_S;
    const passedAt = marks.map((): number | null => null);
    let ahead = 0;
    let landed = 0;
    let told = false;
    return (c, { width, height, time, dt, ink }) => {
      if (skip.current && !ahead) ahead = Math.max(0.001, end - time);
      const still = reducedMotion || ahead > 0;
      const t = reducedMotion ? 99 : time + ahead;
      fx.advance(dt);
      const rail = height - HANG;
      const r = Math.max(48, Math.min(width * 0.27, (rail - HEAD - 22) / 2));
      const center = { x: width / 2, y: rail - 18 - r };

      while (landed < order.length && t >= at[landed] + DROP_S) {
        const last = landed === order.length - 1;
        const from = landed ? sums[landed - 1] : 0;
        const to = sums[landed];
        if (!still) {
          fx.burst(last ? "medium" : "small", width / 2 + railSpot(order[landed], hung.length, width - 40) - (width - 40) / 2, rail + 24);
          navigator.vibrate?.(VIBRATE[last ? "haul" : "hang"]);
          setSum({ from, to });
        }
        landed++;
      }
      // Bez znanych ryb wskazówka idzie prosto do wyniku.
      const goal = landed ? sums[landed - 1] : order.length || t < START_S ? 0 : result;
      needle.follow(goal / max, dt, still);
      marks.forEach((mark, i) => {
        // Zapala się tylko ten, kogo naprawdę minął wynik, a nie rozkołysana wskazówka.
        if (passedAt[i] === null && goal > mark.points && needle.at >= mark.points / max) passedAt[i] = still ? -99 : t;
      });
      if (t >= end && !told) {
        told = true;
        setSum((now) => (now.to === result ? now : { from: result, to: result }));
        setDone(true);
      }

      const shake = fx.shake(time * 1000);
      c.save();
      c.translate(shake.x, shake.y);
      drawPlace(c, view.water, { width, height, horizon: height * 0.62, top: 0, above: 10, below: 10, shift: 0, zoom: 1, play: 0 }, sceneTime());
      drawScale(c, width, rail, { center, r, value: needle.at, best: others.length ? before / max : null, max, marks, passed: (i) => (passedAt[i] === null ? null : t - passedAt[i]) }, ink);
      if (!run?.landed) hangBoot(c, width / 2, rail, t - START_S, reducedMotion);
      order.forEach((i, n) => hangFish(c, hung[i], 20 + railSpot(i, hung.length, width - 40), rail, i, i === main, t - at[n], time, reducedMotion));
      drawFx(c, fx, ink);
      c.restore();
    };
    // Pokaz biegnie raz, na wejściu.
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSum((now) => (now.to === result ? now : { from: result, to: result }));
      setDone(true);
    }, LATEST_MS);
    return () => clearTimeout(timer);
  }, []);

  const me = mine(view.table);
  const record = others.length > 0 && result > before;
  return (
    <>
      <section className="relative -mx-4 -mt-[var(--top)] flex min-h-80 grow flex-col" onPointerDown={() => void (skip.current = true)}>
        <Film draw={draw} still={reducedMotion} className="absolute inset-0 size-full" label={hung.length ? `Na wadze: ${hung.map((fish) => rybySpecies(fish.species).name).join(", ")}` : run?.landed ? "Waga portowa" : "Na wadze wisi stary but"} />
        <div className="absolute bottom-1.5 left-4">
          {hung.length > 0 && <More n={more} />}
        </div>
      </section>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-bold">
            Podejście {no} z {RYBY_CONTEST.attempts}
          </h1>
          <p className="text-lg font-bold" role="img" aria-label={`Wynik: ${points(result)}`}>
            <span className="font-mono text-4xl leading-none whitespace-nowrap tabular-nums [word-spacing:-0.35em]">
              <CountUp key={to} from={from} to={to} show={money} />
            </span>{" "}
            pkt
          </p>
        </div>
        <p className="text-right text-sm text-fg-muted">
          Wyciągnięte{" "}
          <span className="font-mono font-bold text-fg tabular-nums">
            {run?.landed ?? 0}/{RYBY_CONTEST.casts}
          </span>
          {others.length > 0 && (
            <span className={`block ${done ? "" : "invisible"}`}>
              {record ? (
                <span className="font-bold text-success">Twoje najlepsze podejście!</span>
              ) : (
                <>
                  Najlepsze <span className="font-mono font-bold text-fg tabular-nums [word-spacing:-0.35em]">{points(Math.max(before, result))}</span>
                </>
              )}
            </span>
          )}
        </p>
      </div>
      {me && (
        // Miejsce czeka na wskazówkę, ale jego kafel stoi od początku, żeby scena nie zmieniała wysokości.
        <div className="tile min-h-23 p-4" role="status">
          {done && (
            <div className="grid origin-left animate-[stone-pop_0.35s_ease-out] gap-0.5">
              <p className="text-xl font-extrabold">{me.place}. miejsce</p>
              <p className="text-sm text-pretty text-fg-muted">{chaseLine(view.table)}</p>
            </div>
          )}
        </div>
      )}
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary w-full" onClick={onDone}>
          Dalej
        </button>
      </StickyBar>
    </>
  );
}
