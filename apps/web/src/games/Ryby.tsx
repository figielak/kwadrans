import {
  isRybyWaterOpen, RYBY_SPECIES, RYBY_WATERS, type RybyAction, type RybyAlbumEntry, type RybyCatch, type RybyEvent, type RybyHaulFish, type RybyPlayerState, type RybyRun, type RybySize, rybySpecies, type RybyWater,
} from "@kwadrans/games";
import { CaretRight, Lock } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { savedNick } from "../net.ts";
import { plural } from "../screens/format.ts";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { FISH_BODY, FISH_TAIL, FISH_WIDTH } from "./rybyDraw.ts";
import { LOST } from "./rybyFight.ts";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { RybyAlbum } from "./RybyAlbum.tsx";
import { Hol, Water } from "./RybyHol.tsx";
import { RybyMedal } from "./RybyMedal.tsx";
import { LESSON_PICK } from "./rybyNauka.ts";
import { type Answer, readPending, rybyNet, writePending } from "./rybyNet.ts";
import { Odslona } from "./RybyOdslona.tsx";
import { albumNews, cm, lookOf, praise, WATER_NAME } from "./rybyShow.ts";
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

const BOAT_NEEDED: Record<RybyWater, string> = { staw: "", jezioro: "Potrzebna łódź wiosłowa", glebina: "Potrzebna łódź motorowa" };

/** Brzeg: wybór łowiska. Zastępnik portu ze sklepem (27-11). */
function Shore({ save, album, busy, onAlbum, onStart }: { save: RybyPlayerState["save"] | undefined; album: readonly RybyAlbumEntry[]; busy: boolean; onAlbum: () => void; onStart: (water: RybyWater) => void }) {
  return (
    <>
      <div className="tile p-4 text-center">
        <p className="label">Monety</p>
        <p className="mt-1 font-mono text-4xl font-bold tabular-nums">{save?.coins ?? 0}</p>
      </div>
      <button type="button" data-spot="album" className="tile press flex min-h-16 items-center justify-between gap-3 p-4 text-left" onClick={onAlbum}>
        <span className="text-lg font-bold">Album</span>
        <span className="flex items-center gap-2 font-mono font-bold tabular-nums">
          {album.length}/{RYBY_SPECIES.length}
          <CaretRight size={22} weight="bold" aria-hidden />
        </span>
      </button>
      <h2 className="section-title">Gdzie łowisz?</h2>
      <ul className="grid gap-2.5">
        {RYBY_WATERS.map((water) => {
          const open = save ? isRybyWaterOpen(water, save.gear) : water === "staw";
          return (
            <li key={water}>
              <button type="button" className="tile flex min-h-16 w-full items-center justify-between gap-3 p-4 text-left disabled:opacity-60" disabled={busy || !open} onClick={() => onStart(water)}>
                <span>
                  <span className="block text-lg font-bold">{WATER_NAME[water]}</span>
                  {!open && <span className="block text-sm text-fg-muted">{BOAT_NEEDED[water]}</span>}
                </span>
                {open ? <CaretRight size={22} weight="bold" aria-hidden /> : <Lock size={22} aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
    </>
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

/** `idle`: woda albo brzeg, zależnie od stanu z serwera. `before`: wyprawa sprzed tego holu. */
type Phase =
  | { type: "loading" | "idle" | "broken" }
  | { type: "fight"; id: number; fish: RybyHaulFish; rod: number; waitMs: number; lesson: number | null; before: RybyRun; ended: false | "landed" | "lost" }
  | ({ type: "outcome" } & Result)
  | { type: "summary"; run: RybyRun };

/** Wynik holu z odpowiedzi serwera; null, gdy ten hol rozliczyło już inne urządzenie. */
function resultOf({ events, refusal }: Answer, before: RybyRun, distance: number, reloaded: boolean): Result | null {
  if (refusal) return null;
  const event = events[0] ?? null;
  const fish = event?.type === "caught" ? { species: event.species, mm: event.mm, coins: event.coins } : null;
  return { before, fish, event, distance, reloaded: reloaded && !fish };
}

function Game({ onAlbum }: { onAlbum: (album: readonly RybyAlbumEntry[]) => void }) {
  const [state, setState] = useState<RybyPlayerState | null>(null);
  const [phase, setPhase] = useState<Phase>({ type: "loading" });
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [chosen, setChosen] = useState<RybySize | null>(null);
  const answer = useRef<Promise<Answer> | null>(null);

  const send = async (action: RybyAction) => {
    const got = await rybyNet.send(action, savedNick() || "Wędkarz", () => setSlow(true));
    setSlow(false);
    return got;
  };
  const broken = () => setPhase({ type: "broken" });
  /** Po holu: pokazuje wynik, a gdy rozliczył go kto inny, wraca do bieżącego stanu. */
  const settle = (got: Answer, before: RybyRun, distance: number, reloaded = false) => {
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
      if (alive) settle(got, trip, 100, pending?.haul !== id);
    })().catch(() => alive && broken());
    return () => void (alive = false);
  }, []);

  /** Akcja spoza holu; przycisk czeka na odpowiedź. */
  const act = async (action: RybyAction) => {
    setBusy(true);
    setChosen(null);
    try {
      const { state: next } = await send(action);
      setState(next);
      const { trip, gear } = next.save;
      // Także po odmowie: gdy przepadła tylko odpowiedź, stan mówi, że ryba już czeka na haczyku.
      if (action.type === "pick" && trip?.hooked && trip.fish) {
        const { id, waitMs } = trip.hooked;
        setPhase({ type: "fight", id, fish: trip.fish, rod: gear.rod, waitMs, lesson: trip.lessons ? trip.casts : null, before: trip, ended: false });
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
        <Hud run={phase.before} coins={coins} />
        <Hol
          key={phase.id}
          fish={phase.fish}
          rod={phase.rod}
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
        <Outcome {...phase} album={state?.album ?? []} />
        <Action onClick={() => setPhase({ type: "idle" })}>Dalej</Action>
      </>
    );
  if (phase.type === "summary")
    return (
      <>
        <Summary run={phase.run} />
        <Action onClick={() => setPhase({ type: "idle" })}>Zmień łowisko</Action>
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
            Na brzeg
          </button>
        </div>
        <Pool key={trip.casts} trip={trip} chosen={chosen} busy={busy} onChoose={setChosen} />
        <Cast trip={trip} chosen={chosen} rod={state?.save.gear.rod ?? 1} note={slow ? OFFLINE : null} busy={busy} onCast={() => chosen && void act({ type: "pick", size: chosen })} />
      </>
    );
  }
  return (
    <>
      <Shore save={state?.save} album={state?.album ?? []} busy={busy} onAlbum={() => onAlbum(state?.album ?? [])} onStart={(water) => void act({ type: "startTrip", water })} />
      {slow && <p className="text-center font-semibold" role="status">{OFFLINE}</p>}
    </>
  );
}

export function Ryby() {
  const [album, setAlbum] = useState<readonly RybyAlbumEntry[] | null>(null);
  return (
    <Screen name={album ? "ryby-album" : "ryby"} dropped={false}>
      {album && <RybyAlbum album={album} onBack={() => setAlbum(null)} />}
      {/* Gra zostaje pod albumem, żeby powrót nie wczytywał jej od nowa. */}
      <div className={album ? "hidden" : "contents"}>
        <header className="flex min-h-12 items-center">
          <h1 className="screen-title">Na ryby</h1>
        </header>
        <Game onAlbum={setAlbum} />
      </div>
    </Screen>
  );
}
