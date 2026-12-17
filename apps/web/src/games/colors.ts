import { type Hsb, kolorHsbToRgb } from "@kwadrans/games";

// Kolory, które są treścią gry, a nie wyglądem: gracz ma je rozpoznać albo odtworzyć, więc nie biorą się z tokenów.
// Jedyny plik gier ze stałymi kolorami (style-guard.test.ts, CONTENT_COLORS).

/** Czerwony, niebieski, żółty, zielony: pola Simona i atrament w Kolorze liter, w kolejności `STROOP_COLORS`. */
export const SIGNAL_HUES = ["#ff2445", "#3b82f6", "#facc15", "#22c55e"] as const;

/** Odcień: kolor z suwaków barwa/nasycenie/jasność jako CSS. */
export const hsbCss = (c: Hsb) => `rgb(${kolorHsbToRgb(c).join(" ")})`;

/** Odcień, podgląd na instrukcji: wzór i bliski mu odtworzony kolor. */
export const KOLOR_PREVIEW = { target: "#2f8fd8", guess: "#3f7fe6" } as const;

/** Kalambury: żółty, zielony, niebieski i brązowy pędzel (między białym a gumką, które biorą się z tokenów). */
export const KALAMBURY_INKS = ["#facc15", "#4ade80", "#60a5fa", "#b4763a"] as const;

/**
 * Kampus Tour, paski grup: nasycone, sąsiednie grupy w wyraźnie różnych barwach, bez czerwieni.
 * Mogą się powtarzać z kolorami graczy, bo właściciela pokazuje dolny pasek pola, nie górny. Każdy ma co najmniej 3:1 na polu `raised`.
 */
export const KAMPUS_GROUPS = ["#ff8a3d", "#38bdf8", "#d946ef", "#a3e635", "#6366f1", "#facc15", "#14b8a6", "#d4d4d8"] as const;

/** Kampus Tour, ikony rogów (Początek, Kolokwium, Juwenalia, Bilet MPK): co najmniej 3:1 na tle rogu (`line`). */
export const KAMPUS_CORNERS = { start: "#ffb224", kolokwium: "#ff6369", juwenalia: "#e879f9", mpk: "#3dd68c" } as const;
