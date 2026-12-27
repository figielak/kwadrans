import type { PartyView } from "@kwadrans/games";
import { useEffect, useRef, useState } from "react";

/** Impreza w tym telefonie. `key` to dowód, kim jestem; bez niego nick zwalnia dopiero administrator. */
export interface SavedParty {
  code: string;
  key: string;
  name: string;
  nick: string;
  at: number;
  /** Jestem na imprezie (sala zamiast ekranu głównego); false po „Wyjdź z imprezy”. */
  inside: boolean;
}

const KEEP_MS = 24 * 60 * 60 * 1000;
const KEEP_MAX = 3;
/** Co tyle od ostatniej odpowiedzi telefon pyta o salę. */
export const HALL_MS = 3000;

/** Wejście do imprezy; pozostałe zostają na liście z kluczami. */
export const keepParty = (list: SavedParty[], party: SavedParty): SavedParty[] =>
  [party, ...list.filter((p) => p.code !== party.code).map((p) => ({ ...p, inside: false }))].slice(0, KEEP_MAX);
export const leaveParty = (list: SavedParty[]): SavedParty[] => list.map((p) => ({ ...p, inside: false }));
export const dropParty = (list: SavedParty[], code: string): SavedParty[] => list.filter((p) => p.code !== code);

const fresh = (list: SavedParty[], now: number) => list.filter((p) => now - p.at < KEEP_MS);
export const currentParty = (list: SavedParty[], now: number): SavedParty | null => fresh(list, now).find((p) => p.inside) ?? null;
/** Ostatnia impreza do wiersza „Wróć do imprezy”. */
export const recentParty = (list: SavedParty[], now: number): SavedParty | null => fresh(list, now)[0] ?? null;

/** Link do innego miejsca wygrywa z powrotem do zapisanego stołu i sali; link do mojej imprezy nie. */
export const linkWins = (linked: string, roomCode: string | null, party: SavedParty | null) => linked !== "" && linked !== roomCode && linked !== party?.code;

/** Czym jest wpisany kod: `mine` to skończona impreza, na której byłem, więc otwiera jej wyniki. */
export function placeOf({ status, ended }: { status: number; ended: boolean }, member: boolean): "party" | "mine" | "ended" | "room" | "silent" {
  if (status === 200) return !ended ? "party" : member ? "mine" : "ended";
  // Limit prób (429) dotyczy imprez: pokój i tak sprawdzi kod sam.
  return status === 404 || status === 429 ? "room" : "silent";
}

export type AppScreen = "connecting" | "room" | "partySummary" | "hall" | "evening" | "home";
export function pickScreen(s: { resuming: boolean; room: boolean; evening: boolean; ended: boolean; party: boolean }): AppScreen {
  if (s.resuming) return "connecting";
  if (s.room) return "room";
  if (s.party) return s.ended ? "partySummary" : "hall";
  return s.evening ? "evening" : "home";
}

/** `silent`: serwer nie odpowiedział; `ended`: impreza się skończyła; `lost`: nie ma mnie już na niej. */
export type Answer<V> = { view: V } | "silent" | "ended" | "lost";
export type HallAnswer = Answer<PartyView>;

/** Pyta o salę od razu i co `HALL_MS`, tylko gdy stronę widać. Kończy się samo po końcu imprezy albo utracie miejsca. */
export function watchHall<V = PartyView>({ ask, visible, onVisibility, onView, onSilent, onGone }: {
  ask: () => Promise<Answer<V>>;
  visible: () => boolean;
  onVisibility: (fn: () => void) => () => void;
  onView: (view: V) => void;
  onSilent: () => void;
  onGone: (why: "ended" | "lost") => void;
}) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asking = false;
  let again = false;
  let stopped = false;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    off();
  };
  const poll = async () => {
    clearTimeout(timer);
    if (stopped || asking || !visible()) return;
    asking = true;
    const answer = await ask();
    asking = false;
    if (stopped) return;
    if (answer === "ended" || answer === "lost") {
      stop();
      return onGone(answer);
    }
    if (answer === "silent") onSilent();
    else onView((answer as { view: V }).view);
    // Odpowiedź na pytanie sprzed mojej akcji jej jeszcze nie zna.
    if (again) {
      again = false;
      return void poll();
    }
    timer = setTimeout(poll, HALL_MS);
  };
  const off = onVisibility(() => void poll());
  void poll();
  return {
    stop,
    refresh() {
      if (asking) again = true;
      else void poll();
    },
  };
}

/** Sala albo TV: ostatni widok zostaje, gdy serwer milczy (`silent`). */
export function usePoll<V>(code: string, ask: () => Promise<Answer<V>>, onGone: (why: "ended" | "lost") => void) {
  const [view, setView] = useState<V | null>(null);
  const [silent, setSilent] = useState(false);
  const watch = useRef<{ stop: () => void; refresh: () => void }>(undefined);
  const latest = useRef({ ask, onGone });
  latest.current = { ask, onGone };
  useEffect(() => {
    watch.current = watchHall({
      ask: () => latest.current.ask(),
      visible: () => document.visibilityState === "visible",
      onVisibility: (fn) => {
        document.addEventListener("visibilitychange", fn);
        return () => document.removeEventListener("visibilitychange", fn);
      },
      onView: (next: V) => {
        setView(() => next);
        setSilent(false);
      },
      onSilent: () => setSilent(true),
      onGone: (why) => latest.current.onGone(why),
    });
    return () => watch.current?.stop();
  }, [code]);
  return { view, silent, refresh: () => watch.current?.refresh() };
}
