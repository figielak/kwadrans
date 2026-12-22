import { once } from "node:events";
import type { AddressInfo, Server } from "node:net";
import type { RybyAction } from "@kwadrans/games";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { rybyRouter } from "./rybyApi.ts";
import { openStats } from "./stats.ts";

// 27-07: „Na ryby” przez prawdziwe HTTP. Klucz jest tylko w ciasteczku HttpOnly, profil powstaje z pierwszą wyprawą,
// a limity liczą się na IP z `cf-connecting-ip` i na profil.
const HOUR = 3_600_000;
const START: RybyAction = { type: "startTrip", water: "staw" };

let server: Server;
let base: string;
let now: number;
let stats: ReturnType<typeof openStats>;

async function listen(secure = false) {
  const app = express();
  // Colyseus wpuszcza każdą stronę razem z ciasteczkami, zanim żądanie dojdzie do naszych tras.
  app.use((req, res, next) => {
    res.set({ "Access-Control-Allow-Origin": req.get("origin") ?? "*", "Access-Control-Allow-Credentials": "true" });
    next();
  });
  app.use("/api/ryby", rybyRouter(stats.ryby, { secure, now: () => now }));
  server = app.listen(0);
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ryby`;
}
beforeEach(async () => {
  now = new Date(2026, 11, 22, 20, 0).getTime();
  stats = openStats(":memory:");
  await listen();
});
afterEach(() => void server.close());

/** Przeglądarka z własnym ciasteczkiem i adresem IP. */
function device(ip = "10.0.0.1") {
  let cookie = "";
  const send = async (method: string, path = "", body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { "cf-connecting-ip": ip, ...(cookie && { cookie }), ...(body !== undefined && { "content-type": "application/json" }) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text, set, headers: res.headers };
  };
  return {
    get: (path = "") => send("GET", path),
    post: (path: string, body?: unknown) => send("POST", path, body),
    act: (action: unknown, nick = "Ala") => send("POST", "/action", { nick, action }),
    cookie: () => cookie,
    setCookie: (value: string) => (cookie = value),
  };
}

describe("gość i profil", () => {
  it("sama wizyta nie zakłada profilu ani ciasteczka", async () => {
    const res = await device().get();
    expect([res.status, res.json, res.set]).toEqual([200, null, null]);
  });

  it("pierwsza wyprawa zakłada profil, a następne wejście go pokazuje", async () => {
    const ala = device();
    const res = await ala.act(START);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ events: [], nick: "Ala", album: [], save: { coins: 0, trip: { water: "staw" } } });
    expect((await ala.get()).json.save).toEqual(res.json.save);
    expect((await device().get()).json).toBeNull();
  });

  it("bez profilu nic poza wyprawą na staw nie działa i niczego nie zakłada", async () => {
    const ala = device();
    expect((await ala.act({ type: "buy", item: "rod", level: 2 })).status).toBe(401);
    expect(await ala.act({ type: "startTrip", water: "glebina" })).toMatchObject({ status: 409, json: { refusal: "water" } });
    expect((await ala.act(START, "   ")).status).toBe(400);
    for (const path of ["/code", "/unlink-others"]) expect((await ala.post(path)).status, path).toBe(401);
    expect((await ala.get("/code")).status).toBe(401);
    expect(ala.cookie()).toBe("");
  });

  it("nowy nick trafia do profilu z następną wyprawą", async () => {
    const ala = device();
    await ala.act(START);
    await ala.act({ type: "leaveTrip" }, "Alicja");
    expect((await ala.get()).json.nick).toBe("Ala");
    await ala.act(START, "Alicja");
    expect((await ala.get()).json.nick).toBe("Alicja");
  });
});

describe("ciasteczko i nagłówki", () => {
  it("klucz jest HttpOnly, SameSite=Lax, na 400 dni i odnawia się przy użyciu", async () => {
    const ala = device();
    for (const res of [await ala.act(START), await ala.get()]) {
      expect(res.set).toMatch(/HttpOnly/);
      expect(res.set).toMatch(/SameSite=Lax/);
      expect(res.set).toMatch(/Max-Age=34560000/);
      expect(res.set).toMatch(/Path=\/api\/ryby/);
      expect(res.set).not.toMatch(/Secure/);
    }
  });

  it("w produkcji ciasteczko jest Secure", async () => {
    server.close();
    await listen(true);
    expect((await device().act(START)).set).toMatch(/Secure/);
  });

  it("odpowiedzi nie trafiają do pamięci podręcznej ani innych stron, a klucz i kod nie wyciekają", async () => {
    const ala = device();
    const res = await ala.act(START);
    const { code } = (await ala.get("/code")).json;
    const key = ala.cookie().split("=")[1];
    for (const r of [res, await ala.get(), await ala.act({ type: "pick", size: "small" })]) {
      expect(r.headers.get("cache-control")).toBe("no-store");
      expect(r.headers.get("access-control-allow-origin")).toBeNull();
      expect(r.text).not.toContain(key);
      expect(r.text).not.toContain(code);
    }
  });

  it("inna strona, także z tej samej domeny, nie odczyta kodu ani nie wykona akcji", async () => {
    const ala = device();
    await ala.act(START);
    for (const site of ["cross-site", "same-site"]) {
      const headers = { cookie: ala.cookie(), "content-type": "application/json", origin: "https://inna.example", "sec-fetch-site": site };
      const code = await fetch(`${base}/code`, { headers });
      const act = await fetch(`${base}/action`, { method: "POST", headers, body: JSON.stringify({ nick: "Ala", action: { type: "leaveTrip" } }) });
      for (const res of [code, act]) expect([res.status, res.headers.get("access-control-allow-origin"), res.headers.get("access-control-allow-credentials")]).toEqual([403, null, null]);
    }
    expect((await ala.get()).json.save.trip).not.toBeNull();
    const own = await fetch(`${base}/code`, { headers: { cookie: ala.cookie(), "sec-fetch-site": "same-origin" } });
    expect(own.status).toBe(200);
  });

  it("nieznany albo zepsuty klucz to gość", async () => {
    const ala = device();
    for (const cookie of ["ryby=nieznany", "ryby=", "ryby=%E0%A4%A", "inne=1"]) {
      ala.setCookie(cookie);
      expect(await ala.get(), cookie).toMatchObject({ status: 200, json: null });
    }
  });
});

describe("akcje", () => {
  it("powtórzony wynik daje tę samą odpowiedź", async () => {
    const ala = device();
    await ala.act(START);
    const { hooked } = (await ala.act({ type: "pick", size: "small" })).json.save.trip;
    const finish = { type: "finish", haul: hooked.id, ticks: [] };
    const first = await ala.act(finish);
    expect(first.json.events).toEqual([{ type: "lost", reason: "slack" }]);
    expect((await ala.act(finish)).json).toEqual(first.json);
  });

  it("odmowa zasad to 409 z powodem i bieżącym stanem, zepsuta treść to 400", async () => {
    const ala = device();
    await ala.act(START);
    expect(await ala.act({ type: "buy", item: "rod", level: 2 })).toMatchObject({ status: 409, json: { refusal: "phase", save: { coins: 0 } } });
    for (const body of ["{zepsuty", {}, { nick: "Ala" }, { nick: "Ala", action: { type: "cheat" } }]) {
      const res = await ala.post("/action", body);
      expect(res.status).toBe(400);
      expect(res.text).not.toMatch(/node_modules|at /);
    }
    expect((await ala.post("/action", { nick: "Ala", action: START, junk: "x".repeat(40_000) })).status).toBe(413);
  });

  it("zepsuty zapis to 500, a nie nowy profil", async () => {
    const ala = device();
    await ala.act(START);
    const cookie = ala.cookie();
    const { ryby } = stats;
    server.close();
    stats = { ...stats, ryby: { ...ryby, state: () => { throw new Error("Zepsuty zapis"); }, act: () => { throw new Error("Zepsuty zapis"); } } };
    await listen();
    for (const res of [await ala.get(), await ala.act(START)]) expect([res.status, res.text.includes("Zepsuty")]).toEqual([500, false]);
    expect(ala.cookie()).toBe(cookie);
  });

  it("najwyżej 10 akcji na sekundę na profil", async () => {
    const [ala, ola] = [device(), device()];
    await ala.act(START);
    await ola.act(START, "Ola");
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await ala.act({ type: "leaveTrip" })).status);
    // Założenie profilu też było akcją.
    expect(statuses.filter((s) => s === 429)).toHaveLength(2);
    expect((await ola.act({ type: "leaveTrip" })).status).toBe(200);
    now += 1001;
    expect((await ala.act(START)).status).toBe(200);
  });

  it("60 nowych profili na godzinę z jednego adresu, a obecni grają dalej", async () => {
    const first = device("10.1.1.1");
    await first.act(START);
    for (let i = 1; i < 60; i++) expect((await device("10.1.1.1").act(START)).status).toBe(200);
    expect((await device("10.1.1.1").act(START)).status).toBe(429);
    now += 2000;
    expect((await first.act({ type: "leaveTrip" })).status).toBe(200);
    expect((await device("10.1.1.2").act(START)).status).toBe(200);
    now += HOUR;
    expect((await device("10.1.1.1").act(START)).status).toBe(200);
  });
});

describe("kod przenosin", () => {
  it("drugie urządzenie z kodem ma ten sam profil", async () => {
    const [phone, laptop] = [device(), device("10.0.0.2")];
    await phone.act(START);
    const { code } = (await phone.get("/code")).json;
    const linked = await laptop.post("/link", { code: code.toLowerCase() });
    expect(linked.status).toBe(200);
    expect(linked.json).toEqual((await phone.get()).json);
    await laptop.act({ type: "leaveTrip" });
    expect((await phone.get()).json.save.trip).toBeNull();
    expect((await laptop.get("/code")).json).toEqual({ code });
  });

  it("nowy kod unieważnia stary", async () => {
    const phone = device();
    await phone.act(START);
    const old = (await phone.get("/code")).json.code;
    const fresh = (await phone.post("/code")).json.code;
    expect(fresh).not.toBe(old);
    expect((await device().post("/link", { code: old })).status).toBe(404);
    expect((await device().post("/link", { code: fresh })).status).toBe(200);
  });

  it("po 10 błędnych kodach adres czeka godzinę, nawet z dobrym kodem", async () => {
    const phone = device();
    await phone.act(START);
    const { code } = (await phone.get("/code")).json;
    const guess = device("10.2.2.2");
    for (let i = 0; i < 10; i++) expect((await guess.post("/link", { code: "000000" })).status).toBe(404);
    expect((await guess.post("/link", { code })).status).toBe(429);
    expect((await device("10.2.2.3").post("/link", { code })).status).toBe(200);
    now += HOUR + 1;
    expect((await guess.post("/link", { code })).status).toBe(200);
    for (const body of [{}, { code: 5 }, { code: "A".repeat(500) }]) expect((await phone.post("/link", body)).status).toBe(400);
  });

  it("zmiana profilu na urządzeniu zostawia stary pod jego kodem", async () => {
    const [ala, ola] = [device(), device()];
    await ala.act(START);
    await ola.act(START, "Ola");
    const [alaCode, olaCode] = [(await ala.get("/code")).json.code, (await ola.get("/code")).json.code];
    await ala.post("/link", { code: olaCode });
    expect((await ala.get()).json.nick).toBe("Ola");
    await ala.post("/link", { code: alaCode });
    expect((await ala.get()).json.nick).toBe("Ala");
  });

  it("odłączone urządzenie jest znów gościem, a profil zostaje pod kodem", async () => {
    const [phone, school] = [device(), device()];
    await phone.act(START);
    const { code } = (await phone.get("/code")).json;
    await school.post("/link", { code });
    const stolen = school.cookie();
    const res = await school.post("/unlink");
    expect(res.status).toBe(204);
    expect(res.set).toMatch(/Expires=Thu, 01 Jan 1970/);
    // Stare ciasteczko nie działa, nawet gdyby ktoś je skopiował.
    school.setCookie(stolen);
    expect((await school.get()).json).toBeNull();
    expect((await phone.get()).json.nick).toBe("Ala");
  });

  it("wylogowanie pozostałych zostawia to urządzenie i daje nowy kod", async () => {
    const [phone, school] = [device(), device()];
    await phone.act(START);
    const old = (await phone.get("/code")).json.code;
    await school.post("/link", { code: old });
    const { code } = (await phone.post("/unlink-others")).json;
    expect(code).not.toBe(old);
    expect((await school.get()).json).toBeNull();
    expect((await phone.get()).json.nick).toBe("Ala");
    expect((await school.post("/link", { code: old })).status).toBe(404);
  });

  it("odłączone urządzenie dowiaduje się o tym raz, zamiast po cichu dostać pusty profil", async () => {
    for (const first of ["get", "act"] as const) {
      const [phone, school] = [device(), device()];
      await phone.act(START);
      await school.post("/link", (await phone.get("/code")).json);
      await phone.post("/unlink-others");
      const res = first === "get" ? await school.get() : await school.act(START);
      expect(res.status, first).toBe(401);
      expect(res.set, first).toMatch(/Expires=Thu, 01 Jan 1970/);
      // Potem jest zwykłym gościem i może zacząć od nowa.
      expect(await school.get(), first).toMatchObject({ status: 200, json: null });
      expect((await school.act(START, "Szkoła")).json.nick, first).toBe("Szkoła");
    }
  });
});
