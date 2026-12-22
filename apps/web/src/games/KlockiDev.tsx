import { createRng, GAMES, type KlockiStep, type KlockiTrial, type KlockiView, PLAYER_COLORS } from "@kwadrans/games";
import { useState } from "react";
import { Screen, StickyBar } from "../screens/ui.tsx";
import { Play } from "./Klocki.tsx";

const ME = "ja";
const deal = () => GAMES.klocki.setup([ME], createRng(Math.floor(Math.random() * 2 ** 32))) as KlockiView;

/** Próba przeciągania (faza 30, tylko `pnpm dev`, `/dev/klocki`): solo bez pokoju, co partię nowa kolejka. Znika w 30-07. */
export function KlockiDev() {
  const [round, setRound] = useState(() => ({ n: 1, view: deal() }));
  const [end, setEnd] = useState<{ trial: KlockiTrial; accepted: boolean } | null>(null);
  const [best, setBest] = useState(0);

  function finish(moves: KlockiStep[], trial: KlockiTrial) {
    const move = { type: "result", moves };
    // Ta sama droga co na serwerze: lista kroków przez schemat, walidację i własne liczenie.
    const accepted = GAMES.klocki.moveSchema.safeParse(move).success && GAMES.klocki.validateMove(round.view, ME, move);
    setEnd({ trial, accepted });
    setBest((b) => Math.max(b, trial.score));
  }

  return (
    <Screen dropped={false}>
      <header className="flex min-h-12 items-center justify-between">
        <h1 className="text-lg font-bold">Klocki (próba)</h1>
        <span className="font-mono text-sm text-fg-muted tabular-nums">najlepiej {best}</span>
      </header>
      {end ? (
        <>
          <section className="tile flex flex-col gap-2 p-4" data-end>
            <p className="font-mono text-4xl font-bold tabular-nums">{end.trial.score} pkt</p>
            <p className="text-sm text-fg-muted">
              Klocki: {end.trial.used} z {round.view.queue.length}. Linie: {end.trial.lines}, najwięcej naraz: {end.trial.best}.
            </p>
            {!end.accepted && <p className="text-warning-text">Serwer odrzuciłby tę partię. To błąd, zgłoś go.</p>}
          </section>
          <StickyBar>
            <button
              type="button"
              className="btn btn-primary w-full"
              onClick={() => {
                setEnd(null);
                setRound((r) => ({ n: r.n + 1, view: deal() }));
              }}
            >
              Jeszcze raz
            </button>
          </StickyBar>
        </>
      ) : (
        <Play key={round.n} queue={round.view.queue} color={PLAYER_COLORS[0]} onEnd={finish} />
      )}
    </Screen>
  );
}
