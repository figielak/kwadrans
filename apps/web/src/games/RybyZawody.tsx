import { RYBY_CONTEST, type RybyContestAction, type RybyContestPlace, type RybyContestView, type RybySize } from "@kwadrans/games";
import { ArrowLeft } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useState } from "react";
import { savedNick } from "../net.ts";
import { StickyBar } from "../screens/ui.tsx";
import { firstStep, type Kept, More, type Step, Zerdz } from "./RybyKoniec.tsx";
import { PANEL_IN } from "./rybyKamera.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { type ContestAnswer, readContestPending, rybyNet, writeContestPending } from "./rybyNet.ts";
import { DoPortu, Pasek } from "./RybyPasek.tsx";
import { Cast, type Fight, fightOf, OFFLINE, Outcome, type Result, resultOf, type Trip, Walka } from "./RybyRzut.tsx";
import { LEVELS, money } from "./rybySklep.ts";
import { rack, WATER_NAME } from "./rybyShow.ts";
import { GearIcon } from "./RybyTowar.tsx";
import { Pool } from "./RybyWoda.tsx";
import { chaseLine, mine, points, startLabel, timeLeft } from "./rybyZawodyShow.ts";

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

type Phase = { type: "lobby" | "water" } | { type: "fight"; no: number; fight: Fight } | ({ type: "outcome" } & ContestResult) | { type: "summary"; no: number };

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

/** „Połów tygodnia”: ranking i podejścia, a w podejściu to samo łowienie co na wyprawie, na pożyczonym sprzęcie. */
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
  if (phase.type === "summary") return <Podsumowanie view={view} no={phase.no} kept={kept} onDone={() => setPhase({ type: "lobby" })} />;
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
  return <Lobby view={view} busy={busy} note={slow ? OFFLINE : note} onGo={() => void go()} onBack={onBack} />;
}

const Frame = ({ onBack, children }: { onBack: () => void; children: ReactNode }) => (
  <>
    <header className="flex min-h-12 items-center gap-2">
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <h1 className="screen-title">Połów tygodnia</h1>
    </header>
    {children}
  </>
);

function Lobby({ view, busy, note, onGo, onBack }: { view: RybyContestView; busy: boolean; note: string | null; onGo: () => void; onBack: () => void }) {
  const { water, attempts, table, podium } = view;
  const { rod, float } = RYBY_CONTEST.loan[water];
  const best = Math.max(0, ...attempts.map((a) => a.points));
  const label = startLabel(view);
  return (
    <Frame onBack={onBack}>
      <section className="tile grid gap-3 p-4" aria-label="Zasady tego tygodnia">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl leading-tight font-extrabold">{WATER_NAME[water]}</h2>
            <p className="text-sm text-fg-muted">{timeLeft(view.end)}</p>
          </div>
          <div className="flex gap-1.5">
            {([["rod", rod], ["float", float]] as const).map(([item, level]) => (
              <span key={item} className="grid size-14 place-items-center rounded-chip bg-raised" role="img" aria-label={LEVELS[item][level - 1].name}>
                <GearIcon item={item} level={level} size={44} />
              </span>
            ))}
          </div>
        </div>
        <p className="text-sm leading-snug text-pretty">
          Każdy ma ten sam pożyczony sprzęt i te same ryby. Ryby wracają do wody: dają punkty, ale nie monety ani album. Duża liczy się za połowę.
        </p>
        <ol className="grid grid-cols-3 gap-1.5" aria-label="Moje podejścia">
          {Array.from({ length: RYBY_CONTEST.attempts }, (_, i) => {
            const mineNow = attempts[i];
            const top = !!mineNow && best > 0 && mineNow.points === best;
            return (
              <li key={i} className={`grid min-h-14 content-center rounded-chip px-2 text-center ${mineNow ? "bg-raised" : "border-2 border-dashed border-line-2"}`}>
                <span className={`font-mono font-bold tabular-nums [word-spacing:-0.35em] ${top ? "text-success" : mineNow ? "" : "text-fg-muted"}`}>{mineNow ? points(mineNow.points) : `${i + 1}.`}</span>
                <span className="text-xs text-fg-muted">{mineNow ? (mineNow.ended ? (top ? "najlepsze" : "skończone") : `rzut ${mineNow.casts + 1} z ${RYBY_CONTEST.casts}`) : "podejście"}</span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="grid gap-2" aria-labelledby="ryby-ranking">
        <h2 id="ryby-ranking" className="label">
          Ranking
        </h2>
        {table.length ? <Ranking rows={table} /> : <p className="tile p-4 text-fg-muted">Nikt jeszcze nie łowił. Zacznij ranking.</p>}
      </section>
      {podium.length > 0 && (
        <section className="grid gap-2" aria-labelledby="ryby-podium">
          <h2 id="ryby-podium" className="label">
            Podium zeszłego tygodnia
          </h2>
          <Ranking rows={podium} />
        </section>
      )}
      <StickyBar className="mt-auto flex-col">
        {(note || !label) && (
          <p className="text-center text-sm font-semibold" role="status">
            {note ?? "To już wszystkie podejścia. Nowy połów w poniedziałek."}
          </p>
        )}
        <button type="button" className="btn btn-primary w-full" disabled={busy && !!label} onClick={label ? onGo : onBack}>
          {label ?? "Do portu"}
        </button>
      </StickyBar>
    </Frame>
  );
}

const Ranking = ({ rows }: { rows: readonly RybyContestPlace[] }) => (
  <ol className="tile grid gap-0.5 p-1.5">
    {rows.map((row, i) => (
      // Serwer nie podaje numerów kart, a nicki mogą się powtarzać.
      <li key={i} className={`flex min-h-10 items-center gap-3 rounded-chip px-2.5 ${row.me ? "bg-raised font-bold" : ""}`}>
        <span className="w-6 text-right font-mono font-bold tabular-nums">{row.place}.</span>
        <span className="min-w-0 grow truncate">
          {row.nick}
          {row.me && <span className="font-normal text-fg-muted"> · ty</span>}
        </span>
        <span className="font-mono font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]">{points(row.points)}</span>
      </li>
    ))}
  </ol>
);

/** Koniec podejścia: ryby na żerdzi, wynik, najlepsze podejście i miejsce w rankingu. */
function Podsumowanie({ view, no, kept, onDone }: { view: RybyContestView; no: number; kept: readonly Kept[]; onDone: () => void }) {
  const [step, setStep] = useState<Step>(firstStep);
  const run = view.attempts.find((a) => a.no === no);
  const [{ hung, more }] = useState(() => rack(kept, null, run?.landed ?? 0));
  const best = Math.max(0, ...view.attempts.map((a) => a.points));
  const me = mine(view.table);
  const result = run?.points ?? 0;
  const record = view.attempts.length > 1 && result === best && view.attempts.every((a) => a.no === no || a.points < result);
  return (
    <>
      <Zerdz title={`Podejście ${no} z ${RYBY_CONTEST.attempts}`} hung={hung} water={view.water} coins={0} onStep={setStep}>
        <More n={more} />
      </Zerdz>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="label">Wynik</p>
          <p className="text-lg font-bold" role="img" aria-label={`Wynik: ${points(result)}`}>
            <span className="font-mono text-4xl leading-none whitespace-nowrap tabular-nums [word-spacing:-0.35em]">{step === "hang" ? 0 : <CountUp to={result} show={money} />}</span> pkt
          </p>
        </div>
        <p className="text-right text-sm text-fg-muted">
          Wyciągnięte{" "}
          <span className="font-mono font-bold text-fg tabular-nums">
            {run?.landed ?? 0}/{RYBY_CONTEST.casts}
          </span>
          <br />
          {record ? (
            <span className="font-bold text-success">Twoje najlepsze podejście!</span>
          ) : view.attempts.length > 1 && (
            <>
              Najlepsze <span className="font-mono font-bold text-fg tabular-nums [word-spacing:-0.35em]">{points(best)}</span>
            </>
          )}
        </p>
      </div>
      {me && (
        <div className="tile grid gap-0.5 p-4" role="status">
          <p className="text-xl font-extrabold">{me.place}. miejsce</p>
          <p className="text-pretty text-fg-muted">{chaseLine(view.table)}</p>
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
