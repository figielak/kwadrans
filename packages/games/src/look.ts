import { dailySeed, nickKey } from "./core.ts";

/**
 * Części postaci w kolejności znaków wyglądu. Zapisany wygląd zna tylko numery, więc części i warianty wolno wyłącznie dopisywać na końcu.
 * Numer 0 zarostu, znaków, nakrycia i okularów znaczy „brak”.
 */
export const LOOK_PARTS = [
  { id: "hair", name: "Włosy", options: ["Krótkie", "Długie", "Kręcone", "Kok", "Bez włosów", "Irokez", "Bob z grzywką", "Dwa kucyki", "Afro", "Zaczesane na bok", "Szalony naukowiec", "Wielki irokez", "Kok jak wieża", "Palma", "Czeski piłkarz", "Zaczeska"] },
  { id: "eyes", name: "Oczy", options: ["Zwykłe", "Duże", "Zmrużone", "Wesołe", "Senne", "Zezowate", "Wyłupiaste", "Serduszka", "Zahipnotyzowane"] },
  { id: "brows", name: "Brwi", options: ["Bez brwi", "Proste", "Uniesione", "Zadziorne", "Krzaczaste", "Monobrew", "Jedna w kosmosie"] },
  { id: "mouth", name: "Usta", options: ["Spokojne", "Uśmiech", "Szeroki uśmiech", "Uśmieszek", "Skrzywione", "Język na wierzchu", "Szczerba", "Dziubek", "Kły wampira"] },
  { id: "beard", name: "Zarost", options: ["Bez zarostu", "Wąsy", "Bródka", "Broda", "Wąsy i bródka", "Zakręcone wąsy", "Broda czarodzieja", "Bokobrody", "Broda wikinga"] },
  { id: "marks", name: "Znaki", options: ["Bez znaków", "Piegi", "Rumieńce", "Plaster", "Nos klauna", "Podbite oko", "Ślad pocałunku"] },
  { id: "hat", name: "Nakrycie", options: ["Bez nakrycia", "Czapka z daszkiem", "Czapka zimowa", "Melonik", "Opaska", "Kocie uszy", "Czapka kucharska", "Czapka ze śmigłem", "Hełm wikinga", "Pachołek drogowy", "Kaczka", "Cylinder z królikiem"] },
  { id: "glasses", name: "Okulary", options: ["Bez okularów", "Okrągłe", "Kwadratowe", "Przeciwsłoneczne", "Monokl", "Okulary z nosem i wąsami", "Gwiazdy", "Maska z rurką", "Opaska pirata"] },
  { id: "outfit", name: "Ubranie", options: ["Kołnierz", "Bluza z kapturem", "Golf", "Koszula z krawatem", "T-shirt", "Kryza", "Peleryna", "Dmuchane koło", "Złoty łańcuch", "Wielka mucha"] },
] as const;

export type LookPart = (typeof LOOK_PARTS)[number]["id"];

const at = (look: string, i: number) => {
  const index = /^[0-9a-z]$/.test(look[i] ?? "") ? parseInt(look[i], 36) : 0;
  return index < LOOK_PARTS[i].options.length ? index : 0;
};

/** Numer wariantu każdej części. */
export const readLook = (look: string) => Object.fromEntries(LOOK_PARTS.map(({ id }, i) => [id, at(look, i)])) as Record<LookPart, number>;

/** Wygląd z sieci albo z pamięci telefonu; null, gdy to nie wygląd. Nieznany wariant wraca do zerowego, reszta zostaje. */
export const cleanLook = (raw: unknown): string | null =>
  typeof raw === "string" && raw.length === LOOK_PARTS.length ? LOOK_PARTS.map((_, i) => at(raw, i).toString(36)).join("") : null;

export const withPart = (look: string, part: LookPart, index: number) =>
  LOOK_PARTS.map(({ id }, i) => (id === part ? index : at(look, i)).toString(36)).join("");

/** Z ilu pierwszych wariantów losuje postać domyślna. Stałe, żeby dopisanie wariantu nikomu jej nie zmieniło. */
const PLAIN = { hair: 10, eyes: 5, outfit: 5 };

/** Postać kogoś, kto jeszcze nie wybrał: stała dla nicku. Bez dodatków i przesadzonych wariantów, bo te mają być wyborem. */
export function defaultLook(nick: string): string {
  const key = nickKey(nick);
  return (["hair", "eyes", "outfit"] as const).reduce(
    (look, part, i) => withPart(look, part, dailySeed(i, key) % PLAIN[part]),
    "0".repeat(LOOK_PARTS.length),
  );
}

export const lookOr = (look: unknown, nick: string) => cleanLook(look) ?? defaultLook(nick);
