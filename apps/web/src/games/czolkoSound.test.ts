import { afterEach, expect, test, vi } from "vitest";
import { setSound, soundOn } from "./czolkoSound.ts";

afterEach(() => vi.unstubAllGlobals());

test("zablokowane localStorage: dźwięk jest włączony, a przełącznik działa do końca wizyty", () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(soundOn()).toBe(true);
  setSound(false);
  expect(soundOn()).toBe(false);
});
