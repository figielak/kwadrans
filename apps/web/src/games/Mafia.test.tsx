import { createRng, type MafiaView, mafia as game } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Mafia } from "./Mafia.tsx";
import { END_MS, type Show } from "./mafiaShow.ts";
import { MafiaShow } from "./MafiaTown.tsx";

// Telefon leży na stole: bez przytrzymania karty ekran nie mówi, kto kim jest, a odsłona nie zdradza imienia przed czasem.
type S = ReturnType<typeof game.setup>;
const ids = ["a", "b", "c", "d", "e", "f", "g"];
const players = ids.map((id) => ({ id, nick: `Nick-${id}`, color: "#3b9eff", connected: true })) as never;
const html = (s: S, me: string) => renderToStaticMarkup(
  <Mafia view={game.playerView(s, me) as MafiaView} me={me} players={players} canMove={game.waitingFor(s).includes(me)} clock={{ msLeft: 125_000 }} onMove={() => {}} />,
);
const deal = game.setup(ids, createRng(5));
const night: S = { ...deal, phase: "night", day: 1, rev: 1 };
const day: S = { ...deal, phase: "day", day: 1, rev: 2, alive: ids.slice(1), log: [{ type: "night", day: 1, out: "a" }] };
const by = (s: S, role: string) => ids.filter((id) => s.roles[id] === role);

test("zakryty ekran jest taki sam w każdej roli", () => {
  const bare = (s: S, me: string) => html(s, me).replaceAll(" (ty)", "");
  for (const s of [deal, night]) {
    const all = ids.map((id) => bare(s, id));
    expect(new Set(all).size, s.phase).toBe(1);
  }
  expect(html(night, by(night, "mafia")[0])).not.toMatch(/Z tobą|udawaj miasto/);
});

test("rozmowa pokazuje kto odpadł i wielki czas", () => {
  const page = html(day, "b");
  expect(page).toContain("Tej nocy odpada");
  expect(page).toContain("2:05");
});

test("osoba poza grą i oglądający nie mają czym głosować", () => {
  const vote: S = { ...day, phase: "vote", rev: 3 };
  expect(html(vote, "b")).toContain("aria-pressed=\"false\"");
  for (const me of ["a", "kibic"]) expect(html(vote, me).split("<ul")[1].split("</ul>")[0]).not.toContain("<button");
});

test("odsłona do swojej chwili nie mówi, kto odpadł, i ma się skończyć w fazie werdyktu", () => {
  const show = (named: boolean): Show => ({ key: "x", view: game.playerView(day, "b") as MafiaView, entry: day.log[0], named });
  const page = (named: boolean) => renderToStaticMarkup(<MafiaShow show={show(named)} me="b" players={players} />);
  expect(page(false)).not.toMatch(/line-through|poza grą|odpada/);
  expect(page(true)).toContain("Tej nocy odpada");
  expect(END_MS / 1000).toBeLessThan(game.turn({ ...day, phase: "verdict" }).seconds);
});
