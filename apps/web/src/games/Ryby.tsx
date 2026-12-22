import { RYBY_CASTS, type RybyAction, type RybyCatch, type RybyEvent, type RybyHaulFish, type RybyPlayerState, type RybySize, rybySpecies, type RybyTemperament } from "@kwadrans/games";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { savedNick } from "../net.ts";
import { plural } from "../screens/format.ts";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { RYBY_FISH } from "./colors.ts";
import { FISH_BODY, FISH_TAIL, FISH_WIDTH } from "./rybyDraw.ts";
import { LOST } from "./rybyFight.ts";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { Hol, Water } from "./RybyHol.tsx";
import { LESSON_PICK } from "./rybyNauka.ts";
import { type Answer, readPending, rybyNet, writePending } from "./rybyNet.ts";
import { isTrophy, praise } from "./rybyShow.ts";

// „Na ryby” na zapisie z serwera (faza 27), na razie pod ukrytym adresem /dev/ryby. Ekran tylko pokazuje stan i wysyła akcje.

/** Tyle dobiegają monety za złowioną rybę. */
const COUNT_MS = 500;
const OFFLINE = "Brak połączenia, próbuję dalej…";

type Trip = NonNullable<RybyPlayerState["save"]["trip"]>;
type Casts = (RybyCatch | null)[];

const SHADOW_NAME: Record<RybySize, string> = { small: "Mały cień", medium: "Średni cień", big: "Duży cień" };
/** Długość w centymetrach, po polsku. */
const cm = (mm: number) => `${(mm / 10).toLocaleString("pl")} cm`;
/** Samo słowo, bo liczba obok dobiega osobno. */
const coinWord = (n: number) => plural(n, "moneta", "monety", "monet").split(" ")[1];
const sum = (casts: Casts) => casts.reduce((all, c) => all + (c?.coins ?? 0), 0);
/** Sposób pływania zdradza temperament. `label` mówi to samo czytnikowi ekranu. */
const SWIM: Record<RybyTemperament, { className: string; label: string }> = {
  calm: { className: "animate-[ryby-calm_10s_ease-in-out_infinite]", label: "płynie spokojnie" },
  jerky: { className: "animate-[ryby-jerky_5s_ease-out_infinite]", label: "płynie zrywami" },
  diver: { className: "animate-[ryby-diver_8s_ease-in-out_infinite]", label: "co chwilę nurkuje" },
  stubborn: { className: "animate-[ryby-stubborn_7s_ease-in-out_infinite]", label: "prawie stoi w miejscu" },
};

function Shadow({ size, className = "" }: { size: RybySize; className?: string }) {
  return (
    <svg viewBox="0 0 100 40" width={FISH_WIDTH[size]} className={`fill-bg/80 ${className}`} aria-hidden>
      <path d={FISH_BODY + FISH_TAIL} />
    </svg>
  );
}

function Pick({ trip, busy, onPick }: { trip: Trip; busy: boolean; onPick: (size: RybySize) => void }) {
  return (
    <Water>
      <div className="absolute inset-0 flex flex-col">
        {trip.shadows.map(({ size, temperament, unseen }, i) => (
          <button
            key={size}
            type="button"
            disabled={busy}
            className="@container relative min-h-12 w-full grow overflow-hidden text-left"
            aria-label={`${SHADOW_NAME[size]}, ${SWIM[temperament].label}${unseen ? ", nowy gatunek" : ""}`}
            onClick={() => onPick(size)}
          >
            {/* Przesunięcie w czasie, żeby cienie nie płynęły równo. */}
            <span className={`absolute top-1/2 left-0 -mt-5 block w-fit ${SWIM[temperament].className}`} style={{ animationDelay: `${-1.7 * (i + 1) - trip.catches.length}s` }}>
              <Shadow size={size} />
            </span>
            {unseen && (
              <span className="absolute right-3 bottom-2 rounded-chip bg-bg px-2 py-1 text-xs font-bold" aria-hidden>
                Nie ma w albumie
              </span>
            )}
          </button>
        ))}
      </div>
    </Water>
  );
}

/** Monety dobiegają do wyniku; przy ograniczonym ruchu stoją od razu. */
function CountUp({ to }: { to: number }) {
  const [shown, setShown] = useState(reducedMotion ? to : 0);
  useEffect(() => {
    if (reducedMotion) return;
    const start = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      const p = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setShown(Math.round(to * easeOut(p)));
      if (p < 1) raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{shown}</>;
}

type Result = { casts: Casts; event: RybyEvent | null; distance: number; reloaded: boolean };

function Outcome({ casts, event, distance, reloaded }: Result) {
  const fish = casts[casts.length - 1];
  const extra = reloaded ? null : praise(casts, distance);
  const [title, reason] = fish
    ? [rybySpecies(fish.species).name, cm(fish.mm)]
    : reloaded
      ? ["Ryba uciekła", "Strona zamknęła się w trakcie holu."]
      : event?.type === "lost"
        ? LOST[event.reason]
        : ["Ryba uciekła", ""];
  return (
    <Water>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center" role="status">
        {fish ? <CaughtFish fish={fish} /> : <Shadow size="medium" className="opacity-50" />}
        <p className="mt-2 text-2xl font-extrabold">{title}</p>
        <p className={fish ? "font-mono text-lg font-bold tabular-nums" : ""}>{reason}</p>
        {fish && (
          <p className="font-mono text-4xl font-bold tabular-nums" aria-label={`Monety: ${fish.coins}`}>
            +<CountUp to={fish.coins} /> <span className="text-lg">{coinWord(fish.coins)}</span>
          </p>
        )}
        {extra && <p className={`mt-1 animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-4 py-2 font-bold ${fish ? "text-success" : ""}`}>{extra}</p>}
      </div>
    </Water>
  );
}

function CaughtFish({ fish }: { fish: RybyCatch }) {
  const { size, temperament } = rybySpecies(fish.species);
  const colors = RYBY_FISH[temperament];
  return (
    <svg viewBox="0 0 100 40" width={FISH_WIDTH[size] * 1.3} className={isTrophy(fish) ? "animate-[record-pop_0.6s_ease-out]" : ""} style={{ "--glow": "var(--color-success)" } as CSSProperties} aria-hidden>
      <clipPath id="ryby-body">
        <path d={FISH_BODY} />
      </clipPath>
      <path d={FISH_TAIL} fill={colors.fin} />
      <path d={FISH_BODY} fill={colors.body} />
      <ellipse cx="62" cy="36" rx="42" ry="12" fill={colors.belly} clipPath="url(#ryby-body)" />
      <circle cx="85" cy="16" r="2.6" className="fill-bg" />
    </svg>
  );
}

function Summary({ casts }: { casts: Casts }) {
  const best = casts.filter((c) => c !== null).sort((a, b) => b.coins - a.coins)[0];
  return (
    <section className="flex grow flex-col gap-3.5">
      <div className="tile p-4 text-center">
        <p className="label">Cała wyprawa</p>
        <p className="mt-1 font-mono text-4xl font-bold tabular-nums">
          +{sum(casts)} <span className="text-lg">{coinWord(sum(casts))}</span>
        </p>
      </div>
      <div className="tile p-4">
        <p className="label">Najcenniejsza ryba</p>
        {best ? (
          <p className="mt-2 flex items-center justify-between gap-3 font-bold">
            {rybySpecies(best.species).name}
            <span className="font-mono tabular-nums">{cm(best.mm)}</span>
          </p>
        ) : (
          <p className="mt-2">Tym razem żadna</p>
        )}
      </div>
      <ol className="grid grid-cols-5 gap-2" aria-label="Kolejne rzuty">
        {casts.map((c, i) => (
          <li key={i} className={`rounded-chip bg-surface py-3 text-center font-mono font-bold tabular-nums ${c ? "" : "text-fg-muted"}`}>
            {c?.coins ?? 0}
          </li>
        ))}
      </ol>
    </section>
  );
}

const Hud = ({ cast, coins }: { cast: number; coins: number }) => (
  <Stats
    items={[
      { label: "Rzut", value: `${cast}/${RYBY_CASTS}` },
      { label: "Monety", value: <span key={coins} className="animate-[stone-pop_0.35s_ease-out]">{coins}</span> },
    ]}
  />
);
const Action = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: string }) => (
  <StickyBar className="mt-auto">
    <button type="button" className="btn btn-primary w-full" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  </StickyBar>
);
const Note = ({ children }: { children: ReactNode }) => (
  <StickyBar className="mt-auto">
    <p className="flex min-h-13.5 w-full items-center justify-center text-center font-semibold" role="status">
      {children}
    </p>
  </StickyBar>
);

/** `idle`: wybór cienia albo brzeg, zależnie od stanu z serwera. `casts` to rzuty wyprawy sprzed tego holu. */
type Phase =
  | { type: "loading" | "idle" | "broken" }
  | { type: "fight"; id: number; fish: RybyHaulFish; rod: number; waitMs: number; lesson: number | null; casts: Casts; ended: false | "landed" | "lost" }
  | ({ type: "outcome" } & Result)
  | { type: "summary"; casts: Casts };

/** Wynik holu z odpowiedzi serwera; null, gdy ten hol rozliczyło już inne urządzenie. */
function resultOf({ events, refusal }: Answer, before: Casts, distance: number, reloaded: boolean): Result | null {
  if (refusal) return null;
  const event = events[0] ?? null;
  const fish = event?.type === "caught" ? { species: event.species, mm: event.mm, coins: event.coins } : null;
  return { casts: [...before, fish], event, distance, reloaded: reloaded && !fish };
}

function Game() {
  const [state, setState] = useState<RybyPlayerState | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: "loading" });
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const answer = useRef<Promise<Answer> | null>(null);

  const send = async (action: RybyAction) => {
    const got = await rybyNet.send(action, savedNick() || "Wędkarz", () => setSlow(true));
    setSlow(false);
    return got;
  };
  const broken = () => setPhase({ type: "broken" });
  /** Po holu: pokazuje wynik, a gdy rozliczył go kto inny, wraca do bieżącego stanu. */
  const settle = (got: Answer, before: Casts, distance: number, reloaded = false) => {
    writePending(null);
    setState(got.state);
    const result = resultOf(got, before, distance, reloaded);
    setPhase(result ? { type: "outcome", ...result } : { type: "idle" });
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      const loaded = await rybyNet.load(() => alive && setSlow(true));
      if (!alive) return;
      setSlow(false);
      setState(loaded);
      const trip = loaded?.save.trip;
      if (!trip?.hooked) return setPhase({ type: "idle" });
      // Strona zamknęła się w trakcie holu: wysyłamy niepotwierdzony wynik, a bez niego oddajemy rybę.
      const pending = readPending();
      const { id } = trip.hooked;
      const got = await send({ type: "finish", haul: id, ticks: pending?.haul === id ? pending.ticks : [] });
      if (alive) settle(got, trip.catches, 100, pending?.haul !== id);
    })().catch(() => alive && broken());
    return () => void (alive = false);
  }, []);

  /** Akcja spoza holu; przycisk czeka na odpowiedź. */
  const act = async (action: RybyAction) => {
    setBusy(true);
    try {
      const { state: next } = await send(action);
      setState(next);
      const { trip, gear } = next.save;
      // Także po odmowie: gdy przepadła tylko odpowiedź, stan mówi, że ryba już czeka na haczyku.
      if (action.type === "pick" && trip?.hooked && trip.fish) {
        const { id, waitMs } = trip.hooked;
        setPhase({ type: "fight", id, fish: trip.fish, rod: gear.rod, waitMs, lesson: trip.lessons ? trip.catches.length : null, casts: trip.catches, ended: false });
      } else setPhase({ type: "idle" });
    } catch {
      broken();
    } finally {
      setBusy(false);
    }
  };

  const coins = state?.save.coins ?? 0;
  const trip = state?.save.trip ?? null;

  if (phase.type === "loading") return <Note>{slow ? OFFLINE : "Wczytuję…"}</Note>;
  if (phase.type === "broken")
    return (
      <>
        <p className="tile p-4">Nie udało się wczytać gry. Odśwież stronę.</p>
        <Action onClick={() => location.reload()}>Odśwież</Action>
      </>
    );
  if (phase.type === "fight")
    return (
      <>
        <Hud cast={phase.casts.length + 1} coins={coins} />
        <Hol
          key={phase.id}
          fish={phase.fish}
          rod={phase.rod}
          waitMs={phase.waitMs}
          lesson={phase.lesson}
          waiting={phase.ended && (slow ? OFFLINE : phase.ended === "landed" ? "Ważenie…" : "Chwila…")}
          onResult={(ticks) => {
            writePending({ haul: phase.id, ticks });
            answer.current = send({ type: "finish", haul: phase.id, ticks });
            // Błąd obsłuży `onEnd`; tu tylko nie może zostać bez opieki.
            answer.current.catch(() => {});
          }}
          onEnd={(distance) => {
            setPhase({ ...phase, ended: distance === 0 ? "landed" : "lost" });
            answer.current?.then((got) => settle(got, phase.casts, distance)).catch(broken);
          }}
        />
      </>
    );
  if (phase.type === "outcome") {
    const over = phase.casts.length === RYBY_CASTS;
    return (
      <>
        <Hud cast={phase.casts.length} coins={coins} />
        <Outcome {...phase} />
        <Action onClick={() => setPhase(over ? { type: "summary", casts: phase.casts } : { type: "idle" })}>{over ? "Wyniki" : "Dalej"}</Action>
      </>
    );
  }
  if (phase.type === "summary")
    return (
      <>
        <Summary casts={phase.casts} />
        <Action onClick={() => setPhase({ type: "idle" })}>Na brzeg</Action>
      </>
    );
  if (trip) {
    const cast = trip.catches.length;
    return (
      <>
        <Hud cast={cast + 1} coins={coins} />
        <Pick key={cast} trip={trip} busy={busy} onPick={(size) => void act({ type: "pick", size })} />
        <Note>{slow ? OFFLINE : (trip.lessons && LESSON_PICK[cast]) || "Wybierz cień"}</Note>
      </>
    );
  }
  return (
    <>
      <div className="tile p-4 text-center">
        <p className="label">Monety</p>
        <p className="mt-1 font-mono text-4xl font-bold tabular-nums">{coins}</p>
      </div>
      {slow && <p className="text-center font-semibold" role="status">{OFFLINE}</p>}
      <Action disabled={busy} onClick={() => void act({ type: "startTrip", water: "staw" })}>
        Łów w stawie
      </Action>
    </>
  );
}

export function Ryby() {
  return (
    <Screen dropped={false}>
      <header className="flex min-h-12 items-center">
        <h1 className="screen-title">Na ryby</h1>
      </header>
      <Game />
    </Screen>
  );
}
