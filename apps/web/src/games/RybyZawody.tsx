import { RYBY_CONTEST, type RybyContestAction, type RybyContestPlace, type RybyContestView, type RybySize } from "@kwadrans/games";
import { useEffect, useState } from "react";
import { savedNick } from "../net.ts";
import type { Kept } from "./RybyKoniec.tsx";
import { PANEL_IN } from "./rybyKamera.ts";
import { type ContestAnswer, readContestPending, rybyNet, writeContestPending } from "./rybyNet.ts";
import { DoPortu, Pasek } from "./RybyPasek.tsx";
import { Cast, type Fight, fightOf, OFFLINE, Outcome, type Result, resultOf, type Trip, Walka } from "./RybyRzut.tsx";
import { Frame, Tablica } from "./RybyTablica.tsx";
import { Waga } from "./RybyWaga.tsx";
import { Pool } from "./RybyWoda.tsx";

const nick = () => savedNick() || "Wędkarz";

/** Wynik rzutu z podejścia `no`, także rozliczony dopiero po ponownym wejściu do gry. */
export type ContestResult = Result & { no: number };

/** Stan z serwera. Najpierw oddaje hol, który skończył się bez zasięgu: liczy się tylko do końca tygodnia, więc nie czeka na wejście na ten ekran. */
export async function loadContest(): Promise<{ view: RybyContestView; late: ContestResult | null }> {
  const view = await rybyNet.contest();
  const pending = readContestPending();
  if (!pending) return { view, late: null };
  const { haul, ticks, week, attempt } = pending;
  const trip = view.open?.trip;
  if (view.week !== week || view.open?.no !== attempt || trip?.hooked?.id !== haul) {
    writeContestPending(null);
    return { view, late: null };
  }
  const got = await rybyNet.sendContest({ type: "finish", haul, ticks, week, attempt }, nick());
  writeContestPending(null);
  const result = resultOf(got, trip, 100, false);
  return { view: got.view, late: result && { ...result, no: attempt } };
}

/** `fresh`: podejście, które właśnie się skończyło; jego kartka dopiero trafia na tablicę. */
type Phase = { type: "lobby"; fresh?: number } | { type: "water" } | { type: "fight"; no: number; fight: Fight } | ({ type: "outcome" } & ContestResult) | { type: "summary"; no: number };

type Props = {
  view: RybyContestView | null;
  late: ContestResult | null;
  onView: (view: RybyContestView) => void;
  /** Świeży stan; razem z zaległym wynikiem trafia też do `view` i `late`. */
  refresh: () => Promise<unknown>;
  onLate: () => void;
  onBack: () => void;
  onError: (error: unknown) => void;
};

/** „Połów tygodnia”: tablica z rankingiem i podejściami, a w podejściu to samo łowienie co na wyprawie, na pożyczonym sprzęcie. */
export function Zawody({ view, late, onView, refresh, onLate, onBack, onError }: Props) {
  const [phase, setPhase] = useState<Phase>({ type: "lobby" });
  const [chosen, setChosen] = useState<RybySize | null>(null);
  const [busy, setBusy] = useState(true);
  const [slow, setSlow] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** Ryby tego podejścia od wczytania ekranu. */
  const [kept, setKept] = useState<readonly Kept[]>([]);

  // Ranking mógł się zmienić od wizyty w porcie.
  useEffect(() => {
    let alive = true;
    refresh().then(() => alive && setBusy(false), (error) => alive && onError(error));
    return () => void (alive = false);
  }, []);
  useEffect(() => {
    if (!late) return;
    setPhase({ type: "outcome", ...late });
    if (late.fish) setKept([{ ...late.fish, fresh: false }]);
    onLate();
  }, [late]);

  const send = async (action: RybyContestAction): Promise<ContestAnswer> => {
    const got = await rybyNet.sendContest(action, nick(), () => setSlow(true));
    setSlow(false);
    return got;
  };
  /** Nowy stan; true, gdy gra może iść dalej, a false, gdy w międzyczasie skończył się tydzień. */
  const accept = ({ view: next, refusal }: ContestAnswer) => {
    onView(next);
    if (refusal !== "week") return true;
    setNote("Tydzień się skończył. Zaczął się nowy połów.");
    setPhase({ type: "lobby" });
    return false;
  };
  const settle = (got: ContestAnswer, before: Trip, distance: number, no: number, reloaded = false) => {
    writeContestPending(null);
    if (!accept(got)) return;
    const result = resultOf(got, before, distance, reloaded);
    const fish = result?.fish;
    if (fish) setKept((all) => [...(before.casts ? all : []), { ...fish, fresh: false }]);
    setPhase(result ? { type: "outcome", no, ...result } : { type: "lobby" });
  };
  /** Akcja spoza holu; przycisk czeka na odpowiedź. */
  const act = async (run: () => Promise<void>) => {
    setBusy(true);
    setNote(null);
    try {
      await run();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
      setChosen(null);
    }
  };

  if (!view) return <Frame onBack={onBack}><p className="grid grow place-items-center font-semibold text-fg-muted">Wczytuję…</p></Frame>;
  const { open, week } = view;

  const go = () =>
    act(async () => {
      if (!open) {
        setKept([]);
        const got = await send({ type: "start", week, attempt: view.attempts.length + 1 });
        if (accept(got) && got.view.open) setPhase({ type: "water" });
        return;
      }
      const { trip, no } = open;
      if (!trip.hooked) return setPhase({ type: "water" });
      // Strona zamknęła się w trakcie holu, więc ta ryba przepadła.
      settle(await send({ type: "finish", haul: trip.hooked.id, ticks: [], week, attempt: no }), trip, 100, no, true);
    });
  const cast = (size: RybySize) =>
    act(async () => {
      if (!open) return;
      const got = await send({ type: "pick", size, week, attempt: open.no });
      if (!accept(got)) return;
      // Także po odmowie: gdy przepadła tylko odpowiedź, stan mówi, że ryba już czeka na haczyku.
      const next = got.view.open;
      const fight = next && fightOf(next.trip, next.gear);
      setPhase(fight ? { type: "fight", no: next.no, fight } : { type: next ? "water" : "lobby" });
    });

  if (phase.type === "fight") {
    const { fight, no } = phase;
    return (
      <Walka
        key={fight.id}
        contest
        fight={fight}
        landed={fight.before.landed}
        coins={fight.before.coins}
        slow={slow}
        send={(ticks) => {
          writeContestPending({ haul: fight.id, ticks, week, attempt: no });
          return send({ type: "finish", haul: fight.id, ticks, week, attempt: no });
        }}
        onSettled={(got, distance) => settle(got, fight.before, distance, no)}
        onError={onError}
      />
    );
  }
  if (phase.type === "outcome") {
    const { type: _, no, ...result } = phase;
    const { before, fish } = result;
    return (
      <Outcome
        {...result}
        contest
        water={before.water}
        gear={RYBY_CONTEST.loan[before.water]}
        landed={before.landed + (fish ? 1 : 0)}
        coins={before.coins + (fish?.coins ?? 0)}
        onNext={() => setPhase(open?.no === no ? { type: "water" } : { type: "summary", no })}
      />
    );
  }
  if (phase.type === "summary") return <Waga view={view} no={phase.no} kept={kept} onDone={() => setPhase({ type: "lobby", fresh: phase.no })} />;
  if (phase.type === "water" && open) {
    const { trip, gear } = open;
    return (
      <>
        <div className={trip.casts ? "" : PANEL_IN}>
          <Pasek landed={trip.landed} coins={trip.coins} cast={trip.casts + 1}>
            <DoPortu disabled={busy} onClick={() => setPhase({ type: "lobby" })}>
              Przerwa
            </DoPortu>
          </Pasek>
        </div>
        <Pool key={trip.casts} trip={trip} gear={gear} chosen={chosen} busy={busy} onChoose={setChosen} />
        <Cast contest trip={trip} chosen={chosen} rod={gear.rod} note={slow ? OFFLINE : null} busy={busy} onCast={() => chosen && void cast(chosen)} />
      </>
    );
  }
  return <Tablica view={view} busy={busy} note={slow ? OFFLINE : note} fresh={phase.type === "lobby" ? phase.fresh : undefined} onGo={() => void go()} onBack={onBack} />;
}
