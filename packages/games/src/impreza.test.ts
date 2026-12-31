import { describe, expect, test } from "vitest";
import { lineupKey, localPlaces, PARTY_ACTIONS, PARTY_NAME_MAX, partyDuels, partyPoints, partyTable, partyTitles, type PartyMember, type PartyResult } from "./impreza.ts";
import { CUP_ID, GAMES, MINI_GAME_IDS, PARTY_GAME_IDS, partyGameKey, TOURNAMENT_ID } from "./index.ts";

const [ALA, OLA, KUBA, IGOR] = [1, 2, 3, 4];
const members: PartyMember[] = [
  { id: ALA, nick: "Ala" },
  { id: OLA, nick: "Ola" },
  { id: KUBA, nick: "Kuba" },
  { id: IGOR, nick: "Igor" },
];
const at = (ids: number[], ...places: number[]) => ids.map((id, i) => ({ id, place: places[i] }));

/** Rozgrywa partie po kolei tak jak serwer: liczy wcześniejsze partie tej samej gry i składu. */
function party(...matches: [gameId: string, rows: { id: number; place: number }[]][]): PartyResult[] {
  const results: PartyResult[] = [];
  for (const [gameId, rows] of matches) {
    const gameKey = partyGameKey(gameId);
    const lineup = lineupKey(rows.map((r) => r.id));
    const earlier = results.filter((r) => r.gameKey === gameKey && lineupKey(r.rows.map((x) => x.id)) === lineup).length;
    const points = partyPoints(rows, earlier);
    if (points) results.push({ gameId, gameKey, rows: rows.map((r) => ({ ...r, points: points[r.id] })) });
  }
  return results;
}
const pointsOf = (results: PartyResult[]) => results.map((r) => r.rows.map((x) => x.points));

describe("partyPoints", () => {
  test("punkt za grę i trzy więcej za pierwsze miejsce", () => {
    expect(partyPoints(at([ALA, OLA, KUBA], 2, 1, 3), 0)).toEqual({ [ALA]: 1, [OLA]: 4, [KUBA]: 1 });
  });
  test("wspólne pierwsze miejsce daje premię każdemu, kto je zajął", () => {
    expect(partyPoints(at([ALA, OLA, KUBA], 1, 1, 3), 0)).toEqual({ [ALA]: 4, [OLA]: 4, [KUBA]: 1 });
  });
  test("remis wszystkich to sam punkt za grę", () => {
    expect(partyPoints(at([ALA, OLA], 1, 1), 0)).toEqual({ [ALA]: 1, [OLA]: 1 });
  });
  test("jedna osoba albo brak miejsc nie daje nic", () => {
    expect(partyPoints(at([ALA], 1), 0)).toBeNull();
    expect(partyPoints([], 0)).toBeNull();
  });
  test("premia jest w dwóch pierwszych partiach, od trzeciej sam punkt za grę", () => {
    const rows = at([ALA, OLA], 1, 2);
    expect(partyPoints(rows, 1)).toEqual({ [ALA]: 4, [OLA]: 1 });
    expect(partyPoints(rows, 2)).toEqual({ [ALA]: 1, [OLA]: 1 });
    expect(partyPoints(rows, 7)).toEqual({ [ALA]: 1, [OLA]: 1 });
  });
});

describe("powtórki", () => {
  test("przykład z ZASADY-GIER: trzy partie w Kapsle, potem nowy skład", () => {
    const three = at([ALA, OLA, KUBA], 1, 2, 3);
    const results = party(["kapsle", three], ["kapsle", three], ["kapsle", three]);
    expect(partyTable(results, members).map((r) => [r.nick, r.points])).toEqual([["Ala", 9], ["Ola", 3], ["Kuba", 3], ["Igor", 0]]);
    expect(pointsOf(party(...results.map((r): [string, typeof three] => [r.gameId, r.rows]), ["kapsle", at([ALA, OLA, KUBA, IGOR], 1, 2, 3, 4)])).at(-1)).toEqual([4, 1, 1, 1]);
  });
  test("kolejność osób nie zmienia składu, a przerwa inną grą nie zeruje licznika", () => {
    const results = party(["kapsle", at([ALA, OLA], 1, 2)], ["kapsle", at([OLA, ALA], 1, 2)], ["statki", at([ALA, OLA], 1, 2)], ["kapsle", at([ALA, OLA], 1, 2)]);
    expect(pointsOf(results)).toEqual([[4, 1], [4, 1], [4, 1], [1, 1]]);
  });
  test("klucz składu nie myli podobnych liczb", () => {
    expect(lineupKey([1, 12])).not.toBe(lineupKey([11, 2]));
    expect(lineupKey([2, 10])).toBe(lineupKey([10, 2]));
  });
  test("mini-gry mają wspólny licznik, inne gry i serie własne", () => {
    expect(new Set(MINI_GAME_IDS.map(partyGameKey))).toEqual(new Set(["mini"]));
    for (const id of ["kapsle", "statki", TOURNAMENT_ID, CUP_ID]) expect(partyGameKey(id)).toBe(id);
    expect(pointsOf(party(["stoper", at([ALA, OLA], 1, 2)], ["refleks", at([ALA, OLA], 1, 2)], ["wieza", at([ALA, OLA], 1, 2)], [TOURNAMENT_ID, at([ALA, OLA], 1, 2)]))).toEqual([[4, 1], [4, 1], [1, 1], [4, 1]]);
  });
});

describe("partyTable", () => {
  test("bez partii stoją wszyscy z zerem, w kolejności dołączenia i na wspólnym miejscu", () => {
    expect(partyTable([], members)).toEqual(members.map((m) => ({ ...m, points: 0, wins: 0, matches: 0, place: 1 })));
  });
  test("wygrana liczy się bez premii i przy wspólnym pierwszym miejscu, ale nie przy remisie wszystkich", () => {
    const pair = at([ALA, OLA], 1, 2);
    const table = partyTable(party(["kapsle", pair], ["kapsle", pair], ["kapsle", pair], ["statki", at([ALA, OLA], 1, 1)], ["kalambury", at([ALA, OLA, KUBA], 1, 1, 3)]), members);
    expect(table.map((r) => [r.nick, r.wins])).toEqual([["Ala", 4], ["Ola", 1], ["Kuba", 0], ["Igor", 0]]);
  });
  test("przy równych punktach decydują wygrane", () => {
    const results: PartyResult[] = [
      { gameId: "kapsle", gameKey: "kapsle", rows: [{ id: ALA, place: 2, points: 4 }, { id: OLA, place: 1, points: 4 }] },
    ];
    expect(partyTable(results, members).slice(0, 2).map((r) => [r.nick, r.place])).toEqual([["Ola", 1], ["Ala", 2]]);
  });
  test("mniej partii stoi wyżej, ale miejsce jest to samo", () => {
    const results: PartyResult[] = [
      { gameId: "kapsle", gameKey: "kapsle", rows: [{ id: ALA, place: 2, points: 1 }, { id: KUBA, place: 1, points: 4 }] },
      { gameId: "kapsle", gameKey: "kapsle", rows: [{ id: ALA, place: 2, points: 1 }, { id: OLA, place: 2, points: 2 }, { id: KUBA, place: 1, points: 4 }] },
    ];
    expect(partyTable(results, members).map((r) => [r.nick, r.place, r.matches])).toEqual([["Kuba", 1, 2], ["Ola", 2, 1], ["Ala", 2, 2], ["Igor", 4, 0]]);
  });
  test("wynik osoby spoza listy nie psuje tabeli", () => {
    expect(partyTable(party(["kapsle", at([ALA, 99], 2, 1)]), members)[0]).toMatchObject({ nick: "Ala", points: 1, matches: 1 });
  });
});

describe("partyTitles", () => {
  test("przed drugą partią nie ma tytułów", () => {
    expect(partyTitles([], members)).toEqual([]);
    expect(partyTitles(party(["kapsle", at([ALA, OLA], 1, 2)]), members)).toEqual([]);
  });
  test("pięć tytułów z liczbami", () => {
    const results = party(
      ["kapsle", at([ALA, OLA], 1, 2)],
      ["kapsle", at([ALA, OLA], 1, 2)],
      ["statki", at([OLA, KUBA], 1, 2)],
      ["stoper", at([OLA, IGOR], 2, 1)],
    );
    expect(partyTitles(results, members)).toEqual([
      { kind: "wins", nicks: ["Ala"], gameId: null, count: 2 },
      { kind: "matches", nicks: ["Ola"], gameId: null, count: 4 },
      { kind: "rivals", nicks: ["Ola"], gameId: null, count: 3 },
      { kind: "pair", nicks: ["Ala", "Ola"], gameId: null, count: 2 },
      { kind: "game", nicks: [], gameId: "kapsle", count: 2 },
    ]);
  });
  test("bez wygranych i bez pary z dwiema partiami te tytuły znikają, a remis gier wygrywa wcześniejsza", () => {
    const results = party(["statki", at([ALA, OLA], 1, 1)], ["kapsle", at([KUBA, IGOR], 1, 1)]);
    expect(partyTitles(results, members).map((t) => [t.kind, t.gameId])).toEqual([["matches", null], ["rivals", null], ["game", "statki"]]);
  });
});

describe("gry i dane z sieci", () => {
  test("PARTY_GAME_IDS to ustalone gry główne i wszystkie mini-gry", () => {
    expect(PARTY_GAME_IDS.filter((id) => !MINI_GAME_IDS.includes(id)).sort()).toEqual(["anonimowe-wyznania", "bez-filtra", "czolko", "kalambury", "kapsle", "minigolf", "panstwa-miasta", "piec-sekund", "podrobka", "ranking-znajomych", "statki", "tajniacy", "wyscig-kurczakow"]);
    for (const id of MINI_GAME_IDS) expect(PARTY_GAME_IDS).toContain(id);
    expect(new Set(PARTY_GAME_IDS).size).toBe(PARTY_GAME_IDS.length);
    for (const id of PARTY_GAME_IDS) {
      expect(GAMES[id], id).toBeDefined();
      expect(GAMES[id].long, id).toBeUndefined();
    }
  });
  test("schematy przyjmują tylko znane akcje", () => {
    expect(PARTY_ACTIONS.create.safeParse({ nick: "Ala", name: "Sylwester" }).success).toBe(true);
    expect(PARTY_ACTIONS.create.safeParse({ nick: "Ala" }).success).toBe(true);
    expect(PARTY_ACTIONS.create.safeParse({ nick: "Ala", name: "x".repeat(PARTY_NAME_MAX + 1) }).success).toBe(false);
    expect(PARTY_ACTIONS.join.safeParse({ nick: 5 }).success).toBe(false);
    expect(PARTY_ACTIONS.admin.safeParse({ type: "end" }).success).toBe(true);
    for (const type of ["grant", "remove", "release"]) {
      expect(PARTY_ACTIONS.admin.safeParse({ type, member: 3 }).success).toBe(true);
      expect(PARTY_ACTIONS.admin.safeParse({ type }).success).toBe(false);
    }
    expect(PARTY_ACTIONS.admin.safeParse({ type: "points", member: 3 }).success).toBe(false);
    expect(PARTY_ACTIONS.invite.safeParse({ member: 3, table: "ABCD" }).success).toBe(true);
    expect(PARTY_ACTIONS.invite.safeParse({ member: 1.5, table: "ABCD" }).success).toBe(false);
  });
});

describe("partyDuels", () => {
  test("liczy, kto był wyżej; równe miejsce nikomu nie daje punktu, ale partia jest wspólna", () => {
    const results = party(["kapsle", at([ALA, OLA], 2, 1)], ["statki", at([ALA, OLA], 2, 1)], ["minigolf", at([ALA, OLA], 1, 2)], ["stoper", at([ALA, OLA], 1, 1)]);
    expect(partyDuels(results, members, 5)).toEqual([{ nicks: ["Ola", "Ala"], wins: [2, 1], matches: 4 }]);
  });
  test("najpierw pary z największą liczbą wspólnych partii, potem kolejność tabeli, najwyżej tyle, ile trzeba", () => {
    const results = party(["kapsle", at([ALA, OLA, KUBA], 3, 1, 2)], ["statki", at([ALA, KUBA], 1, 2)]);
    expect(partyDuels(results, members, 5).map((d) => d.nicks.join("-"))).toEqual(["Ala-Kuba", "Ola-Ala", "Ola-Kuba"]);
    expect(partyDuels(results, members, 5)[0]).toEqual({ nicks: ["Ala", "Kuba"], wins: [1, 1], matches: 2 });
    expect(partyDuels(results, members, 1)).toHaveLength(1);
  });
  test("bez partii i bez osób usuniętych z imprezy", () => {
    expect(partyDuels([], members, 5)).toEqual([]);
    expect(partyDuels(party(["kapsle", at([ALA, OLA], 1, 2)]), members.slice(1), 5)).toEqual([]);
  });
});

describe("Czółko na jednym telefonie", () => {
  /** Tury w dobrej kolejności: 3-5 osób po dwa razy, od 6 raz. */
  const turns = (ids: number[], count: (turn: number) => number = () => 0, best: (turn: number) => number | null = () => null) =>
    Array.from({ length: ids.length * (ids.length <= 5 ? 2 : 1) }, (_, i) => ({ guesser: ids[i % ids.length], count: count(i), best: best(i) }));
  const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 11);

  test("miejsca liczy z tur: punkty za hasła i połowa dla najlepszej podpowiedzi", () => {
    // 11: 7 haseł, 12: 4 z premii i 1 własne, 13: 0.
    const list = turns([11, 12, 13], (t) => [7, 1, 0, 0, 0, 0][t], (t) => [12, null, null, null, null, null][t]);
    expect(localPlaces(list)).toEqual([{ id: 11, place: 1 }, { id: 12, place: 2 }, { id: 13, place: 3 }]);
  });
  test("remis to wspólne miejsce", () => {
    expect(localPlaces(turns(ids(3)))).toEqual([{ id: 11, place: 1 }, { id: 12, place: 1 }, { id: 13, place: 1 }]);
  });
  test("skład wynika z tur przy 3, 5, 6 i 10 osobach", () => {
    for (const n of [3, 5, 6, 10]) expect(localPlaces(turns(ids(n)))?.map((row) => row.id)).toEqual(ids(n));
  });
  test("odrzuca złą kolejność, złą liczbę tur i premię dla siebie, obcego albo za nic", () => {
    const good = turns(ids(4), () => 2, (t) => ids(4)[(t + 1) % 4]);
    expect(localPlaces(good)).not.toBeNull();
    expect(localPlaces([good[1], good[0], ...good.slice(2)])).toBeNull();
    expect(localPlaces(good.slice(1))).toBeNull();
    expect(localPlaces([...good, good[0]])).toBeNull();
    for (const bad of [{ best: good[0].guesser }, { best: 99 }, { count: 0 }]) expect(localPlaces([{ ...good[0], ...bad }, ...good.slice(1)]), JSON.stringify(bad)).toBeNull();
    expect(localPlaces(turns([1, 2]))).toBeNull();
    expect(localPlaces([])).toBeNull();
  });
  test("schemat: 3-10 różnych osób na start, 0-60 haseł w turze", () => {
    const start = (people: number[]) => PARTY_ACTIONS.local.safeParse({ game: "czolko", people }).success;
    expect([start(ids(3)), start(ids(10))]).toEqual([true, true]);
    expect([start(ids(2)), start(ids(11)), start([1, 1, 2])]).toEqual([false, false, false]);
    expect(PARTY_ACTIONS.local.safeParse({ game: "kapsle", people: ids(3) }).success).toBe(false);
    const result = (count: number, seconds = 60) => PARTY_ACTIONS.localResult.safeParse({ turns: turns(ids(3), () => count), seconds }).success;
    expect([result(0), result(60), result(61), result(-1), result(1.5), result(0, -1)]).toEqual([true, true, false, false, false, false]);
    expect(PARTY_ACTIONS.localResult.safeParse({ stop: true }).success).toBe(true);
  });
});
