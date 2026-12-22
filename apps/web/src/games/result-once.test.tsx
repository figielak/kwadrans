import { createRng, GAMES, SOLO_GAME_IDS, type LobbyPlayer } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { formatBest } from "../screens/format.ts";
import { MiniGame } from "./MiniGame.tsx";

const A = "ania";
const B = "bartek";
const players: LobbyPlayer[] = [
  { id: A, nick: "Ania", color: "#3b9eff", connected: true, ready: false },
  { id: B, nick: "Bartek", color: "#ff8b3e", connected: true, ready: false },
];
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
/** Wystąpienia wyniku jako osobnej liczby: „0 pięter” nie liczy się w „30 pięter”. */
const count = (haystack: string, needle: string) => haystack.split(new RegExp(`(?<![\\d,])${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)).length - 1;

/** Partia skończona ruchami zegara: wynik każdej gry bez symulowania palców. */
function finished(id: string, seats: string[]) {
  const def = GAMES[id];
  const rng = createRng(7);
  let state = def.setup(seats, rng);
  for (let i = 0; i < 200 && !def.isOver(state); i++) {
    const [p] = def.waitingFor(state);
    state = def.applyMove(state, p, def.timeoutMove!(state, p, rng), rng);
  }
  expect(def.isOver(state), id).not.toBeNull();
  return { def, state, over: def.isOver(state)! };
}

function screen(id: string, seats: string[], me = A) {
  const { def, state, over } = finished(id, seats);
  const html = renderToStaticMarkup(<MiniGame id={id} view={def.playerView(state, me)} me={me} players={players} ranking={over.ranking} winner={over.winner} onMove={() => {}} />);
  return { html: text(html), score: formatBest(id, def.record!.score(state, A)) };
}

/** Gry, które pokazują wynik jedną liczbą z jednostką rekordu (reszta: liczba w kolumnie z nagłówkiem, np. quizy). */
const UNIT_ROW = ["stoper", "rytm", "srodek", "mapa", "tort", "zaslona", "nozyczki", "kropki", "kat", "rok", "simon", "kolo", "sledzenie", "kubki", "przytrzymaj"];

describe("21-03: wynik partii raz, w jednostce rekordu", () => {
  test.each(UNIT_ROW)("%s solo: wynik rekordu stoi na ekranie dokładnie raz", (id) => {
    const { html, score } = screen(id, [A]);
    expect(count(html, score), `${score} w: ${html}`).toBe(1);
  });

  // Balon: legenda mówi „(0 pkt)” o pękniętym balonie, to opis, nie wynik partii.
  test.each(SOLO_GAME_IDS.filter((id) => id !== "balon"))("%s solo: wynik rekordu najwyżej raz", (id) => {
    const { html, score } = screen(id, [A]);
    expect(count(html, score), `${score} w: ${html}`).toBeLessThanOrEqual(1);
  });

  test.each(["stoper", "srodek", "kropki"])("%s w pokoju: wiersz każdego gracza zostaje", (id) => {
    const { html } = screen(id, [A, B]);
    expect(html).toContain("Ania");
    expect(html).toContain("Bartek");
  });
});
