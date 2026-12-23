import { cleanNick, rybyActionSchema, rybyContestActionSchema } from "@kwadrans/games";
import express, { type NextFunction, type Request, type Response, type Router } from "express";
import type { openRyby } from "./ryby.ts";

const COOKIE = "ryby";
const COOKIE_PATH = "/api/ryby";
/** Tyle najdłużej pozwala Chrome; każde użycie odnawia termin. */
const COOKIE_MS = 400 * 86_400_000;
const HOUR = 3_600_000;
const MAX_CODE_INPUT = 32;

/** Najwyżej `max` trafień na klucz w przesuwanym oknie. */
function limiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  const recent = (key: string, now: number) => (hits.get(key) ?? []).filter((at) => at > now - windowMs);
  return {
    full: (key: string, now: number) => recent(key, now).length >= max,
    hit(key: string, now: number) {
      // Bez sprzątania mapa rosłaby o każdy adres, który kiedykolwiek zajrzał.
      if (hits.size > 1000) for (const k of [...hits.keys()]) if (recent(k, now).length === 0) hits.delete(k);
      hits.set(key, [...recent(key, now), now]);
    },
  };
}

const ipOf = (req: Request) => req.get("cf-connecting-ip") ?? req.socket.remoteAddress ?? "?";
/** Klucz jest w base64url, więc nie wymaga dekodowania. */
const keyOf = (req: Request) => /(?:^|;\s*)ryby=([\w-]+)/.exec(req.get("cookie") ?? "")?.[1] ?? null;

/** API „Na ryby”. Klucz urządzenia jest tylko w ciasteczku HttpOnly, kod przenosin tylko w odpowiedzi na prośbę właściciela. */
export function rybyRouter(ryby: ReturnType<typeof openRyby>, { secure, now = Date.now }: { secure: boolean; now?: () => number }): Router {
  const created = limiter(60, HOUR);
  const wrongCodes = limiter(10, HOUR);
  const actions = limiter(10, 1000);

  const cookie = { httpOnly: true, sameSite: "lax", secure, path: COOKIE_PATH } as const;
  const remember = (res: Response, key: string) => void res.cookie(COOKIE, key, { ...cookie, maxAge: COOKIE_MS });
  /** Profil z ciasteczka, z odnowionym terminem, albo null. */
  const owner = (req: Request, res: Response) => {
    const key = keyOf(req);
    if (!key) return null;
    const id = ryby.find(key, now());
    if (!id) {
      // Odłączone z innego urządzenia: ta odpowiedź to 401 (`stranger`), a następne żądanie jest już zwykłym gościem.
      res.clearCookie(COOKIE, cookie);
      return null;
    }
    remember(res, key);
    return { id, key };
  };

  /** Po `owner`, które nic nie znalazło: urządzenie miało kiedyś profil, więc nie wolno udawać, że zaczyna pierwszy raz. */
  const stranger = (req: Request) => keyOf(req) !== null;

  const router = express.Router();
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    // Colyseus wpuszcza każdą stronę razem z ciasteczkami, a SameSite nie zatrzymuje innych stron z tej samej domeny.
    res.removeHeader("Access-Control-Allow-Origin");
    res.removeHeader("Access-Control-Allow-Credentials");
    const site = req.get("sec-fetch-site");
    if (site && site !== "same-origin" && site !== "none") return void res.sendStatus(403);
    next();
  });
  router.use(express.json({ limit: "32kb" }));

  // Stan gracza; gość bez profilu dostaje null.
  router.get("/", (req, res) => {
    const me = owner(req, res);
    if (!me && stranger(req)) return void res.sendStatus(401);
    res.json(me && ryby.state(me.id));
  });

  // Jedna akcja. Profil powstaje dopiero z pierwszą wyprawą, a nick odświeża się z każdą kolejną.
  router.post("/action", (req, res) => {
    const parsed = rybyActionSchema.safeParse(req.body?.action);
    const nick = cleanNick(req.body?.nick);
    if (!parsed.success || !nick) return void res.sendStatus(400);
    const action = parsed.data;
    const at = now();
    let id = owner(req, res)?.id;
    if (!id) {
      if (action.type !== "startTrip" || stranger(req)) return void res.sendStatus(401);
      if (action.water !== "staw") return void res.status(409).json({ refusal: "water" });
      if (created.full(ipOf(req), at)) return void res.sendStatus(429);
      created.hit(ipOf(req), at);
      const profile = ryby.create(nick, at);
      remember(res, profile.key);
      id = profile.id;
    }
    if (actions.full(String(id), at)) return void res.sendStatus(429);
    actions.hit(String(id), at);
    const result = ryby.act(id, action, at);
    if (action.type === "startTrip" && !("refusal" in result)) ryby.rename(id, nick);
    res.status("refusal" in result ? 409 : 200).json({ ...result, ...ryby.state(id) });
  });

  // Zawody tygodnia. Limit akcji jest wspólny z wyprawą.
  router.get("/contest", (req, res) => {
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    res.json(ryby.contest.view(me.id, now()));
  });

  router.post("/contest/action", (req, res) => {
    const parsed = rybyContestActionSchema.safeParse(req.body?.action);
    const nick = cleanNick(req.body?.nick);
    if (!parsed.success || !nick) return void res.sendStatus(400);
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    const at = now();
    if (actions.full(String(me.id), at)) return void res.sendStatus(429);
    actions.hit(String(me.id), at);
    const result = ryby.contest.act(me.id, parsed.data, at);
    if (parsed.data.type === "start" && !("refusal" in result)) ryby.rename(me.id, nick);
    res.status("refusal" in result ? 409 : 200).json({ ...result, ...ryby.contest.view(me.id, at) });
  });

  router.get("/records", (req, res) => {
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    res.json(ryby.recordsView(me.id));
  });

  router.post("/news/seen", (req, res) => {
    const last: unknown = req.body?.last;
    if (!Number.isSafeInteger(last)) return void res.sendStatus(400);
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    ryby.readNews(me.id, last as number);
    res.sendStatus(204);
  });

  // Ekran główny pyta przy każdym wejściu, więc nic tu się nie odnawia, a odłączone urządzenie wygląda jak gość: o odłączeniu mówi dopiero gra.
  router.get("/tile", (req, res) => {
    const key = keyOf(req);
    const id = key && ryby.peek(key);
    res.json(id ? ryby.tile(id, now()) : null);
  });

  router.get("/code", (req, res) => {
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    res.json({ code: ryby.code(me.id) });
  });

  router.post("/code", (req, res) => {
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    res.json({ code: ryby.renewCode(me.id) });
  });

  // Dopisuje to urządzenie do profilu z kodem. Poprzedni profil urządzenia zostaje pod własnym kodem.
  router.post("/link", (req, res) => {
    const code: unknown = req.body?.code;
    if (typeof code !== "string" || code.length > MAX_CODE_INPUT) return void res.sendStatus(400);
    const [ip, at] = [ipOf(req), now()];
    if (wrongCodes.full(ip, at)) return void res.sendStatus(429);
    const linked = ryby.link(code, at);
    if (!linked) {
      wrongCodes.hit(ip, at);
      return void res.sendStatus(404);
    }
    const old = keyOf(req);
    if (old) ryby.forget(old);
    remember(res, linked.key);
    res.json(ryby.state(linked.id));
  });

  router.post("/unlink", (req, res) => {
    const key = keyOf(req);
    if (key) ryby.forget(key);
    res.clearCookie(COOKIE, cookie).sendStatus(204);
  });

  router.post("/unlink-others", (req, res) => {
    const me = owner(req, res);
    if (!me) return void res.sendStatus(401);
    res.json({ code: ryby.forgetOthers(me.id, me.key) });
  });

  // Zepsuta treść to błąd klienta; reszta trafia do logu, a gracz nie widzi szczegółów. Treści żądania nie logujemy, bo bywa w niej kod.
  router.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = error.status && error.status < 500 ? error.status : 500;
    if (status === 500) console.error("Na ryby:", error);
    res.sendStatus(status);
  });
  return router;
}
