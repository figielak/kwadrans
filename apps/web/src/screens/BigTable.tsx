import { GAMES, LARGE_GAME_IDS, LARGE_SEATS, largeName, type RoomView } from "@kwadrans/games";
import { CaretRight, Check, ShareNetwork } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import { VIBRATE } from "../vibrate.ts";
import { plural } from "./format.ts";
import { useInvite } from "./Invite.tsx";
import { Players, wishDots, WishDots } from "./Lobby.tsx";
import { carry, keepScenes } from "./motion.ts";
import { GameScene } from "./scenes.tsx";
import { Screen, type Send, StickyBar, TopBar } from "./ui.tsx";
import { GuestWish } from "./Wishes.tsx";

/** Czy gra pasuje do liczby osób przy stole; gdy nie, co trzeba zmienić. */
export function fits({ minPlayers, maxPlayers }: { minPlayers: number; maxPlayers: number }, count: number): { note: string; short: boolean } {
  if (count < minPlayers) return { note: `Brakuje ${plural(minPlayers - count, "osoby", "osób", "osób")}`, short: true };
  if (count > maxPlayers) return { note: `${maxPlayers} gra, ${plural(count - maxPlayers, "ogląda", "oglądają", "ogląda")}`, short: false };
  return { note: `${minPlayers}-${maxPlayers} osób`, short: false };
}

/** Duży stół bez wybranej gry: kto siedzi i gry do wyboru. Po partii wszyscy wracają tutaj, więc zmiana gry nie wymaga wstawania. */
export function BigTable({ view, me, dropped, send, onLeave }: { view: RoomView; me: string; dropped: boolean; send: Send; onLeave: () => void }) {
  const tiles = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const node = tiles.current;
    return () => keepScenes(node);
  }, []);
  const { element, invite } = useInvite(view.code);
  const isHost = view.hostId === me;
  const count = view.players.length;
  const wishes = wishDots(view);
  const mine = view.wishes[me];
  const color = view.players.find((p) => p.id === me)?.color;
  return (
    <Screen name="lobby" dropped={dropped}>
      {element}
      <TopBar code={view.code} onLeave={onLeave}>
        <span className="text-sm text-fg-muted tabular-nums">{count} z {LARGE_SEATS} miejsc</span>
      </TopBar>
      <Players view={view} me={me} send={send} />
      <section className="flex flex-col gap-2">
        <h1 className="screen-title">W co gramy?</h1>
        <ul ref={tiles} className="flex flex-col gap-2">
          {LARGE_GAME_IDS.map((id) => {
            const { note, short } = fits(GAMES[id], count);
            const picked = !isHost && mine === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  data-spot={id}
                  aria-pressed={isHost ? undefined : picked}
                  className="flex w-full items-center gap-3 rounded-tile bg-raised p-3 text-left press"
                  style={picked ? { boxShadow: `inset 0 0 0 2px ${color ?? "var(--color-fg)"}` } : undefined}
                  onClick={(e) => {
                    navigator.vibrate?.(VIBRATE.pick);
                    if (!isHost) return send("wish", { id: picked ? null : id });
                    carry(e.currentTarget.querySelector("[data-scene]"));
                    send("pickGame", { gameId: id });
                  }}
                >
                  <span data-scene className={`block w-24 shrink-0 ${short ? "opacity-40" : ""}`}>
                    <GameScene id={id} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[17px] leading-tight font-bold">{largeName(id)}</span>
                    <span className="flex items-center justify-between gap-2 text-[13px] text-fg-muted">
                      {note}
                      {wishes[id] && <WishDots wishes={wishes[id]} />}
                    </span>
                  </span>
                  {picked ? <Check size={18} weight="bold" className="shrink-0" aria-hidden /> : isHost && <CaretRight size={16} className="shrink-0 text-fg-muted" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <StickyBar className="mt-auto">
        {isHost ? (
          <button type="button" className="btn btn-primary w-full" disabled={count >= LARGE_SEATS} onClick={invite}>
            <ShareNetwork size={20} weight="bold" aria-hidden />
            {count >= LARGE_SEATS ? "Stół jest pełny" : "Zaproś do stołu"}
          </button>
        ) : (
          <GuestWish view={view} me={me} send={send} />
        )}
      </StickyBar>
    </Screen>
  );
}
