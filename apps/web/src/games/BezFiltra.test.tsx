import { BEZ_FILTRA_ANSWERS, type BezFiltraMove, type BezFiltraView, bezFiltra as game, createRng } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { beforeVerdict, BezFiltra } from "./BezFiltra.tsx";

// Ekran nie zdradza niczego ponad widok z serwera:
// - przy czytaniu i wyborze teksty i przyciski ma tylko sędzia, reszta słyszy „czyta 1 z 2”,
// - słuchający nie widzi nawet własnej karty, bo zdradziłby się przed sąsiadem,
// - po odświeżeniu werdykt stoi od razu z autorem, a punkty sprzed werdyktu liczy `beforeVerdict`.
type S = ReturnType<typeof game.setup>;
const rng = createRng(1);
const move = (s: S, p: string, m: BezFiltraMove): S => {
  expect(game.validateMove(s, p, m)).toBe(true);
  return game.applyMove(s, p, m, rng);
};
const html = (s: S, me: string) => renderToStaticMarkup(
  <BezFiltra view={game.playerView(s, me) as BezFiltraView} me={me} canMove={game.waitingFor(s).includes(me)} dropped={false}
    nick={id => `Nick-${id}`} color={() => "#3b9eff"} onMove={() => {}} />,
);
const start = game.setup(["a", "b", "c"], createRng(3));
const judge = start.players[0];
const [p, q] = game.waitingFor(start);
let read = start;
for (const id of [p, q]) read = move(read, id, { type: "submit", round: 1, cardId: read.hands[id][0] });
const one = move(read, judge, { type: "next", round: 1, step: 0 });
const pick = move(move(one, judge, { type: "next", round: 1, step: 1 }), judge, { type: "next", round: 1, step: 2 });
const texts = read.ballot.map(({ cardId }) => BEZ_FILTRA_ANSWERS[cardId]);

test("sędzia widzi tylko odkryte karty, a przy wyborze wszystkie", () => {
  expect(html(read, judge)).toContain("Odkryj pierwszą");
  for (const text of texts) expect(html(read, judge)).not.toContain(text);
  expect(html(one, judge)).toContain(texts[0]);
  expect(html(one, judge)).not.toContain(texts[1]);
  for (const text of texts) expect(html(pick, judge)).toContain(text);
});

test("reszta i obserwator słuchają bez tekstów, własnej karty i przycisków", () => {
  for (const state of [read, one, pick]) for (const me of [p, q, "kibic"]) {
    const page = html(state, me);
    for (const text of texts) expect(page).not.toContain(text);
    expect(page).not.toContain("<button");
    expect(page).toContain("CENZURA");
  }
  expect(html(one, p)).toContain("czyta 1 z 2");
});

test("zdanie z luką: kreska na karcie pytania, a u sędziego i przy werdykcie pełne zdanie", () => {
  const gap = (s: S): S => ({ ...s, promptId: "p103" });
  const text = (s: S, me: string) => html(gap(s), me).replace(/<[^>]*>/g, "");
  expect(text(start, p)).toContain("Polak, Niemiec i luka wchodzą do baru.");
  const card = texts[0].replace(/\.$/, "");
  const full = `Polak, Niemiec i ${card[0].toLocaleLowerCase("pl")}${card.slice(1)} wchodzą do baru.`;
  expect(text(one, judge)).toContain(full);
  expect(text(one, p)).not.toContain(card.slice(1));
  expect(text(move(pick, judge, { type: "pick", round: 1, slot: 1 }), q)).toContain(full);
});

test("werdykt po odświeżeniu stoi od razu u wszystkich, przegrana odpowiedź nie wraca", () => {
  const over = move(pick, judge, { type: "pick", round: 1, slot: 1 });
  const winner = over.ballot[0].player;
  for (const me of [judge, p, q, "kibic"]) {
    const page = html(over, me);
    expect(page).toContain(texts[0]);
    expect(page).not.toContain(texts[1]);
    expect(page).toContain(me === winner ? "To twoja karta" : `Nick-${winner}`);
  }
  expect(beforeVerdict(game.playerView(over, "") as BezFiltraView).scores).toEqual(start.scores);
});
