import type { RybyAction, RybyContestAction, RybyContestView, RybyPlayerState } from "@kwadrans/games";
import { beforeEach, expect, test, vi } from "vitest";
import { createRybyNet, isUnlinked } from "./rybyNet.ts";

const STATE: RybyPlayerState = { nick: "Ala", save: { coins: 5, gear: { rod: 1, float: 1, boat: 1, sonar: 1 }, trip: null }, album: [] };
const FINISH: RybyAction = { type: "finish", haul: 3, ticks: [0, 40] };
type Reply = "offline" | [status: number, body?: unknown];

let waits: number[];
/** Serwer odpowiadający po kolei; ostatnia odpowiedź się powtarza. */
function net(...replies: Reply[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const request = async (url: string, init?: RequestInit) => {
    const reply = replies[Math.min(calls.length, replies.length - 1)];
    calls.push({ url, init });
    if (reply === "offline") throw new TypeError("Failed to fetch");
    return new Response(reply[0] === 204 ? null : JSON.stringify(reply[1] ?? null), { status: reply[0] });
  };
  const wait = async (ms: number) => void waits.push(ms);
  return { ...createRybyNet(request, wait), calls };
}
beforeEach(() => void (waits = []));

test("wynik holu ponawia bez zmian, aż serwer odpowie", async () => {
  const slow = vi.fn();
  const { send, calls } = net("offline", "offline", [502], [429], [200, { events: [], ...STATE }]);
  expect(await send(FINISH, "Ala", slow)).toEqual({ events: [], refusal: null, state: STATE });
  expect(new Set(calls.map((c) => c.init?.body))).toEqual(new Set([JSON.stringify({ nick: "Ala", action: FINISH })]));
  expect(calls).toHaveLength(5);
  // Coraz dłużej, ale najwyżej co 3 s; o kłopotach ekran dowiaduje się raz.
  expect(waits).toEqual([500, 1000, 2000, 3000]);
  expect(slow).toHaveBeenCalledTimes(1);
});

test("odmowa oddaje powód i bieżący stan, bez ponawiania", async () => {
  const { send, calls } = net([409, { refusal: "phase", ...STATE }]);
  expect(await send(FINISH, "Ala")).toEqual({ events: [], refusal: "phase", state: STATE });
  expect(calls).toHaveLength(1);
});

test("wynik wyprzedzający zegar serwera jest ponawiany", async () => {
  const { send, calls } = net([409, { refusal: "early", ...STATE }], [200, { events: [], ...STATE }]);
  expect((await send(FINISH, "Ala")).refusal).toBeNull();
  expect(calls).toHaveLength(2);
});

test("błąd, którego ponowienie nie naprawi, rzuca od razu", async () => {
  for (const status of [400, 401, 403]) {
    const { send, calls } = net([status]);
    await expect(send(FINISH, "Ala")).rejects.toThrow(String(status));
    expect(calls).toHaveLength(1);
  }
});

test("stan gościa to null, a wczytanie też czeka na połączenie", async () => {
  expect(await net("offline", [200, null]).load()).toBeNull();
  expect(await net([200, STATE]).load()).toEqual(STATE);
});

test("kod: dołączenie oddaje stan, zły kod i limit prób mówią wprost, bez ponawiania", async () => {
  expect(await net("offline", [200, STATE]).link("ABC234")).toEqual(STATE);
  for (const [status, reason] of [[404, "wrong"], [429, "limit"]] as const) {
    const { link, calls } = net([status]);
    expect(await link("ABC234")).toBe(reason);
    expect(calls).toHaveLength(1);
    // Kod działa jak hasło, więc nie może trafić do adresu.
    expect(calls[0].url).not.toContain("ABC234");
  }
});

test("kod: pokazanie, zmiana i odłączenia; pusta odpowiedź też jest odpowiedzią", async () => {
  expect(await net([200, { code: "ABC234" }]).code()).toBe("ABC234");
  expect(await net("offline", [200, { code: "XYZ789" }]).renewCode()).toBe("XYZ789");
  expect(await net([200, { code: "XYZ789" }]).unlinkOthers()).toBe("XYZ789");
  const { unlink, calls } = net([204]);
  await unlink();
  expect(calls).toHaveLength(1);
});

test("odłączone urządzenie poznaje się po 401", async () => {
  const error = await net([401]).send(FINISH, "Ala").catch((e: unknown) => e);
  expect(isUnlinked(error)).toBe(true);
  expect(isUnlinked(await net([403]).send(FINISH, "Ala").catch((e: unknown) => e))).toBe(false);
});

const VIEW: RybyContestView = { week: 7, end: 1, water: "staw", locked: false, attempts: [], open: null, table: [], podium: [] };

test("połów tygodnia ponawia wynik tak samo i oddaje widok razem z odmową", async () => {
  const action: RybyContestAction = { type: "finish", haul: 3, ticks: [], week: 7, attempt: 1 };
  const first = net("offline", [409, { refusal: "early", ...VIEW }], [200, { events: [], ...VIEW }]);
  expect(await first.sendContest(action, "Ala")).toEqual({ events: [], refusal: null, view: VIEW });
  expect(new Set(first.calls.map((c) => c.init?.body))).toEqual(new Set([JSON.stringify({ nick: "Ala", action })]));
  expect(first.calls.every((c) => c.url === "/api/ryby/contest/action")).toBe(true);
  expect(await net([409, { refusal: "week", ...VIEW }]).sendContest(action, "Ala")).toEqual({ events: [], refusal: "week", view: VIEW });
  expect(await net("offline", [200, VIEW]).contest()).toEqual(VIEW);
});

test("pobity rekord przychodzi obok stanu, a nie w nim", async () => {
  const record = { nick: "Kuba", mm: 1180 };
  expect(await net([200, { events: [], record, ...STATE }]).send(FINISH, "Ala")).toEqual({ events: [], refusal: null, record, state: STATE });
});

test("rekordy i przeczytane wiadomości", async () => {
  const view = { records: [], news: [] };
  expect(await net("offline", [200, view]).records()).toEqual(view);
  const { readNews, calls } = net([204]);
  await readNews(7);
  expect([calls[0].url, calls[0].init?.body]).toEqual(["/api/ryby/news/seen", JSON.stringify({ last: 7 })]);
});
