import { useEffect, useRef } from "react";

/** Wzory wibracji z tabeli w ZASADY.md §5; gry nie wpisują własnych liczb. */
export const VIBRATE = {
  /** Moja nowa decyzja (robi to Game.tsx). */
  turn: 40,
  /** Rzeczywisty błąd; legalne pudło i zignorowany ruch nie wibrują. */
  mistake: 60,
  /** Coś złego dla mnie od innego gracza. */
  harm: [60, 40, 60],
  /** Uderzenie metronomu w Rytmie: część bodźca, nie informacja zwrotna. */
  beat: 30,
  /** Nowy rekord albo awans po mini-grze, raz na partię (robi to Game.tsx). */
  record: [30, 50, 30],
};

/**
 * Klucz decyzji gracza (null: nic ode mnie nie zależy); nowy klucz to nowa decyzja i wibracja tury.
 * Fazy Państw-miast to nowe decyzje, STOP nie. Kalambury mają w `waitingFor` zgadujących dopiero w drugiej połowie
 * (to tylko limit), więc decyzję liczymy z ról: rysujący od wyboru hasła, zgadujący od wejścia w rysowanie; połowy nie wolno zdradzić.
 */
export function decisionKey(gameId: string, view: unknown, me: string, waitingFor: string[]): string | null {
  const v = view as { phase?: string; round?: number; drawer?: string; players?: string[]; guessed?: string[]; nonce?: number; decision?: number; expedition?: number; reveal?: number };
  if (gameId === "kalambury" && (v.phase === "choose" || v.phase === "draw")) {
    if (me === v.drawer) return `pick:${v.round}`;
    return v.phase === "draw" && v.players?.includes(me) && !v.guessed?.includes(me) ? `guess:${v.round}` : null;
  }
  if (!waitingFor.includes(me)) return null;
  // Sabotaż: każde odkrycie tej samej osoby to nowa decyzja, a cudza gotowość w fazach wspólnych nią nie jest.
  if (gameId === "sabotaz") return `${v.nonce}:${v.round}:${v.phase}${v.phase === "initial" || v.phase === "summary" ? "" : `:${v.decision}`}`;
  // Wyprawa: każde odkrycie to nowa decyzja, także gdy waitingFor jest ten sam; odsłona to osobna decyzja („Dalej”), a po moim wyborze i w over klucza nie ma.
  if (gameId === "wyprawa") return `${v.nonce}:${v.expedition}:${v.reveal}:${v.phase}`;
  // Podróbka: każda faza i runda to nowa decyzja; cudze zatwierdzenie i szkic klucza nie zmieniają, a po moim zatwierdzeniu go nie ma.
  // Wykrycie i nietrafiony głos są wynikiem rundy, nie szkodą od rywala: nie wibrują.
  if (gameId === "podrobka") return `${v.nonce}:${v.round}:${v.phase}`;
  // Licytacja: każda runda i odsłona to nowa decyzja; cudze zatwierdzenie jej nie zmienia, a po moim i w over klucza nie ma.
  if (gameId === "licytacja") return `${v.nonce}:${v.round}:${v.phase}`;
  return gameId === "panstwa-miasta" || gameId === "kalambury" ? `${v.phase}:${v.round}` : "turn";
}

/** Szkoda od rywala: wibruje raz, gdy pojawia się nowy klucz; zdarzenie zastane przy wejściu do gry nie wibruje. */
export function useHarm(key: string | null) {
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (key !== null) navigator.vibrate?.(VIBRATE.harm);
  }, [key]);
}
