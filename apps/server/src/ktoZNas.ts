import { randomBytes, randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { ktoZNas, type MemberId } from "@kwadrans/games";
import type { Request, Response, Router } from "express";
import type { Member, openImpreza, Party } from "./impreza.ts";

const { actionSchema, choose, isExpired, join, KTO_Z_NAS_ID, leave, open, start, STATE_VERSION, stop, tick, tile, tvView, view, vote } = ktoZNas;
type Action = ktoZNas.Action;
type Refusal = ktoZNas.Refusal;
type State = ktoZNas.State;
type Tile = ktoZNas.Tile;
type TvView = ktoZNas.TvView;
type View = ktoZNas.View;
type Impreza = Pick<ReturnType<typeof openImpreza>, "members" | "record" | "localRows">;
type Entry = { state: State | null; used: string[] };
type Refused = { refusal: Refusal | "playing" };

const rng = () => randomInt(2 ** 32) / 2 ** 32;

/**
 * „Kto z nas?”: jedna gra na imprezę, w pamięci i w SQLite, więc przeżywa restart. Zegara nie ma: czas rusza każde pytanie z sali, telefonu albo TV.
 * Głosy leżą w bazie tylko do końca pytania i nigdy nie trafiają do logów.
 */
export function openKtoZNas(db: DatabaseSync, impreza: Impreza) {
  db.exec("CREATE TABLE IF NOT EXISTS party_kto_z_nas (party INTEGER PRIMARY KEY, state TEXT, used TEXT NOT NULL)");
  const select = db.prepare("SELECT state, used FROM party_kto_z_nas WHERE party = ?");
  const upsert = db.prepare("INSERT INTO party_kto_z_nas VALUES (?1, ?2, ?3) ON CONFLICT (party) DO UPDATE SET state = ?2, used = ?3");
  const remove = db.prepare("DELETE FROM party_kto_z_nas WHERE party = ?");
  const selectParties = db.prepare("SELECT party FROM party_kto_z_nas WHERE state IS NOT NULL");

  const cache = new Map<number, Entry>();
  const load = (party: number): Entry => {
    const known = cache.get(party);
    if (known) return known;
    const entry: Entry = { state: null, used: [] };
    const row = select.get(party) as { state: string | null; used: string } | undefined;
    try {
      entry.used = JSON.parse(row?.used ?? "[]");
      const saved = JSON.parse(row?.state ?? "null") as { version: number; state: State } | null;
      if (saved?.version === STATE_VERSION) entry.state = saved.state;
    } catch {
      console.error("Kto z nas: nie da się odczytać zapisanej gry");
    }
    cache.set(party, entry);
    return entry;
  };
  const save = (party: number, entry: Entry) => {
    // Najpierw baza: nieudany zapis nie może zostawić w pamięci stanu, którego po restarcie nie będzie.
    upsert.run(party, entry.state && JSON.stringify({ version: STATE_VERSION, state: entry.state }), JSON.stringify(entry.used));
    cache.set(party, entry);
  };

  /** Ukończona gra trafia do tabeli imprezy raz: jej numer jest w bazie unikalny, także po awarii między oboma zapisami. */
  const record = (party: number, state: State, now: number): State => {
    let rows = impreza.localRows(party, state.id);
    if (!rows && impreza.record(party, { gameId: KTO_Z_NAS_ID, rows: state.rows.map(({ id, place }) => ({ id, place })), seconds: (now - state.startedAt!) / 1000, localId: state.id }, now)) rows = impreza.localRows(party, state.id);
    return { ...state, rows: state.rows.map((row) => ({ ...row, points: rows?.find(({ id }) => id === row.id)?.points ?? null })) };
  };
  const put = (party: number, before: State | null, next: State | null, now: number, used = load(party).used) => {
    const ended = next?.phase === "over" && before?.phase !== "over" && !next.stopped;
    save(party, { state: ended ? record(party, next, now) : next, used });
  };

  /** Stan na teraz: bez osób usuniętych z imprezy i po upływie czasu. */
  const current = (party: number, now: number): State | null => {
    const { state } = load(party);
    if (!state) return null;
    const present = new Set(impreza.members(party).map((m) => m.id));
    let next: State | null = state;
    for (const { id } of state.players) if (!present.has(id)) next = leave(next, id, now);
    next = tick(next, now);
    if (isExpired(next, now)) next = null;
    if (next !== state) put(party, state, next, now);
    return load(party).state;
  };

  /** Kto teraz gra: takiej osoby nie zaprasza się do stołu ani do Czółka na jednym telefonie. */
  const playing = (party: number, now = Date.now()): MemberId[] => {
    const state = current(party, now);
    return state && state.phase !== "over" ? state.players.map((p) => p.id) : [];
  };

  return {
    playing,
    /** Imprezy z trwającą zbiórką albo grą: sprzątanie bezczynnych ich nie kończy. */
    parties: (now = Date.now()): number[] => (selectParties.all() as { party: number }[]).map(({ party }) => party).filter((party) => playing(party, now).length > 0),
    view(party: number, me: MemberId, now = Date.now()): View | null {
      const state = current(party, now);
      return state && view(state, me, now);
    },
    /** Kafel na salę; `joined` mówi, że telefon ma pokazać grę zamiast sali. */
    tile(party: number, me: MemberId, now = Date.now()): Tile | null {
      const state = current(party, now);
      return state && tile(state, me);
    },
    tv(party: number, now = Date.now()): TvView | null {
      const state = current(party, now);
      return state && tvView(state, now);
    },

    act(party: number, me: Member, action: Action, { busy = false, now = Date.now() } = {}): Refused | null {
      const state = current(party, now);
      if (action.type === "open") {
        if (busy) return { refusal: "playing" };
        if (state && state.phase !== "over") return { refusal: "phase" };
        put(party, null, open(randomBytes(12).toString("hex"), me, action.category, now), now);
        return null;
      }
      // Ruch dotyczy gry, którą widział telefon, a ta mogła się skończyć i ustąpić następnej.
      if (!state || state.id !== action.id) return { refusal: "phase" };
      const { used } = load(party);
      let next: State | Refusal;
      switch (action.type) {
        case "join":
          if (busy) return { refusal: "playing" };
          next = join(state, me, now);
          break;
        case "leave":
          next = leave(state, me.id, now);
          break;
        case "category":
          next = choose(state, me.id, action.category, now);
          break;
        case "start":
          next = start(state, me.id, used, rng, now);
          break;
        case "vote":
          next = vote(state, me.id, action, now);
          break;
        case "stop":
          next = stop(state, me.id, me.admin, now);
      }
      if (typeof next === "string") return { refusal: next };
      if (next === state) return null;
      const asked = action.type === "start" ? [...used.filter((q) => !next.questions.includes(q)), ...next.questions] : used;
      put(party, state, isExpired(next, now) ? null : next, now, asked);
      return null;
    },

    /** Zwolniony nick: osoba zostaje na imprezie, ale jej odpowiedź nie może przejść na następny telefon. */
    forget(party: number, member: MemberId, now = Date.now()) {
      const state = current(party, now);
      const next = state && leave(state, member, now);
      if (next !== state) put(party, state, next, now);
    },
    /** Koniec imprezy. */
    close(party: number) {
      cache.delete(party);
      remove.run(party);
    },
  };
}
export type KtoZNas = ReturnType<typeof openKtoZNas>;

/**
 * Trasy gry w routerze imprezy (`imprezaApi.ts`): rozpoznanie imprezy, osoby i limit złych kodów zostają tam.
 * Odpowiedź na ruch niesie od razu nowy widok, więc telefon nie pyta drugi raz.
 */
export function mountKtoZNas(router: Router, game: () => KtoZNas, { partyOf, memberOf, busy, now }: {
  partyOf: (req: Request, res: Response) => Party | null;
  memberOf: (req: Request, res: Response, party: Party) => Member | null;
  /** Czy osoba o tym nicku gra właśnie przy stole. */
  busy: (party: Party, nick: string) => boolean;
  now: () => number;
}) {
  /** Impreza trwa, a pyta jej uczestnik; inaczej odmowa jest już wysłana. */
  const enter = (req: Request, res: Response) => {
    const party = partyOf(req, res);
    const me = party && memberOf(req, res, party);
    if (!me) return null;
    if (party.ended) return void res.sendStatus(410), null;
    return { party, me };
  };

  router.get("/:code/kto-z-nas", (req, res) => {
    const here = enter(req, res);
    if (here) res.json({ game: game().view(here.party.id, here.me.id, now()) });
  });
  router.post("/:code/kto-z-nas", (req, res) => {
    const parsed = actionSchema.safeParse(req.body);
    if (!parsed.success) return void res.sendStatus(400);
    const here = enter(req, res);
    if (!here) return;
    const { party, me } = here;
    const refused = game().act(party.id, me, parsed.data, { busy: busy(party, me.nick), now: now() });
    if (refused) return void res.status(409).json(refused);
    res.json({ game: game().view(party.id, me.id, now()) });
  });
  // Bez klucza, jak cały ekran TV: tylko wyniki.
  router.get("/:code/kto-z-nas/tv", (req, res) => {
    const party = partyOf(req, res);
    if (!party) return;
    if (party.ended) return void res.sendStatus(410);
    res.json({ show: game().tv(party.id, now()) });
  });
}
