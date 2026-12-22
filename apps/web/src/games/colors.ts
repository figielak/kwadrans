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

/** Owocowy słoik: od wiśni do arbuza. `body` ma co najmniej 3:1 na tle słoika; `dark` i `mark` to szczegóły owocu, `leaf` listek. */
export const SLOIK_FRUITS = [
  { body: "#e8304a", dark: "#8f1024", mark: "#ff8fa0", leaf: "#6cc24a" },
  { body: "#ff5a6e", dark: "#c22a45", mark: "#ffe08a", leaf: "#4fb045" },
  { body: "#9b6bff", dark: "#5a34b8", mark: "#d3bcff", leaf: "#6cc24a" },
  { body: "#ffb52b", dark: "#f08a00", mark: "#fff0c9", leaf: "#ffd77a" },
  { body: "#8fd14a", dark: "#4f9427", mark: "#d6f2a4", leaf: "#2f8a3e" },
  { body: "#e6dc4f", dark: "#a99a22", mark: "#8c7a1c", leaf: "#4fa03c" },
  { body: "#ffae8a", dark: "#ee6f63", mark: "#ffd9bf", leaf: "#5cb04c" },
  { body: "#f0b429", dark: "#a86a10", mark: "#ffe08a", leaf: "#3fa34d" },
  { body: "#cfe08a", dark: "#8fa64a", mark: "#f3f7cf", leaf: "#6f8f3a" },
  { body: "#4fbf5b", dark: "#1c6e35", mark: "#a5e68c", leaf: "#1c6e35" },
] as const;
export const SLOIK_STEM = "#8a5a33";
/** Światło i cień owoców oraz szkło słoika: biel i czerń z przezroczystością ustawianą przy rysowaniu. */
export const SLOIK_LIGHT = "#ffffff";
export const SLOIK_SHADE = "#1a0c06";
export const SLOIK_GLASS = "#cfe6ee";
/** Cień na brzegu owocu, od środka do krawędzi. */
export const SLOIK_RIM_SHADE = ["#1a0c0600", "#1a0c0614", "#1a0c0673"] as const;
export const SLOIK_GLOW = ["#fff3dcb3", "#fff3dc00"] as const;

/** Klocki: jeden kolor drewna dla wszystkich kształtów, żeby nic nie zależało od rozróżniania barw. Co najmniej 3:1 na polu `raised`. */
export const KLOCKI_WOOD = "#d19a5b";
/** Dolna krawędź pola klocka: ciemniejsze drewno, daje grubość bez cienia. */
export const KLOCKI_WOOD_EDGE = "#9a6a38";

/** Na ryby (prototyp): kolory ryby po wyciągnięciu, według temperamentu. W wodzie widać tylko cień. */
export const RYBY_FISH = {
  calm: { body: "#8fae5d", belly: "#e6dfae", fin: "#c9793f" },
  jerky: { body: "#b9c7d1", belly: "#f2f5f3", fin: "#e0654f" },
  diver: { body: "#6f8fc9", belly: "#d5e2f2", fin: "#4a63a3" },
  stubborn: { body: "#c98a45", belly: "#f3d9a4", fin: "#8f5a2c" },
} as const;
/** Na ryby (prototyp): cień głębi u góry, światło przy brzegu i fale, nakładane na token `water`. */
export const RYBY_WATER = { deep: "rgb(0 0 0 / 0.38)", shore: "rgb(255 255 255 / 0.05)", wave: "rgb(255 255 255 / 0.09)" } as const;

/** Wyścig kurczaków: dziób i grzebień, drewno i żelazo, trampolina, ziarno, przepaść. Kurczak ma kolor gracza. */
export const WYSCIG = {
  beak: "#ffb02e", comb: "#ff5a4a", eye: "#1a1411",
  wood: "#a8713c", woodDark: "#6e4522", woodLight: "#c98f55", iron: "#b9c2cc", ironDark: "#6b7580",
  pad: "#e8663d", padLight: "#ffd9a0", grain: "#ffd75e", foam: "#cfe6ee",
  white: "#ffffff", shade: "#0f0906",
} as const;
