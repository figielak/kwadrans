import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { RybyContestAction, RybyEvent } from "@kwadrans/games";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { contestWeek } from "./rybyZawody.ts";
import { openStats } from "./stats.ts";

// 28-04: zawody tygodnia w SQLite. Tydzień zaczyna się w poniedziałek o północy czasu procesu, ryby zależą tylko od tajnej liczby
// tygodnia, podejścia i rzutu, a zwykły postęp gracza zostaje nietknięty. Zasady: ZASADY-GIER.md §19.
const zone = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Europe/Warsaw";
});
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

/** Środa 23 grudnia 2026, 20:00 w Polsce. */
const T = Date.UTC(2026, 11, 23, 19);
/** Poniedziałek 28 grudnia 2026, 00:00 w Polsce. */
const MONDAY = Date.UTC(2026, 11, 27, 23);
const HOUR = 3_600_000;
const MINUTE = 60_000;

let dir: string;
let path: string;
let open: DatabaseSync[] = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "zawody-"));
  path = join(dir, "stats.db");
});
afterEach(() => {
  for (const db of open) db.close();
  open = [];
  rmSync(dir, { recursive: true, force: true });
});

type Ryby = ReturnType<typeof openStats>["ryby"];
const raw = () => {
  const db = new DatabaseSync(path);
  open.push(db);
  return db;
};
const saveText = (id: number) => (raw().prepare("SELECT save FROM ryby_profiles WHERE id = ?").get(id) as { save: string }).save;
/** Gracz po powrocie z pierwszej wyprawy. */
function player(ryby: Ryby, nick = "Ala") {
  const { id } = ryby.create(nick, T);
  setHauls(id, 1);
  return id;
}
const setHauls = (id: number, hauls: number) => raw().prepare("UPDATE ryby_profiles SET save = ? WHERE id = ?").run(JSON.stringify({ ...JSON.parse(saveText(id)), hauls }), id);

const week = (now = T) => contestWeek(now).week;
type Short = { type: "start" } | { type: "pick"; size: "small" | "medium" | "big" } | { type: "finish"; haul: number; ticks: number[] };
const act = (ryby: Ryby, id: number, attempt: number, action: Short, now = T, at = week(now)) => ryby.contest.act(id, { ...action, week: at, attempt } as RybyContestAction, now);
function ok(...args: Parameters<typeof act>): RybyEvent[] {
  const result = act(...args);
  if ("refusal" in result) throw new Error(`Odmowa: ${result.refusal}`);
  return result.events;
}
const refusal = (...args: Parameters<typeof act>) => {
  const result = act(...args);
  return "refusal" in result ? result.refusal : null;
};
const start = (ryby: Ryby, id: number, attempt = 1, now = T) => ok(ryby, id, attempt, { type: "start" }, now);
const stateOf = (id: number, attempt = 1, at = week()) =>
  JSON.parse((raw().prepare("SELECT state FROM ryby_attempts WHERE profile = ? AND no = ? AND week = ?").get(id, attempt, at) as { state: string }).state);
const setState = (id: number, attempt: number, at: number, state: unknown) =>
  raw().prepare("UPDATE ryby_attempts SET state = ? WHERE profile = ? AND no = ? AND week = ?").run(JSON.stringify(state), id, attempt, at);
const haulOf = (id: number, attempt = 1, at = week()): number => stateOf(id, attempt, at).trip.hooked.id;
const attempts = (ryby: Ryby, id: number, now = T) => ryby.contest.state(id, now).attempts;

function lose(ryby: Ryby, id: number, attempt = 1, size: "small" | "medium" | "big" = "small", now = T) {
  ok(ryby, id, attempt, { type: "pick", size }, now);
  ok(ryby, id, attempt, { type: "finish", haul: haulOf(id, attempt, week(now)), ticks: [] }, now);
}
/** Zarzuca małą rybę bez szarpnięć i zwraca wynik, który ją wyciąga. */
function hook(ryby: Ryby, id: number, attempt = 1, now = T): Extract<Short, { type: "finish" }> {
  ok(ryby, id, attempt, { type: "pick", size: "small" }, now);
  const state = stateOf(id, attempt, week(now));
  for (const fish of state.trip.shadows) fish.jerks = [];
  setState(id, attempt, week(now), state);
  return { type: "finish", haul: state.trip.hooked.id, ticks: [0, 200, 225, 425, 450] };
}
function land(ryby: Ryby, id: number, attempt = 1, now = T) {
  const finish = hook(ryby, id, attempt, now);
  const caught = ok(ryby, id, attempt, finish, now + MINUTE).find((e) => e.type === "caught");
  if (!caught) throw new Error("Ryba uciekła");
  return { finish, caught };
}
const wholeAttempt = (ryby: Ryby, id: number, attempt = 1) => {
  start(ryby, id, attempt);
  for (let cast = 0; cast < 10; cast++) lose(ryby, id, attempt);
};

describe("tydzień", () => {
  it("zmienia się w poniedziałek o północy", () => {
    expect(new Date(MONDAY).getHours()).toBe(0);
    expect(new Date(MONDAY).getDay()).toBe(1);
    const before = contestWeek(MONDAY - MINUTE);
    const after = contestWeek(MONDAY);
    expect(after.week).toBe(before.week + 1);
    expect(before.end).toBe(MONDAY);
    expect(after.start).toBe(MONDAY);
    expect(before.start).toBe(MONDAY - 7 * 24 * HOUR);
  });

  it("w tygodniach zmiany czasu trwa godzinę dłużej albo krócej, a granice zostają o północy", () => {
    // 25 października 2026 zegar cofa się, 28 marca 2027 idzie do przodu; oba dni to niedziele.
    for (const [inside, hours] of [[Date.UTC(2026, 9, 21, 12), 169], [Date.UTC(2027, 2, 24, 12), 167]] as const) {
      const { week: number, start: from, end } = contestWeek(inside);
      expect((end - from) / HOUR).toBe(hours);
      for (const edge of [from, end]) expect([new Date(edge).getDay(), new Date(edge).getHours()]).toEqual([1, 0]);
      expect(contestWeek(from).week).toBe(number);
      expect(contestWeek(end - 1).week).toBe(number);
      expect(contestWeek(end).week).toBe(number + 1);
      expect(contestWeek(from - 1).week).toBe(number - 1);
    }
  });

  it("numery idą po kolei przez cały rok", () => {
    let { week: last, end } = contestWeek(T);
    for (let i = 0; i < 60; i++) {
      const next = contestWeek(end);
      expect(next.week).toBe(last + 1);
      expect(next.start).toBe(end);
      ({ week: last, end } = next);
    }
  });
});

describe("ryby tygodnia", () => {
  const shadows = (id: number, attempt = 1, at = week()) => stateOf(id, attempt, at).trip.shadows;

  it("dwaj gracze mają w każdym rzucie te same ryby, a podejścia i tygodnie się różnią", () => {
    const { ryby } = openStats(path);
    const ala = player(ryby);
    const ola = player(ryby, "Ola");
    for (const id of [ala, ola]) start(ryby, id);
    const first = shadows(ala);
    for (let cast = 0; cast < 10; cast++) {
      expect(shadows(ala)).toEqual(shadows(ola));
      lose(ryby, ala, 1, "small");
      lose(ryby, ola, 1, cast % 2 ? "big" : "medium");
    }
    start(ryby, ala, 2);
    expect(shadows(ala, 2)).not.toEqual(first);
  });

  it("tajna liczba powstaje raz na tydzień i jest losowa", () => {
    const one = openStats(path).ryby;
    start(one, player(one));
    const two = openStats(path).ryby;
    start(two, player(two, "Ola"));
    start(two, player(two, "Ela"), 1, MONDAY);
    const weeks = raw().prepare("SELECT week, secret FROM ryby_weeks ORDER BY week").all() as { week: number; secret: string }[];
    expect(weeks.map((row) => row.week)).toEqual([week(), week() + 1]);
    expect(weeks[0].secret).toMatch(/^[0-9a-f]{64}$/);
    expect(weeks[1].secret).not.toBe(weeks[0].secret);
  });

  it("stan dla gracza nie zdradza tajnej liczby, gatunku ani długości", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    start(ryby, id);
    ok(ryby, id, 1, { type: "pick", size: "small" });
    const text = JSON.stringify(ryby.contest.state(id, T));
    const { secret } = raw().prepare("SELECT secret FROM ryby_weeks").get() as { secret: string };
    expect(text).not.toContain(secret);
    expect(text).not.toContain("species");
    expect(text).not.toContain('"mm"');
  });
});

describe("podejścia", () => {
  it("otwierają się po powrocie z pierwszej wyprawy z choć jednym holem", () => {
    const { ryby } = openStats(path);
    const { id } = ryby.create("Ala", T);
    expect(ryby.contest.state(id, T).locked).toBe(true);
    expect(refusal(ryby, id, 1, { type: "start" })).toBe("locked");
    ryby.act(id, { type: "startTrip", water: "staw" }, T);
    ryby.act(id, { type: "pick", size: "small" }, T);
    expect(refusal(ryby, id, 1, { type: "start" })).toBe("locked");
    ryby.act(id, { type: "leaveTrip" }, T);
    expect(ryby.contest.state(id, T).locked).toBe(false);
    start(ryby, id);
  });

  it("są trzy, po kolei, a następne dopiero po skończeniu poprzedniego", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    expect(refusal(ryby, id, 2, { type: "start" })).toBe("attempt");
    start(ryby, id, 1);
    expect(refusal(ryby, id, 2, { type: "start" })).toBe("attempt");
    for (let cast = 0; cast < 10; cast++) lose(ryby, id);
    expect(ryby.contest.state(id, T).open).toBeNull();
    expect(refusal(ryby, id, 1, { type: "start" })).toBe("attempt");
    expect(refusal(ryby, id, 1, { type: "pick", size: "small" })).toBe("phase");
    wholeAttempt(ryby, id, 2);
    wholeAttempt(ryby, id, 3);
    expect(refusal(ryby, id, 4, { type: "start" })).toBe("attempt");
    expect(attempts(ryby, id).map(({ no, casts, ended }) => [no, casts, ended])).toEqual([[1, 10, true], [2, 10, true], [3, 10, true]]);
    start(ryby, id, 1, MONDAY);
  });

  it("start wysłany drugi raz nie zużywa następnego podejścia ani nie zaczyna od nowa", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    start(ryby, id);
    lose(ryby, id);
    const before = stateOf(id);
    start(ryby, id);
    expect(stateOf(id)).toEqual(before);
    expect(attempts(ryby, id)).toHaveLength(1);
  });

  it("wyciągnięta ryba dopisuje punkty, a powtórzony wynik już nie", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    start(ryby, id);
    const { finish, caught } = land(ryby, id);
    expect(caught.coins).toBeGreaterThan(0);
    expect(ok(ryby, id, 1, finish, T + 2 * MINUTE)).toEqual([caught]);
    expect(attempts(ryby, id)).toEqual([{ no: 1, points: caught.coins, landed: 1, casts: 1, ended: false }]);
  });

  it("spóźniony wynik z poprzedniego podejścia nie trafia do następnego", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    wholeAttempt(ryby, id, 1);
    const old = stateOf(id, 1).last.haul as number;
    start(ryby, id, 2);
    ok(ryby, id, 2, { type: "pick", size: "small" });
    const before = stateOf(id, 2);
    expect(ok(ryby, id, 1, { type: "finish", haul: old, ticks: [] })).toEqual([{ type: "lost", reason: "slack" }]);
    expect(refusal(ryby, id, 1, { type: "finish", haul: old - 1, ticks: [] })).toBe("phase");
    expect(stateOf(id, 2)).toEqual(before);
  });

  it("podejście innej karty i podejście, którego nie było, są odrzucane", () => {
    const { ryby } = openStats(path);
    const ala = player(ryby);
    const ola = player(ryby, "Ola");
    start(ryby, ala);
    expect(refusal(ryby, ola, 1, { type: "pick", size: "small" })).toBe("attempt");
    expect(refusal(ryby, ala, 2, { type: "pick", size: "small" })).toBe("attempt");
  });
});

describe("koniec tygodnia i restart", () => {
  it("podejście otwarte przez poniedziałek zachowuje punkty, ale nie da się go dokończyć", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    const sunday = MONDAY - 10 * MINUTE;
    start(ryby, id, 1, sunday);
    const { caught, finish } = land(ryby, id, 1, sunday);
    const pending = hook(ryby, id, 1, sunday + 2 * MINUTE);
    const old = week(sunday);
    expect(refusal(ryby, id, 1, pending, MONDAY, old)).toBe("week");
    expect(refusal(ryby, id, 1, { type: "pick", size: "small" }, MONDAY, old)).toBe("week");
    expect(refusal(ryby, id, 2, { type: "start" }, MONDAY, old)).toBe("week");
    expect(refusal(ryby, id, 1, { type: "start" }, sunday, old + 1)).toBe("week");
    // Trwający hol przepada, ale wynik rozliczony przed północą dostaje swoją odpowiedź także po niej.
    expect(ok(ryby, id, 1, finish, sunday + 3 * MINUTE)).toEqual([caught]);
    const now = ryby.contest.state(id, MONDAY);
    expect(now).toMatchObject({ week: old + 1, attempts: [], open: null, table: [] });
    expect(now.podium).toEqual([{ profile: id, nick: "Ala", points: caught.coins, place: 1 }]);
  });

  it("odpowiedź zgubiona o północy wraca, bo wynik był już policzony", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    const sunday = MONDAY - 5 * MINUTE;
    start(ryby, id, 1, sunday);
    const { caught, finish } = land(ryby, id, 1, sunday);
    expect(ok(ryby, id, 1, finish, MONDAY, week(sunday))).toEqual([caught]);
  });

  it("restart serwera w trakcie holu nie gubi podejścia ani następnych ryb", () => {
    const one = openStats(path).ryby;
    const ala = player(one);
    const ola = player(one, "Ola");
    for (const id of [ala, ola]) start(one, id);
    const finish = hook(one, ala);
    const two = openStats(path).ryby;
    const state = two.contest.state(ala, T);
    expect(state.open).toMatchObject({ no: 1, castsLeft: 10, trip: { hooked: { id: finish.haul } } });
    const [caught] = ok(two, ala, 1, finish, T + MINUTE);
    expect(caught.type).toBe("caught");
    lose(two, ola);
    expect(stateOf(ala).trip.shadows).toEqual(stateOf(ola).trip.shadows);
  });
});

describe("zwykły postęp i ranking", () => {
  it("zawody nie zmieniają zapisu, albumu ani ryb gracza", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    ryby.act(id, { type: "startTrip", water: "staw" }, T);
    const before = saveText(id);
    start(ryby, id);
    land(ryby, id);
    lose(ryby, id);
    expect(saveText(id)).toBe(before);
    expect(raw().prepare("SELECT COUNT(*) AS n FROM ryby_fish").get()).toEqual({ n: 0 });
  });

  it("pokazuje każdego, kto zaczął, z obecnym nickiem i najlepszym podejściem, a podium przez cały następny tydzień", () => {
    const { ryby } = openStats(path);
    const [ala, ola, ela, iga] = ["Ala", "Ola", "Ela", "Iga"].map((nick) => player(ryby, nick));
    for (const id of [ala, ola, ela, iga]) wholeAttempt(ryby, id);
    start(ryby, ala, 2);
    const points = raw().prepare("UPDATE ryby_attempts SET points = ? WHERE profile = ? AND no = ?");
    for (const [value, id, no] of [[50, ala, 1], [90, ala, 2], [90, ola, 1], [40, ela, 1], [0, iga, 1]]) points.run(value, id, no);
    ryby.rename(ola, "Olka");
    const table = [
      { profile: ala, nick: "Ala", points: 90, place: 1 },
      { profile: ola, nick: "Olka", points: 90, place: 1 },
      { profile: ela, nick: "Ela", points: 40, place: 3 },
      { profile: iga, nick: "Iga", points: 0, place: 4 },
    ];
    expect(ryby.contest.state(ala, T)).toMatchObject({ table, podium: [] });
    expect(ryby.contest.state(ala, MONDAY)).toMatchObject({ table: [], podium: table.slice(0, 3) });
    expect(ryby.contest.state(ala, MONDAY + 7 * 24 * HOUR - MINUTE).podium).toHaveLength(3);
    expect(ryby.contest.state(ala, MONDAY + 7 * 24 * HOUR).podium).toEqual([]);
  });

  it("nieudany zapis cofa całą akcję", () => {
    const { ryby } = openStats(path);
    const id = player(ryby);
    start(ryby, id);
    const finish = hook(ryby, id);
    raw().exec("CREATE TRIGGER stop BEFORE UPDATE ON ryby_attempts BEGIN SELECT RAISE(ABORT, 'stop'); END");
    const before = stateOf(id);
    expect(() => act(ryby, id, 1, finish, T + MINUTE)).toThrow();
    expect(stateOf(id)).toEqual(before);
    raw().exec("DROP TRIGGER stop");
    expect(ok(ryby, id, 1, finish, T + MINUTE)[0].type).toBe("caught");
  });
});
