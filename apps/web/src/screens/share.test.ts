import { expect, test, vi } from "vitest";
import { copyText, shareOut } from "./share.tsx";

// 31-06, L-06: anulowanie to nie błąd, a błąd nie jest ciszą.
const data = { title: "Kwadrans", text: "Dołącz", url: "https://x/?kod=ABCD" };
const fail = (name: string) => vi.fn().mockRejectedValue(Object.assign(new Error(name), { name }));

test("arkusz systemowy", async () => {
  expect(await shareOut(data, data.url, { share: vi.fn().mockResolvedValue(undefined) })).toBe("shared");
});

test("zamknięty arkusz to anulowanie, bez kopiowania", async () => {
  const writeText = vi.fn();
  expect(await shareOut(data, data.url, { share: fail("AbortError"), clipboard: { writeText } })).toBe("cancelled");
  expect(writeText).not.toHaveBeenCalled();
});

test("błąd arkusza przechodzi na schowek", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  expect(await shareOut(data, data.url, { share: fail("NotAllowedError"), clipboard: { writeText } })).toBe("copied");
  expect(writeText).toHaveBeenCalledWith(data.url);
});

test("odmowa i brak schowka to błąd", async () => {
  expect(await copyText("x", { clipboard: { writeText: fail("NotAllowedError") } })).toBe("failed");
  expect(await copyText("x", {})).toBe("failed");
});
