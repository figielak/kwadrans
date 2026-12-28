import { createHash, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  actRybyAttempt, publicRybyAttempt, readRybySave, RYBY_CONTEST, type RybyAttempt, type RybyContestAction, type RybyContestRefusal, type RybyContestRow, rybyContestTable, type RybyContestView, rybyContestWater, type RybyEvent,
  type RybyWater, startRybyAttempt,
} from "@kwadrans/games";
import { visible } from "./hidden.ts";

type Rng = () => number;
type Answer = { events: RybyEvent[] } | { refusal: RybyContestRefusal };
type AttemptRow = { no: number; state: string; points: number; landed: number; casts: number; ended: number | null };

/** Tydzień zawodów: kolejny numer oraz lokalne północe poniedziałków (TZ procesu), między którymi trwa. Liczony z dat, bo w tygodniu zmiany czasu nie ma 168 godzin. */
export function contestWeek(now = Date.now()): { week: number; start: number; end: number } {
  const date = new Date(now);
  const [year, month] = [date.getFullYear(), date.getMonth()];
  const monday = date.getDate() - ((date.getDay() + 6) % 7);
  // Dzień 4 od początku 1970 roku to pierwszy poniedziałek.
  return { week: (Date.UTC(year, month, monday) / 86_400_000 - 4) / 7, start: new Date(year, month, monday).getTime(), end: new Date(year, month, monday + 7).getTime() };
}

/** Losowość ryb jednego rzutu: ta sama dla wszystkich, a bez tajnej liczby tygodnia nie do policzenia. */
function castRng(secret: string, attempt: number, cast: number): Rng {
  let block = Buffer.alloc(0);
  let blocks = 0;
  let at = 0;
  return () => {
    if (at === block.length) {
      block = createHash("sha256").update(`${secret}:${attempt}:${cast}:${blocks++}`).digest();
      at = 0;
    }
    const value = block.readUInt32BE(at) / 2 ** 32;
    at += 4;
    return value;
  };
}

/** Zawody tygodnia w „Na ryby”. Profile zakłada wcześniej `openRyby`; `rng` to prywatna losowość czasu brania. */
export function openContest(db: DatabaseSync, transaction: (fn: () => void) => void, rng: Rng) {
  db.exec("CREATE TABLE IF NOT EXISTS ryby_weeks (week INTEGER PRIMARY KEY, water TEXT NOT NULL, secret TEXT NOT NULL)");
  // `points`, `landed` i `casts` powtarzają liczby ze `state`, żeby ranking nie czytał JSON-a.
  db.exec(`CREATE TABLE IF NOT EXISTS ryby_attempts (
    week INTEGER NOT NULL, profile INTEGER NOT NULL, no INTEGER NOT NULL, state TEXT NOT NULL,
    points INTEGER NOT NULL, landed INTEGER NOT NULL, casts INTEGER NOT NULL, started INTEGER NOT NULL, ended INTEGER, PRIMARY KEY (week, profile, no))`);

  const selectWeek = db.prepare("SELECT water, secret FROM ryby_weeks WHERE week = ?");
  const insertWeek = db.prepare("INSERT INTO ryby_weeks VALUES (?, ?, ?)");
  const selectSave = db.prepare("SELECT save FROM ryby_profiles WHERE id = ?");
  const selectAttempts = db.prepare("SELECT no, state, points, landed, casts, ended FROM ryby_attempts WHERE week = ? AND profile = ? ORDER BY no");
  const insertAttempt = db.prepare("INSERT INTO ryby_attempts VALUES (?, ?, ?, ?, 0, 0, 0, ?, NULL)");
  const updateAttempt = db.prepare("UPDATE ryby_attempts SET state = ?, points = ?, landed = ?, casts = ?, ended = ? WHERE week = ? AND profile = ? AND no = ?");
  const selectRows = db.prepare(`SELECT a.profile, p.nick, a.points FROM ryby_attempts a JOIN ryby_profiles p ON p.id = a.profile WHERE a.week = ? AND ${visible("nick_key(p.nick)")} ORDER BY a.started, a.profile`);

  const weekRow = (week: number) => selectWeek.get(week) as { water: RybyWater; secret: string } | undefined;
  /** Wiersz tygodnia powstaje przy pierwszym podejściu. */
  function openWeek(week: number) {
    const known = weekRow(week);
    if (known) return known;
    const fresh = { water: rybyContestWater(week), secret: randomBytes(32).toString("hex") };
    insertWeek.run(week, fresh.water, fresh.secret);
    return fresh;
  }
  const attemptsOf = (week: number, profile: number) => selectAttempts.all(week, profile) as AttemptRow[];
  const tableOf = (week: number) => rybyContestTable((selectRows.all(week) as RybyContestRow[]).map((row) => ({ ...row })));
  /** Zawody otwiera powrót z pierwszej wyprawy, bo ona uczy holu. */
  function isLocked(profile: number) {
    const row = selectSave.get(profile) as { save: string } | undefined;
    if (!row) throw new Error(`Brak profilu Na ryby: ${profile}`);
    const { hauls, trip } = readRybySave(JSON.parse(row.save));
    return hauls === 0 || trip?.lessons === true;
  }

  function start(profile: number, { week, attempt: no }: RybyContestAction, now: number): Answer {
    if (isLocked(profile)) return { refusal: "locked" };
    const attempts = attemptsOf(week, profile);
    const last = attempts.at(-1);
    // Powtórzony start po zerwanym połączeniu: to podejście już trwa.
    if (last && last.ended === null) return last.no === no ? { events: [] } : { refusal: "attempt" };
    if (no !== attempts.length + 1 || no > RYBY_CONTEST.attempts) return { refusal: "attempt" };
    const { water, secret } = openWeek(week);
    insertAttempt.run(week, profile, no, JSON.stringify(startRybyAttempt(water, castRng(secret, no, 0))), now);
    return { events: [] };
  }

  function play(profile: number, action: Exclude<RybyContestAction, { type: "start" }>, now: number): Answer {
    const { week, attempt: no } = action;
    const current = contestWeek(now).week === week;
    const row = attemptsOf(week, profile).find((attempt) => attempt.no === no);
    const contest = weekRow(week);
    if (!row || !contest) return { refusal: current ? "attempt" : "week" };
    const before = JSON.parse(row.state) as RybyAttempt;
    // Po końcu tygodnia wraca tylko odpowiedź na wynik policzony wcześniej.
    if (!current && !(action.type === "finish" && before.last?.haul === action.haul)) return { refusal: "week" };
    // Czas brania jest jawny, więc nie może pochodzić z losowości ryb.
    const result = actRybyAttempt(before, action, action.type === "pick" ? rng : castRng(contest.secret, no, before.trip.casts + 1), now);
    if ("refusal" in result) return result;
    const { attempt, events } = result;
    if (attempt !== before) {
      const { coins, landed, casts } = attempt.trip;
      updateAttempt.run(JSON.stringify(attempt), coins, landed, casts, casts >= RYBY_CONTEST.casts ? now : null, week, profile, no);
    }
    return { events };
  }

  return {
    /** Jedna akcja gracza w jednej transakcji. `week` w akcji to tydzień, który widział gracz. */
    act(profile: number, action: RybyContestAction, now = Date.now()): Answer {
      let answer: Answer = { events: [] };
      transaction(() => {
        if (action.type !== "start") answer = play(profile, action, now);
        else answer = contestWeek(now).week === action.week ? start(profile, action, now) : { refusal: "week" };
      });
      return answer;
    },

    /** Zawody oczami gracza, bez numerów profili. */
    view(profile: number, now = Date.now()): RybyContestView {
      const { table, podium, ...rest } = this.state(profile, now);
      const mine = (rows: typeof table) => rows.map(({ profile: id, ...row }) => ({ ...row, me: id === profile }));
      return { ...rest, table: mine(table), podium: mine(podium) };
    },

    /** To samo z numerami profili w `table` i `podium` (poprzedni tydzień), tylko na użytek serwera. */
    state(profile: number, now = Date.now()) {
      const { week, end } = contestWeek(now);
      const attempts = attemptsOf(week, profile);
      const running = attempts.find(({ ended }) => ended === null);
      return {
        week,
        end,
        water: weekRow(week)?.water ?? rybyContestWater(week),
        locked: isLocked(profile),
        attempts: attempts.map(({ no, points, landed, casts, ended }) => ({ no, points, landed, casts, ended: ended !== null })),
        open: running ? { no: running.no, ...publicRybyAttempt(JSON.parse(running.state) as RybyAttempt) } : null,
        table: tableOf(week),
        podium: tableOf(week - 1).filter(({ place }) => place <= 3),
      };
    },
  };
}
