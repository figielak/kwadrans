import { describe, expect, it } from "vitest";
import { createRng, normalize } from "./core.ts";
import { MISSIONS } from "./tajna-misja-dane.ts";
import {
  accuse, actionSchema, answer, end, join, leave, MAX_PLAYERS, MIN_LEFT, MIN_PLAYERS, MISSIONS_EACH, open, probe, type Refusal, report, start, type State, tile, TRIES, TV_FINAL_MS, tvView, view,
} from "./tajna-misja.ts";

/*
 * Zasady „Tajnej misji”, gry w tle całej imprezy:
 * - 5-30 osób, każda dołącza sama, także w trakcie; wyjście jest ostateczne na ten wieczór,
 * - każdy ma trzy sekretne zadania, zawsze widzi tylko bieżące; następne odsłania zgłoszenie albo spalenie poprzedniego,
 * - wykonane zadanie zgłasza się świadkowi: innej osobie z gry; jego potwierdzenie daje 2 pkt, a odmowa albo brak odpowiedzi do finału 0,
 * - gdy świadek wyjdzie z gry, można wskazać innego,
 * - każdy ma trzy próby demaskowania na wieczór: wskazuje osobę, dostaje trzy zadania i wybiera to prawdziwe,
 * - trafienie to 1 pkt, a zadanie przepada; pudła wskazana osoba nie widzi,
 * - liczy się kolejność na serwerze: zgłoszonego zadania nie da się już zdemaskować, a próba wraca,
 * - finał odsłania na telefonach zadania, które ktoś dostał; TV pokazuje tylko wyniki.
 */

const T0 = 1_000_000;
const NICKS = ["Ala", "Bartek", "Celina", "Darek", "Ela", "Franek"];
const [A, B, C, D, E, F] = [1, 2, 3, 4, 5, 6];
const person = (id: number) => ({ id, nick: NICKS[id - 1] ?? `Osoba ${id}` });

const ok = (result: State | Refusal): State => {
  if (typeof result === "string") throw new Error(`odmowa: ${result}`);
  return result;
};
function lobby(n: number): State {
  let state = open("misja", person(A), T0);
  for (let id = 2; id <= n; id++) state = ok(join(state, person(id), createRng(id), T0));
  return state;
}
const game = (n = 5, seed = 1) => ok(start(lobby(n), A, false, createRng(seed), T0));
const textOf = (state: State, id: number) => view(state, id).mission!.text;
/** Zgłasza bieżące zadanie osoby świadkowi. */
const done = (state: State, who: number, witness: number) => ok(report(state, who, { mission: view(state, who).mission!.n, witness }));
/** Świadek odpowiada na najstarszą prośbę. */
function reply(state: State, witness: number, yes = true) {
  const { player, mission } = view(state, witness).asks[0];
  return ok(answer(state, witness, { player: player.id, mission, ok: yes }));
}
/** Cała próba demaskowania: trafiona albo nie. */
function guess(state: State, by: number, target: number, hit: boolean) {
  const truth = textOf(state, target);
  state = ok(probe(state, by, target));
  const pick = view(state, by).probe!.options.findIndex((text) => (text === truth) === hit);
  return ok(accuse(state, by, { attempt: view(state, by).attempts.length, pick }));
}
const finale = (state: State) => ok(end(state, A, false, T0 + 5000));
const scores = (state: State) => Object.fromEntries(state.rows.map((row) => [row.nick, row.score]));

describe("zadania", () => {
  it("wystarcza ich na dwadzieścia osób bez powtórki", () => expect(MISSIONS.length).toBeGreaterThanOrEqual(20 * MISSIONS_EACH));
  it("są różne, krótkie i kończą się kropką", () => {
    expect(new Set(MISSIONS.map(normalize)).size).toBe(MISSIONS.length);
    for (const text of MISSIONS) {
      expect(text.length, text).toBeLessThanOrEqual(100);
      expect(text, text).toMatch(/^[A-ZŁŚŻŹĆ][^—–]+\.$/);
    }
  });
  it("nie ma w nich alkoholu ani dotykania", () => {
    for (const text of MISSIONS) expect(text).not.toMatch(/alkohol|toast|drink|piw[oa]|\bwin[oa]\b|wódk|szampan|kieliszk|wypij|dotk|dotyk|przytul|pocał|obejm|piątk[ęa]|za rękę|ramieni|uściśnij/i);
  });
});

describe("zbiórka", () => {
  it("gra jest dla 5-30 osób", () => {
    expect([MIN_PLAYERS, MAX_PLAYERS]).toEqual([5, 30]);
    expect(start(lobby(4), A, false, createRng(1), T0)).toBe("few");
    expect(join(lobby(30), person(31), createRng(1), T0)).toBe("full");
    expect(game(30).phase).toBe("playing");
  });
  it("zaczyna prowadzący albo administrator imprezy", () => {
    expect(start(lobby(5), B, false, createRng(1), T0)).toBe("forbidden");
    expect(ok(start(lobby(5), B, true, createRng(1), T0)).phase).toBe("playing");
  });
  it("ponowne dołączenie niczego nie zmienia, a prowadzenie przechodzi na następną osobę", () => {
    const state = lobby(5);
    expect(join(state, person(B), createRng(1), T0)).toBe(state);
    expect(leave(state, A, T0)).toMatchObject({ host: B, phase: "lobby" });
    expect(ok(join(leave(state, B, T0), person(B), createRng(1), T0)).players).toHaveLength(5);
  });
  it("w zbiórce nikt nie ma jeszcze zadania", () => {
    expect(view(lobby(5), A)).toMatchObject({ mission: null, past: [], asks: [] });
    expect(report(lobby(5), A, { mission: 0, witness: B })).toBe("phase");
    expect(probe(lobby(5), A, B)).toBe("phase");
  });
  it("odwołana zbiórka kończy się bez wyniku", () => {
    expect(end(lobby(5), B, false, T0)).toBe("forbidden");
    expect(end(lobby(5), A, false, T0)).toMatchObject({ phase: "over", stopped: "host", rows: [] });
  });
});

describe("rozdanie", () => {
  it("to samo ziarno daje to samo, inne inaczej", () => {
    expect(game(5, 1)).toEqual(game(5, 1));
    expect(textOf(game(5, 1), A)).not.toBe(textOf(game(5, 2), A));
  });
  it("w dwudziestu osobach nikt nie ma cudzego zadania", () => {
    const texts = game(20).players.flatMap((p) => p.missions.map((m) => m.text));
    expect(new Set(texts).size).toBe(60);
  });
  it("trzydzieści osób też dostaje po trzy różne zadania", () => {
    for (const p of game(30).players) expect(new Set(p.missions.map((m) => m.text)).size).toBe(MISSIONS_EACH);
  });
  it("w trakcie można dołączyć i od razu mieć zadanie", () => {
    const state = ok(join(game(), person(F), createRng(9), T0));
    expect(view(state, F)).toMatchObject({ joined: true, mission: { n: 0 }, tries: TRIES });
  });
  it("stan przeżywa zapis do JSON", () => {
    const state = guess(done(game(), A, B), C, D, true);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe("zgłoszenie i świadek", () => {
  it("potwierdzenie daje 2 pkt, a zgłoszenie samo nie daje nic", () => {
    let state = done(game(), A, B);
    expect(view(state, A)).toMatchObject({ score: 0, past: [{ status: "reported", who: "Bartek" }] });
    state = reply(state, B);
    expect(view(state, A)).toMatchObject({ score: 2, past: [{ status: "confirmed", who: "Bartek" }] });
    expect(view(state, B)).toMatchObject({ score: 0, asks: [] });
  });
  it("odmowa daje 0 i jest ostateczna", () => {
    const state = reply(done(game(), A, B), B, false);
    expect(view(state, A)).toMatchObject({ score: 0, past: [{ status: "refused" }] });
    expect(answer(state, B, { player: A, mission: 0, ok: true })).toBe("done");
    expect(report(state, A, { mission: 0, witness: C })).toBe("done");
  });
  it("następne zadanie odsłania się od razu po zgłoszeniu, a po trzecim już żadne", () => {
    let state = game();
    const texts = [];
    for (let n = 0; n < MISSIONS_EACH; n++) {
      expect(view(state, A).mission).toMatchObject({ n });
      texts.push(textOf(state, A));
      state = done(state, A, B);
    }
    expect(new Set(texts).size).toBe(3);
    expect(view(state, A).mission).toBeNull();
    expect(view(state, B).asks.map((ask) => ask.text)).toEqual(texts);
  });
  it("świadkiem jest inna osoba z gry", () => {
    for (const witness of [A, F, 99]) expect(report(game(), A, { mission: 0, witness })).toBe("witness");
    expect(report(game(), F, { mission: 0, witness: A })).toBe("unknown");
  });
  it("nie da się zgłosić zadania, którego jeszcze nie widać", () => {
    for (const mission of [1, 2]) expect(report(game(), A, { mission, witness: B })).toBe("done");
  });
  it("odpowiada tylko wskazany świadek", () => {
    const state = done(game(), A, B);
    for (const by of [A, C, F]) expect(answer(state, by, { player: A, mission: 0, ok: true })).toBe("unknown");
    expect(answer(state, B, { player: A, mission: 1, ok: true })).toBe("unknown");
  });
  it("powtórzone żądanie nic nie zmienia", () => {
    const state = done(game(), A, B);
    expect(report(state, A, { mission: 0, witness: B })).toBe(state);
    expect(report(state, A, { mission: 0, witness: C })).toBe("done");
    const confirmed = reply(state, B);
    expect(answer(confirmed, B, { player: A, mission: 0, ok: true })).toBe(confirmed);
  });
  it("gdy świadek wyjdzie, można wskazać innego", () => {
    let state = leave(done(game(6), A, B), B, T0);
    expect(view(state, A).past[0]).toMatchObject({ status: "reported", lost: true });
    state = ok(report(state, A, { mission: 0, witness: C }));
    expect(view(reply(state, C), A).score).toBe(2);
  });
});

describe("demaskowanie", () => {
  it("wskazanie osoby daje trzy różne zadania, w tym prawdziwe, bez podpowiedzi które", () => {
    const state = ok(probe(game(), A, B));
    const { options, nick } = view(state, A).probe!;
    expect(nick).toBe("Bartek");
    expect(new Set(options).size).toBe(3);
    expect(options).toContain(textOf(state, B));
    expect(Object.keys(view(state, A).probe!).sort()).toEqual(["nick", "options", "target"]);
  });
  it("wszyscy dostają o tej samej osobie te same trzy zadania, więc nie da się ich porównać", () => {
    const state = ok(probe(ok(probe(game(), A, B)), C, B));
    expect(view(state, A).probe!.options).toEqual(view(state, C).probe!.options);
  });
  it("prawdziwe zadanie bywa na każdym miejscu listy", () => {
    const places = game(30).players.flatMap((p) => p.missions.map((m) => m.options.indexOf(m.text)));
    expect(new Set(places)).toEqual(new Set([0, 1, 2]));
  });
  it("trafienie daje 1 pkt i pali zadanie, a wskazana osoba dostaje następne", () => {
    const state = guess(game(), A, B, true);
    expect(view(state, A)).toMatchObject({ score: 1, tries: 2, probe: null, attempts: [{ nick: "Bartek", hit: true }] });
    expect(view(state, B)).toMatchObject({ score: 0, mission: { n: 1 }, past: [{ status: "burned", who: "Ala" }] });
    expect(report(state, B, { mission: 0, witness: C })).toBe("done");
  });
  it("pudło zużywa próbę, a wskazana osoba o nim nie wie", () => {
    const before = game();
    const state = guess(before, A, B, false);
    expect(view(state, A)).toMatchObject({ score: 0, tries: 2, attempts: [{ hit: false }] });
    expect(view(state, B)).toEqual(view(before, B));
  });
  it("prób jest trzy na wieczór", () => {
    let state = game();
    for (const target of [B, C, D]) state = guess(state, A, target, false);
    expect(view(state, A).tries).toBe(0);
    expect(probe(state, A, E)).toBe("tries");
  });
  it("tego samego zadania nie zgaduje się dwa razy, następne już można", () => {
    let state = guess(game(), A, B, false);
    expect(probe(state, A, B)).toBe("tried");
    state = done(state, B, C);
    expect(view(ok(probe(state, A, B)), A).probe!.options).toContain(textOf(state, B));
  });
  it("zaczętej próby nie da się wymienić na inną osobę, ale może poczekać", () => {
    const state = ok(probe(game(), A, B));
    expect(probe(state, A, B)).toBe(state);
    expect(probe(state, A, C)).toBe("phase");
    expect(view(state, A).tries).toBe(TRIES);
  });
  it("nie wskazuje się siebie ani kogoś spoza gry", () => {
    for (const target of [A, F]) expect(probe(game(), A, target)).toBe("unknown");
    expect(probe(game(), F, A)).toBe("unknown");
  });
  it("powtórzone żądanie nie zużywa drugiej próby", () => {
    const state = guess(game(), A, B, false);
    const { pick } = state.accusations[0];
    expect(accuse(state, A, { attempt: 0, pick })).toBe(state);
    expect(accuse(state, A, { attempt: 0, pick: (pick + 1) % 3 })).toBe("phase");
    expect(accuse(state, A, { attempt: 2, pick })).toBe("phase");
  });
});

describe("kolejność na serwerze", () => {
  it("zgłoszone zadanie jest chronione, a zaczęta próba wraca", () => {
    const before = ok(probe(game(), A, B));
    const pick = view(before, A).probe!.options.indexOf(textOf(before, B));
    const state = done(before, B, C);
    expect(accuse(state, A, { attempt: 0, pick })).toBe("protected");
    expect(view(state, A)).toMatchObject({ probe: null, slipped: "Bartek", tries: TRIES, attempts: [] });
    expect(view(ok(probe(state, A, D)), A).slipped).toBeNull();
  });
  it("odmowa świadka nie zdejmuje ochrony", () => {
    const before = ok(probe(game(), A, B));
    expect(accuse(reply(done(before, B, C), C, false), A, { attempt: 0, pick: 0 })).toBe("protected");
  });
  it("spalone zadanie jest już nie do zgłoszenia, a druga trafna próba niczego nie daje", () => {
    const before = ok(probe(ok(probe(game(), A, B)), C, B));
    const pick = view(before, A).probe!.options.indexOf(textOf(before, B));
    const state = ok(accuse(before, A, { attempt: 0, pick }));
    expect(report(state, B, { mission: 0, witness: D })).toBe("done");
    expect(accuse(state, C, { attempt: 0, pick })).toBe("protected");
    expect(view(state, C)).toMatchObject({ score: 0, tries: TRIES });
  });
  it("kto zgłosił wszystkie zadania, tego nie da się wskazać", () => {
    let state = game();
    for (let n = 0; n < MISSIONS_EACH; n++) state = done(state, B, C);
    expect(probe(state, A, B)).toBe("protected");
  });
});

describe("wyjście", () => {
  it("jest ostateczne, a gra toczy się dalej", () => {
    const state = leave(game(), B, T0);
    expect(state.phase).toBe("playing");
    expect(view(state, B)).toMatchObject({ joined: false, left: true, mission: null });
    expect(join(state, person(B), createRng(1), T0)).toBe("left");
    expect(view(state, A).players.map((p) => p.id)).toEqual([A, C, D, E]);
  });
  it("prośby osoby, która wyszła, znikają, a wskazującemu wraca próba", () => {
    const state = leave(ok(probe(done(game(), A, B), C, A)), A, T0);
    expect(view(state, B).asks).toEqual([]);
    expect(view(state, C)).toMatchObject({ probe: null, slipped: "Ala", tries: TRIES });
  });
  it("punkty innych zdobyte z tą osobą zostają", () => {
    const state = leave(guess(reply(done(game(6), A, B), B), C, B, true), B, T0);
    expect(view(state, A).score).toBe(2);
    expect(view(state, C).score).toBe(1);
  });
  it("gdy zostaje mniej niż trzy osoby, od razu jest finał", () => {
    let state = guess(reply(done(game(), A, B), B), B, C, true);
    for (const id of [E, D]) state = leave(state, id, T0);
    expect(MIN_LEFT).toBe(3);
    expect(state.phase).toBe("playing");
    state = leave(state, C, T0);
    expect(state).toMatchObject({ phase: "over", stopped: null });
    expect(scores(state)).toEqual({ Ala: 2, Bartek: 1 });
  });
});

describe("finał", () => {
  it("ogłasza prowadzący albo administrator, a potem nic już nie działa", () => {
    const state = done(game(), A, B);
    expect(end(state, B, false, T0)).toBe("forbidden");
    expect(ok(end(state, F, true, T0)).phase).toBe("over");
    const over = finale(reply(done(state, C, D), B));
    expect(answer(over, D, { player: C, mission: 0, ok: true })).toBe("phase");
    expect(report(over, A, { mission: 1, witness: B })).toBe("phase");
    expect(probe(over, A, B)).toBe("phase");
    expect(end(over, A, false, T0)).toBe("phase");
    expect(join(over, person(F), createRng(1), T0)).toBe("phase");
  });
  it("brak potwierdzenia na koniec to 0 pkt", () => {
    const state = finale(done(reply(done(game(), A, B), B), C, D));
    expect(scores(state)).toEqual({ Ala: 2, Celina: 0 });
  });
  it("w wyniku są osoby, które coś zgłosiły albo zgadywały, z remisami na tym samym miejscu", () => {
    let state = game();
    state = guess(reply(done(state, E, A), A), E, A, true);
    for (const who of [A, B]) state = reply(done(state, who, C), C);
    state = finale(guess(state, C, D, false));
    expect(state.rows.map(({ nick, score, place }) => [nick, score, place])).toEqual([["Ela", 3, 1], ["Ala", 2, 2], ["Bartek", 2, 2], ["Celina", 0, 4]]);
  });
  it("bez co najmniej dwóch grających nie ma wyniku", () => {
    expect(finale(game())).toMatchObject({ stopped: "idle", rows: [] });
    expect(finale(done(game(), A, B))).toMatchObject({ stopped: "idle", rows: [] });
  });
  it("odsłania grającym zadania, które ktoś dostał, i nie mówi, kto odmówił", () => {
    let state = reply(done(game(), A, B), B);
    state = reply(done(state, A, C), C, false);
    state = done(state, D, C);
    state = finale(guess(state, E, B, true));
    const reveal = view(state, B).reveal!;
    const missions = (nick: string) => reveal.find((p) => p.nick === nick)!.missions.map(({ result, who }) => [result, who]);
    expect(missions("Ala")).toEqual([["confirmed", "Bartek"], ["unconfirmed", null], ["open", null]]);
    expect(missions("Bartek")).toEqual([["burned", "Ela"], ["open", null]]);
    expect(missions("Darek")).toEqual([["unconfirmed", null], ["open", null]]);
    expect(view(state, F).reveal).toBeNull();
  });
});

describe("tajność", () => {
  it("cudzego zadania nie ma w widoku nikogo poza świadkiem i osobą, która zgaduje", () => {
    let state = game();
    const secret = textOf(state, A);
    const sees = (id: number) => JSON.stringify(view(state, id)).includes(secret);
    expect([A, B, C, D, E, F].filter(sees)).toEqual([A]);
    state = ok(probe(state, C, A));
    expect([A, B, C, D, E, F].filter(sees)).toEqual([A, C]);
    state = done(state, A, B);
    expect([A, B, C, D, E, F].filter(sees)).toEqual([A, B]);
  });
  it("własnych następnych zadań też nie widać", () => {
    const state = game();
    const shown = JSON.stringify(view(state, A));
    for (const { text } of state.players[0].missions.slice(1)) expect(shown).not.toContain(text);
  });
  it("cudzych punktów w trakcie nie ma, a liczbę czekających zgłoszeń zna tylko prowadzący", () => {
    const state = reply(done(done(game(), A, B), C, D), B);
    expect(view(state, B)).toMatchObject({ rows: [], reveal: null, pending: null });
    expect(view(state, A).pending).toBe(1);
    expect(view(state, F, true).pending).toBe(1);
  });
  it("kafel na sali mówi tylko, czy gra trwa i czy ktoś czeka na moje potwierdzenie", () => {
    const state = done(game(), A, B);
    expect(tile(state, B)).toEqual({ id: "misja", phase: "playing", host: "Ala", players: 5, joined: true, asks: 1, stopped: false });
    expect(tile(state, F)).toMatchObject({ joined: false, asks: 0 });
  });
  it("telewizor milczy do finału, a potem pokazuje przez chwilę same wyniki", () => {
    let state = reply(done(game(), A, B), B);
    expect(tvView(state, T0)).toBeNull();
    state = finale(guess(state, C, B, true));
    const shown = tvView(state, T0 + 5000)!;
    expect(shown.rows.map((row) => row.nick)).toEqual(["Ala", "Celina"]);
    for (const text of MISSIONS) expect(JSON.stringify(shown)).not.toContain(text);
    expect(tvView(state, T0 + 5001 + TV_FINAL_MS)).toBeNull();
    expect(tvView(finale(game()), T0 + 5000)).toBeNull();
  });
});

describe("schemat", () => {
  it("przyjmuje ruchy i odrzuca śmieci", () => {
    for (const good of [
      { type: "open" }, { type: "join", id: "x" }, { type: "leave", id: "x" }, { type: "start", id: "x" }, { type: "end", id: "x" },
      { type: "report", id: "x", mission: 2, witness: 1 }, { type: "answer", id: "x", player: 1, mission: 0, ok: false }, { type: "probe", id: "x", target: 3 }, { type: "accuse", id: "x", attempt: 2, pick: 2 },
    ]) expect(actionSchema.safeParse(good).success, JSON.stringify(good)).toBe(true);
    for (const bad of [
      null, {}, { type: "inny" }, { type: "join" }, { type: "report", id: "x", mission: 3, witness: 1 }, { type: "report", id: "x", mission: 0, witness: "1" },
      { type: "answer", id: "x", player: 1, mission: 0 }, { type: "probe", id: "x", target: 0.5 }, { type: "accuse", id: "x", attempt: 3, pick: 0 }, { type: "accuse", id: "x", attempt: 0, pick: 3 },
    ]) expect(actionSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
  });
});
