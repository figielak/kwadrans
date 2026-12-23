import { koloJudge, type KoloPoint } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { diagnose } from "./koloShow.ts";

// Jedno zdanie po próbie nazywa ten błąd, który kosztował najwięcej; kąt 0 to prawa strona, y rośnie w dół.
const R = 0.34;
function draw({ turn = 1, radius = (_a: number, _t: number): number => 1, sx = 1, sy = 1, from = -Math.PI / 2 } = {}): KoloPoint[] {
  return Array.from({ length: 160 }, (_, i) => {
    const t = i / 160;
    const a = from + t * turn * 2 * Math.PI;
    const r = R * radius(a, t);
    return [0.5 + r * sx * Math.cos(a), 0.5 + r * sy * Math.sin(a)];
  });
}
const say = (points: KoloPoint[]) => {
  const { points: cut, circle } = koloJudge(points);
  return diagnose(cut, circle!);
};

describe("co poszło nie tak", () => {
  test("równe koło: nie ma czego poprawiać ani zaznaczać", () => {
    expect(say(draw())).toEqual({ text: "Prawie jak od cyrkla", at: null });
  });

  test("owal: z której strony spłaszczony", () => {
    expect(say(draw({ sy: 0.88 })).text).toBe("Spłaszczone z góry i z dołu");
    expect(say(draw({ sx: 0.88 })).text).toBe("Ściśnięte z boków");
    expect(say(draw({ radius: (a) => 1 + 0.07 * Math.cos(2 * (a - Math.PI / 4)) })).text).toBe("Rozciągnięte po skosie");
  });

  test("przerwa między początkiem a końcem", () => {
    expect(say(draw({ turn: 0.91 })).text).toBe("Zabrakło domknięcia");
  });

  test("koniec minął się z początkiem: na zewnątrz albo do środka", () => {
    expect(say(draw({ radius: (_, t) => 1 + 0.14 * t })).text).toBe("Koniec uciekł na zewnątrz");
    expect(say(draw({ radius: (_, t) => 1 - 0.14 * t })).text).toBe("Koniec uciekł do środka");
  });

  test("falująca linia", () => {
    expect(say(draw({ radius: (a) => 1 + 0.03 * Math.sin(7 * a) })).text).toBe("Linia faluje, spróbuj szybciej");
  });

  test("wgniecenie w jednym miejscu: zaznaczone tam, gdzie jest", () => {
    // Wgniecenie po prawej stronie (kąt 0).
    const { text, at } = say(draw({ radius: (a) => 1 - 0.16 * Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / 0.3) ** 2)) }));
    expect(text).toBe("Najdalej od koła w zaznaczonym miejscu");
    expect(at![0]).toBeGreaterThan(0.75);
    expect(Math.abs(at![1] - 0.5)).toBeLessThan(0.08);
  });

  test("kierunek rysowania nie zmienia zdania", () => {
    expect(say(draw({ sy: 0.88 }).reverse()).text).toBe("Spłaszczone z góry i z dołu");
  });
});
