import { LOOK_PARTS } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LookEditor } from "./LookSheet.tsx";

it("edytor pokazuje wszystkie fryzury z nazwami, a zaznaczona jest własna (45-05)", () => {
  const html = renderToStaticMarkup(<LookEditor look="300000000" color="#3b9eff" onChange={() => {}} onDone={() => {}} />);
  for (const name of LOOK_PARTS[0].options) expect(html).toContain(`aria-label="${name}"`);
  expect(html.match(/<button[^>]*aria-checked="true"[^>]*aria-label="([^"]+)"/)?.[1]).toBe("Kok");
  for (const part of LOOK_PARTS) expect(html).toContain(`>${part.name}<`);
  expect(html).toContain(">Kok</span>");
});
