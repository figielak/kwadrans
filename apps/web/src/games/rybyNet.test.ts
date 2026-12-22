import type { RybyAction, RybyPlayerState } from "@kwadrans/games";
import { beforeEach, expect, test, vi } from "vitest";
import { createRybyNet } from "./rybyNet.ts";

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
    return new Response(JSON.stringify(reply[1] ?? null), { status: reply[0] });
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
