import type { RybyAction, RybyBeatenRecord, RybyContestAction, RybyContestRefusal, RybyContestView, RybyEvent, RybyPlayerState, RybyRecordsView, RybyRefusal } from "@kwadrans/games";

// Rozmowa „Na ryby” z serwerem przez HTTP. Adres jest względny, bo gracza rozpoznaje ciasteczko tej strony (w dev pośredniczy Vite).

const URL = "/api/ryby";
/** Przerwy między próbami; ostatnia się powtarza. */
const RETRY_MS = [500, 1000, 2000, 3000];
/** Zawieszone połączenie też kiedyś trzeba porzucić. */
const TIMEOUT_MS = 8000;
const PENDING = "mg.ryby.pending";
/** Osobno, bo numery holów powtarzają się między wyprawą i połowem tygodnia. */
const CONTEST_PENDING = "mg.ryby.pending.contest";

/** `record`: cudzy rekord, który pobiła ta ryba. */
export type Answer = { events: RybyEvent[]; refusal: RybyRefusal | null; record?: RybyBeatenRecord; state: RybyPlayerState };
export type ContestAnswer = { events: RybyEvent[]; refusal: RybyContestRefusal | null; view: RybyContestView };
/** Kod przenosin: nieznany albo za dużo złych prób z tego adresu. */
export type LinkRefusal = "wrong" | "limit";

class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`Na ryby: ${status}`);
    this.status = status;
  }
}
/** Serwer nie zna już tego urządzenia, na przykład odłączyło je inne. */
export const isUnlinked = (error: unknown) => error instanceof HttpError && error.status === 401;

const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });

type Request = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Każde żądanie ponawia się bez końca, gdy zawiedzie sieć, serwer albo limit. Powtórka jest bezpieczna:
 * wynik holu serwer rozlicza raz, a spóźniona powtórka innej akcji dostaje odmowę z bieżącym stanem.
 * `onSlow` odzywa się raz, po pierwszej nieudanej próbie.
 */
export function createRybyNet(request: Request, wait: (ms: number) => Promise<unknown>) {
  async function call(path: string, init: RequestInit | undefined, onSlow?: () => void, final: readonly number[] = []) {
    for (let tries = 0; ; tries++) {
      const res = await request(URL + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
      if (res?.status === 204) return null;
      // Odpowiedź urwana w połowie to też brak odpowiedzi.
      const body = res && (res.ok || res.status === 409) ? await res.json().catch(() => undefined) : undefined;
      if (body !== undefined && body?.refusal !== "early") return body;
      if (res && (final.includes(res.status) || (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 409))) throw new HttpError(res.status);
      if (tries === 0) onSlow?.();
      await wait(RETRY_MS[Math.min(tries, RETRY_MS.length - 1)]);
    }
  }
  return {
    /** Stan gracza albo null, gdy jeszcze nie łowił. */
    load: (onSlow?: () => void): Promise<RybyPlayerState | null> => call("", undefined, onSlow),
    async send(action: RybyAction, nick: string, onSlow?: () => void): Promise<Answer> {
      const { events = [], refusal = null, record, ...state } = await call("/action", post({ nick, action }), onSlow);
      return { events, refusal, record, state };
    },
    /** Połów tygodnia; tylko dla gracza, który ma już kartę. */
    contest: (onSlow?: () => void): Promise<RybyContestView> => call("/contest", undefined, onSlow),
    async sendContest(action: RybyContestAction, nick: string, onSlow?: () => void): Promise<ContestAnswer> {
      const { events = [], refusal = null, ...view } = await call("/contest/action", post({ nick, action }), onSlow);
      return { events, refusal, view };
    },
    records: (onSlow?: () => void): Promise<RybyRecordsView> => call("/records", undefined, onSlow),
    /** `last`: numer najnowszej pokazanej wiadomości. */
    readNews: (last: number): Promise<null> => call("/news/seen", post({ last })),
    /** Mój kod. Działa jak hasło: tylko na ekran, nigdy do adresu ani do pamięci przeglądarki. */
    code: async (onSlow?: () => void): Promise<string> => (await call("/code", undefined, onSlow)).code,
    /** Powtórka po zgubionej odpowiedzi zmienia kod jeszcze raz, ale gracz widzi zawsze ten ostatni. */
    renewCode: async (onSlow?: () => void): Promise<string> => (await call("/code", post(), onSlow)).code,
    /** Przełącza urządzenie na profil z kodem. Poprzedni zostaje pod swoim. */
    async link(code: string, onSlow?: () => void): Promise<RybyPlayerState | LinkRefusal> {
      try {
        return await call("/link", post({ code }), onSlow, [429]);
      } catch (error) {
        if (error instanceof HttpError && (error.status === 404 || error.status === 429)) return error.status === 404 ? "wrong" : "limit";
        throw error;
      }
    },
    unlink: (onSlow?: () => void): Promise<null> => call("/unlink", post(), onSlow),
    /** Zostaje tylko to urządzenie; oddaje nowy kod. */
    unlinkOthers: async (onSlow?: () => void): Promise<string> => (await call("/unlink-others", post(), onSlow)).code,
  };
}

export const rybyNet = createRybyNet(
  (url, init) => fetch(url, init),
  (ms) => new Promise((done) => setTimeout(done, ms)),
);

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {}
}

/** Wynik holu, którego serwer jeszcze nie potwierdził: przetrwa zamknięcie strony bez zasięgu. */
export type Pending = { haul: number; ticks: number[] };
export const readPending = () => read<Pending>(PENDING);
export const writePending = (pending: Pending | null) => write(PENDING, pending);
export type ContestPending = Pending & { week: number; attempt: number };
export const readContestPending = () => read<ContestPending>(CONTEST_PENDING);
export const writeContestPending = (pending: ContestPending | null) => write(CONTEST_PENDING, pending);
