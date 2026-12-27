import { type RybyAlbumEntry, type RybyCatch, type RybyGear, type RybyRun, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { CaretRight, Medal } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { FISH_IN, nearestMedal } from "./rybyAlbum.ts";
import { NextMedal } from "./RybyAlbumStopka.tsx";
import { drawFx } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { createFx, reducedMotion } from "./rybyFx.ts";
import { sceneTime } from "./rybyKamera.ts";
import { drawPlace } from "./rybyKrajobraz.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { RybyMedal } from "./RybyMedal.tsx";
import { drawBucket, drawRack, hangBoot, hangFish, PIER, railSpot } from "./rybyPomost.ts";
import { bestOffer, money } from "./rybySklep.ts";
import { cm, rack } from "./rybyShow.ts";
import { GearIcon, Price } from "./RybyTowar.tsx";

/** Pokaz: ryby co chwilę, najcenniejsza na końcu po dłuższej przerwie, potem monety do wiadra. */
const START_S = 0.35;
const NEXT_S = 0.26;
const PAUSE_S = 0.3;
const POUR_S = 0.75;

/** Złowiona w tej wyprawie; `fresh`: pierwsza taka w albumie. */
export type Kept = RybyCatch & { fresh: boolean };
type Props = {
  run: RybyRun;
  water: RybyWater;
  kept: readonly Kept[];
  coins: number;
  gear: RybyGear;
  album: readonly RybyAlbumEntry[];
  onPort: () => void;
  onShop: () => void;
  onAgain: () => void;
};

type Step = "hang" | "pour" | "done";
type ZerdzProps = { title: string; hung: readonly RybyCatch[]; water: RybyWater; coins: number; onStep: (step: Step) => void; children?: ReactNode };
/** Połów na żerdzi: ryby wpadają po kolei, potem sypie się zarobek (`coins`; 0 to brak wiadra). Dotknięcie sceny pomija pokaz. */
function Zerdz({ title, hung, water, coins, onStep: setStep, children }: ZerdzProps) {
  const skip = useRef(false);
  const main = Math.floor(hung.length / 2);

  const draw = useMemo<Frame>(() => {
    const fx = createFx();
    // Kolejność wpadania: od brzegów, a środek na końcu.
    const order = hung.map((_, i) => i).filter((i) => i !== main);
    if (hung.length) order.push(main);
    const at = new Map(order.map((i, n) => [i, START_S + n * NEXT_S + (i === main && hung.length > 1 ? PAUSE_S : 0)]));
    const pourAt = (hung.length ? at.get(main)! : START_S) + 0.6;
    const landed = new Set<number>();
    let ahead = 0;
    let told = "hang";
    const tell = (next: "pour" | "done") => {
      if (told === next) return;
      told = next;
      setStep(next);
    };
    return (c, { width, height, time, dt, ink }) => {
      if (skip.current && ahead === 0) ahead = Math.max(0, pourAt + POUR_S - time);
      const t = reducedMotion ? 99 : time + ahead;
      fx.advance(dt);
      const rail = Math.max(104, height * 0.3);
      const floor = height - PIER;
      const shake = fx.shake(time * 1000);
      c.save();
      c.translate(shake.x, shake.y);
      drawPlace(c, water, { width, height, horizon: height * 0.46, top: 0, above: 10, below: 0, shift: 0, zoom: 1, play: 0 }, sceneTime());
      drawRack(c, width, height, rail);
      if (!hung.length) hangBoot(c, width / 2, rail, t - START_S, reducedMotion);
      hung.forEach((fish, i) => {
        const since = t - at.get(i)!;
        const x = railSpot(i, hung.length, width);
        hangFish(c, fish, x, rail, i, i === main, since, time, reducedMotion);
        if (since < 0.2 || landed.has(i)) return;
        landed.add(i);
        if (skip.current || reducedMotion) return;
        fx.burst(i === main ? "medium" : "small", x, rail + 30);
        navigator.vibrate?.(VIBRATE[i === main ? "haul" : "hang"]);
      });
      if (coins) drawBucket(c, width - 62, floor + 16, rail, width, Math.min(1, Math.max(0, (t - pourAt) / POUR_S)));
      if (t >= pourAt) tell(t >= pourAt + POUR_S ? "done" : "pour");
      drawFx(c, fx, ink);
      c.restore();
    };
    // Pokaz biegnie raz, na wejściu.
  }, []);
  // Zegar pokazu żyje w pętli klatek; ukryta karta go zatrzymuje, więc napisy i tak przychodzą po czasie.
  useEffect(() => {
    const timer = setTimeout(() => setStep("done"), 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section className="relative -mx-4 -mt-[var(--top)] flex min-h-72 grow flex-col px-4 pt-[var(--top)]" onPointerDown={() => void (skip.current = true)}>
      <Film draw={draw} still={reducedMotion} className="absolute inset-0 size-full" label={hung.length ? `Połów: ${hung.map((f) => rybySpecies(f.species).name).join(", ")}` : "Na żerdzi wisi stary but"} />
      <h1 className="pointer-events-none relative text-center text-3xl font-extrabold tracking-tight">{title}</h1>
      <div className="absolute bottom-1.5 left-4 grid max-w-[calc(100%-8rem)] justify-items-start gap-1.5">{children}</div>
    </section>
  );
}
const firstStep = (): Step => (reducedMotion ? "done" : "hang");
/** Ile ryb nie zmieściło się na żerdzi. */
export const More = ({ n }: { n: number }) =>
  n > 0 && (
    <p className="rounded-chip bg-bg/85 px-3 py-1.5 text-sm font-bold">
      i jeszcze <span className="font-mono tabular-nums">{n}</span>
    </p>
  );

/** Koniec wyprawy: połów na żerdzi, zarobek w wiadrze i to, na co teraz zbieram. Przyciski działają od razu, a dotknięcie sceny pomija pokaz. */
export function Koniec({ run, water, kept, coins, gear, album, onPort, onShop, onAgain }: Props) {
  const { hung, more } = useMemo(() => rack(kept, run.best, run.landed), [kept, run]);
  const [step, setStep] = useState<Step>(firstStep);

  const fresh = [...new Set(kept.filter((f) => f.fresh).map((f) => f.species))];
  const poured = step !== "hang";
  const done = step === "done";
  const goal = bestOffer(gear, coins);
  const share = (n: number) => (goal ? Math.min(1, Math.max(0, n / goal.price)) : 0);
  const { best } = run;

  return (
    <>
      <Zerdz title="Koniec wyprawy" hung={hung} water={water} coins={run.coins} onStep={setStep}>
        <More n={more} />
        {fresh.length > 0 && done && <News names={fresh} />}
      </Zerdz>

      {best ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="label">Najcenniejsza</p>
            <p className="text-lg leading-tight font-extrabold">{rybySpecies(best.species).name}</p>
            <p className="flex min-h-6 items-center gap-1.5 font-mono text-sm font-bold whitespace-nowrap tabular-nums">
              {cm(best.mm)}
              <RybyMedal species={best.species} mm={best.mm} short />
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-4xl leading-none font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]" aria-label={`Zarobek: ${money(run.coins)}`} role="img">
              +{poured ? <CountUp to={run.coins} show={money} /> : 0}
            </p>
            <p className="mt-1.5 text-sm text-fg-muted">
              {plural(run.coins, "moneta", "monety", "monet").split(" ")[1]} · wyciągnięte{" "}
              <span className="font-mono font-bold text-fg tabular-nums">
                {run.landed}/{run.casts}
              </span>
            </p>
          </div>
        </div>
      ) : (
        <div className="text-center" role="status">
          <p className="text-xl font-extrabold">Tym razem tylko but</p>
          <p className="text-fg-muted">Ryby były szybsze. Na rozgrzewkę najlepszy jest mały cień.</p>
        </div>
      )}

      {goal ? (
        <button type="button" className="tile press flex w-full items-center gap-3 p-3 text-left" onClick={onShop}>
          <GearIcon item={goal.item} level={goal.level} size={48} />
          <span className="grid min-w-0 grow gap-1.5">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate font-bold">{goal.name}</span>
              <span className={`shrink-0 text-sm ${goal.missing ? "text-fg-muted" : "font-bold text-success"}`}>
                {goal.missing ? (
                  <>
                    brakuje <Price n={goal.missing} />
                  </>
                ) : (
                  "Stać cię"
                )}
              </span>
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-line-2" aria-hidden>
              <span className={`block h-full origin-left rounded-full transition-transform duration-700 ease-settle ${goal.missing ? "bg-fg" : "bg-success"}`} style={{ transform: `scaleX(${share(poured ? coins : coins - run.coins)})` }} />
            </span>
          </span>
          <CaretRight size={20} weight="bold" className="shrink-0 text-fg-muted" aria-hidden />
        </button>
      ) : (
        nearestMedal(album) && <div className="tile flex items-center gap-3 p-3">
          <Medal size={24} className="shrink-0 text-fg-muted" aria-hidden />
          <NextMedal entries={album} />
        </div>
      )}

      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-ghost grow basis-0" onClick={onPort}>
          Do portu
        </button>
        <button type="button" className="btn btn-primary grow basis-0" onClick={onAgain}>
          {FISH_IN[water]}
        </button>
      </StickyBar>
    </>
  );
}

/** Nowe gatunki tej wyprawy: wołają do albumu, gdzie zapalą się przy pierwszej wizycie. */
const News = ({ names }: { names: readonly RybySpeciesId[] }) => (
  <p className="animate-[stone-pop_0.35s_ease-out] rounded-chip bg-bg px-3 py-1.5 text-sm font-bold text-success" role="status">
    {names.length === 1 ? "Nowy gatunek" : "Nowe gatunki"}: {names.map((id) => rybySpecies(id).name).join(", ")}
  </p>
);
