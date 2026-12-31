import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { createRng, ktoZNas } from "@kwadrans/games";
import { askAgainIn, byNick, columns, finalTitle, hitText, keepsResult, pullsIn, revealText } from "./ktoZNasShow.ts";

const { join, open, start, tick, tvView, view, vote } = ktoZNas;
type State = ktoZNas.State;
type View = ktoZNas.View;

// „Kto z nas?”: ekrany z prawdziwego stanu zasad. Telefon i TV pokazują wynik zbiorczy, a oddana odpowiedź znika z ekranu.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { KtoZNasScreen, KtoZNasTile } = await import("./KtoZNas.tsx");
const { KtoZNasTvShow } = await import("./KtoZNasTv.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const none = () => {};
const NICKS = ["Ala", "Bartek", "Celina", "Darek"];
const T0 = 1000;

function lobby(n = 4): State {
  let state = open("a", { id: 1, nick: "Ala" }, "rozgrzewka", T0);
  for (let id = 2; id <= n; id++) state = join(state, { id, nick: NICKS[id - 1] ?? `Osoba ${id}` }, T0) as State;
  return state;
}
const game = (n = 4) => start(lobby(n), 1, [], createRng(1), T0) as State;
const answer = (state: State, votes: [number, number][]) => votes.reduce((s, [v, g], i) => vote(s, i + 1, { round: s.round, vote: v, guess: g }, T0) as State, state);
function over() {
  let state = game();
  while (state.phase !== "over") state = state.phase === "question" ? answer(state, [[2, 2], [2, 1], [2, 1], [2, 1]]) : tick(state, state.deadline!);
  return state;
}
const html = (shown: View | null, next: View | null = null) => renderToStaticMarkup(<KtoZNasScreen view={shown} next={next} onAct={none} onLeave={none} onDone={none} />);
const buttons = (markup: string) => [...markup.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map((m) => ({ tag: m[0], label: text(m[1]).trim() }));

describe("zbiórka", () => {
  test("bez gry każdy może ją założyć, z wyborem kategorii", () => {
    const markup = html(null);
    expect(text(markup)).toContain("Zbierz chętnych");
    for (const name of ["Na rozgrzewkę", "Absurdalne", "Imprezowe", "Bez cenzury", "Sylwestrowe", "Mieszane"]) expect(markup).toContain(name);
  });
  test("prowadzący widzi, ilu osób brakuje, i startuje od czterech", () => {
    const three = html(view(lobby(3), 1, T0));
    expect(text(three)).toContain("Brakuje jeszcze: 1 osoba");
    expect(buttons(three).find((b) => b.label === "Zaczynamy")!.tag).toContain("disabled");
    expect(buttons(html(view(lobby(4), 1, T0))).at(-1)).toMatchObject({ label: "Zaczynamy · 4 osoby" });
  });
  test("gość czeka na prowadzącego i nie zmienia kategorii, a obcy ma „Dołącz”", () => {
    const guest = html(view(lobby(4), 2, T0));
    expect(text(guest)).toContain("Grę zaczyna Ala");
    expect(guest).not.toContain('role="radio"');
    expect(buttons(html(view(lobby(4), 9, T0))).at(-1)!.label).toBe("Dołącz");
  });
  test("trwająca gra nie pokazuje obcemu pytania", () => {
    const state = game();
    const markup = html(view(state, 9, T0));
    expect(text(markup)).toContain("Gra już trwa");
    expect(markup).not.toContain(state.questions[0]);
  });
});

describe("pytanie", () => {
  test("pokazuje pytanie, czas i wszystkie osoby alfabetycznie, także mnie", () => {
    const state = game();
    const markup = html(view(state, 3, T0));
    expect(text(markup)).toContain(state.questions[0]);
    expect(text(markup)).toContain("30 s");
    expect(markup.match(/aria-pressed="false"/g)).toHaveLength(4);
    expect(text(markup)).toContain("Celina (ty)");
    expect(byNick([{ id: 1, nick: "Żaneta" }, { id: 2, nick: "Łukasz" }, { id: 3, nick: "Lena" }]).map((p) => p.nick)).toEqual(["Lena", "Łukasz", "Żaneta"]);
  });
  test("oddana odpowiedź znika z ekranu, zostaje liczba osób", () => {
    const state = answer(game(), [[2, 3]]);
    const markup = text(html(view(state, 1, T0)));
    expect(markup).toContain("Odpowiedź oddana");
    expect(markup).toContain("Odpowiedziało 1 z 4 osób");
    for (const nick of ["Bartek", "Celina"]) expect(markup).not.toContain(nick);
  });
  test("trzydzieści osób mieści się w czterech kolumnach", () => {
    expect([4, 8, 9, 21, 22, 30].map(columns)).toEqual(["grid-cols-2", "grid-cols-2", "grid-cols-3", "grid-cols-3", "grid-cols-4", "grid-cols-4"]);
    expect(html(view(game(30), 1, T0)).match(/aria-pressed=/g)).toHaveLength(30);
  });
});

describe("odsłona", () => {
  const reveal = (over: object) => ({ question: "Kto z nas?", leaders: [{ id: 2, nick: "Bartek" }], count: 3, votes: 5, tied: 1, ...over });
  test("mówi, kto prowadzi i iloma głosami", () => {
    expect(revealText(reveal({}))).toEqual({ title: "Bartek", note: "3 głosy z 5" });
    expect(revealText(reveal({ leaders: [{ id: 1, nick: "Ala" }, { id: 2, nick: "Bartek" }], count: 2, tied: 2 }))).toEqual({ title: "Ala i Bartek", note: "Po 2 głosy z 5" });
    expect(revealText(reveal({ leaders: [], count: 1, tied: 5 }))).toEqual({ title: "Remis 5 osób", note: "Każda ma 1 głos z 5. Nikt nie dostaje punktu." });
    expect(revealText(reveal({ leaders: [], count: 0, votes: 2, tied: 0 })).title).toBe("Za mało głosów");
  });
  test("mój typ widzę tylko ja, a telefon wskazanej osoby świeci kolorem", () => {
    const state = answer(game(), [[2, 2], [2, 1], [2, 1], [1, 1]]);
    const ala = html(view(state, 1, T0));
    expect(text(ala)).toContain("Twój typ trafiony, +1 pkt.");
    expect(ala).not.toContain("bf-flood");
    const bartek = html(view(state, 2, T0));
    expect(text(bartek)).toContain("Twój typ nietrafiony.");
    expect(bartek).toContain("bf-flood");
  });
  test("bez odpowiedzi i bez rozstrzygnięcia nie ma mowy o pudle", () => {
    expect(hitText({ hit: null, reveal: reveal({}) })).toBe("Bez twojej odpowiedzi.");
    expect(hitText({ hit: false, reveal: reveal({ leaders: [] }) })).toBe("Tym razem bez punktów.");
  });
});

describe("koniec", () => {
  test("tabela z punktami, zwycięzca i „Jeszcze raz”", () => {
    const markup = html(view(over(), 1, T0));
    expect(text(markup)).toContain("Wygrywasz!");
    expect(text(markup)).toContain("8 pkt");
    expect(buttons(markup).map((b) => b.label)).toEqual(["Na salę", "Jeszcze raz"]);
  });
  test("remis na czele: nicki do trzech osób, potem liczba", () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, nick: NICKS[i], score: 3, place: 1, points: 1 }));
    expect(finalTitle(rows(2), 1)).toBe("Remis: Ala i Bartek");
    expect(finalTitle(rows(4), 1)).toBe("Remis, na czele 4 osoby");
  });
  test("następna gra nie zabiera mi wyniku, tylko proponuje dołączenie", () => {
    const mine = view(over(), 1, T0);
    const next = view(open("b", { id: 2, nick: "Bartek" }, "absurdalne", T0), 1, T0);
    expect(keepsResult(mine, next)).toBe(true);
    expect(keepsResult(mine, null)).toBe(true);
    expect(keepsResult(mine, { ...next, joined: true })).toBe(false);
    expect(keepsResult(view(game(), 1, T0), null)).toBe(false);
    expect(buttons(html(mine, next)).map((b) => b.label)).toEqual(["Na salę", "Dołącz"]);
  });
  test("przerwana gra mówi, dlaczego nie ma punktów", () => {
    expect(text(html({ ...view(over(), 1, T0), stopped: "few", rows: [] }))).toContain("Zostało za mało osób");
  });
});

describe("sala i telewizor", () => {
  test("kafel zaprasza do zbiórki, a w trakcie mówi, które to pytanie", () => {
    const tile = { id: "a", phase: "lobby" as const, host: "Ala", players: 5, round: 0, rounds: 8, joined: false };
    const show = (t: Parameters<typeof KtoZNasTile>[0]["tile"]) => text(renderToStaticMarkup(<KtoZNasTile tile={t} onOpen={none} />));
    expect(show(null)).toContain("Gra całej sali, 4-30 osób");
    expect(show(tile)).toMatch(/Zaprasza Ala · 5 osób w grze .*Dołącz/);
    expect(show({ ...tile, phase: "question", round: 2 })).toContain("Trwa, pytanie 3 z 8 · 5 osób");
    expect(show({ ...tile, phase: "over" })).toContain("Gra całej sali");
  });
  test("TV pokazuje wynik pytania i końcową tabelę, bez punktów w trakcie", () => {
    const state = answer(game(), [[2, 2], [2, 1], [2, 1], [1, 1]]);
    const shown = text(renderToStaticMarkup(<KtoZNasTvShow show={tvView(state, T0)!} people={[]} />));
    expect(shown).toContain("Bartek");
    expect(shown).toContain("3 głosy z 4");
    expect(shown).not.toContain("pkt");
    const final = over();
    expect(text(renderToStaticMarkup(<KtoZNasTvShow show={tvView(final, final.changedAt)!} people={[]} />))).toMatch(/punkty na koniec gry.*Wygrywa Ala .*Ala 1\. 8/);
  });
});

describe("wejście z sali", () => {
  const tile = { id: "a", phase: "question" as const, host: "Ala", players: 5, round: 0, rounds: 8, joined: true };
  test("odświeżony telefon wraca do swojej gry; cudzej, skończonej i właśnie opuszczonej nie otwiera", () => {
    expect(pullsIn(tile, null)).toBe(true);
    expect(pullsIn({ ...tile, phase: "lobby" }, null)).toBe(true);
    expect(pullsIn(tile, "poprzednia")).toBe(true);
    expect(pullsIn(null, null)).toBe(false);
    expect(pullsIn({ ...tile, joined: false }, null)).toBe(false);
    expect(pullsIn({ ...tile, phase: "over" }, null)).toBe(false);
    // Widok sali sprzed mojego wyjścia jeszcze o nim nie wie.
    expect(pullsIn(tile, "a")).toBe(false);
  });
});

describe("odpytywanie", () => {
  test("w grze częściej, a po końcu czasu od razu", () => {
    expect(askAgainIn(null)).toBe(2000);
    expect(askAgainIn({ phase: "question", msLeft: 20_000 })).toBe(1500);
    expect(askAgainIn({ phase: "question", msLeft: 400 })).toBe(480);
    expect(askAgainIn({ phase: "reveal", msLeft: 0 })).toBe(250);
    expect(askAgainIn({ phase: "over", msLeft: null })).toBe(4000);
  });
});
