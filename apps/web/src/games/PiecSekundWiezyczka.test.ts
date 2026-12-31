// Wieżyczka 5 sekund: kulki startują z góry, żadna nie ucieka z rurki, a ostatnia ląduje równo z końcem czasu.
import { expect, test } from "vitest";
import { ballAt } from "./PiecSekundWiezyczka.tsx";

const all = (ms: number) => Array.from({ length: 9 }, (_, i) => ballAt(i, ms));

test("na starcie stos u góry, na końcu ten sam na dole", () => {
  expect(all(5000).every((b) => b.y < 40)).toBe(true);
  expect(all(0).every((b) => b.y > 260)).toBe(true);
});

test("ostatnia kulka jest w drodze do samego końca, a pierwsza ląduje wcześniej", () => {
  expect(ballAt(8, 100)).not.toEqual(ballAt(8, 0));
  expect(ballAt(0, 1500)).toEqual(ballAt(0, 0));
});

test("kulki toczą się w dół i zostają w rurce", () => {
  for (let i = 0; i < 9; i++) {
    let y = 0;
    for (let ms = 5000; ms >= 0; ms -= 16) {
      const b = ballAt(i, ms);
      expect(b.x).toBeGreaterThan(17);
      expect(b.x).toBeLessThan(55);
      if (ms < 4900 && ms > 1900 - i * 225) expect(b.y).toBeGreaterThanOrEqual(y - 12);
      y = b.y;
    }
  }
});
