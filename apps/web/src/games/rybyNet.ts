import type { RybyAction, RybyEvent, RybyPlayerState, RybyRefusal } from "@kwadrans/games";

// Rozmowa „Na ryby” z serwerem przez HTTP. Adres jest względny, bo gracza rozpoznaje ciasteczko tej strony (w dev pośredniczy Vite).

const URL = "/api/ryby";
/** Przerwy między próbami; ostatnia się powtarza. */
const RETRY_MS = [500, 1000, 2000, 3000];
/** Zawieszone połączenie też kiedyś trzeba porzucić. */
const TIMEOUT_MS = 8000;
const PENDING = "mg.ryby.pending";

export type Answer = { events: RybyEvent[]; refusal: RybyRefusal | null; state: RybyPlayerState };
type Request = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Każde żądanie ponawia się bez końca, gdy zawiedzie sieć, serwer albo limit. Powtórka jest bezpieczna:
 * wynik holu serwer rozlicza raz, a spóźniona powtórka innej akcji dostaje odmowę z bieżącym stanem.
 * `onSlow` odzywa się raz, po pierwszej nieudanej próbie.
 */
export function createRybyNet(request: Request, wait: (ms: number) => Promise<unknown>) {
  async function call(path: string, init: RequestInit | undefined, onSlow?: () => void) {
    for (let tries = 0; ; tries++) {
      const res = await request(URL + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
      // Odpowiedź urwana w połowie to też brak odpowiedzi.
      const body = res && (res.ok || res.status === 409) ? await res.json().catch(() => undefined) : undefined;
      if (body !== undefined && body?.refusal !== "early") return body;
      if (res && res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 409) throw new Error(`Na ryby: ${res.status}`);
      if (tries === 0) onSlow?.();
      await wait(RETRY_MS[Math.min(tries, RETRY_MS.length - 1)]);
    }
  }
  return {
    /** Stan gracza albo null, gdy jeszcze nie łowił. */
    load: (onSlow?: () => void): Promise<RybyPlayerState | null> => call("", undefined, onSlow),
    async send(action: RybyAction, nick: string, onSlow?: () => void): Promise<Answer> {
      const init = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nick, action }) };
      const { events = [], refusal = null, ...state } = await call("/action", init, onSlow);
      return { events, refusal, state };
    },
  };
}

export const rybyNet = createRybyNet(
  (url, init) => fetch(url, init),
  (ms) => new Promise((done) => setTimeout(done, ms)),
);

/** Wynik holu, którego serwer jeszcze nie potwierdził: przetrwa zamknięcie strony bez zasięgu. */
export type Pending = { haul: number; ticks: number[] };
export function readPending(): Pending | null {
  try {
    return JSON.parse(localStorage.getItem(PENDING) ?? "null");
  } catch {
    return null;
  }
}
export function writePending(pending: Pending | null) {
  try {
    if (pending) localStorage.setItem(PENDING, JSON.stringify(pending));
    else localStorage.removeItem(PENDING);
  } catch {}
}
