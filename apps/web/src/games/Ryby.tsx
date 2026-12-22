import {
  isRybyWaterOpen, RYBY_WATERS, type RybyAction, type RybyAlbumEntry, type RybyCatch, type RybyEvent, type RybyGear, type RybyHaulFish, type RybyPlayerState, type RybyRun, type RybySize, rybySpecies, type RybyWater,
} from "@kwadrans/games";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { savedNick } from "../net.ts";
import { plural } from "../screens/format.ts";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { FISH_BODY, FISH_TAIL, FISH_WIDTH } from "./rybyDraw.ts";
import { LOST } from "./rybyFight.ts";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { RybyAlbum } from "./RybyAlbum.tsx";
import { Hol, Water } from "./RybyHol.tsx";
import { Coins, Port, Shop } from "./RybyPort.tsx";
import { RybyMedal } from "./RybyMedal.tsx";
import { LESSON_PICK } from "./rybyNauka.ts";
import { RybyKod } from "./RybyKod.tsx";
import { type Answer, isUnlinked, readPending, rybyNet, writePending } from "./rybyNet.ts";
import { Odslona } from "./RybyOdslona.tsx";
import { albumNews, cm, lookOf, praise } from "./rybyShow.ts";
import { Pool, SHADOW_NAME, SWIM_NAME } from "./RybyWoda.tsx";

// „Na ryby” na zapisie z serwera (faza 27), na razie pod ukrytym adresem /dev/ryby. Ekran tylko pokazuje stan i wysyła akcje.

/** Tyle dobiegają monety za złowioną rybę. */
const COUNT_MS = 500;
const OFFLINE = "Brak połączenia, próbuję dalej…";

type Trip = NonNullable<RybyPlayerState["save"]["trip"]>;
/** Samo słowo, bo liczba obok dobiega osobno. */
const coinWord = (n: number) => plural(n, "moneta", "monety", "monet").split(" ")[1];

function Shadow({ size, className = "" }: { size: RybySize; className?: string }) {
  return (
    <svg viewBox="0 0 100 40" width={FISH_WIDTH[size]} className={`fill-bg/80 ${className}`} aria-hidden>
      <path d={FISH_BODY + FISH_TAIL} />
    </svg>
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

type Result = { before: RybyRun; fish: RybyCatch | null; event: RybyEvent | null; distance: number; reloaded: boolean };

function Outcome({ before, fish, event, distance, reloaded, album }: Result & { album: readonly RybyAlbumEntry[] }) {
  const extra = reloaded ? null : ((fish && albumNews(fish, album)) ?? praise(before, fish, distance));
  const badge = extra && <p className={`mt-2 animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-4 py-2 font-bold ${fish ? "text-success" : ""}`}>{extra}</p>;
  if (fish)
    return (
      <Odslona fish={fish}>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-3">
          <span className="font-mono text-lg font-bold tabular-nums">{cm(fish.mm)}</span>
          <RybyMedal species={fish.species} mm={fish.mm} />
        </p>
        <p className="mt-1 font-mono text-4xl font-bold tabular-nums" aria-label={`Monety: ${fish.coins}`}>
          +<CountUp to={fish.coins} /> <span className="text-lg">{coinWord(fish.coins)}</span>
        </p>
        {badge}
      </Odslona>
    );
  const [title, reason] = reloaded ? ["Ryba uciekła", "Strona zamknęła się w trakcie holu."] : event?.type === "lost" ? LOST[event.reason] : ["Ryba uciekła", ""];
  return (
    <Water>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center" role="status">
        <Shadow size="medium" className="opacity-50" />
        <p className="mt-2 text-2xl font-extrabold">{title}</p>
        <p>{reason}</p>
        {badge}
      </div>
    </Water>
  );
}

function Summary({ run: { casts, landed, coins, best } }: { run: RybyRun }) {
  return (
    <section className="flex grow flex-col gap-3.5">
      <div className="tile p-4 text-center">
        <p className="label">Cała wyprawa</p>
        <p className="mt-1 font-mono text-4xl font-bold tabular-nums">
          +{coins} <span className="text-lg">{coinWord(coins)}</span>
        </p>
        <p className="mt-1">
          Wyciągnięte: {landed} z {casts}
        </p>
      </div>
      {best && (
        <div className="tile p-4">
          <p className="label">Najcenniejsza ryba</p>
          <p className="mt-2 flex items-center justify-between gap-3 font-bold">
            {rybySpecies(best.species).name}
            <span className="font-mono tabular-nums">{cm(best.mm)}</span>
          </p>
        </div>
      )}
    </section>
  );
}

const Hud = ({ run, coins }: { run: RybyRun; coins: number }) => (
  <Stats
    items={[
      { label: "Złowione", value: run.landed },
      { label: "Monety", value: <span key={coins} className="animate-[stone-pop_0.35s_ease-out]">{coins}</span> },
    ]}
  />
);
/** Na dole wyboru: podpis wskazanego cienia i zarzucenie. Wysokość jest stała, żeby woda nie skakała po dotknięciu. */
function Cast({ trip, chosen, rod, note, busy, onCast }: { trip: Trip; chosen: RybySize | null; rod: number; note: string | null; busy: boolean; onCast: () => void }) {
  const shadow = trip.shadows.find((s) => s.size === chosen);
  const look = shadow && lookOf(trip.water, shadow.size, rod);
  return (
    <StickyBar className="mt-auto flex-col">
      <div className="grid min-h-12 w-full content-center text-center" role="status">
        {note || !shadow || !look ? (
          <p className="font-semibold">{note ?? ((trip.lessons && LESSON_PICK[trip.casts]) || "Dotknij ryby, którą chcesz złowić")}</p>
        ) : (
          <>
            <p className="font-bold">
              {SHADOW_NAME[shadow.size]} · {look.coins.join("-")} monet
            </p>
            <p className={`text-sm ${look.heavy ? "text-warning-text" : "text-fg-muted"}`}>{look.heavy ? "Za ciężka na tę wędkę, może się zerwać" : SWIM_NAME[shadow.temperament]}</p>
          </>
        )}
      </div>
      <button type="button" className="btn btn-primary w-full" disabled={busy || !shadow} onClick={onCast}>
        Zarzuć
      </button>
    </StickyBar>
  );
}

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

/** `idle`: woda albo port, zależnie od stanu z serwera. `unlinked`: inne urządzenie odłączyło to. `before`: wyprawa sprzed tego holu. */
type Phase =
  | { type: "loading" | "idle" | "broken" | "unlinked" }
  | { type: "fight"; id: number; fish: RybyHaulFish; gear: RybyGear; waitMs: number; lesson: number | null; before: RybyRun; ended: false | "landed" | "lost" }
  | ({ type: "outcome" } & Result)
  | { type: "summary"; run: RybyRun };

/** Wynik holu z odpowiedzi serwera; null, gdy ten hol rozliczyło już inne urządzenie. */
function resultOf({ events, refusal }: Answer, before: RybyRun, distance: number, reloaded: boolean): Result | null {
  if (refusal) return null;
  const event = events[0] ?? null;
  const fish = event?.type === "caught" ? { species: event.species, mm: event.mm, coins: event.coins } : null;
  return { before, fish, event, distance, reloaded: reloaded && !fish };
}

type View = "game" | "album" | "shop" | "move";
const START: RybyGear = { rod: 1, float: 1, boat: 1, sonar: 1 };

function Game({ view, onView }: { view: View; onView: (view: View) => void }) {
  const [state, setState] = useState<RybyPlayerState | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: "loading" });
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [chosen, setChosen] = useState<RybySize | null>(null);
  /** Wybrane łowisko; bez wyboru najdalsze, na które dopływa łódka. */
  const [picked, setPicked] = useState<RybyWater | null>(null);
  const answer = useRef<Promise<Answer> | null>(null);

  const send = async (action: RybyAction) => {
    const got = await rybyNet.send(action, savedNick() || "Wędkarz", () => setSlow(true));
    setSlow(false);
    return got;
  };
  const broken = (error?: unknown) => {
    if (!isUnlinked(error)) return setPhase({ type: "broken" });
    writePending(null);
    setState(null);
    setPhase({ type: "unlinked" });
  };
  /** Po holu: pokazuje wynik, a gdy rozliczył go kto inny, wraca do bieżącego stanu. */
  const settle = (got: Answer, before: RybyRun, distance: number, reloaded = false) => {
    writePending(null);
    setState(got.state);
    const result = resultOf(got, before, distance, reloaded);
    setPhase(result ? { type: "outcome", ...result } : { type: "idle" });
  };

  /** Stan wczytany z serwera, także po przełączeniu na inny profil. */
  const open = async (loaded: RybyPlayerState | null, alive = () => true) => {
    setState(loaded);
    setPicked(null);
    const trip = loaded?.save.trip;
    if (!trip?.hooked) return setPhase({ type: "idle" });
    // Strona zamknęła się w trakcie holu: wysyłamy niepotwierdzony wynik, a bez niego oddajemy rybę.
    setPhase({ type: "loading" });
    const pending = readPending();
    const { id } = trip.hooked;
    const got = await send({ type: "finish", haul: id, ticks: pending?.haul === id ? pending.ticks : [] });
    if (alive()) settle(got, trip, 100, pending?.haul !== id);
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      const loaded = await rybyNet.load(() => alive && setSlow(true));
      if (!alive) return;
      setSlow(false);
      await open(loaded, () => alive);
    })().catch((error) => alive && broken(error));
    return () => void (alive = false);
  }, []);

  /** Akcja spoza holu; przycisk czeka na odpowiedź. */
  const act = async (action: RybyAction): Promise<RybyPlayerState | null> => {
    setBusy(true);
    setChosen(null);
    try {
      const { state: next } = await send(action);
      setState(next);
      const { trip, gear } = next.save;
      // Także po odmowie: gdy przepadła tylko odpowiedź, stan mówi, że ryba już czeka na haczyku.
      if (action.type === "pick" && trip?.hooked && trip.fish) {
        const { id, waitMs } = trip.hooked;
        setPhase({ type: "fight", id, fish: trip.fish, gear, waitMs, lesson: trip.lessons ? trip.casts : null, before: trip, ended: false });
      } else setPhase({ type: "idle" });
      return next;
    } catch (error) {
      broken(error);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const coins = state?.save.coins ?? 0;
  const trip = state?.save.trip ?? null;
  const gear = state?.save.gear ?? START;
  const album = state?.album ?? [];
  const note = slow ? OFFLINE : null;

  if (view === "album") return <RybyAlbum album={album} onBack={() => onView("game")} />;
  if (view === "move")
    return (
      <RybyKod
        state={state}
        onBack={() => onView("game")}
        onProfile={(next) => {
          // Niepotwierdzony hol należał do poprzedniego profilu; numery holów mogą się powtarzać.
          writePending(null);
          onView("game");
          open(next).catch(broken);
        }}
        onError={(error) => {
          onView("game");
          broken(error);
        }}
      />
    );
  if (view === "shop" && phase.type !== "broken" && phase.type !== "unlinked")
    return (
      <Shop
        coins={coins}
        gear={gear}
        busy={busy}
        note={note}
        onBack={() => onView("game")}
        onMove={() => onView("move")}
        // Po zgubionej odpowiedzi powtórka dostaje odmowę, więc o zakupie mówi stan, a nie zdarzenie.
        onBuy={async (item, level) => ((await act({ type: "buy", item, level }))?.save.gear[item] ?? 0) >= level}
      />
    );
  const inPort = phase.type === "idle" && !trip;
  return (
    <>
      <header className="flex min-h-12 items-center justify-between gap-3">
        <h1 className="screen-title">Na ryby</h1>
        {inPort && <Coins coins={coins} />}
      </header>
      {stage()}
    </>
  );

  function stage() {
    if (phase.type === "loading") return <Note>{slow ? OFFLINE : "Wczytuję…"}</Note>;
    if (phase.type === "broken")
      return (
        <>
          <p className="tile p-4">Nie udało się wczytać gry. Odśwież stronę.</p>
          <Action onClick={() => location.reload()}>Odśwież</Action>
        </>
      );
    if (phase.type === "unlinked")
      return (
        <>
          <p className="tile p-4">To urządzenie zostało odłączone od postępu. Wpisz kod, żeby do niego wrócić, albo zacznij od nowa.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setPhase({ type: "idle" })}>
            Zacznij od nowa
          </button>
          <Action
            onClick={() => {
              setPhase({ type: "idle" });
              onView("move");
            }}
          >
            Wpisz kod
          </Action>
        </>
      );
    if (phase.type === "fight")
      return (
        <>
          <Hud run={phase.before} coins={coins} />
          <Hol
            key={phase.id}
            fish={phase.fish}
            gear={phase.gear}
            waitMs={phase.waitMs}
            lesson={phase.lesson}
            waiting={phase.ended && (slow ? OFFLINE : phase.ended === "landed" ? "Ważenie…" : "Chwila…")}
            onResult={(ticks) => {
              writePending({ haul: phase.id, ticks });
              const sent = (answer.current = send({ type: "finish", haul: phase.id, ticks }));
              // Błąd obsłuży `onEnd`; tu ryba po prostu zostaje cieniem.
              return sent.then(({ events: [event] }) => (event?.type === "caught" ? event.species : null), () => null);
            }}
            onEnd={(distance) => {
              setPhase({ ...phase, ended: distance === 0 ? "landed" : "lost" });
              answer.current?.then((got) => settle(got, phase.before, distance)).catch(broken);
            }}
          />
        </>
      );
    if (phase.type === "outcome")
      return (
        <>
          {trip && <Hud run={trip} coins={coins} />}
          <Outcome {...phase} album={album} />
          <Action onClick={() => setPhase({ type: "idle" })}>Dalej</Action>
        </>
      );
    if (phase.type === "summary")
      return (
        <>
          <Summary run={phase.run} />
          <Action onClick={() => setPhase({ type: "idle" })}>Do portu</Action>
        </>
      );
    if (trip) {
      const leave = async () => {
        await act({ type: "leaveTrip" });
        if (trip.casts) setPhase((now) => (now.type === "idle" ? { type: "summary", run: trip } : now));
      };
      return (
        <>
          <div className="flex items-stretch gap-2.5">
            <div className="grow">
              <Hud run={trip} coins={coins} />
            </div>
            <button type="button" className="btn btn-ghost min-h-12 px-4" disabled={busy} onClick={() => void leave()}>
              Do portu
            </button>
          </div>
          <Pool key={trip.casts} trip={trip} chosen={chosen} busy={busy} onChoose={setChosen} />
          <Cast trip={trip} chosen={chosen} rod={gear.rod} note={note} busy={busy} onCast={() => chosen && void act({ type: "pick", size: chosen })} />
        </>
      );
    }
    const water = picked && isRybyWaterOpen(picked, gear) ? picked : RYBY_WATERS[gear.boat - 1];
    return (
      <Port
        coins={coins}
        gear={gear}
        album={album}
        water={water}
        busy={busy}
        note={note}
        onWater={setPicked}
        onAlbum={() => onView("album")}
        onShop={() => onView("shop")}
        onMove={() => onView("move")}
        onStart={() => void act({ type: "startTrip", water })}
      />
    );
  }
}

export function Ryby() {
  const [view, setView] = useState<View>("game");
  return (
    <Screen name={view === "game" ? "ryby" : `ryby-${view}`} dropped={false}>
      <Game view={view} onView={setView} />
    </Screen>
  );
}
