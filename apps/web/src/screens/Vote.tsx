import { Check, House } from "@phosphor-icons/react";
import { GAMES, initials, type RoomView } from "@kwadrans/games";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { GamePreview, PREVIEWS } from "../games/previews.tsx";
import { VIBRATE } from "../vibrate.ts";
import { keepVoteCards } from "./motion.ts";
import { GameScene, SCENES } from "./scenes.tsx";
import { type Send, StickyBar, TimePill, TrayNote, useFresh, useSeconds } from "./ui.tsx";

const VOTE_MS = 10_000;

/** Głosowanie „Inna gra” na środku ekranu: stary wynik schodzi z drogi, a trzy gry są bohaterem. Obserwator widzi te same karty bez dotyku. */
export function VoteStage({ view, me, send, reactions }: { view: RoomView; me: string; send: Send; reactions?: ReactNode }) {
  const { options, votes, msLeft } = view.vote!;
  const seconds = useSeconds(msLeft);
  const seated = view.seats.includes(me);
  const labels = initials(view.players.map((p) => p.nick));
  const players = view.players.map((p, i) => ({ ...p, label: labels[i] }));
  const fresh = useFresh(Object.entries(votes).map(([id, vote]) => `${id}:${vote}`));
  const waiting = players.filter((p) => view.seats.includes(p.id) && p.connected && !votes[p.id]);
  const list = useRef<HTMLDivElement>(null);
  // Karty zapamiętane przy zniknięciu: zwycięska przechodzi na ekran następnej gry (L-33).
  useLayoutEffect(() => {
    scrollTo(0, 0);
    const node = list.current;
    return () => keepVoteCards(node);
  }, []);

  return (
    <>
      <header className="flex items-center gap-2">
        <h1 className="screen-title min-w-0 flex-1">{seated ? "Głosuj na grę" : "Głosują gracze"}</h1>
        {reactions}
        <TimePill seconds={seconds} warnAt={3} />
      </header>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-250 ease-linear" style={{ transform: `scaleX(${Math.min(1, (seconds * 1000) / VOTE_MS)})` }} />
      </div>
      {seated && (
        <p role="status" className="text-sm text-fg-muted">
          {votes[me] ? (
            <>
              Twój głos · <b className="text-fg">{GAMES[votes[me]]?.name}</b>. Możesz zmienić głos.
            </>
          ) : (
            "Dotknij gry, w którą chcesz teraz zagrać."
          )}
        </p>
      )}
      <div ref={list} className="flex flex-col gap-2.5" role="group" aria-label="Głosowanie na następną grę">
        {options.map((id) => {
          const name = GAMES[id]?.name ?? id;
          const voters = players.filter((p) => votes[p.id] === id);
          const mine = votes[me] === id;
          const color = players.find((p) => p.id === me)?.color;
          const label = `${name}, ${voters.length ? `głosują: ${voters.map((v) => v.nick).join(", ")}` : "bez głosów"}`;
          const cls = "relative flex w-full min-w-0 items-center gap-3 rounded-tile bg-raised p-3 text-left";
          const body = (
            <>
              <span className="w-28 shrink-0">{PREVIEWS[id] && !SCENES[id] ? <GamePreview id={id} color={color} still={!mine} /> : <GameScene id={id} />}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="text-lg leading-tight font-bold wrap-anywhere">{name}</span>
                {/* Stała wysokość: głos nie przesuwa kart pod palcem. */}
                <span className="flex h-6 items-center gap-0.5" aria-hidden>
                  {voters.map((v) => (
                    <span
                      key={v.id}
                      className={`grid size-6 shrink-0 place-items-center rounded-full leading-none font-extrabold text-bg ${v.label.length > 1 ? "text-[11px]" : "text-xs"} ${fresh.isNew(`${v.id}:${id}`) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}
                      style={{ backgroundColor: v.color }}
                    >
                      {v.label}
                    </span>
                  ))}
                  {voters.length > 1 && <b className="ml-1 font-mono text-sm tabular-nums">{voters.length}</b>}
                </span>
              </span>
              {mine && (
                <span className="absolute top-2 left-2 grid size-6 place-items-center rounded-full text-bg" style={{ backgroundColor: color }} aria-hidden>
                  <Check size={14} weight="bold" />
                </span>
              )}
            </>
          );
          return seated ? (
            <button
              key={id}
              type="button"
              data-vote={id}
              aria-pressed={mine}
              aria-label={label}
              className={`${cls} press`}
              style={mine ? { boxShadow: `inset 0 0 0 2px ${color}` } : undefined}
              onClick={() => {
                navigator.vibrate?.(VIBRATE.pick);
                send("vote", { id });
              }}
            >
              {body}
            </button>
          ) : (
            <div key={id} data-vote={id} role="img" aria-label={label} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
      <StickyBar className="mt-auto">
        <TrayNote>{seated && !votes[me] ? "Start po wszystkich głosach lub po czasie" : waiting.length === 1 ? <>Czekamy na: <b>{waiting[0].nick}</b></> : "Start po wszystkich głosach lub po czasie"}</TrayNote>
        {view.hostId === me && (
          <button type="button" className="btn btn-ghost w-16 shrink-0 flex-col gap-px p-0 text-[11px]" aria-label="Do lobby, przerywa głosowanie wszystkim" onClick={() => send("toLobby")}>
            <House size={20} aria-hidden />
            <span aria-hidden>Do lobby</span>
          </button>
        )}
      </StickyBar>
    </>
  );
}
