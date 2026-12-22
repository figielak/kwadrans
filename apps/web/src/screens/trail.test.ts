import { expect, test } from "vitest";
import { enter, type Spot } from "./trail.ts";

// 31-06, L-01: nowy ekran od góry, „Wróć” w to samo miejsce.
const spot = (name: string, y = 0): Spot => ({ name, y, focus: "" });

test("nowy ekran zaczyna się od góry", () => {
  const { trail, back } = enter([spot("home", 300)], "records");
  expect(back).toBeNull();
  expect(trail).toEqual([spot("home", 300), spot("records")]);
});

test("powrót oddaje miejsce i zapomina ekrany za nim", () => {
  const { trail, back } = enter([spot("home", 300), spot("profile", 900), spot("changelog", 50)], "profile");
  expect(back).toEqual(spot("profile", 900));
  expect(trail.map((s) => s.name)).toEqual(["home", "profile"]);
});

test("ponowne wejście po powrocie znowu od góry", () => {
  const home = enter([spot("home", 300), spot("records", 2000)], "home").trail;
  expect(enter(home, "records").back).toBeNull();
});

test("wejście nie zmienia poprzedniej ścieżki", () => {
  const before = [spot("home", 10)];
  enter(before, "records");
  expect(before).toEqual([spot("home", 10)]);
});
