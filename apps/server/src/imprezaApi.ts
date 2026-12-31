import { randomBytes } from "node:crypto";
import { tajnaMisja, cleanLook, cleanNick, localPlaces, type MemberId, PARTY_ACTIONS, PARTY_INVITE_SECONDS, type PartyRoom, type PartyTvView, type PartyView } from "@kwadrans/games";
import express, { type NextFunction, type Request, type Response, type Router } from "express";
import { ipOf, limiter } from "./http.ts";
import type { AdminRefusal, openImpreza, Party } from "./impreza.ts";
import { type KtoZNas, mountKtoZNas } from "./ktoZNas.ts";
import type { PartyTable } from "./LobbyRoom.ts";

const HOUR = 3_600_000;
const MINUTE = 60_000;
/** Kto pytał o salę w tym czasie, ten na niej jest; telefon pyta co 3 s. */
const HALL_MS = 15_000;
const TV_RESULTS = 5;
/** Tyle trwająca partia na jednym telefonie stoi na sali i na TV. */
const LOCAL_MS = HOUR;
const LOCAL_ID = /^[0-9a-f]{24}$/;
const KEY = /^[\w-]{16,64}$/;

/** Działające stoły; w testach atrapa, na serwerze funkcje z `LobbyRoom.ts`. */
export interface PartyTables {
  list(party: number): PartyTable[];
  withTables(): Set<number>;
  isRoomCode(code: string): boolean;
  close(party: number): void;
  unseat(party: number, member: number): void;
}

const keyOf = (req: Request) => {
  const key = req.get("x-impreza-key");
  return key && KEY.test(key) ? key : null;
};

/**
 * API imprezy. Osobę rozpoznaje losowy klucz urządzenia w nagłówku; sala i TV odpytują co 3 s, więc ich odczyt
 * nie ma limitu na IP (cała impreza siedzi za jednym adresem). Limit mają tylko złe kody i nowe imprezy.
 */
export function imprezaRouter(impreza: ReturnType<typeof openImpreza>, ktoZNas: KtoZNas, tables: PartyTables, { now = Date.now }: { now?: () => number } = {}): { router: Router; sweep: () => void } {
  const created = limiter(3, HOUR);
  const wrongCodes = limiter(20, MINUTE);
  /** Kiedy uczestnik ostatnio pytał o salę. Tylko w pamięci: po restarcie wraca z pierwszym pytaniem. */
  const seen = new Map<number, number>();

  /** Zaproszenia tylko w pamięci, jedno na parę: żyją dwie minuty, a restart je gubi. */
  const invites = new Map<string, { id: number; party: number; from: number; to: number; table: string; at: number }>();
  let inviteId = 0;
  /** `gaming`: kto jest teraz w „Kto z nas?”. */
  const statusOf = (table: PartyRoom | undefined, gaming: MemberId[], member: number, at: number) =>
    table ? "table" : gaming.includes(member) ? "game" : (seen.get(member) ?? 0) > at - HALL_MS ? "hall" : "away";
  const sits = (table: PartyRoom, nick: string) => table.players.some((p) => p.connected && p.nick === nick);
  /** Zaproszenia dla osoby, które da się jeszcze przyjąć: zapraszający dalej siedzi przy tym stole i jest miejsce. */
  const invitesFor = (party: Party, member: number, list: PartyRoom[], at: number): PartyView["invites"] => {
    const people = impreza.members(party.id);
    return [...invites].flatMap(([key, { id, party: where, from, to, table, at: sent }]) => {
      const msLeft = sent + PARTY_INVITE_SECONDS * 1000 - at;
      if (msLeft <= 0) invites.delete(key);
      const nick = people.find((p) => p.id === from)?.nick;
      const open = list.find((t) => t.code === table);
      return msLeft > 0 && where === party.id && to === member && nick && open && open.free > 0 && sits(open, nick) ? [{ id, from: nick, table, gameId: open.gameId, msLeft }] : [];
    });
  };

  /** Impreza z adresu albo null po wysłanej odmowie. Uczestnika z kluczem limit złych kodów nie dotyczy. */
  const partyOf = (req: Request, res: Response): Party | null => {
    const [ip, at] = [ipOf(req), now()];
    const party = impreza.find(String(req.params.code));
    const key = keyOf(req);
    if (party && key && impreza.member(party.id, key)) return party;
    if (wrongCodes.full(ip, at)) return void res.sendStatus(429), null;
    if (party) return party;
    // Ekran główny pyta tak o każdy wpisany kod: kod działającego pokoju nie jest zgadywaniem imprezy.
    if (!tables.isRoomCode(String(req.params.code).toUpperCase())) wrongCodes.hit(ip, at);
    res.sendStatus(404);
    return null;
  };
  const memberOf = (req: Request, res: Response, party: Party) => {
    const key = keyOf(req);
    const member = key ? impreza.member(party.id, key) : null;
    if (!member) res.sendStatus(401);
    return member;
  };
  /** Postać z telefonu; bez niej albo z zepsutą zostaje dotychczasowa. */
  const dress = (party: number, member: MemberId, raw: unknown) => {
    const look = cleanLook(raw);
    if (look) impreza.setLook(party, member, look);
    return !!look;
  };
  const dressed = <T extends { id: MemberId }>(party: Party, rows: T[]) => {
    const looks = impreza.looks(party.id);
    return rows.map((row) => ({ ...row, look: looks[row.id] }));
  };
  /** Stoły z kimś obecnym, bez id uczestników. */
  const visible = (party: Party): PartyRoom[] =>
    tables.list(party.id)
      .filter(table => table.players.some(p => p.connected))
      .map(({ code, gameId, phase, free, elapsedMs, players, large }) => ({
        code, gameId, phase, free, elapsedMs, ...(large && { large }),
        players: players.map(({ nick, color, connected }) => ({ nick, color, connected })),
      }));

  /** Partie na jednym telefonie, tylko w pamięci: restart zdejmuje stół z sali, ale wynik i tak przyjmie. */
  const locals = new Map<string, { party: number; people: MemberId[]; at: number; table: string }>();
  let localCount = 0;
  const localTables = (party: Party, at: number): PartyRoom[] =>
    [...locals].flatMap(([id, match]) => {
      if (at - match.at > LOCAL_MS) locals.delete(id);
      if (match.party !== party.id || !locals.has(id)) return [];
      const people = impreza.members(party.id);
      const players = match.people.flatMap((member) => people.find((p) => p.id === member) ?? []).map(({ nick }) => ({ nick, color: "var(--color-fg-muted)", connected: true }));
      return [{ code: match.table, gameId: "czolko", phase: "playing" as const, players, free: 0, elapsedMs: at - match.at, phone: true as const }];
    });
  /** Wszystko, w co się teraz gra: pokoje i partie na jednym telefonie. */
  const running = (party: Party, at: number) => [...visible(party), ...localTables(party, at)];
  /** Czy ktoś o tych nickach ma właśnie partię; stół w lobby nie przeszkadza. */
  const inMatch = (party: Party, nicks: string[], at: number) => running(party, at).some((table) => table.phase === "playing" && nicks.some((nick) => sits(table, nick)));
  const close = (party: number) => {
    for (const [id, match] of locals) if (match.party === party) locals.delete(id);
    ktoZNas.close(party);
    tables.close(party);
  };

  const router = express.Router();
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.use(express.json({ limit: "4kb" }));

  router.post("/", (req, res) => {
    const parsed = PARTY_ACTIONS.create.safeParse(req.body);
    const nick = cleanNick(parsed.data?.nick);
    const key = keyOf(req);
    if (!parsed.success || !nick || !key) return void res.sendStatus(400);
    const [ip, at] = [ipOf(req), now()];
    if (created.full(ip, at)) return void res.sendStatus(429);
    created.hit(ip, at);
    const { code, party } = impreza.create({ nick, name: parsed.data.name ?? "", key }, tables.isRoomCode, at);
    dress(party, impreza.member(party, key)!.id, parsed.data.look);
    res.json({ code });
  });

  router.get("/:code", (req, res) => {
    const party = partyOf(req, res);
    if (party) res.json({ code: party.code, name: party.name, ended: party.ended });
  });

  router.post("/:code/join", (req, res) => {
    const body = PARTY_ACTIONS.join.safeParse(req.body).data;
    const nick = cleanNick(body?.nick);
    const key = keyOf(req);
    if (!nick || !key) return void res.sendStatus(400);
    const party = partyOf(req, res);
    if (!party) return;
    const result = impreza.join(party.id, nick, key, now());
    if ("member" in result) dress(party.id, result.member, body?.look);
    res.status("refusal" in result ? 409 : 200).json(result);
  });

  router.post("/:code/look", (req, res) => {
    const party = partyOf(req, res);
    const me = party && memberOf(req, res, party);
    if (!me) return;
    if (party.ended) return void res.sendStatus(410);
    res.sendStatus(dress(party.id, me.id, req.body?.look) ? 204 : 400);
  });

  router.get("/:code/hall", (req, res) => {
    const party = partyOf(req, res);
    const me = party && memberOf(req, res, party);
    if (!me) return;
    if (party.ended) return void res.sendStatus(410);
    const at = now();
    seen.set(me.id, at);
    const list = running(party, at);
    const seatOf = (nick: string) => list.find((table) => sits(table, nick));
    // Kafel pierwszy: może dopisać wynik skończonej gry, a ten ma być już w punktach poniżej.
    const tile = ktoZNas.tile(party.id, me.id, at);
    const gaming = ktoZNas.playing(party.id, at);
    const view: PartyView = {
      code: party.code, name: party.name, me: me.id, admin: me.admin,
      people: dressed(party, impreza.members(party.id)).map(({ id, nick, admin, look }) => {
        const table = seatOf(nick);
        return { id, nick, admin, look, status: statusOf(table, gaming, id, at), table: table?.code ?? null };
      }),
      tables: list,
      standings: impreza.standings(party.id),
      matches: impreza.matches(party.id),
      invites: seatOf(me.nick) || gaming.includes(me.id) ? [] : invitesFor(party, me.id, list, at),
      ktoZNas: tile,
      tajnaMisja: impreza.missions.tile(party.id, me.id),
    };
    res.json(view);
  });

  router.get("/:code/tv", (req, res) => {
    const party = partyOf(req, res);
    if (!party) return;
    if (party.ended) return void res.sendStatus(410);
    const standings = dressed(party, impreza.tvStandings(party.id));
    const final = impreza.missions.tv(party.id, now());
    const view: PartyTvView = {
      ...(final && { tajnaMisja: final }),
      code: party.code, name: party.name, people: standings.length, matches: impreza.matches(party.id),
      tables: running(party, now()), standings, last: impreza.last(party.id, TV_RESULTS, now()), duels: impreza.duels(party.id),
    };
    res.json(view);
  });

  // Po końcu, także bez klucza: podsumowanie pokazuje też TV.
  router.get("/:code/summary", (req, res) => {
    const party = partyOf(req, res);
    if (!party) return;
    if (!party.ended) return void res.sendStatus(409);
    const key = keyOf(req);
    const summary = impreza.summary(party.id, (key && impreza.member(party.id, key)?.id) || null);
    res.json({ ...summary, standings: dressed(party, summary.standings) });
  });

  router.post("/:code/invite", (req, res) => {
    const parsed = PARTY_ACTIONS.invite.safeParse(req.body);
    if (!parsed.success) return void res.sendStatus(400);
    const party = partyOf(req, res);
    const me = party && memberOf(req, res, party);
    if (!me) return;
    if (party.ended) return void res.sendStatus(410);
    const { member, table: code } = parsed.data;
    const at = now();
    const list = running(party, at);
    const refuse = (refusal: string) => void res.status(409).json({ refusal });
    const table = list.find((t) => t.code === code);
    if (!table || !sits(table, me.nick)) return refuse("closed");
    const guest = impreza.members(party.id).find((p) => p.id === member);
    if (!guest || member === me.id) return refuse("unknown");
    if (table.free === 0) return refuse("fullTable");
    const status = statusOf(list.find((t) => sits(t, guest.nick)), ktoZNas.playing(party.id, at), member, at);
    if (status !== "hall") return refuse(status === "away" ? "away" : "playing");
    const key = `${me.id}>${member}`;
    const old = invites.get(key);
    // Ten sam numer przy powtórce: telefon zaproszonej osoby nie wibruje drugi raz i pamięta „Nie teraz”.
    const same = old && old.table === code && at - old.at < PARTY_INVITE_SECONDS * 1000;
    invites.set(key, { id: same ? old.id : ++inviteId, party: party.id, from: me.id, to: member, table: code, at });
    res.sendStatus(204);
  });

  router.post("/:code/local", (req, res) => {
    const parsed = PARTY_ACTIONS.local.safeParse(req.body);
    if (!parsed.success) return void res.sendStatus(400);
    const party = partyOf(req, res);
    if (!party || !memberOf(req, res, party)) return;
    if (party.ended) return void res.sendStatus(410);
    const { people } = parsed.data;
    const mine = parsed.data.id && locals.get(parsed.data.id);
    if (mine) return void (mine.party === party.id ? res.json({ id: parsed.data.id }) : res.sendStatus(400));
    const nicks = impreza.members(party.id).filter((p) => people.includes(p.id)).map((p) => p.nick);
    if (nicks.length < people.length) return void res.status(409).json({ refusal: "unknown" });
    const at = now();
    if (inMatch(party, nicks, at) || ktoZNas.playing(party.id, at).some((id) => people.includes(id))) return void res.status(409).json({ refusal: "playing" });
    const id = parsed.data.id ?? randomBytes(12).toString("hex");
    locals.set(id, { party: party.id, people, at, table: `telefon-${++localCount}` });
    res.json({ id });
  });

  /** Wynik albo przerwanie. Skład i punkty wynikają z tur, więc serwer przyjmie też partię, której po restarcie nie pamięta. */
  router.post("/:code/local/:id", (req, res) => {
    const { id } = req.params;
    const parsed = PARTY_ACTIONS.localResult.safeParse(req.body);
    if (!parsed.success || !LOCAL_ID.test(id)) return void res.sendStatus(400);
    const party = partyOf(req, res);
    if (!party || !memberOf(req, res, party)) return;
    const match = locals.get(id);
    if (match && match.party !== party.id) return void res.sendStatus(400);
    if ("stop" in parsed.data) {
      locals.delete(id);
      return void res.sendStatus(204);
    }
    const saved = impreza.localRows(party.id, id);
    if (saved) return void res.json({ rows: saved });
    if (party.ended) return void res.sendStatus(410);
    const rows = localPlaces(parsed.data.turns);
    if (!rows || (match && match.people.join() !== rows.map((row) => row.id).join())) return void res.sendStatus(400);
    if (!impreza.record(party.id, { gameId: "czolko", rows, seconds: parsed.data.seconds, localId: id }, now())) return void res.status(409).json({ refusal: "unknown" });
    locals.delete(id);
    res.json({ rows: impreza.localRows(party.id, id) });
  });

  const STATUS: Record<AdminRefusal, number> = { ended: 410, forbidden: 403, unknown: 409, lastAdmin: 409 };
  router.post("/:code/admin", (req, res) => {
    const parsed = PARTY_ACTIONS.admin.safeParse(req.body);
    if (!parsed.success) return void res.sendStatus(400);
    const party = partyOf(req, res);
    const me = party && memberOf(req, res, party);
    if (!me) return;
    const action = parsed.data;
    const refusal = impreza.admin(party.id, me.id, action, now());
    if (refusal) return void res.status(STATUS[refusal]).json({ refusal });
    if (action.type === "end") close(party.id);
    else if (action.type !== "grant") {
      seen.delete(action.member);
      tables.unseat(party.id, action.member);
      ktoZNas.forget(party.id, action.member, now());
    }
    res.sendStatus(204);
  });

  // Gra w tle nie zajmuje miejsca przy stole i nie blokuje zaproszeń.
  const missions = (req: Request, res: Response) => {
    const party = partyOf(req, res);
    const me = party && memberOf(req, res, party);
    if (!me) return;
    if (party.ended) return void res.sendStatus(410);
    if (req.method === "POST") {
      const action = tajnaMisja.actionSchema.safeParse(req.body);
      if (!action.success) return void res.sendStatus(400);
      const refusal = impreza.missions.act(party.id, me, action.data, now());
      if (refusal) return void res.status(409).json({ refusal });
    }
    const game = impreza.missions.view(party.id, me);
    res.json({ game, looks: game ? impreza.looks(party.id) : {} });
  };
  router.route("/:code/tajna-misja").get(missions).post(missions);

  mountKtoZNas(router, () => ktoZNas, { partyOf, memberOf, busy: (party, nick) => inMatch(party, [nick], now()), now });

  // Zepsuta treść to błąd klienta; reszta trafia do logu bez treści żądania.
  router.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = error.status && error.status < 500 ? error.status : 500;
    if (status === 500) console.error("Impreza:", error);
    res.sendStatus(status);
  });

  return {
    router,
    /** Kończy bezczynne imprezy; wołane przy starcie serwera i co godzinę. */
    sweep() {
      const busy = [...tables.withTables(), ...ktoZNas.parties(now()), ...[...locals.values()].filter((match) => now() - match.at <= LOCAL_MS).map((match) => match.party)];
      for (const party of impreza.endStale(new Set(busy), now())) close(party);
    },
  };
}
