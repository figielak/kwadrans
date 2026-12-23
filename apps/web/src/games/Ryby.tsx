import {
  isRybyWaterOpen, RYBY_WATERS, type RybyAction, type RybyContestView, type RybyGear, type RybyPlayerState, type RybyRecordsView, type RybySize, type RybyWater,
} from "@kwadrans/games";
import { ArrowLeft } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { fetchRybyTile, savedNick } from "../net.ts";
import { rybyNews } from "../screens/home.ts";
import { Screen } from "../screens/ui.tsx";
import { PANEL_IN } from "./rybyKamera.ts";
import { RybyAlbum } from "./RybyAlbum.tsx";
import { type Kept, Koniec } from "./RybyKoniec.tsx";
import { DoPortu, Pasek } from "./RybyPasek.tsx";
import { Port } from "./RybyPort.tsx";
import { useRoleta } from "./RybyRoleta.tsx";
import { Shop } from "./RybySklep.tsx";
import { writeSeen } from "./rybyAlbum.ts";
import { RybyKod } from "./RybyKod.tsx";
import { RybyStart } from "./RybyStart.tsx";
import { Awaria } from "./RybyStrata.tsx";
import { type Answer, isUnlinked, readPending, rybyNet, writeContestPending, writePending } from "./rybyNet.ts";
import { Cast, type Fight, fightOf, OFFLINE, Outcome, type Result, resultOf, type Trip, Walka } from "./RybyRzut.tsx";
import { Pool } from "./RybyWoda.tsx";
import { Wiesci } from "./RybyWiesci.tsx";
import { type ContestResult, loadContest, Zawody } from "./RybyZawody.tsx";

// „Na ryby” na zapisie z serwera (faza 27), otwierane kaflem z ekranu głównego, bez pokoju. Ekran tylko pokazuje stan i wysyła akcje.

/** `idle`: woda albo port, zależnie od stanu z serwera. `unlinked`: inne urządzenie odłączyło to. */
type Phase =
  | { type: "loading" | "idle" | "broken" | "unlinked" }
  | { type: "fight"; fight: Fight }
  | ({ type: "outcome" } & Result)
  | { type: "summary"; run: Trip };

type View = "game" | "album" | "shop" | "move" | "contest";
const START: RybyGear = { rod: 1, float: 1, boat: 1, sonar: 1 };

function Game({ view, onView, onExit }: { view: View; onView: (view: View) => void; onExit: () => void }) {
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
  /** Monety, z którymi gracz wypłynął: po powrocie port dolicza zarobek na jego oczach. */
  const [purse, setPurse] = useState<number | null>(null);

  const [contest, setContest] = useState<RybyContestView | null>(null);
  const [late, setLate] = useState<ContestResult | null>(null);
  /** Zdanie na ekran startowy; bez odpowiedzi po prostu go nie ma. */
  const [news, setNews] = useState<string | null>(null);
  useEffect(() => void fetchRybyTile().then((tile) => setNews(rybyNews(tile))), []);
  const [records, setRecords] = useState<RybyRecordsView | null>(null);
  /** Numer karty na tym ekranie: odpowiedź dla poprzedniej przepada. */
  const card = useRef(0);
  /** Trwające pobieranie połowu tygodnia, żeby port i jego ekran nie rozliczyły zaległego holu osobno; zmiana karty je unieważnia. */
  const asked = useRef<Promise<void> | null>(null);

  const send = async (action: RybyAction) => {
    const got = await rybyNet.send(action, savedNick() || "Wędkarz", () => setSlow(true));
    setSlow(false);
    return got;
  };
  /** Karta znika z tego urządzenia razem z niepotwierdzonymi holami: ich numery mogą się powtórzyć na innej. */
  const forget = () => {
    writePending(null);
    writeContestPending(null);
    asked.current = null;
    setContest(null);
    setLate(null);
    setRecords(null);
    card.current++;
  };
  const askRecords = async () => {
    const now = card.current;
    const got = await rybyNet.records();
    if (now === card.current) setRecords(got);
  };
  const askContest = () => {
    if (asked.current) return asked.current;
    const mine: Promise<void> = loadContest().then(
      (got) => {
        if (asked.current !== mine) return;
        asked.current = null;
        setContest(got.view);
        if (got.late) setLate(got.late);
      },
      (error) => {
        if (asked.current === mine) asked.current = null;
        throw error;
      },
    );
    return (asked.current = mine);
  };
  const broken = (error?: unknown) => {
    if (!isUnlinked(error)) return setPhase({ type: "broken" });
    forget();
    setState(null);
    setPhase({ type: "unlinked" });
  };
  /** Po holu: pokazuje wynik, a gdy rozliczył go kto inny, wraca do bieżącego stanu. */
  const settle = (got: Answer, before: Trip, distance: number, reloaded = false) => {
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
      const fight = action.type === "pick" && trip && fightOf(trip, gear);
      if (fight) {
        setPhase({ type: "fight", fight });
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
    forget();
    writeSeen(next?.album ?? []);
    setStart(false);
    setKept([]);
    open(next).catch(broken);
  };
  const quiet = (error: unknown) => void (isUnlinked(error) && broken(error));
  const inPort = view === "game" && phase.type === "idle" && !start && !!state && !trip;
  useEffect(() => {
    // Kafel i wiadomości w porcie; błąd inny niż odłączenie nie psuje reszty gry.
    if (inPort) for (const ask of [askContest, askRecords]) ask().catch(quiet);
  }, [inPort]);
  const inAlbum = view === "album" && !!state;
  useEffect(() => {
    if (inAlbum) askRecords().catch(quiet);
  }, [inAlbum]);
  /** Znika od razu: gdy żądanie przepadnie, wiadomości będą nowe przy następnym wejściu. */
  const readNews = (last: number) => {
    setRecords((now) => now && { ...now, news: now.news.map((entry) => ({ ...entry, unread: false })) });
    rybyNet.readNews(last).catch(quiet);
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
        records={records?.records ?? []}
        gear={gear}
        onBack={() => onView("game")}
        onShop={() => onView("shop")}
        onSail={sailTo}
      />
    );
  if (view === "contest" && phase.type !== "broken" && phase.type !== "unlinked")
    return (
      <Zawody
        view={contest}
        late={late}
        onView={setContest}
        refresh={askContest}
        onLate={() => setLate(null)}
        onBack={() => onView("game")}
        onError={(error) => {
          onView("game");
          broken(error);
        }}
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
  const loading = phase.type === "loading";
  if (phase.type === "broken") return <Awaria onExit={onExit} />;
  if (gone || loading || start)
    return (
      <RybyStart
        state={state}
        loading={loading}
        slow={slow}
        gone={gone}
        news={news}
        onGo={() => (gone ? change(null) : setStart(false))}
        onCode={() => onView("move")}
        onFresh={() => change(null)}
        onError={broken}
        onExit={onExit}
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
  return stage();

  function stage() {
    if (phase.type === "fight") {
      const { fight } = phase;
      return (
        <Walka
          key={fight.id}
          fight={fight}
          landed={fight.before.landed}
          coins={coins}
          slow={slow}
          send={(ticks) => {
            writePending({ haul: fight.id, ticks });
            return send({ type: "finish", haul: fight.id, ticks });
          }}
          onSettled={(got, distance) => settle(got, fight.before, distance)}
          onError={broken}
        />
      );
    }
    if (phase.type === "outcome")
      return (
        <Outcome
          {...phase}
          album={album}
          water={phase.before.water}
          gear={gear}
          landed={trip?.landed ?? phase.before.landed}
          coins={coins}
          onNext={() => setPhase({ type: "idle" })}
        />
      );
    if (trip) {
      const leave = async () => {
        await act({ type: "leaveTrip" });
        if (trip.casts) setPhase((now) => (now.type === "idle" ? { type: "summary", run: trip } : now));
      };
      return (
        <>
          {/* Panele wjeżdżają tylko po wypłynięciu, a nie po każdym rzucie. */}
          <div className={trip.casts ? "" : PANEL_IN}>
            <Pasek landed={trip.landed} coins={coins}>
              <DoPortu disabled={busy} onClick={() => void leave()} />
            </Pasek>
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
      <>
        <header className="flex min-h-12 items-center gap-2">
          <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 px-2 text-sm text-fg-muted" onClick={onExit}>
            <ArrowLeft size={16} weight="bold" aria-hidden />
            Wróć
          </button>
          <h1 className="screen-title">Na ryby</h1>
          <Wiesci news={records?.news ?? []} known={new Set(album.map(({ species }) => species))} onRead={readNews} />
        </header>
        <Port
          coins={coins}
          before={purse ?? coins}
          gear={gear}
          album={album}
          contest={contest}
          water={water}
          busy={busy}
          note={note}
          onWater={setPicked}
          onAlbum={() => leavePort("album")}
          onShop={() => leavePort("shop")}
          onMove={() => leavePort("move")}
          onContest={() => leavePort("contest")}
          onStart={() => {
            setPurse(coins);
            void act({ type: "startTrip", water });
          }}
        />
      </>
    );
  }
}

/** `onExit`: na ekran główny. */
export function Ryby({ onExit }: { onExit: () => void }) {
  const [view, setView] = useState<View>("game");
  const { element, roll } = useRoleta();
  /** Do sklepu i ze sklepu przechodzi się pod roletą. */
  const go = (next: View) => (next === "shop" || view === "shop" ? roll(() => setView(next)) : setView(next));
  return (
    <>
      <Screen name={view === "game" ? "ryby" : `ryby-${view}`} dropped={false}>
        <Game view={view} onView={go} onExit={onExit} />
      </Screen>
      {element}
    </>
  );
}
