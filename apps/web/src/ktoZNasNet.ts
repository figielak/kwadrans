import type { ktoZNas } from "@kwadrans/games";
import { useEffect, useRef, useState } from "react";
import { askAgainIn } from "./games/ktoZNasShow.ts";
import type { Answer, SavedParty } from "./party.ts";

type Action = ktoZNas.Action;
type TvView = ktoZNas.TvView;
type View = ktoZNas.View;

const TIMEOUT_MS = 8000;

/** Żądanie do gry; `status` 0 to brak odpowiedzi. Adres względny: w dev pośredniczy Vite. */
async function ask(path: string, key: string | null, body?: Action): Promise<{ status: number; json: any }> {
  try {
    const res = await fetch(`/api/impreza/${path}`, {
      method: body ? "POST" : "GET",
      headers: { ...(key && { "x-impreza-key": key }), ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch {
    return { status: 0, json: null };
  }
}

const REFUSALS: Record<string, string> = {
  phase: "Ta gra jest już na innym etapie.",
  forbidden: "To może zrobić tylko osoba prowadząca.",
  few: "Do startu potrzeba co najmniej 4 osób.",
  full: "W tej grze jest już 30 osób.",
  unknown: "Tej osoby nie ma już w grze. Wskaż inną.",
  late: "Czas na to pytanie minął.",
  playing: "Najpierw skończ partię przy stole.",
};

const goneFor = (status: number): "ended" | "lost" | null => (status === 410 ? "ended" : status === 401 || status === 404 ? "lost" : null);

/** Ekran TV: bez klucza, tylko wyniki albo null. */
export async function askKtoZNasTv(code: string): Promise<Answer<TvView | null>> {
  const { status, json } = await ask(`${code}/kto-z-nas/tv`, null);
  return goneFor(status) ?? (status === 200 && json ? { view: json.show } : "silent");
}

type Shown = { view: View | null; at: number };

/** Stan gry w telefonie. `ready` jest false do pierwszej odpowiedzi; `act` odrzuca z komunikatem dla gracza. */
export function useKtoZNas(party: SavedParty, onGone: (why: "ended" | "lost") => void) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [silent, setSilent] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Rośnie z każdym żądaniem: spóźniona odpowiedź na starsze nie cofa ekranu. */
  const turn = useRef(0);
  const alive = useRef(true);
  const path = `${party.code}/kto-z-nas`;

  const later = (view: View | null) => {
    clearTimeout(timer.current);
    if (alive.current) timer.current = setTimeout(poll, askAgainIn(view));
  };
  const show = (view: View | null) => {
    setSilent(false);
    setShown({ view, at: Date.now() });
    later(view);
  };
  const poll = async () => {
    clearTimeout(timer.current);
    if (document.visibilityState !== "visible") return;
    const mine = ++turn.current;
    const { status, json } = await ask(path, party.key);
    if (!alive.current || mine !== turn.current) return;
    const gone = goneFor(status);
    if (gone) return onGone(gone);
    if (status === 200 && json) return show(json.game);
    setSilent(true);
    later(null);
  };

  useEffect(() => {
    alive.current = true;
    void poll();
    const wake = () => void poll();
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [path]);

  const act = async (action: Action) => {
    const mine = ++turn.current;
    clearTimeout(timer.current);
    const { status, json } = await ask(path, party.key, action);
    if (!alive.current) return;
    if (status === 200 && json) {
      if (mine === turn.current) show(json.game);
      return;
    }
    const gone = goneFor(status);
    if (gone) return onGone(gone);
    // Odmowa znaczy zwykle, że gra poszła dalej, niż widać na ekranie.
    if (mine === turn.current) void poll();
    throw new Error(REFUSALS[json?.refusal] ?? "Brak połączenia z serwerem.");
  };

  return { view: shown?.view ?? null, ready: shown !== null, silent, act };
}
