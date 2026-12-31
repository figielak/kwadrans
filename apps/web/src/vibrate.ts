import { useEffect, useRef } from "react";

/** Wzory wibracji z tabeli w ZASADY.md §5; gry nie wpisują własnych liczb. */
export const VIBRATE = {
  /** Dotknięcie kafla wybiera grę (lobby i lista mini-gier). */
  pick: 12,
  /** „Losuj” na liście mini-gier: skok obrysu i wylosowana gra. */
  hop: 8,
  drawn: 30,
  /** Zgłoszona gotowość (mój dotyk) i komplet gotowych u gospodarza. */
  ready: 20,
  /** Wspólne odliczanie mini-gry: 3, 2, 1 i start, w każdym telefonie naraz. */
  count: 10,
  go: 40,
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
  /** Moja piłka w dołku Minigolfa, czyste lądowanie w Wyścigu kurczaków. */
  cup: 30,
  /** Klocki: klocek siada na planszy (`place`, też na Wieży), znika linia (`line`, też cięcie w Torcie i Nożyczkach oraz celna próba w Kole, Środku i Odcieniu), znika kilka linii naraz, nowa gwiazdka. */
  place: 8,
  line: 25,
  lines: [30, 40, 60],
  star: [30, 50, 30, 50, 60],
  /** Na ryby: zapowiedź szarpnięcia; tylko wspiera to, co widać. */
  jerk: 25,
  /** Na ryby: znak kodu wskakuje w swoje pole. */
  letter: 8,
  /** Na ryby: pieczątka na karcie wędkarskiej i wczytana karta. */
  stamp: 30,
  /** Na ryby: koniec wyprawy, ryba wpada na żerdź; najcenniejsza mocniej. */
  hang: 12,
  haul: 30,
  /** Na ryby: roleta sklepu opada na ladę. */
  shutter: 20,
  /** Na ryby: moneta spada na ladę, gdy gracz przytrzymuje „Kup”. */
  coin: 8,
  /** Na ryby: kupiony sprzęt; droższy trzęsie dłużej, najlepszy jak legendarna ryba. */
  bought: 30,
  boughtBig: [30, 50, 60],
  /** Na ryby: rzadka albo legendarna ryba pokazuje się w odsłonie. */
  reveal: [30, 50, 30, 50, 60],
  /** Na ryby: nowy gatunek zapala się w albumie. */
  album: 25,
  /** Czółko, telefon zgadującego: zgadnięte hasło, pominięte, koniec czasu. */
  guessed: 40,
  passed: 15,
  timeUp: 400,
  /** 5 sekund, telefon mówiącego: koniec czasu, żeby nie musiał patrzeć na zegar. */
  buzzer: 120,
  /** Mafia, na wszystkich telefonach naraz: dwa uderzenia serca przed imieniem i imię w werdykcie. */
  heart: [18, 130, 30],
  fall: 40,
  /** Moja karta z efektem trafia w rywala (Poprawka). */
  strike: 25,
  /** Wspólny śmiech: ta sama emotka od co najmniej dwóch osób (robi to ReactionLayer). */
  laugh: [20, 40, 20],
};

/**
 * Klucz decyzji gracza (null: nic ode mnie nie zależy); nowy klucz to nowa decyzja i wibracja tury.
 * Fazy Państw-miast to nowe decyzje, STOP nie. Kalambury mają w `waitingFor` zgadujących dopiero w drugiej połowie
 * (to tylko limit), więc decyzję liczymy z ról: rysujący od wyboru hasła, zgadujący od wejścia w rysowanie; połowy nie wolno zdradzić.
 */
export function decisionKey(gameId: string, view: unknown, me: string, waitingFor: string[]): string | null {
  const v = view as { phase?: string; round?: number; drawer?: string; players?: string[]; guessed?: string[]; nonce?: number; hole?: number; heat?: number; turn?: number };
  if (gameId === "kalambury" && (v.phase === "choose" || v.phase === "draw")) {
    if (me === v.drawer) return `pick:${v.round}`;
    return v.phase === "draw" && v.players?.includes(me) && !v.guessed?.includes(me) ? `guess:${v.round}` : null;
  }
  if (!waitingFor.includes(me)) return null;
  if (gameId === "tajniacy") return `${v.nonce}:${v.phase}:${v.phase === "teams" ? 0 : (view as { rev: number }).rev}`;
  // Mafia: każda faza to nowa decyzja u wszystkich żywych naraz, więc wibracja nie zdradza roli; werdykt tylko się czyta.
  // Pod przykrywką tak samo: ani słowo, ani strona nie zmieniają wibracji.
  if (gameId === "mafia" || gameId === "pod-przykrywka") return v.phase === "verdict" ? null : `${v.nonce}:${(view as { rev: number }).rev}`;
  // Podróbka: każda faza i runda to nowa decyzja; cudze zatwierdzenie i szkic klucza nie zmieniają, a po moim zatwierdzeniu go nie ma.
  // Wykrycie i nietrafiony głos są wynikiem rundy, nie szkodą od rywala: nie wibrują.
  // 5 sekund: start odpowiedzi czuje cały stół naraz (robi to ekran gry), więc nie jest osobną decyzją mówiącego.
  if (gameId === "piec-sekund" && (v.phase === "read" || v.phase === "play")) return null;
  if (["anonimowe-wyznania", "ranking-znajomych", "piec-sekund", "bez-filtra"].includes(gameId)) return `${v.round}:${v.phase}`;
  if (gameId === "podrobka") return `${v.nonce}:${v.round}:${v.phase}`;
  // Licytacja i Kapsle: każda runda i odsłona to nowa decyzja; cudze zatwierdzenie jej nie zmienia, a po moim i w over klucza nie ma.
  if (gameId === "licytacja" || gameId === "kapsle") return `${v.nonce}:${v.round}:${v.phase}`;
  // Czółko: przygotowanie i poprawki; zgadywanie zaczyna mój własny „Zaczynam”.
  // „Kim jestem?” to jedna faza, a każda kolejka jest nowa.
  if (gameId === "czolko") return v.phase === "play" && !(view as { kim?: unknown }).kim ? null : `${v.nonce}:${v.turn}:${v.phase}`;
  // Poprawka: w duecie po Dziekance ta sama osoba ma nową turę; dobranie i dodatkowe zagranie to wciąż ta sama.
  if (gameId === "poprawka") return `${v.nonce}:${v.turn}`;
  if (gameId === "wyscig-kurczakow") return `${v.nonce}:${v.heat}:${v.phase}`;
  // Minigolf: nowy dołek i odsłona; kolejne uderzenia na tym samym dołku to moje własne tempo.
  if (gameId === "minigolf") return `${v.nonce}:${v.hole}:${v.phase}`;
  return gameId === "panstwa-miasta" || gameId === "kalambury" ? `${v.phase}:${v.round}` : "turn";
}

let harmAt = -Infinity;
/** Czy szkoda od rywala zawibrowała przed chwilą: nowe `vibrate` przerwałoby jej wzór. */
export const harmedNow = () => performance.now() - harmAt < 100;

/** Szkoda od rywala: wibruje raz, gdy pojawia się nowy klucz; zdarzenie zastane przy wejściu do gry nie wibruje. */
export function useHarm(key: string | null) {
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (key === null) return;
    harmAt = performance.now();
    navigator.vibrate?.(VIBRATE.harm);
  }, [key]);
}

/** Moje uderzenie w rywala: krótko, raz na nowy klucz; zdarzenie zastane przy wejściu nie wibruje. */
export function useStrike(key: string | null) {
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (key !== null) navigator.vibrate?.(VIBRATE.strike);
  }, [key]);
}
