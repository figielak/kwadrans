export interface GamePage {
  /** Tytuł w wynikach wyszukiwania i w karcie przeglądarki, do 60 znaków. */
  title: string;
  /** Opis w wynikach wyszukiwania i w podglądzie linku, do 160 znaków. */
  description: string;
  heading: string;
  lead: string;
  /** Napis na przycisku, z nazwą gry w bierniku. */
  play: string;
  /** Zrzuty z prawdziwej partii: telefon w pionie 360×640 albo `wide`, w poziomie 760×360. */
  shots: { src: string; alt: string; caption?: string; wide?: true }[];
  /** Trzy gry, które warto zobaczyć obok. */
  related: string[];
}

/**
 * Publiczne strony gier pod `/gry/<id>`. Zasady, tryby i liczba osób pochodzą z `HOW_TO_PLAY` i `GAMES`; tu tylko to, czego tam nie ma.
 * Teksty mówią, co się w grze robi: bez haseł reklamowych, przenośni i obietnic, jak będzie fajnie.
 */
export const PAGES: Record<string, GamePage> = {
  statki: {
    title: "Statki online ze znajomym, bez logowania | Kwadrans",
    description: "Statki na telefonie dla dwóch osób: ustawiacie floty i strzelacie na zmianę. Plansza od 8×8 do 12×12. Bez konta i instalacji.",
    heading: "Statki online",
    lead: "Zwykłe statki, takie jak na kartce w kratkę. Każdy ustawia flotę na swoim telefonie, potem strzelacie na zmianę.",
    play: "Zagraj w Statki",
    shots: [
      { src: "/gry/statki-2.webp", alt: "Plansza rywala w Statkach: jeden statek zatopiony, jeden trafiony", caption: "Strzelanie" },
      { src: "/gry/statki-1.webp", alt: "Ustawianie dziesięciu statków na planszy 10×10", caption: "Ustawianie floty" },
    ],
    related: ["piec-w-rzedzie", "kropki-i-kreski", "memory"],
  },
  kalambury: {
    title: "Kalambury online ze znajomymi, bez logowania | Kwadrans",
    description: "Kalambury na telefonie: jedna osoba rysuje hasło palcem, reszta wpisuje odpowiedzi. Hasła losuje gra. Bez konta i instalacji.",
    heading: "Kalambury online",
    lead: "Jedna osoba rysuje hasło palcem, reszta wpisuje, co to jest. Hasła losuje gra, a w każdej rundzie rysuje ktoś inny.",
    play: "Zagraj w Kalambury",
    shots: [
      { src: "/gry/kalambury-1.webp", alt: "Zgadywanie w Kalamburach: rysunek choinki, siedem pustych liter i odpowiedzi graczy", caption: "Zgadywanie" },
      { src: "/gry/kalambury-2.webp", alt: "Rysowanie hasła „choinka” w Kalamburach, pod rysunkiem paleta kolorów", caption: "Rysowanie" },
    ],
    related: ["panstwa-miasta", "memory", "statki"],
  },
  "panstwa-miasta": {
    title: "Państwa-miasta online ze znajomymi | Kwadrans",
    description: "Państwa-miasta na telefonie: losowa litera, sześć kategorii i STOP. Punkty liczy gra, a błędne odpowiedzi odrzucacie w głosowaniu. Bez konta.",
    heading: "Państwa-miasta online",
    lead: "Losowa litera, sześć kategorii i STOP, jak na kartce. Punkty liczy gra, a błędne odpowiedzi odrzucacie w głosowaniu.",
    play: "Zagraj w Państwa-miasta",
    shots: [
      { src: "/gry/panstwa-miasta-1.webp", alt: "Wpisywanie odpowiedzi na literę K: Kenia, Kraków, Koza, Koper", caption: "Pisanie" },
      { src: "/gry/panstwa-miasta-2.webp", alt: "Wyniki rundy w Państwach-miastach: odpowiedzi czterech osób z punktami", caption: "Punkty za rundę" },
    ],
    related: ["kalambury", "memory", "kropki-i-kreski"],
  },
  chinczyk: {
    title: "Chińczyk online ze znajomymi, bez logowania | Kwadrans",
    description: "Chińczyk na telefonie. Tryb klasyczny z czterema pionkami albo szybki, w którym do wygranej wystarczą trzy. Bez konta i instalacji.",
    heading: "Chińczyk online",
    lead: "Rzucasz kostką, prowadzisz pionki do domku i zbijasz cudze. Możecie grać klasycznie albo szybciej, do trzech pionków w domku.",
    play: "Zagraj w Chińczyka",
    shots: [{ src: "/gry/chinczyk-1.webp", alt: "Plansza Chińczyka w trakcie partii czterech osób, wyrzucona jedynka" }],
    related: ["kampus-tour", "memory", "kropki-i-kreski"],
  },
  "piec-w-rzedzie": {
    title: "Gomoku online, pięć w rzędzie dla dwóch osób | Kwadrans",
    description: "Gomoku na telefonie dla dwóch osób. Plansza 15×15, wygrywa pierwsza linia z pięciu kamieni. Bez konta i instalacji.",
    heading: "Gomoku online",
    lead: "Zasada jak w kółku i krzyżyku, tylko plansza ma 15×15 pól, a do wygranej potrzeba pięciu kamieni w linii.",
    play: "Zagraj w Gomoku",
    shots: [{ src: "/gry/piec-w-rzedzie-1.webp", alt: "Plansza Gomoku 15×15 z niebieskimi i żółtymi kamieniami w środku partii" }],
    related: ["statki", "kropki-i-kreski", "memory"],
  },
  "kropki-i-kreski": {
    title: "Kropki i kreski online ze znajomymi | Kwadrans",
    description: "Kropki i kreski na telefonie. Rysujecie po jednej kresce, a kto zamknie kwadrat, bierze go i rysuje dalej. Bez konta i instalacji.",
    heading: "Kropki i kreski online",
    lead: "Po kolei rysujecie po jednej kresce między kropkami. Kto zamknie kwadrat, bierze go i rysuje dalej.",
    play: "Zagraj w Kropki i kreski",
    shots: [{ src: "/gry/kropki-i-kreski-1.webp", alt: "Plansza 5×5 w Kropkach i kreskach, trzy osoby mają zamknięte kwadraty w swoich kolorach" }],
    related: ["piec-w-rzedzie", "statki", "chinczyk"],
  },
  memory: {
    title: "Memory online ze znajomymi, bez logowania | Kwadrans",
    description: "Memory na telefonie: jedna wspólna plansza, w swojej turze odkrywasz dwie karty, wygrywa najwięcej par. Bez konta i instalacji.",
    heading: "Memory online",
    lead: "Zakryte karty leżą na wspólnej planszy. W swojej turze odkrywasz dwie, a widzą je wszyscy.",
    play: "Zagraj w Memory",
    shots: [{ src: "/gry/memory-1.webp", alt: "Plansza Memory 4×6 z zebranymi parami i jedną odkrytą kartą z żabą" }],
    related: ["kropki-i-kreski", "kalambury", "chinczyk"],
  },
  "kampus-tour": {
    title: "Kampus Tour, gra planszowa o Rzeszowie | Kwadrans",
    description: "Gra planszowa na telefon: kupujesz pola na kampusie Politechniki Rzeszowskiej i w mieście, rozbudowujesz je i pobierasz czynsz. Bez konta.",
    heading: "Kampus Tour",
    lead: "Gra planszowa o kupowaniu pól i pobieraniu czynszu. Pola to miejsca z Politechniki Rzeszowskiej i z Rzeszowa, a partia trwa najwyżej około 45 minut.",
    play: "Zagraj w Kampus Tour",
    shots: [{ src: "/gry/kampus-tour-1.webp", alt: "Plansza Kampus Tour w siódmej rundzie: gracze, kostki i pytanie o kupno pola", wide: true }],
    related: ["chinczyk", "kropki-i-kreski", "panstwa-miasta"],
  },
};

export const LIST = {
  title: "Gry na telefon ze znajomymi, bez logowania | Kwadrans",
  description: "Jedna osoba tworzy pokój, reszta wpisuje kod, każdy gra na swoim telefonie. Kalambury, Statki, Państwa-miasta i inne. Za darmo, bez konta i instalacji.",
  heading: "Gry ze znajomymi",
  lead: "Przy każdej są zasady i zrzuty z partii. W pokoju do wyboru jest więcej gier, także krótkie mini-gry.",
};
