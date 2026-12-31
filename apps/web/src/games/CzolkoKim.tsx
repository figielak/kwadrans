import type { CzolkoMove, CzolkoView, LobbyPlayer } from "@kwadrans/games";
import { ArrowCounterClockwise, Check } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useAwake } from "../screens/awake.ts";
import { looksOf } from "../screens/Bust.tsx";
import { StickyBar, TrayNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { BigWord, Stage } from "./CzolkoPostac.tsx";

/** Tyle przyciski stoją po zmianie kolejki, żeby podwójne dotknięcie nie zamknęło następnej. */
const LOCK_MS = 700;
/** Po tylu ms bez odpowiedzi serwera przyciski wracają (zerwane połączenie). */
const RETRY_MS = 1000;
const SMALL = "tap flex min-h-12 flex-1 items-center justify-center gap-1.5 text-sm font-semibold text-fg-muted disabled:opacity-40";
const NO_COLOR = "var(--color-fg-muted)";

interface Props {
  view: CzolkoView & { kim: NonNullable<CzolkoView["kim"]> };
  me: string;
  players: LobbyPlayer[];
  onMove: (move: CzolkoMove) => void;
}

/** Czółko, tryb „Kim jestem?”: pytania i odpowiedzi padają na głos, telefon pokazuje cudze hasła i kolejkę. */
export function CzolkoKim({ view, me, players, onMove }: Props) {
  const { kim, guesser: asker, clicker } = view;
  const person = (id: string) => players.find((p) => p.id === id);
  const nick = (id: string | null) => (id && person(id)?.nick) || "Gracz";
  const color = person(me)?.color ?? NO_COLOR;
  const online = (id: string) => person(id)?.connected ?? false;
  const over = view.phase === "over";
  const seated = view.players.includes(me);
  const asking = asker === me && !over;
  const clicking = clicker === me;
  const solved = kim.solved.includes(me);

  // Kolejka, w której przyciski już działają, i ta, w której już kliknięto.
  const [open, setOpen] = useState(-1);
  const [tapped, setTapped] = useState(-1);
  /** Decyzja bez cofania czeka na drugie dotknięcie; ważna tylko w swojej kolejce. */
  const [sure, setSure] = useState(-1);
  useEffect(() => {
    const id = setTimeout(() => setOpen(view.turn), LOCK_MS);
    return () => clearTimeout(id);
  }, [view.turn]);
  const ready = open === view.turn && tapped !== view.turn;
  const send = (type: "pass" | "hit" | "quit" | "back" | "take") => {
    const { turn } = view;
    if (type !== "take") {
      setTapped(turn);
      setTimeout(() => setTapped((at) => (at === turn ? -1 : at)), RETRY_MS);
    }
    onMove({ type, nonce: view.nonce, turn });
  };

  // Klikający zniknął: przyciski przejmuje telefon pierwszej obecnej osoby po pytającym.
  const from = view.players.indexOf(asker);
  const heir = [...view.players.slice(from + 1), ...view.players.slice(0, from)].find((id) => online(id) && !view.gone?.includes(id));
  const takeOver = clicker !== null && !clicking && !online(clicker) && heir === me;
  useEffect(() => {
    if (takeOver) send("take");
  }, [takeOver, view.turn]);

  const before = useRef(solved);
  useEffect(() => {
    if (solved && !before.current) navigator.vibrate?.(VIBRATE.guessed);
    before.current = solved;
  }, [solved]);
  useAwake(!over);

  const list = <People view={view} me={me} players={players} />;
  if (over) return list;

  const guessing = view.players.filter((id) => !kim.solved.includes(id) && !kim.quit.includes(id) && !view.gone?.includes(id));
  const lastOne = guessing.length === 1;
  const word = kim.words[asker];
  const back = kim.canBack && (
    <button type="button" className={SMALL} disabled={!ready} onClick={() => send("back")}>
      <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
      Cofnij kliknięcie
    </button>
  );
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stage key={asker} look={looksOf(players)(asker)} color={person(asker)?.color ?? NO_COLOR} mood={asking ? "think" : "talk"} deck={view.deck} wide={!!word} className="max-h-72 min-h-24 flex-1">
        <BigWord word={word ?? "?"} />
      </Stage>
      <div className="tile relative -mt-3 px-4 py-3">
        <p className="leading-tight font-bold wrap-anywhere">{asking ? "Pytaj na „tak” albo „nie”" : `${nick(asker)} pyta, kim jest`}</p>
        <p className="text-sm text-fg-muted">{asking ? "Jedno pytanie albo strzał, na głos." : seated ? "Odpowiadajcie tylko „tak” albo „nie”." : "Oglądasz. Hasło widać, gdy ktoś je zgadnie."}</p>
      </div>
      {list}
      <StickyBar className="mt-auto">
        <div className="flex w-full flex-col gap-1">
          {asking ? (
            <>
              <TrayNote>
                Po odpowiedzi klika <b>{nick(clicker)}</b>
              </TrayNote>
              <div className="flex w-full gap-2">
                <button type="button" className={SMALL} disabled={!ready} onClick={() => (sure === view.turn ? send("quit") : setSure(view.turn))}>
                  {sure === view.turn ? "Na pewno się poddać?" : "Poddaję się"}
                </button>
                {back}
              </div>
            </>
          ) : clicking ? (
            <div className="flex w-full gap-2">
              <button type="button" className="btn btn-ghost min-h-15 flex-1" disabled={!ready} onClick={() => send("pass")}>
                Dalej
              </button>
              {/* Ostatnie zgadnięcie kończy partię i nie da się go cofnąć. */}
              <button type="button" className="btn btn-player min-h-15 flex-1" style={{ backgroundColor: color }} disabled={!ready} onClick={() => (lastOne && sure !== view.turn ? setSure(view.turn) : send("hit"))}>
                {lastOne && sure === view.turn ? "Na pewno?" : "Zgadnięte"}
              </button>
            </div>
          ) : (
            <TrayNote>
              Klika <b>{nick(clicker)}</b>, {seated ? "ty odpowiadasz" : "oglądasz"}
            </TrayNote>
          )}
          {!asking && back}
        </div>
      </StickyBar>
    </div>
  );
}

/** Wszyscy gracze z hasłami; własne zostaje znakiem zapytania. */
function People({ view, me, players }: Omit<Props, "onMove">) {
  const { kim } = view;
  return (
    <ul className="grid grid-cols-2 gap-2">
      {view.players.map((id) => {
        const p = players.find((player) => player.id === id);
        const place = kim.solved.indexOf(id);
        const hit = place >= 0;
        const word = kim.words[id];
        const note = hit ? `+${view.totals[id]}` : kim.quit.includes(id) ? "poddane" : view.gone?.includes(id) ? "poza grą" : null;
        return (
          <li key={id} className={`min-w-0 rounded-chip border-l-4 px-2.5 py-1.5 ${hit ? "bg-raised" : "bg-surface"}`} style={{ borderColor: p?.color ?? NO_COLOR }}>
            <p className="flex items-center gap-1 text-xs text-fg-muted">
              <span className="min-w-0 flex-1 truncate">{id === me ? "Ty" : (p?.nick ?? "Gracz")}</span>
              {hit && <Check size={14} weight="bold" className="shrink-0 text-success" aria-label="Zgadnięte" />}
              {note && <span className="shrink-0 font-bold tabular-nums">{note}</span>}
            </p>
            <p className="truncate text-sm font-bold">{word ?? (hit ? "Zgadnięte!" : "?")}</p>
          </li>
        );
      })}
    </ul>
  );
}
