import { LOOK_PARTS, withPart } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Bust, type BustProps } from "./Bust.tsx";

const PLAIN = "0".repeat(LOOK_PARTS.length);
const draw = (look: string, over: Partial<BustProps> = {}) => renderToStaticMarkup(<Bust look={look} color="#3b9eff" {...over} />);

describe("rysunek postaci (45-04)", () => {
  it.each(LOOK_PARTS.map((p) => [p.name, p] as const))("%s: każdy wariant wygląda inaczej", (_, { id, options }) => {
    const drawn = options.map((_, i) => draw(withPart(PLAIN, id, i)));
    expect(new Set(drawn).size).toBe(options.length);
    for (const svg of drawn) expect(svg).not.toMatch(/undefined|NaN/);
  });
  it("mowa zmienia usta przy każdym wyborze", () => {
    for (let i = 0; i < 5; i++) expect(draw(withPart(PLAIN, "mouth", i), { talk: true })).toBe(draw(PLAIN, { talk: true }));
  });
  it("`bare` zdejmuje własne nakrycie i okulary, resztę zostawia", () => {
    const dressed = withPart(withPart(withPart(PLAIN, "hat", 3), "glasses", 3), "beard", 2);
    expect(draw(dressed, { bare: true })).toBe(draw(withPart(PLAIN, "beard", 2)));
  });
});
