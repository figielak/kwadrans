import { REFLEKS_PENALTY_MS as PENALTY, REFLEKS_ROUNDS } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { barHeight, fastest, LATE_GRACE_MS, penaltyNote, summary, tapVerdict, worstRound } from "./refleksShow.ts";

describe("dotknięcie", () => {
  test("po bodźcu: trafienie od 100 ms, szybciej to falstart", () => {
    expect(tapVerdict({ phase: "go", took: 100, sinceLate: null })).toBe("hit");
    expect(tapVerdict({ phase: "go", took: 99, sinceLate: null })).toBe("early");
    expect(tapVerdict({ phase: "go", took: -5, sinceLate: null })).toBe("early");
  });

  test("przed bodźcem falstart, w trakcie przerwy po nim nic", () => {
    expect(tapVerdict({ phase: "wait", took: 5000, sinceLate: null })).toBe("early");
    expect(tapVerdict({ phase: "early", took: 0, sinceLate: null })).toBe("ignore");
  });

  test("spóźnienie to jedna kara: dotknięcia przez 300 ms po „Za wolno!” są ignorowane, potem to falstart", () => {
    expect(LATE_GRACE_MS).toBe(300);
    expect(tapVerdict({ phase: "wait", took: 1050, sinceLate: 0 })).toBe("ignore");
    expect(tapVerdict({ phase: "wait", took: 1299, sinceLate: 299 })).toBe("ignore");
    expect(tapVerdict({ phase: "wait", took: 1300, sinceLate: 300 })).toBe("early");
  });
});

describe("koszt kary", () => {
  test("pierwsza kara odpada, druga mówi, ile dokłada do wyniku", () => {
    expect(penaltyNote([250, 250, PENALTY])).toBe("Pierwsza kara nic nie kosztuje");
    // (1000 - 250) / 11 liczonych rund.
    expect(penaltyNote([250, PENALTY, 250, PENALTY])).toBe("+68 ms do średniej");
  });

  test("bez żadnego trafienia nie ma z czym porównać", () => {
    expect(penaltyNote([PENALTY, PENALTY])).toBe("Liczy się jak 1000 ms");
  });
});

describe("ślad rund", () => {
  test("szybciej znaczy wyżej, w granicach 15-100%", () => {
    expect(barHeight(200)).toBeGreaterThan(barHeight(300));
    expect(barHeight(100)).toBe(100);
    expect(barHeight(999)).toBe(15);
  });

  test("odpada jedna najgorsza runda, pierwsza z równych", () => {
    expect(worstRound([200, 400, 300])).toBe(1);
    expect(worstRound([200, PENALTY, PENALTY])).toBe(1);
    expect(worstRound([])).toBe(-1);
  });

  test("„Najszybciej!” dopiero od trzeciego trafienia i tylko za lepszy czas", () => {
    expect(fastest([300, 200])).toBe(false);
    expect(fastest([300, 250, 200])).toBe(true);
    expect(fastest([300, 200, 200])).toBe(false);
    expect(fastest([300, PENALTY, 200])).toBe(false);
    expect(fastest([300, 250, PENALTY])).toBe(false);
  });
});

test("zdanie pod wynikiem: co odpadło albo ile kosztowały kary", () => {
  const clean = (n: number) => Array(n).fill(250);
  expect(summary([...clean(REFLEKS_ROUNDS - 1), 420])).toBe("Odpadła najwolniejsza runda: 420 ms");
  expect(summary([...clean(REFLEKS_ROUNDS - 1), PENALTY])).toBe("Jedyna kara odpadła jako najgorsza runda");
  expect(summary([...clean(REFLEKS_ROUNDS - 2), PENALTY, PENALTY])).toBe("Bez kar: 250 ms");
  expect(summary(Array(REFLEKS_ROUNDS).fill(PENALTY))).toBeNull();
  expect(summary([])).toBeNull();
});
