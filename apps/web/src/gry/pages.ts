export interface GamePage {
  /** Tytuł w wynikach wyszukiwania i w karcie przeglądarki, do 60 znaków. */
  title: string;
  /** Opis w wynikach wyszukiwania i w podglądzie linku, do 160 znaków. */
  description: string;
  heading: string;
  lead: string;
  /** Napis na przycisku, z nazwą gry w bierniku. */
  play: string;
  /** Zrzuty z prawdziwej partii, telefon 360×640. */
  shots: { src: string; alt: string; caption: string }[];
}

/** Publiczne strony gier pod `/gry/<id>`. Zasady, tryby i liczba osób pochodzą z `HOW_TO_PLAY` i `GAMES`; tu tylko to, czego tam nie ma. */
export const PAGES: Record<string, GamePage> = {
  statki: {
    title: "Statki online ze znajomym, bez logowania | Kwadrans",
    description: "Zagraj w statki na telefonie: rozstawiasz flotę i strzelacie na zmianę. Od szybkiej partii 8×8 po wielką flotę 12×12. Bez konta i instalacji.",
    heading: "Statki online",
    lead: "Klasyczna gra w statki, tylko bez kartek. Każdy ma flotę na swoim telefonie, strzelacie na zmianę i słyszysz „trafiony, zatopiony” z drugiego końca kanapy.",
    play: "Zagraj w Statki",
    shots: [
      { src: "/gry/statki-2.webp", alt: "Strzelanie w planszę rywala: jeden statek zatopiony, jeden trafiony", caption: "Szukasz floty rywala" },
      { src: "/gry/statki-1.webp", alt: "Rozstawianie dziesięciu statków na planszy 10×10", caption: "Ustawiasz swoją" },
    ],
  },
};
