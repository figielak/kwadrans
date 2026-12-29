// Składy i zgoda, tajność klucza, naprzemienne tury, limit +1, wszystkie końce, zegar, powroty.
import { expect, test } from "vitest";
import { createRng, normalize, type GameResult } from "./core.ts";
import { tajniacy as game, type State, type Move, type Team, type Card } from "./tajniacy.ts";
import { WORDS } from "./tajniacy-dane.ts";

const A = "Ala", B = "Bartek", C = "Celina", D = "Daniel";
const players = [A, B, C, D, "Ewa", "Filip", "Gosia", "Hubert", "Iga", "Jan"];
const start = (n = 4, seed = 1) => game.setup(players.slice(0, n), createRng(seed));
const move = (s: State, data: object) => ({ nonce: s.nonce, rev: s.rev, ...data }) as Move;
const valid = (s: State, p: string, data: object) => game.validateMove(s, p, move(s, data));
function send(s: State, p: string, data: object, seed = 1) {
  const m = move(s, data);
  expect(game.moveSchema.safeParse(m).success).toBe(true);
  expect(game.validateMove(s, p, m)).toBe(true);
  const old = JSON.stringify(s);
  const next = game.applyMove(s, p, m, createRng(seed));
  expect(JSON.stringify(s)).toBe(old);
  expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  return next;
}
const captain = { type: "captain" };
const ready = { type: "ready" };
const pass = { type: "pass" };
const guess = (index: number) => ({ type: "guess", index });
const clue = (count = 1) => ({ type: "clue", count });
const other = (t: Team) => t === "red" ? "blue" : "red";
const chief = (s: State) => s.captains[s.active]!;
const agent = (s: State) => s.active === "red" ? C : D;
const cell = (s: State, kind: Card) => s.key.findIndex((c, i) => c === kind && s.revealed[i] === null);
const hit = (s: State, kind: Card = s.active) => send(s, agent(s), guess(cell(s, kind)));
function deal(n = 4, seed = 1) {
  let s = send(send(start(n, seed), A, captain), B, captain);
  for (const id of s.players) s = send(s, id, ready, seed);
  return s;
}
function expire(s: State) {
  const p = game.waitingFor(s)[0];
  const rng = createRng(42);
  const m = game.timeoutMove!(s, p, rng);
  expect(game.validateMove(s, p, m)).toBe(false);
  expect(game.validateMove(s, p, m, { source: "timeout" })).toBe(true);
  return game.applyMove(s, p, m, rng);
}
test("4-10 osób, komplet zgód i po jednym szefie, zmiana drużyny zwalnia rolę i kasuje zgody", () => {
  expect([game.minPlayers, game.maxPlayers]).toEqual([4, 10]);
  let s = start();
  expect(game.isOver(s)).toBeNull();
  expect(game.waitingFor(s)).toEqual(players.slice(0, 4));
  expect(game.turn!(s).seconds).toBe(120);
  expect(valid(s, A, ready)).toBe(false);
  expect(valid(s, "obcy", captain)).toBe(false);
  s = send(s, A, captain);
  expect(valid(s, C, captain)).toBe(false);
  expect(send(s, A, captain).captains.red).toBeNull();
  s = send(send(s, B, captain), D, ready);
  expect(game.waitingFor(s)).toEqual([A, B, C]);
  expect(valid(s, D, ready)).toBe(false);
  s = send(s, A, { type: "team", team: "blue" });
  expect(s.captains.red).toBeNull();
  expect(s.ready).toEqual([]);
  expect(valid(send(s, C, captain), B, ready)).toBe(false);
  expect(game.turn!(s).key).toBe(game.turn!(start()).key);
});
test("pula ma przynajmniej 300 różnych krótkich polskich słów", () => {
  expect(WORDS.length).toBeGreaterThanOrEqual(300);
  expect(new Set(WORDS.map(normalize)).size).toBe(WORDS.length);
  for (const w of WORDS) expect(w).toMatch(/^[a-ząćęłńóśźż]{2,9}$/iu);
});
test.each([4, 5, 6, 7, 9, 10])("%i osób, wspólne słowa i rozkład 9/8/7/1 tylko dla szefów", (n) => {
  const s = deal(n);
  expect(s).toEqual(deal(n));
  expect(s.words).not.toEqual(deal(n, 2).words);
  expect(new Set(s.words).size).toBe(25);
  expect([s.active, other(s.active), "neutral", "assassin"].map(k => s.key.filter(c => c === k).length)).toEqual([9, 8, 7, 1]);
  expect(game.turn!(s).seconds).toBe(90);
  expect(game.waitingFor(s)).toEqual([chief(s)]);
  expect(game.playerView(start(n), A)).not.toHaveProperty("key");
  for (const id of [A, B]) expect(game.playerView(s, id).key).toEqual(s.key);
  for (const id of [...s.players.slice(2), "", "obcy"]) {
    expect(game.playerView(s, id)).not.toHaveProperty("key");
    expect(game.playerView(s, id).words).toEqual(s.words);
    expect(game.playerView(s, id)).toEqual(game.playerView({ ...s, key: [...s.key].reverse() }, id));
  }
});
test("serwer odrzuca złą fazę, rolę, śmieci, nieaktualną decyzję i złą liczbę", () => {
  const s = deal(10);
  const p = chief(s);
  for (const m of [clue(0), clue(10), clue(-1), guess(0), pass, { ...clue(), nonce: -1 }]) expect(valid(s, p, m)).toBe(false);
  for (const m of [null, {}, move(s, clue(1.5)), move(s, guess(0.5)), move(s, { type: "clue" })]) expect(game.moveSchema.safeParse(m).success).toBe(false);
  expect(valid(s, agent(s), clue())).toBe(false);
  expect(valid(s, s.captains[other(s.active)]!, clue())).toBe(false);
  expect(valid(s, p, clue(9))).toBe(true);
  const g = send(s, p, clue(2));
  const [a,b] = game.waitingFor(g);
  expect(game.turn!(g).seconds).toBe(60);
  expect(game.waitingFor(g)).toHaveLength(4);
  expect(valid(g, a, pass)).toBe(false);
  for (const i of [-1,0,24,25]) expect(valid(g,a,guess(i))).toBe(i===0 || i===24);
  for (const id of [p, "", "obcy", g.active === "red" ? D : C]) expect(valid(g,id,guess(0))).toBe(false);
  const i = cell(g,g.active);
  const r = send(g, a, guess(i));
  expect(game.turn!(r).key).not.toBe(game.turn!(g).key);
  expect(game.validateMove(r, b, move(g,guess(cell(r,"assassin"))))).toBe(false);
  expect(valid(r,b,guess(i))).toBe(false);
  expect(game.playerView(r,"").revealed[i]).toBe(g.active);
  const t = send(r,b,pass);
  expect(t.active).toBe(other(g.active));
  expect(valid(t,chief(t),clue(8))).toBe(true);
  expect(valid(t,chief(t),clue(9))).toBe(false);
});
test("morze 3 pozwala na cztery próby, potem zmienia się szef", () => {
  const s = deal();
  let t = send(s,chief(s),clue(3));
  for (let i=0;i<4;i++) {
    expect(t.active).toBe(s.active);
    expect(t.guessesLeft).toBe(4-i);
    t = hit(t);
  }
  expect(t.active).toBe(other(s.active));
  expect(t.history).toHaveLength(1);
  expect(t.remaining[s.active]).toBe(5);
  expect(t.history[0].picks).toHaveLength(4);
});
test("wskazówkę mówi się na głos: gra zna tylko liczbę, a słowo z telefonu przepada", () => {
  const s = deal();
  const m = game.moveSchema.parse(move(s, { ...clue(3), word: "morze" }));
  expect(m).not.toHaveProperty("word");
  expect(game.applyMove(s, chief(s), m, createRng(1)).history).toEqual([{ team: s.active, count: 3, picks: [] }]);
});
test("neutralny i rywal kończą turę, rywal zyskuje odkrycie", () => {
  const s=deal();
  const g=send(s,chief(s),clue(2));
  for (const k of ["neutral",other(s.active)] as const) {
    const t=hit(g,k);
    expect(t.active).toBe(other(s.active));
    expect(t.remaining[t.active]).toBe(k==="neutral"?8:7);
    expect(t.phase).toBe("clue");
  }
});
test.each(["red","blue"] as const)("każda droga do zwycięstwa, wygrywają %s", (team) => {
  const s=Array.from({length:12},(_,i)=>deal(5,i+1)).find(t=>t.active===team)!;
  let g=send(s,chief(s),clue(9));
  for (let i=0;i<8;i++) g=hit(g);
  expect(valid(g,agent(g),pass)).toBe(true);
  const t=send(g,agent(g),pass);
  const rival=send(t,chief(t),clue());
  for (const end of [hit(g),hit(rival,team),hit(rival,"assassin")]) {
    const result: GameResult = game.isOver(end)!;
    const winners=s.players.filter(id=>s.teams[id]===team);
    expect(result.winners).toEqual(winners);
    expect(result.winner).toBeUndefined();
    expect(result.ranking?.slice(0,winners.length)).toEqual(winners);
    for(const id of s.players) expect(result.places?.[id]).toBe(winners.includes(id)?1:1+winners.length);
    expect(game.waitingFor(end)).toEqual([]);
    expect(valid(end,agent(g),guess(0))).toBe(false);
    expect(game.playerView(end,"")).not.toHaveProperty("key");
  }
});
test("brak składów lub cztery puste tury przerywają grę, trafienie zeruje bezczynność", () => {
  expect(game.isOver(expire(start()))).toEqual({stopped:true});
  let s=deal();
  for(let i=0;i<3;i++) s=expire(s);
  expect(game.isOver(s)).toBeNull();
  expect(game.isOver(expire(send(s,chief(s),clue())))).toEqual({stopped:true});
  expect(game.isOver(expire(hit(send(s,chief(s),clue()),"neutral")))).toBeNull();
});
test("wyjście i powrót zachowują rolę bez ujawniania klucza, wynik pomija nieobecnych", () => {
  const s=deal(6);
  const g=send(s,chief(s),clue());
  const a=agent(g);
  const left=game.leave!(g,a,createRng(1));
  expect(game.waitingFor(left)).not.toContain(a);
  expect(game.waitingFor(left)).toHaveLength(1);
  const end=send(left,game.waitingFor(left)[0],guess(cell(g,"assassin")));
  expect(game.isOver(end)?.ranking).not.toContain(a);
  const back=game.rejoin!(left,a);
  expect(game.waitingFor(back)).toContain(a);
  expect(game.playerView(back,a)).not.toHaveProperty("key");
  const out=game.leave!(s,chief(s),createRng(1));
  expect(game.playerView(out,chief(s))).not.toHaveProperty("key");
  expect(game.playerView(game.rejoin!(out,chief(s)),chief(s)).key).toEqual(s.key);
  expect(expire(out).active).toBe(other(s.active));
});
