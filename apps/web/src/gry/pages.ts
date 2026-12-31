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
  mafia: {
    title: "Mafia na telefony, 7-15 osób, bez prowadzącego | Kwadrans",
    description: "Mafia dla 7-15 osób przy jednym stole. Telefony rozdają role i liczą głosy, więc nikt nie musi prowadzić. Bez konta i instalacji.",
    heading: "Mafia",
    lead: "Mafia nocą usuwa jedną osobę, a w dzień wszyscy rozmawiacie i głosujecie, kto odpada. Role rozdaje telefon, więc prowadzący też może grać.",
    play: "Zagraj w Mafię",
    shots: [
      { src: "/gry/mafia-1.webp", alt: "Noc w Mafii: granatowe miasteczko z dziesięcioma domami w kolorach graczy", caption: "Noc" },
      { src: "/gry/mafia-2.webp", alt: "Rozmowa w dzień: duży zegar i domy wszystkich graczy", caption: "Rozmowa" },
    ],
    related: ["pod-przykrywka", "tajniacy", "podrobka"],
  },
  tajniacy: {
    title: "Tajniacy na telefony, 4-10 osób | Kwadrans",
    description: "Dwie drużyny i 25 słów. Szef podaje skojarzenie na głos, a drużyna szuka swoich haseł i omija zabójcę. Bez konta i instalacji.",
    heading: "Tajniacy",
    lead: "Dwie drużyny szukają swoich haseł wśród 25 słów. Klucz widzi tylko szef, który podaje na głos jedno skojarzenie i liczbę. Do 6 osób gracie w pokoju, do 10 na Imprezie.",
    play: "Zagraj w Tajniaków",
    shots: [
      { src: "/gry/tajniacy-1.webp", alt: "Plansza agenta w Tajniakach: 25 słów, część odkryta w kolorach drużyn", caption: "Agent" },
      { src: "/gry/tajniacy-2.webp", alt: "Ta sama plansza u szefa: widać kolory wszystkich haseł i zabójcę", caption: "Szef" },
    ],
    related: ["mafia", "czolko", "kalambury"],
  },
  czolko: {
    title: "Czółko na telefon, zgadywanie haseł | Kwadrans",
    description: "Przykładasz telefon do czoła i zgadujesz hasło, a reszta podpowiada na głos albo gestami. Też tryb „Kim jestem?”. Dla 3-6 osób, bez konta.",
    heading: "Czółko",
    lead: "Przykładasz telefon do czoła i zgadujesz hasło, a reszta podpowiada na głos albo gestami. W pokoju gra do 6 osób, a na Imprezie jeden telefon może krążyć nawet między dziesięcioma.",
    play: "Zagraj w Czółko",
    shots: [
      { src: "/gry/czolko-1.webp", alt: "Ekran osoby, która oznacza hasła: hasło Strzykawka i przyciski Pomiń i Zgadnięte", caption: "Podpowiadanie" },
      { src: "/gry/czolko-2.webp", alt: "Telefon przy czole z wielkim hasłem Wulkan", caption: "Telefon przy czole" },
    ],
    related: ["tajniacy", "kalambury", "piec-sekund"],
  },
  "pod-przykrywka": {
    title: "Pod przykrywką, gra słowna dla 4-15 osób | Kwadrans",
    description: "Większość ma to samo słowo, agenci inne. Mówicie skojarzenia, rozmawiacie i głosujecie, kto odpada. Dla 4-15 osób. Bez konta i instalacji.",
    heading: "Pod przykrywką",
    lead: "Większość dostaje to samo słowo, a agenci inne, ale z czymś wspólnym. Nikt nie wie, po której jest stronie, dopóki nie posłucha skojarzeń innych.",
    play: "Zagraj w Pod przykrywką",
    shots: [
      { src: "/gry/pod-przykrywka-1.webp", alt: "Kolejka skojarzeń: teraz mówi Hania, a pod nią czekają następne osoby", caption: "Skojarzenia" },
      { src: "/gry/pod-przykrywka-2.webp", alt: "Głosowanie, kto odpada: siedem osób w ciemnych okularach", caption: "Głosowanie" },
    ],
    related: ["mafia", "podrobka", "tajniacy"],
  },
  "bez-filtra": {
    title: "Bez filtra, czarny humor dla dorosłych | Kwadrans",
    description: "Pytanie i karty z odpowiedziami dla dorosłych. Sędzia czyta anonimowe odpowiedzi na głos i wybiera najlepszą. 3-6 osób. Bez konta i instalacji.",
    heading: "Bez filtra",
    lead: "Dobierasz kartę z odpowiedzią do pytania, a sędzia czyta wszystkie na głos i wybiera najlepszą. Czarny humor i przekleństwa, tylko dla dorosłych.",
    play: "Zagraj w Bez filtra",
    shots: [
      { src: "/gry/bez-filtra-1.webp", alt: "Pytanie „Co obudziło cały wagon ciszy?” i sześć kart z odpowiedziami na ręce", caption: "Wybór karty" },
      { src: "/gry/bez-filtra-2.webp", alt: "Ekran sędziego: cztery anonimowe odpowiedzi do oceny", caption: "Sędzia" },
    ],
    related: ["anonimowe-wyznania", "ranking-znajomych", "piec-sekund"],
  },
  "piec-sekund": {
    title: "5 sekund, gra na głos dla 2-6 osób | Kwadrans",
    description: "Masz pięć sekund, żeby wymienić na głos trzy przykłady. Następna osoba ocenia. Pytania zwykłe albo 18+. Bez konta i instalacji.",
    heading: "5 sekund",
    lead: "Dostajesz kategorię i masz pięć sekund, żeby wymienić na głos trzy przykłady. Czy się udało, ocenia następna osoba.",
    play: "Zagraj w 5 sekund",
    shots: [
      { src: "/gry/piec-sekund-1.webp", alt: "Kategoria „postacie z bajek”, wieżyczka z kulkami i wielka trójka na zegarze", caption: "Mówisz" },
      { src: "/gry/piec-sekund-2.webp", alt: "Koniec czasu: przyciski Nie i Zalicz u osoby, która ocenia", caption: "Ocena" },
    ],
    related: ["czolko", "panstwa-miasta", "ranking-znajomych"],
  },
  podrobka: {
    title: "Podróbka, znajdź osobę z innym pytaniem | Kwadrans",
    description: "Wszyscy piszą odpowiedź, ale jedna osoba dostała inne pytanie. Czytacie odpowiedzi i głosujecie, kto to. 3-6 osób. Bez konta i instalacji.",
    heading: "Podróbka",
    lead: "Każdy odpowiada na swoje pytanie, ale jedna osoba dostała trochę inne i o tym nie wie. Potem czytacie odpowiedzi i głosujecie, kto to był.",
    play: "Zagraj w Podróbkę",
    shots: [
      { src: "/gry/podrobka-1.webp", alt: "Głosowanie w Podróbce: pytanie o kilometry na rowerze i odpowiedzi graczy" },
    ],
    related: ["pod-przykrywka", "mafia", "ranking-znajomych"],
  },
  "ranking-znajomych": {
    title: "Ranking Znajomych, pytania o was | Kwadrans",
    description: "Kto z was najbardziej podkoloryzowuje opowieści? Układacie podium i sprawdzacie, co myśli stół. 3-6 osób, także 18+. Bez konta i instalacji.",
    heading: "Ranking Znajomych",
    lead: "Dostajecie pytanie o was i każdy układa podium ze znajomych. Punkty są za miejsca, które zgadzają się z wyborem całego stołu.",
    play: "Zagraj w Ranking Znajomych",
    shots: [
      { src: "/gry/ranking-znajomych-1.webp", alt: "Podium stołu: Zosia pierwsza, Kuba drugi, Igor trzeci, z liczbą głosów", caption: "Wybór stołu" },
      { src: "/gry/ranking-znajomych-2.webp", alt: "Układanie własnego podium z pięciu osób", caption: "Twoje podium" },
    ],
    related: ["anonimowe-wyznania", "podrobka", "bez-filtra"],
  },
  "anonimowe-wyznania": {
    title: "Anonimowe wyznania, gra na imprezę | Kwadrans",
    description: "Odpowiadasz w tajemnicy „tak” albo „nie” i zgadujesz, ile osób się przyzna. Widać tylko sumę. 3-6 osób, także 18+. Bez konta i instalacji.",
    heading: "Anonimowe wyznania",
    lead: "Odpowiadasz w tajemnicy „tak” albo „nie” i zgadujesz, ile osób się przyzna. Gra pokazuje samą sumę, nigdy kto co wybrał.",
    play: "Zagraj w Anonimowe wyznania",
    shots: [
      { src: "/gry/anonimowe-wyznania-1.webp", alt: "Odsłona: trzy z pięciu postaci podnoszą rękę, wynik 3 z 5", caption: "Odsłona" },
      { src: "/gry/anonimowe-wyznania-2.webp", alt: "Pytanie, przyciski Tak i Nie oraz typowanie liczby osób", caption: "Odpowiedź" },
    ],
    related: ["ranking-znajomych", "bez-filtra", "podrobka"],
  },
  kapsle: {
    title: "Kapsle online, strzelanie do celu, 2-6 osób | Kwadrans",
    description: "Wszyscy strzelają kapslami naraz, kapsle się zderzają, a punkty dają pola na stole. 8 rund, 2-6 osób. Bez konta i instalacji.",
    heading: "Kapsle",
    lead: "Wszyscy celują w tajemnicy, a potem kapsle ruszają naraz i się zderzają. Punkty dają pola, które co rundę układają się inaczej.",
    play: "Zagraj w Kapsle",
    shots: [
      { src: "/gry/kapsle-1.webp", alt: "Stół w Kapslach: cztery kapsle blisko środka i pierścienie z punktami" },
    ],
    related: ["minigolf", "wyscig-kurczakow", "licytacja"],
  },
  minigolf: {
    title: "Minigolf online ze znajomymi, 2-6 osób | Kwadrans",
    description: "Dziewięć dołków, wszyscy grają naraz i widzą swoje piłki na żywo. Wygrywa najmniej uderzeń. Bez konta i instalacji.",
    heading: "Minigolf",
    lead: "Dziewięć dołków z wodą, piaskiem i wiatrakami. Gracie wszyscy naraz, każdy swoją piłką, a wygrywa najmniej uderzeń.",
    play: "Zagraj w Minigolf",
    shots: [
      { src: "/gry/minigolf-1.webp", alt: "Dołek „Skrót nad wodą”: dwa stawy, chorągiewka i piłki graczy" },
    ],
    related: ["kapsle", "wyscig-kurczakow", "memory"],
  },
  "wyscig-kurczakow": {
    title: "Wyścig kurczaków, gra dla 2-6 osób | Kwadrans",
    description: "Kurczak biegnie sam, a ty przytrzymujesz i puszczasz, żeby skoczyć. Pięć gonitw, wszyscy na jednym torze. Bez konta i instalacji.",
    heading: "Wyścig kurczaków",
    lead: "Kurczak biegnie sam. Przytrzymujesz palec, żeby naładować skok, i puszczasz przed rzeką, płotkiem albo młotem. Wszyscy biegniecie naraz.",
    play: "Zagraj w Wyścig kurczaków",
    shots: [
      { src: "/gry/wyscig-kurczakow-1.webp", alt: "Kurczaki przed rzeką z pływającymi kłodami, dwa biegną tuż z tyłu" },
    ],
    related: ["kapsle", "minigolf", "chinczyk"],
  },
  poprawka: {
    title: "Poprawka, studencka karcianka dla 2-6 osób | Kwadrans",
    description: "Dokładasz kartę z tym samym przedmiotem albo symbolem. Są karty, które każą dobierać albo zamieniają ręce. Bez konta i instalacji.",
    heading: "Poprawka",
    lead: "Dokładasz kartę z tym samym przedmiotem albo symbolem i próbujesz pozbyć się wszystkich. Karty specjalne każą dobierać, zmieniają kierunek albo zamieniają ręce.",
    play: "Zagraj w Poprawkę",
    shots: [
      { src: "/gry/poprawka-1.webp", alt: "Stół w Poprawce: karty czterech graczy, stos i ręka z czterema kartami" },
    ],
    related: ["licytacja", "memory", "chinczyk"],
  },
  licytacja: {
    title: "Licytacja na ślepo, gra karciana 2-6 osób | Kwadrans",
    description: "Wszyscy naraz kładą zakrytą kartę o nagrodę, a równe karty się znoszą. 15 rund, 2-6 osób. Bez konta i instalacji.",
    heading: "Licytacja na ślepo",
    lead: "Wszyscy naraz kładą zakrytą kartę, żeby zdobyć nagrodę albo uniknąć kary. Kto położy to samo co ktoś inny, odpada z rundy.",
    play: "Zagraj w Licytację",
    shots: [
      { src: "/gry/licytacja-1.webp", alt: "Runda o karę minus dwa: odkryta nagroda i karty na ręce", caption: "Wybór karty" },
      { src: "/gry/licytacja-2.webp", alt: "Odsłona rundy: cztery położone karty i osoba, która bierze karę", caption: "Odsłona" },
    ],
    related: ["poprawka", "kapsle", "kampus-tour"],
  },
  labirynt: {
    title: "Labirynt, gra planszowa ze ściankami | Kwadrans",
    description: "W swojej turze idziesz o pole albo stawiasz ściankę. Wygrywa pierwsza osoba po drugiej stronie. 2-4 osoby. Bez konta i instalacji.",
    heading: "Labirynt",
    lead: "W swojej turze przesuwasz pionek albo stawiasz ściankę, żeby wydłużyć komuś drogę. Wygrywa pierwsza osoba po drugiej stronie planszy.",
    play: "Zagraj w Labirynt",
    shots: [
      { src: "/gry/labirynt-1.webp", alt: "Plansza Labiryntu dla czterech osób, na niej ścianki w kolorach graczy" },
    ],
    related: ["piec-w-rzedzie", "kropki-i-kreski", "statki"],
  },
  sloik: {
    title: "Owocowy słoik, łączenie owoców online | Kwadrans",
    description: "Upuszczasz owoce do słoika, a dwa jednakowe łączą się w większy. Grasz solo albo z innymi na te same owoce. Bez konta i instalacji.",
    heading: "Owocowy słoik",
    lead: "Upuszczasz owoce do słoika, a dwa jednakowe łączą się w większy. Możesz grać solo albo do sześciu osób, każdy z tymi samymi owocami.",
    play: "Zagraj w Owocowy słoik",
    shots: [
      { src: "/gry/sloik-1.webp", alt: "Słoik z ananasem, pomarańczami, jabłkami i truskawkami, 217 punktów" },
    ],
    related: ["klocki", "memory", "kapsle"],
  },
  klocki: {
    title: "Klocki, układanka 7×7 solo i ze znajomymi | Kwadrans",
    description: "Układasz klocki na planszy 7×7, a pełny rząd albo kolumna znika. Solo albo do 6 osób na tych samych klockach. Bez konta i instalacji.",
    heading: "Klocki",
    lead: "Układasz klocki na planszy 7×7, a pełny rząd albo kolumna znika. Możesz grać solo albo do sześciu osób, każdy z tymi samymi klockami.",
    play: "Zagraj w Klocki",
    shots: [
      { src: "/gry/klocki-1.webp", alt: "Plansza Klocków zapełniona w połowie, pod nią trzy klocki do wyboru" },
    ],
    related: ["sloik", "memory", "statki"],
  },
};

/** Karta w katalogu. `at`: który fragment zrzutu widać, od góry; `like`: znana gra o podobnych zasadach; `upTo`: więcej osób na Imprezie niż w pokoju. */
export type Card = { id: string; at: number; color: number; like?: string; wide?: true; upTo?: number };

/** Działy katalogu `/gry`: razem dokładnie wszystkie gry główne. `color` to numer koloru gracza, tło karty. */
export const SECTIONS: { id: string; title: string; note: string; cards: Card[] }[] = [
  {
    id: "impreza",
    title: "Na imprezę",
    note: "Rozmawiacie i zgadujecie na głos, a telefon pilnuje sekretów, czasu i punktów.",
    cards: [
      { id: "mafia", at: 62, color: 3, wide: true },
      { id: "czolko", at: 44, color: 0, upTo: 10 },
      { id: "tajniacy", at: 62, color: 5, like: "Codenames" },
      { id: "piec-sekund", at: 31, color: 0 },
      { id: "bez-filtra", at: 45, color: 4, like: "Karty Dżentelmenów" },
      { id: "pod-przykrywka", at: 29, color: 5, wide: true, like: "Undercover" },
      { id: "ranking-znajomych", at: 40, color: 2 },
      { id: "anonimowe-wyznania", at: 60, color: 0 },
      { id: "podrobka", at: 48, color: 1, wide: true },
    ],
  },
  {
    id: "klasyki",
    title: "Klasyki, planszówki i karty",
    note: "Znacie je z kartki, pudełka albo talii. Kostki, tasowanie i liczenie bierze na siebie gra.",
    cards: [
      { id: "kalambury", at: 40, color: 2 },
      { id: "panstwa-miasta", at: 45, color: 0 },
      { id: "statki", at: 60, color: 0 },
      { id: "chinczyk", at: 45, color: 1 },
      { id: "poprawka", at: 40, color: 2, like: "UNO" },
      { id: "kampus-tour", at: 50, color: 1, wide: true, like: "Monopoly" },
      { id: "memory", at: 50, color: 3 },
      { id: "licytacja", at: 35, color: 5 },
      { id: "labirynt", at: 42, color: 3, like: "Quoridor" },
      { id: "kropki-i-kreski", at: 45, color: 4 },
      { id: "piec-w-rzedzie", at: 45, color: 0 },
    ],
  },
  {
    id: "zawody",
    title: "Zawody",
    note: "Wszyscy ruszają się naraz i widzą się na żywo.",
    cards: [
      { id: "wyscig-kurczakow", at: 72, color: 1, wide: true },
      { id: "kapsle", at: 50, color: 0 },
      { id: "minigolf", at: 45, color: 2 },
    ],
  },
  {
    id: "solo",
    title: "Także solo",
    note: "Na chwilę, kiedy nikogo nie ma obok. W Słoik i Klocki zagracie też razem.",
    cards: [
      { id: "sloik", at: 90, color: 2 },
      { id: "klocki", at: 45, color: 1 },
    ],
  },
];

/** Gry bez pokoju, poza rejestrem `GAMES`. Mają opis na liście, ale nie własną stronę. */
export const RYBY = { name: "Na ryby", text: "Łowisz, zapełniasz album 24 gatunków i kupujesz lepszy sprzęt. Postęp zostaje w telefonie.", shot: "/gry/ryby-1.webp" };
export const HALL_GAMES = [
  { name: "Kto z nas?", people: "4-30 osób", text: "Osiem pytań o to, kto z was najbardziej pasuje. Każdy głosuje i typuje wynik." },
  { name: "Tajna misja", people: "5-30 osób", text: "Trwa w tle całego wieczoru. Wykonujesz po cichu trzy zadania i odgadujesz cudze." },
];

export const LIST = {
  title: "Wszystkie gry w Kwadransie: na imprezę i dla dwojga",
  description: "Mafia, Kalambury, Tajniacy, Państwa-miasta, Statki, Minigolf i 30 mini-gier na telefony. Zobacz, jak wyglądają, i przeczytaj zasady. Bez konta.",
  lead: "Jedna osoba zakłada pokój, reszta wpisuje kod i każdy gra na swoim telefonie. Za darmo, bez konta i instalacji.",
};
