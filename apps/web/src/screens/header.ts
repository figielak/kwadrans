import { plural } from "./format.ts";

/** Tytuły faz, w których czekamy na mnie, w grach głównych z decyzjami podejmowanymi naraz. Brak wpisu: „Twój wybór”. */
const PHASE_TITLES: Record<string, Record<string, string>> = {
  "anonimowe-wyznania": { vote: "Twoje wyznanie", reveal: "Odsłona" },
  "ranking-znajomych": { vote: "Twoje podium", reveal: "Odsłona" },
  tajniacy: { teams: "Wybierz drużynę", clue: "Powiedz słowo", guess: "Wybierz hasło" },
  mafia: { deal: "Twoja karta", night: "Wskaż osobę", day: "Rozmowa", vote: "Głosowanie", runoff: "Dogrywka", verdict: "Werdykt" },
  "pod-przykrywka": { deal: "Twoje słowo", talk: "Rozmowa", vote: "Głosowanie", runoff: "Dogrywka", verdict: "Werdykt" },
  statki: { placing: "Ustaw statki" },
  podrobka: { write: "Twoja odpowiedź", vote: "Głosowanie", summary: "Odsłona" },
  licytacja: { reveal: "Odsłona" },
  "wyscig-kurczakow": { run: "Twój bieg", reveal: "Tabela" },
  minigolf: { play: "Twój dołek", reveal: "Odsłona" },
  kapsle: { aim: "Twój strzał", reveal: "Odsłona" },
};

/**
 * Nagłówek, gdy czekamy na mnie w fazie, w której wszyscy działają naraz (22-03, W05): co teraz robię, nie sama nazwa gry.
 * Mini-gra zostaje przy nazwie: kafel gry mówi, co mierzy.
 */
export function myPhaseTitle(gameId: string, view: unknown, gameName: string, mini: boolean): string {
  if (mini) return gameName;
  const { phase } = (view ?? {}) as { phase?: string };
  return (phase && PHASE_TITLES[gameId]?.[phase]) || "Twój wybór";
}

/** Faza jednej osoby: tytuł u niej i czasownik przed jej nickiem u reszty. */
export function turnWords(gameId: string, view: unknown): { mine: string; other: string } {
  const { phase } = (view ?? {}) as { phase?: string };
  if (gameId === "piec-sekund") {
    if (phase === "check") return { mine: "Oceń odpowiedź", other: "Ocenia" };
    if (phase === "read") return { mine: "Czytaj zadanie", other: "Czyta" };
    if (phase === "play") return { mine: "Mówisz ty", other: "Mówi" };
    return { mine: "Przygotuj się", other: "Zaczyna" };
  }
  if (gameId === "pod-przykrywka" && phase === "clues") return { mine: "Mówisz ty", other: "Mówi" };
  if (gameId === "czolko" && (view as { kim?: unknown } | null)?.kim) return { mine: "Pytasz ty", other: "Pyta" };
  if (gameId === "czolko" || gameId === "pod-przykrywka") return { mine: "Zgadujesz ty", other: "Zgaduje" };
  return { mine: "Twój ruch", other: "Ruch" };
}

/** Czekanie na kilka osób w zwiniętym nagłówku: krótko, żeby zmieściło się w jednej linii obok ikon na 360 px (W04); kto, mówią kropki. */
export const waitingTitle = (n: number) => `Jeszcze ${plural(n, "osoba", "osoby", "osób")}`;

/** Tajniacy: za drużynę strzela dowolny agent, więc liczba osób myliłaby. Która drużyna gra, mówi pasek nad planszą. */
export const teamWaitingTitle = (phase: string): string | null => (phase === "clue" ? "Szef podpowiada" : phase === "guess" ? "Agenci zgadują" : null);
