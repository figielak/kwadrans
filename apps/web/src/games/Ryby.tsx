import {
  isRybyWaterOpen, RYBY_WATERS, type RybyAction, type RybyAlbumEntry, type RybyCatch, type RybyEvent, type RybyGear, type RybyHaulFish, type RybyPlayerState, type RybyRun, type RybySize, rybySpecies, type RybyWater,
} from "@kwadrans/games";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { savedNick } from "../net.ts";
import { plural } from "../screens/format.ts";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { FISH_BODY, FISH_TAIL, FISH_WIDTH } from "./rybyDraw.ts";
import { LOST } from "./rybyFight.ts";
import { Backdrop, type Shoot } from "./RybyFilm.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { createCamera, PANEL_IN } from "./rybyKamera.ts";
import { drawShore } from "./rybySprzet.ts";
import { RybyAlbum } from "./RybyAlbum.tsx";
import { Hol, Water } from "./RybyHol.tsx";
import { type Kept, Koniec } from "./RybyKoniec.tsx";
import { Port } from "./RybyPort.tsx";
import { useRoleta } from "./RybyRoleta.tsx";
import { Shop } from "./RybySklep.tsx";
import { RybyMedal } from "./RybyMedal.tsx";
import { CountUp } from "./RybyLicznik.tsx";
import { LESSON_PICK } from "./rybyNauka.ts";
import { writeSeen } from "./rybyAlbum.ts";
import { RybyKod } from "./RybyKod.tsx";
import { RybyStart } from "./RybyStart.tsx";
import { type Answer, isUnlinked, readPending, rybyNet, writePending } from "./rybyNet.ts";
import { Odslona } from "./RybyOdslona.tsx";
import { albumNews, cm, lookOf, praise } from "./rybyShow.ts";
import { Pool, SHADOW_NAME, SWIM_NAME } from "./RybyWoda.tsx";

// „Na ryby” na zapisie z serwera (faza 27), na razie pod ukrytym adresem /dev/ryby. Ekran tylko pokazuje stan i wysyła akcje.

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

/** Woda po straconej rybie: to samo miejsce co w holu, tylko przygaszone. */
function EmptyWater({ water, gear }: { water: RybyWater; gear: RybyGear }) {
  const camera = useMemo(() => createCamera("haul"), []);
  const draw = useCallback<Shoot>(
    (c, view) => {
      drawShore(c, water, gear, view, view.ink);
      c.globalAlpha = 0.5 * (reducedMotion ? 1 : Math.min(1, view.time / 0.3));
      c.fillStyle = view.ink.bg;
      c.fillRect(-20, -view.above, view.width + 40, view.height + view.above + view.below);
      c.globalAlpha = 1;
    },
    [water, gear],
  );
  return <Backdrop camera={camera} draw={draw} />;
}

type Result = { before: RybyRun; fish: RybyCatch | null; event: RybyEvent | null; distance: number; reloaded: boolean };

function Outcome({ before, fish, event, distance, reloaded, album, water, gear }: Result & { album: readonly RybyAlbumEntry[]; water: RybyWater; gear: RybyGear }) {
  const extra = reloaded ? null : ((fish && albumNews(fish, album)) ?? praise(before, fish, distance));
  const badge = extra && <p className={`mt-2 animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-4 py-2 font-bold ${fish ? "text-success" : ""}`}>{extra}</p>;
  if (fish)
    return (
      <Odslona fish={fish} gear={gear}>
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
      <EmptyWater water={water} gear={gear} />
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center" role="status">
        <Shadow size="medium" className="opacity-50" />
        <p className="mt-2 text-2xl font-extrabold">{title}</p>
        <p>{reason}</p>
        {badge}
      </div>
    </Water>
  );
}

/** `paid`: właśnie doszły monety; bez tego liczba stoi, bo pasek wraca na każdym ekranie. */
const Hud = ({ run, coins, paid = false }: { run: RybyRun; coins: number; paid?: boolean }) => (
  <Stats
    items={[
      { label: "Złowione", value: run.landed },
      { label: "Monety", value: <span className={paid ? "animate-[stone-pop_0.35s_ease-out]" : ""}>{coins}</span> },
    ]}
  />
);
/** Na dole wyboru: podpis wskazanego cienia i zarzucenie. Wysokość jest stała, żeby woda nie skakała po dotknięciu. */
function Cast({ trip, chosen, rod, note, busy, onCast }: { trip: Trip; chosen: RybySize | null; rod: number; note: string | null; busy: boolean; onCast: () => void }) {
  const shadow = trip.shadows.find((s) => s.size === chosen);
  const look = shadow && lookOf(trip.water, shadow.size, rod);
  return (
    <StickyBar className={`mt-auto flex-col ${trip.casts ? "" : PANEL_IN}`}>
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
  | { type: "fight"; water: RybyWater; id: number; fish: RybyHaulFish; gear: RybyGear; waitMs: number; lesson: number | null; before: RybyRun; ended: false | "landed" | "lost" }
  | ({ type: "outcome" } & Result)
  | { type: "summary"; run: Trip };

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
  /** Ryby tej wyprawy od wczytania strony; zapis pamięta tylko najcenniejszą. */
  const [kept, setKept] = useState<readonly Kept[]>([]);
  /** Każde wejście do gry zaczyna się od karty; stan wczytuje się i rozlicza pod nią. */
  const [start, setStart] = useState(true);
  const answer = useRef<Promise<Answer> | null>(null);
  /** Monety, z którymi gracz wypłynął: po powrocie port dolicza zarobek na jego oczach. */
  const [purse, setPurse] = useState<number | null>(null);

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
    const fish = result?.fish;
    if (fish) setKept((all) => [...(before.casts ? all : []), { ...fish, fresh: got.state.album.some((e) => e.species === fish.species && e.count === 1) }]);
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
    if (action.type === "startTrip") setKept([]);
    // Wybrany cień musi dotrwać do zmiany ekranu: hol zaczyna od jego miejsca.
    if (action.type !== "pick") setChosen(null);
    try {
      const { state: next } = await send(action);
      setState(next);
      const { trip, gear } = next.save;
      // Także po odmowie: gdy przepadła tylko odpowiedź, stan mówi, że ryba już czeka na haczyku.
      if (action.type === "pick" && trip?.hooked && trip.fish) {
        const { id, waitMs } = trip.hooked;
        setPhase({ type: "fight", water: trip.water, id, fish: trip.fish, gear, waitMs, lesson: trip.lessons ? trip.casts : null, before: trip, ended: false });
      } else setPhase({ type: "idle" });
      return next;
    } catch (error) {
      broken(error);
      return null;
    } finally {
      setBusy(false);
      setChosen(null);
    }
  };

  const coins = state?.save.coins ?? 0;
  const trip = state?.save.trip ?? null;
  const gear = state?.save.gear ?? START;
  const album = state?.album ?? [];
  const note = slow ? OFFLINE : null;

  /** Inna karta na tym urządzeniu; null to nowa. */
  const change = (next: RybyPlayerState | null) => {
    // Niepotwierdzony hol należał do poprzedniego profilu; numery holów mogą się powtarzać.
    writePending(null);
    writeSeen(next?.album ?? []);
    setStart(false);
    setKept([]);
    open(next).catch(broken);
  };
  /** Wyprawa prosto z albumu albo sklepu. */
  const sailTo = (water: RybyWater) => {
    setPicked(water);
    setPurse(coins);
    onView("game");
    void act({ type: "startTrip", water });
  };
  if (view === "album")
    return (
      <RybyAlbum
        album={album}
        gear={gear}
        onBack={() => onView("game")}
        onShop={() => onView("shop")}
        onSail={sailTo}
      />
    );
  if (view === "move")
    return (
      <RybyKod
        state={state}
        onBack={() => onView("game")}
        onProfile={(next) => {
          onView("game");
          change(next);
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
        onBack={() => {
          setPhase({ type: "idle" });
          onView("game");
        }}
        onMove={() => {
          setPhase({ type: "idle" });
          onView("move");
        }}
        onSail={sailTo}
        // Po zgubionej odpowiedzi powtórka dostaje odmowę, więc o zakupie mówi stan, a nie zdarzenie.
        onBuy={async (item, level) => ((await act({ type: "buy", item, level }))?.save.gear[item] ?? 0) >= level}
      />
    );
  const gone = phase.type === "unlinked";
  if (gone || (start && phase.type !== "loading" && phase.type !== "broken"))
    return (
      <RybyStart
        state={state}
        gone={gone}
        onGo={() => (gone ? change(null) : setStart(false))}
        onCode={() => onView("move")}
        onFresh={() => change(null)}
        onError={broken}
      />
    );
  if (phase.type === "summary") {
    // Zarobek doliczył się tutaj, więc port nie liczy go drugi raz.
    const leave = (to: () => void) => () => {
      setPurse(null);
      setPhase({ type: "idle" });
      to();
    };
    const { run } = phase;
    return (
      <Koniec
        run={run}
        water={run.water}
        kept={kept}
        coins={coins}
        gear={gear}
        album={album}
        onPort={leave(() => {})}
        // Podsumowanie zostaje pod roletą; zamyka je dopiero wyjście ze sklepu.
        onShop={() => {
          setPurse(null);
          onView("shop");
        }}
        onAgain={leave(() => sailTo(run.water))}
      />
    );
  }
  return (
    <>
      <header className="flex min-h-12 items-center">
        <h1 className="screen-title">Na ryby</h1>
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
    if (phase.type === "fight")
      return (
        <>
          <Hud run={phase.before} coins={coins} />
          <Hol
            key={phase.id}
            water={phase.water}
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
          {trip && <Hud run={trip} coins={coins} paid={!!phase.fish} />}
          <Outcome {...phase} album={album} water={trip?.water ?? "staw"} gear={gear} />
          <Action onClick={() => setPhase({ type: "idle" })}>Dalej</Action>
        </>
      );
    if (trip) {
      const leave = async () => {
        await act({ type: "leaveTrip" });
        if (trip.casts) setPhase((now) => (now.type === "idle" ? { type: "summary", run: trip } : now));
      };
      return (
        <>
          {/* Panele wjeżdżają tylko po wypłynięciu, a nie po każdym rzucie. */}
          <div className={`flex items-stretch gap-2.5 ${trip.casts ? "" : PANEL_IN}`}>
            <div className="grow">
              <Hud run={trip} coins={coins} />
            </div>
            <button type="button" className="btn btn-ghost min-h-12 bg-bg px-4" disabled={busy} onClick={() => void leave()}>
              Do portu
            </button>
          </div>
          <Pool key={trip.casts} trip={trip} gear={gear} chosen={chosen} busy={busy} onChoose={setChosen} />
          <Cast trip={trip} chosen={chosen} rod={gear.rod} note={note} busy={busy} onCast={() => chosen && void act({ type: "pick", size: chosen })} />
        </>
      );
    }
    // Zarobek dolicza się raz, a nie po każdym powrocie z albumu.
    const leavePort = (next: View) => {
      setPurse(null);
      onView(next);
    };
    const water = picked && isRybyWaterOpen(picked, gear) ? picked : RYBY_WATERS[gear.boat - 1];
    return (
      <Port
        coins={coins}
        before={purse ?? coins}
        gear={gear}
        album={album}
        water={water}
        busy={busy}
        note={note}
        onWater={setPicked}
        onAlbum={() => leavePort("album")}
        onShop={() => leavePort("shop")}
        onMove={() => leavePort("move")}
        onStart={() => {
          setPurse(coins);
          void act({ type: "startTrip", water });
        }}
      />
    );
  }
}

export function Ryby() {
  const [view, setView] = useState<View>("game");
  const { element, roll } = useRoleta();
  /** Do sklepu i ze sklepu przechodzi się pod roletą. */
  const go = (next: View) => (next === "shop" || view === "shop" ? roll(() => setView(next)) : setView(next));
  return (
    <>
      <Screen name={view === "game" ? "ryby" : `ryby-${view}`} dropped={false}>
        <Game view={view} onView={go} />
      </Screen>
      {element}
    </>
  );
}
