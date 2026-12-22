import { GAMES, type RoomView } from "@kwadrans/games";
import { VIBRATE } from "../vibrate.ts";
import { WishDots, wishDots } from "./Lobby.tsx";
import { type Send, TrayNote, useFresh } from "./ui.tsx";

/**
 * Życzenia gości u gospodarza, w tacy nad główną akcją: widać je w każdym miejscu listy, a nowe nie przesuwa kafli pod palcem.
 * Najwięcej chętnych pierwsze; dotknięcie wybiera grę. Jeden rząd przewijany w bok.
 */
export function WishStrip({ view, send }: { view: RoomView; send: Send }) {
  const wishes = Object.entries(wishDots(view)).filter(([id]) => GAMES[id]).sort(([, a], [, b]) => b.length - a.length);
  const fresh = useFresh(wishes.map(([id]) => id));
  if (wishes.length === 0) return null;
  return (
    <section aria-label="Goście chcą zagrać">
      <p className="label mb-1">Goście chcą zagrać</p>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {wishes.map(([id, who]) => (
          <li key={id} className={`shrink-0 ${fresh.isNew(id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
            <button
              type="button"
              aria-label={`${GAMES[id].name}, chcą: ${who.map((w) => w.nick).join(", ")}`}
              className="flex min-h-12 items-center gap-2 rounded-chip bg-raised px-3 text-sm font-bold whitespace-nowrap press"
              onClick={() => {
                navigator.vibrate?.(VIBRATE.pick);
                send("pickGame", { gameId: id });
              }}
            >
              {GAMES[id].name}
              <WishDots wishes={who} />
              {who.length > 1 && <span className="font-mono text-xs text-fg-muted tabular-nums">{who.length}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Taca gościa, dopóki gospodarz nie wybrał: podpowiedź, a po życzeniu moja gra i „Cofnij”. */
export function GuestWish({ view, me, send }: { view: RoomView; me: string; send: Send }) {
  const mine = view.wishes[me];
  const hostNick = view.players.find((p) => p.id === view.hostId)?.nick ?? "Gospodarz";
  if (!mine || !GAMES[mine]) {
    return (
      <TrayNote>
        <b>{hostNick}</b> wybiera grę. Dotknij tej, w którą chcesz zagrać.
      </TrayNote>
    );
  }
  return (
    <div className="flex min-h-13.5 w-full items-center gap-3">
      <p role="status" className="min-w-0 flex-1 text-sm leading-tight text-fg-muted">
        Chcesz zagrać: <b className="text-fg">{GAMES[mine].name}</b>
        <span className="block truncate text-xs">Wybiera {hostNick}</span>
      </p>
      <button type="button" className="btn btn-ghost shrink-0" onClick={() => send("wish", { id: null })}>
        Cofnij
      </button>
    </div>
  );
}
