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

/**
 * Na ryby: 24 gatunki. `back`, `side`, `belly` to grzbiet, bok i brzuch, `mark` pręgi albo cętki.
 * Ryby z jednego łowiska różnią się też jasnością i kształtem, więc da się je odróżnić bez barw.
 */
export const RYBY_LOOKS = {
  light: "#ffffff", shade: "#120c0a",
  ploc: { back: "#5d7686", side: "#b9c8cc", belly: "#eef2ec", fin: "#e8743b", mark: "#5d7686", eye: "#f0502e" },
  karas: { back: "#7d5a1e", side: "#c8953a", belly: "#ecd08a", fin: "#9c6a2a", mark: "#3a2510", eye: "#f2c14e" },
  lin: { back: "#33452a", side: "#5d7038", belly: "#a89a4c", fin: "#566848", mark: "#2a3820", eye: "#ff5a3c" },
  karp: { back: "#6e4d24", side: "#a87d3c", belly: "#e2c078", fin: "#c0623a", mark: "#4a3014", eye: "#f0cf6a" },
  wzdrega: { back: "#7a7a2c", side: "#dcb848", belly: "#f7e6a4", fin: "#e6291f", mark: "#7a7a2c", eye: "#ffb02e" },
  amur: { back: "#5c6b52", side: "#9fae8c", belly: "#e2e4cb", fin: "#66705c", mark: "#46523e", eye: "#e8d58a" },
  wegorz: { back: "#3d4a30", side: "#6f7a42", belly: "#dccf8a", fin: "#66724a", mark: "#2c3622", eye: "#f2c14e" },
  "zlota-rybka": { back: "#f07a12", side: "#ffb728", belly: "#ffe88c", fin: "#ff9040", mark: "#fff3b8", eye: "#fff6d8" },
  okon: { back: "#4c6436", side: "#a4b45a", belly: "#f0ecc4", fin: "#ee5a2a", mark: "#26361e", eye: "#ffb02e" },
  leszcz: { back: "#5f5a48", side: "#a89c78", belly: "#e0d6b4", fin: "#7d776a", mark: "#4a4638", eye: "#ecdca0" },
  sandacz: { back: "#5a6a5c", side: "#a7b39a", belly: "#ecebd8", fin: "#8d9a7c", mark: "#2f3c34", eye: "#dff0e8" },
  szczupak: { back: "#3e5a2a", side: "#6b8a3c", belly: "#e4dfa4", fin: "#b0682e", mark: "#dfe08c", eye: "#ffcf3e" },
  sielawa: { back: "#4f8f9c", side: "#d3e4e4", belly: "#fbfdf8", fin: "#a9c0c2", mark: "#4f8f9c", eye: "#f6e7a8" },
  bolen: { back: "#3f4f62", side: "#93a4b0", belly: "#dfe6e6", fin: "#96504a", mark: "#33404e", eye: "#ffd65a" },
  sum: { back: "#3a3b3c", side: "#666457", belly: "#cdbf9e", fin: "#8a8070", mark: "#1f2022", eye: "#e8c860" },
  "szczupak-widmo": { back: "#5fb4c4", side: "#a8e4e6", belly: "#e8fffa", fin: "#6cc8d8", mark: "#ffffff", eye: "#ff4d6d" },
  sledz: { back: "#2f6f8e", side: "#b7d0da", belly: "#f4f8f6", fin: "#7f9cab", mark: "#2f6f8e", eye: "#f4e3a0" },
  makrela: { back: "#1f9a8a", side: "#a8dcd0", belly: "#f6faf2", fin: "#5a8f90", mark: "#0c3a44", eye: "#fff0b0" },
  fladra: { back: "#7c5c3a", side: "#93704a", belly: "#a5835a", fin: "#6f5233", mark: "#ff8a2e", eye: "#ffd65a" },
  dorsz: { back: "#7a6a38", side: "#b29c5c", belly: "#f0e8cc", fin: "#7f7044", mark: "#4c3e1c", eye: "#fff0c0" },
  belona: { back: "#1d6f5e", side: "#8fd0b4", belly: "#f2f8ee", fin: "#4f9480", mark: "#124a40", eye: "#ffe27a" },
  halibut: { back: "#4a5140", side: "#5f6750", belly: "#737a5e", fin: "#6d745a", mark: "#a9ac88", eye: "#ffd65a" },
  miecznik: { back: "#33447c", side: "#6f83b8", belly: "#dde3ee", fin: "#4d62a8", mark: "#33447c", eye: "#f2f6ff" },
  latimeria: { back: "#1f3f9c", side: "#3a66d0", belly: "#6f9cf0", fin: "#2c50b4", mark: "#e6f2ff", eye: "#7ee0c3" },
} as const;
/** Na ryby: sprzęt gracza. */
export const RYBY_KIT = {
  hazel: "#9a7446", hazelDark: "#5f4326", glass: "#e2b13c", glassDark: "#3d3a36", carbon: "#23272e", cork: "#c99a63", sea: "#2f7fd6",
  steel: "#c3ccd4", steelDark: "#6b7580", gold: "#f6c445", goldDark: "#a8741a", white: "#f6f2ea", red: "#e2483d", orange: "#ff8a2e", lime: "#a6f04a",
  sand: "#b89a66", grass: "#6f9a48", grassDark: "#3a5530", wood: "#b07a42", woodDark: "#6b4425", oar: "#dcb27a", lcd: "#a9b79a", screen: "#0f2f4a",
} as const;
/** Na ryby: widok z portu. Staw o zachodzie, jezioro o świcie, morze w nocy; `glow` to poświata ekranu,
 * `play` to jaśniejsza woda w wyborze i holu: ciemny cień musi być na niej widoczny. */
export const RYBY_SCENES = {
  veil: "#0d0b12",
  staw: {
    sky: ["#3c3560", "#a0536a", "#f0965c", "#ffd08a"], water: ["#c9805e", "#5d6470", "#243f4c", "#152a33"], play: ["#8a7a72", "#4f7d85", "#3d727c", "#2f6470"], light: "#ffe2a0", far: "#6d4a5e", near: "#2c3540", wave: "#ffd9ae",
    leaf: "#4c7a4a", flower: "#ffd3dc", reed: "#4a6a3c", cattail: "#6b4226", glow: "#f0965c",
  },
  jezioro: { sky: ["#2b5580", "#5f93b4", "#b5cfd0", "#ffe0bd"], water: ["#a9c4c6", "#4c8099", "#235570", "#12364c"], play: ["#93b6bd", "#5a93ab", "#40809c", "#2f6f8c"], light: "#fff0cc", far: "#5c7f9c", mid: "#3c6478", near: "#1f4450", snow: "#f1f7fa", mist: "#eaf4f4", wave: "#e6f6fa", glow: "#7fb4cc" },
  glebina: { sky: ["#0a1030", "#17265a", "#2b4584"], water: ["#2f4c86", "#16295a", "#0b1536"], play: ["#4166ae", "#3a60aa", "#34599f", "#2f5297"], light: "#f4f0da", far: "#8f8c80", near: "#0a1128", tower: "#dfe3ea", lamp: "#ffe08a", wave: "#a9c6ff", glow: "#4a6fd0" },
} as const;
/** Na ryby: wnętrze sklepu; `cloth` to cień sprzętu, którego gracz jeszcze nie odkrył. */
export const RYBY_SHOP = {
  wall: "#4a2f1e", wallDark: "#38220f", seam: "#22140a", counter: "#a06a3a", counterEdge: "#c98f52", counterDark: "#5f3c20", front: "#2e1c10",
  lamp: "#ffd894", shade: "#8c2f26", cloth: "#140c07", slat: "#7a4f2c", slatDark: "#573619", slatEdge: "#966437", parcel: "#b98a55", parcelDark: "#8f6537", string: "#f1e3c4",
} as const;
/** Na ryby: karta wędkarska, czyli mój postęp na ekranie startowym i przy przenoszeniu. */
export const RYBY_CARD = { paper: "#f0e5ca", edge: "#c3b58f", band: "#23505a", bandInk: "#f0e5ca", ink: "#1f2a2b", soft: "#4f5c58", photo: "#5a93ab", frame: "#ffffff", stamp: "#a8261f" } as const;
/** Na ryby: medale za długość; obok zawsze stoi słowo. Nie `gold` z tokenów, bo ten ma tylko korona lidera. */
export const RYBY_MEDALS = { bronze: "#d08a5a", silver: "#ccd6dc", gold: "#ffd24a" } as const;
/** Na ryby: cień głębi u góry, światło przy brzegu i fale, nakładane na token `water`. */
export const RYBY_WATER = { deep: "rgb(0 0 0 / 0.38)", shore: "rgb(255 255 255 / 0.05)", wave: "rgb(255 255 255 / 0.09)" } as const;

/** Wyścig kurczaków: dziób i grzebień, drewno i żelazo, trampolina, ziarno, przepaść. Kurczak ma kolor gracza. */
export const WYSCIG = {
  beak: "#ffb02e", comb: "#ff5a4a", eye: "#1a1411",
  wood: "#a8713c", woodDark: "#6e4522", woodLight: "#c98f55", iron: "#b9c2cc", ironDark: "#6b7580",
  pad: "#e8663d", padLight: "#ffd9a0", grain: "#ffd75e", foam: "#cfe6ee",
  white: "#ffffff", shade: "#0f0906",
} as const;

/** Tort: ciasto pięciu kolejnych tortów (czekolada, malina, pistacja, borówka, karmel), krem na brzegu i talerz. Ciemne, żeby cięcie w każdym kolorze gracza było widać. */
export const TORT = { cakes: ["#4d2c1d", "#5e2338", "#37482a", "#322f5c", "#69431d"], cream: "#f0e2c8", plate: "#3b322b" } as const;

/** Nożyczki: papier pięciu kolejnych wycinanek (morski, różany, ochra, śliwka, dżins). Przygaszony, żeby linię w kolorze gracza było widać. */
export const NOZYCZKI_PAPER = ["#4a736c", "#8a4d5d", "#846a35", "#63528a", "#446689"] as const;

/** Kolory klucza Tajniaków. Drużyny rozróżnia też kształt, a gracz zachowuje własny kolor. */
export const TAJNIACY_TEAMS = { red: "#ff8780", blue: "#75c2ff" } as const;
/** Mafia: niebo nad miasteczkiem o każdej porze. Tekst `fg` ma na każdym co najmniej 4,5:1. */
export const MAFIA_SKY = { night: "#1b2347", dawn: "#46566f", day: "#6b4423", vote: "#4a2320" } as const;
/** Tajniacy: karty agentów, którymi przykrywa się hasła. Tekst `fg` ma na każdej co najmniej 4,5:1. */
export const TAJNIACY_COVERS = { red: "#b5403a", blue: "#2c6ca6", neutral: "#75614a", assassin: "#0f0b09" } as const;

/** 5 sekund: zabawkowy plastik i stal wieżyczki z kulkami, z przodu i z tyłu spirali. */
export const WIEZYCZKA = { front: "#f4a62a", back: "#80511b", steel: "#d9dde0", shade: "#7d848a" };

/** Drewniany blat dużego stołu na sali imprezy i jego grubość; tekst na blacie jest w `fg`. */
export const PARTY_TABLE = { top: "#6b4128", edge: "#3f2516" };
