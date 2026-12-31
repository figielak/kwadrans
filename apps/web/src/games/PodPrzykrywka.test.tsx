import { createRng, defaultLook, podPrzykrywka as game, type PodPrzykrywkaRole as Role, type PodPrzykrywkaView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { PodPrzykrywka, PodPrzykrywkaSummary } from "./PodPrzykrywka.tsx";

vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
// Magazyny ekranu (reakcje, komunikaty) nie mają widoku dla renderu bez przeglądarki; tu wystarczy ich bieżąca wartość.
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
const { Game } = await import("../screens/Game.tsx");

// Telefon leży na stole: bez przytrzymania karty ekran nie zdradza słowa ani strony.
type S = ReturnType<typeof game.setup>;
const ids = ["a", "b", "c", "d", "e", "f", "g"];
const nick = (id: string) => `Nick-${id}`;
const players = ids.map((id) => ({ id, nick: nick(id), color: "#3b9eff", connected: true })) as never;
const setup = game.setup(ids, createRng(5), "pusty");
/** Tryb „Agent wie”: Pusty nie gra, ale do ekranu wystarczy jawna strona. */
const aware = { aware: true };
/** Ta sama partia, w której `a` ma podaną rolę. */
const as = (role: Role): S => {
  const swap = ids.find((id) => setup.roles[id] === role)!;
  return { ...setup, order: ids, roles: { ...setup.roles, [swap]: setup.roles.a, a: role } };
};
const html = (s: S, me: string) => renderToStaticMarkup(
  <PodPrzykrywka view={game.playerView(s, me) as PodPrzykrywkaView} me={me} players={players} canMove={game.waitingFor(s).includes(me)} clock={{ msLeft: 20_000 }} onMove={() => {}} />,
);
const entry = (out: string | null, side: Role | null) => ({ round: 1, out, side, tally: out ? { [out]: 4 } : {}, runoff: false });
const phases: Partial<S>[] = [
  { phase: "deal" },
  { phase: "clues", round: 1 },
  { phase: "clues", round: 1, at: 2 },
  { phase: "talk", round: 1 },
  { phase: "vote", round: 1 },
  { phase: "runoff", round: 1, tied: ["b", "c"] },
  { phase: "verdict", round: 1, log: [entry(null, null)] },
];

test("zakryty ekran jest taki sam u większości, agenta i Pustego, i nie ma na nim słów", () => {
  for (const extra of [...phases, ...phases.map((p) => ({ ...p, ...aware }))]) {
    const pages = (["majority", "agent", "blank"] as const).map((role) => html({ ...as(role), ...extra }, "a"));
    expect(new Set(pages).size, extra.phase).toBe(1);
    expect(pages[0]).not.toMatch(new RegExp(`${setup.words.majority}|${setup.words.agent}|Nie masz słowa|Jesteś agentem|Jesteś w większości|Grasz jako Pusty`));
  }
});

test("w skojarzeniach przycisk ma tylko mówiący, a następna osoba wie, że zaraz jej kolej", () => {
  const s: S = { ...as("majority"), phase: "clues", round: 1 };
  expect(html(s, "a")).toContain("Powiedziane");
  expect(html(s, "b")).toContain("Zaraz ty.");
  expect(html(s, "b")).not.toContain("Powiedziane");
  expect(html({ ...s, gone: ["b"] }, "c")).toContain("Zaraz ty.");
});

test("telefon mówiącego świeci jego kolorem, a pozostałe pokazują kolejkę: kto teraz, kto potem i który jestem", () => {
  const s: S = { ...as("majority"), phase: "clues", round: 1, at: 2, gone: ["e"] };
  const speaker = html(s, "c");
  expect(speaker).toContain("Mówisz");
  expect(speaker).toContain("bf-flood-in");
  expect(speaker).toContain("Potem Nick-d");
  for (const me of ["a", "d", "g", "widz"]) {
    expect(html(s, me)).toContain("Nick-c");
    expect(html(s, me)).not.toContain("bf-flood-in");
  }
  // Osoba spoza stołu nie zajmuje miejsca w kolejce: po „d” od razu „f”, potem „g”, na końcu ci, co już mówili.
  const order = [...html(s, "widz").split("<ol")[1].matchAll(/Nick-(\w)/g)].map((m) => m[1]);
  expect(order).toEqual(["f", "g", "a", "b"]);
  expect(html(s, "g")).toContain("Mówisz za <b>3 osoby</b>");
  expect(html(s, "a")).toContain("Masz to za sobą");
});

test("okulary zdejmuje tylko osoba, która odpadła", () => {
  const hat = "M34 34 L38 12";
  const s: S = { ...as("agent"), phase: "verdict", round: 1, alive: ids.slice(1), log: [entry("a", "agent")] };
  expect(html(s, "b").split(hat).length - 1).toBe(1);
  expect(html({ ...s, alive: ids, log: [entry(null, null)] }, "b")).not.toContain(hat);
});

test("głosować można na innych żywych; odpadnięci i widz nie mają czym", () => {
  const s: S = { ...as("majority"), phase: "vote", round: 2, alive: ids.slice(0, 6), log: [entry("g", "agent")] };
  const buttons = (me: string) => html(s, me).split("<ul")[1].split("</ul>")[0].split("<button").length - 1;
  expect([buttons("a"), buttons("g"), buttons("widz")]).toEqual([5, 0, 0]);
  expect(html(s, "g")).toContain("Nie zdradzaj słowa");
  expect(html(s, "widz")).toContain("Słów nie widać");
});

test.each([["blank", "Odpada Pusty"], ["agent", "Odpada agent"]] as const)("strzał wpisuje tylko osoba, która odpadła (%s), reszta czeka", (role, text) => {
  const s: S = { ...as(role), aware: role === "agent", phase: "guess", round: 1, alive: ids.slice(1), log: [entry("a", role)] };
  expect(html(s, "a")).toContain("<input");
  for (const me of ["b", "widz"]) {
    expect(html(s, me)).not.toContain("<input");
    expect(html(s, me)).toContain(text);
  }
});

test("cały ekran partii: nagłówek nazywa fazę i mówiącego, a nie pokazuje słowa; osoba, która wyszła, zostaje na liście", () => {
  const room = { onMessage: () => () => {}, send: () => {} } as never;
  const screen = (s: S, me: string, left: string[] = []) => {
    const people = ids.map((id) => ({ id, nick: nick(id), color: "#3b9eff", connected: true, ready: false }));
    const result = game.isOver(s);
    return renderToStaticMarkup(<Game room={room} me={me} dropped={false} send={() => {}} onLeave={() => {}} view={{
      code: "STOL", hostId: "b", players: [...people.filter((p) => !left.includes(p.id)), { ...people[0], id: "widz", nick: "Widz" }], phase: result ? "over" : "playing", solo: false,
      party: { code: "ABCD", name: "Sylwester", large: true, mine: null }, gameId: game.id, mode: "pusty", seats: ids.filter((id) => !left.includes(id)), tournament: null, markedBy: {}, scores: {},
      evening: { games: 0, played: [], table: [], titles: [] }, wishes: {}, vote: null,
      game: { view: game.playerView(s, me), waitingFor: game.waitingFor(s), msLeft: 20_000, intro: false, countdown: false, skipIntro: false, began: [], live: {}, result, places: result?.places ?? null,
        ...(left.length > 0 && { left: people.filter((p) => left.includes(p.id)) }) },
    }} />);
  };
  const s: S = { ...as("majority"), phase: "clues", round: 1 };
  expect(screen(s, "a")).toContain("Mówisz ty");
  for (const me of ["b", "widz"]) expect(screen(s, me)).toMatch(/Mówi<!-- -->: |Mówi: /);
  for (const extra of phases) for (const me of ["a", "widz"]) expect(screen({ ...s, ...extra }, me)).not.toMatch(new RegExp(`${setup.words.majority}|${setup.words.agent}`));
  const gone = screen({ ...s, phase: "vote", gone: ["c"] }, "a", ["c"]);
  expect(gone).toContain("Nick-c");
  expect(gone).toContain("poza stołem");
  const over = screen({ ...as("blank"), phase: "over", round: 2, won: "guess", guesses: { a: "Rower" }, log: [entry("a", "blank")] }, "b");
  for (const text of ["Wygrywa Pusty", setup.words.agent, "Rewanż", "Na salę"]) expect(over).toContain(text);
  // Gospodarz dużego stołu zmienia grę bez wracania na salę.
  expect(over).toContain("Inna gra");
});

test("wynik pokazuje słowa i role grającym, a widzowi tylko zwycięską stronę", () => {
  const over = (won: "majority" | "minority" | "guess", role: Role = "blank"): S => ({ ...as(role), phase: "over", round: 2, won, guesses: { a: "Rower" }, log: [entry("a", role)] });
  const page = (s: S, me: string) => renderToStaticMarkup(
    <PodPrzykrywkaSummary view={game.playerView(s, me) as PodPrzykrywkaView} me={me} nick={nick} color={() => undefined} look={defaultLook} live={false} onDone={() => {}} />,
  );
  for (const word of [setup.words.majority, setup.words.agent, "Rower", "pudło"]) expect(page(over("majority"), "b")).toContain(word);
  expect(page(over("guess"), "a")).toContain("Wygrywasz!");
  expect(page(over("guess", "agent"), "a")).toContain("Wygrywasz!");
  // Pozostała mniejszość nie wygrywa razem ze strzelcem.
  const other = ids.find((id) => id !== "a" && as("agent").roles[id] === "blank")!;
  for (const text of ["Wygrywa agent", "Rower"]) expect(page(over("guess", "agent"), other)).toContain(text);
  expect(page(over("guess"), "a")).not.toContain("pudło");
  expect(page(over("minority"), "a")).toContain("Wygrywacie!");
  const watcher = page(over("guess"), "widz");
  expect(watcher).toContain("Wygrywa Pusty");
  expect(watcher).not.toMatch(new RegExp(`${setup.words.majority}|${setup.words.agent}|Rower|Nick-`));
});
