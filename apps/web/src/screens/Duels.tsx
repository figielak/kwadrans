import { MAX_PLAYERS, type Duel, nickKey, type RoomView } from "@kwadrans/games";
import { useEffect, useState } from "react";
import { fetchDuels } from "../net.ts";
import { duelLines } from "./profile.ts";

/**
 * Pojedynki gracza z obecnymi w pokoju: „Ty : Ola 7:4” (kto był wyżej w ukończonych partiach 2+ osób).
 * `gameId` zawęża do jednej gry (po partii, ekran gry głównej). Bez wspólnych partii albo bez odpowiedzi serwera nic nie pokazuje.
 * Pobiera od nowa, gdy zmienia się skład albo kończy partia (wtedy historia ma już nowy wpis).
 */
export function Duels({ view, me, gameId, caption = false }: { view: RoomView; me: string; gameId?: string | null; caption?: boolean }) {
  const self = view.players.find((p) => p.id === me);
  const lines = useDuelLines(view, me, gameId);
  if (!self || !lines || lines.length === 0) return null;
  const colorOf = (key: string) => view.players.find((p) => nickKey(p.nick) === key)?.color;
  // Jedna pigułka `surface` (DESIGN §3.2): „Ty :” i po wpisie na rywala z kropką w jego kolorze i wynikiem mono; przy wielu rywalach wpisy się zawijają.
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-chip bg-surface px-3 py-2 text-sm ${caption ? "w-full" : "justify-center self-center"}`} aria-label={gameId ? "Pojedynki w tej grze" : "Pojedynki"}>
      {/* Po partii obok wyniku i wieczoru stoi trzeci bilans, więc musi powiedzieć, czego dotyczy (L-46). */}
      {caption && <span className={`label ${lines.length > 1 ? "basis-full" : "mr-auto"}`}>Pojedynki w tej grze</span>}
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: self.color }} aria-hidden />
        Ty :
      </span>
      {lines.map((line) => (
        <span key={line.key} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colorOf(line.key) }} aria-hidden />
          {line.nick}
          <b className="font-mono tabular-nums">
            {line.mine}:{line.theirs}
          </b>
        </span>
      ))}
    </p>
  );
}

/** Wiersze pojedynków gracza z obecnymi (`duelLines`), pobierane od nowa przy zmianie składu, gry albo fazy; null bez odpowiedzi serwera. */
export function useDuelLines(view: RoomView, me: string, gameId?: string | null) {
  const self = view.players.find((p) => p.id === me);
  const nicks = Object.fromEntries(view.players.map((p) => [nickKey(p.nick), p.nick]));
  const names = Object.values(nicks);
  const [duels, setDuels] = useState<Duel[] | null>(null);
  const deps = `${names.join("\n")}|${gameId ?? ""}|${view.phase}`;
  useEffect(() => {
    if (!self || names.length < 2 || names.length > MAX_PLAYERS) return setDuels(null);
    let live = true;
    fetchDuels(names, gameId).then((d) => live && setDuels(d));
    return () => {
      live = false;
    };
  }, [deps]);
  return self && duels ? duelLines(duels, nickKey(self.nick), nicks) : null;
}

/** Bilans z każdym rywalem po `nickKey`, do podpisu pod awatarem (ekran gry, 22-12). */
export function useDuelScores(view: RoomView, me: string, gameId?: string | null) {
  const lines = useDuelLines(view, me, gameId);
  return Object.fromEntries((lines ?? []).map((l) => [l.key, { mine: l.mine, theirs: l.theirs }]));
}
