import { ArrowLeft, CaretDown } from "@phosphor-icons/react";
import { Screen } from "./ui.tsx";

/** Historia wersji strony, najnowsza na górze. Nowy wpis na początku listy to zarazem nowy numer wersji; `title` nazywa temat, zwykle gry. */
export const CHANGELOG: { version: string; title: string; date: string; changes: string[] }[] = [
  {
    version: "1.17.0",
    title: "Wygodniejsze ekrany poza grami",
    date: "2026-12-22",
    changes: [
      "Wybieranie gry: propozycje „Dla was teraz” stoją w jednym rzędzie, nad listą są skróty do kategorii, a wybrana mini-gra wpada na dół ekranu. „Losuj” przeskakuje po kaflach, dotknięcie kończy pokaz",
      "Gry główne w lobby mają obrazki, które pokazują, o co w nich chodzi. Gospodarz widzi na dole, w co chcą zagrać goście, i wybiera to jednym dotknięciem",
      "Głosowanie na następną grę ma cały ekran, a na kartach widać, kto na co głosuje",
      "Wyniki odsłaniają się od ostatniego miejsca, zwycięzca wpada po chwili ciszy, a dotknięcie pokazuje wszystko od razu. Po turnieju i Igrzyskach najważniejsza jest tabela całej serii, a mistrz dostaje konfetti",
      "Ekran główny mieści więcej na raz. Gdy wybierzesz grę bez nicku, wpisujesz go i gra rusza sama, a błędny kod pokoju wyczyścisz jednym dotknięciem",
      "Rekordy mają dwie zakładki: najlepsze wyniki i wygrane partie. Na górze są rekordy, do których brakuje ci najmniej",
      "Profil zaczyna się od największego osiągnięcia, a podsumowanie wieczoru dochodzi do mistrza na końcu, z medalem i konfetti",
      "Przycisk „Wróć” wraca w to samo miejsce listy, a przyciski i kafle wyraźniej reagują na dotyk. Zgłoszenie gotowości i odliczanie 3, 2, 1 czuć też w wibracji",
    ],
  },
  {
    version: "1.16.0",
    title: "Wyścig kurczaków i Igrzyska",
    date: "2026-12-22",
    changes: [
      "Nowa gra Wyścig kurczaków dla 2-6 osób: wszyscy biegną naraz tym samym torem i widzą się na żywo. Kurczak biegnie sam, a ty przytrzymujesz palec, żeby naładować skok, i puszczasz, żeby skoczyć",
      "Rzeka, pływające kłody, płotki, młot i trampolina, a na końcu most, który wali się za plecami. Czyste lądowania i ziarno dają coraz większy zryw, a wpadka zabiera go w całości",
      "Pięć gonitw, coraz trudniejszych. Punkt za każdego, kto był za tobą, a ostatnia gonitwa liczy się podwójnie",
      "Nowa grupa w lobby: Zawody. To gry, w których wszyscy grają naraz i liczy się pokonanie innych: Kapsle, Minigolf i Wyścig kurczaków",
      "Igrzyska: wszystkie Zawody po kolei w krótszych wersjach, ze wspólną tabelą i własnym rankingiem. Przy remisie na szczycie jest dogrywka",
    ],
  },
  {
    version: "1.15.0",
    title: "Klocki",
    date: "2026-12-22",
    changes: [
      "Nowa gra: Klocki, dla 1-6 osób, na kilka minut. Przeciągasz drewniane klocki na planszę 7×7, a pełny rząd albo kolumna znika i zwalnia miejsce",
      "Jedna linia to 10 pkt, ale dwie naraz 40, a trzy 90, więc opłaca się poczekać, o ile starczy ci miejsca. Raz na partię możesz odrzucić klocek, który nie pasuje",
      "Wszyscy dostają te same 48 klocków w tej samej kolejności, a po partii widać plansze wszystkich graczy. Gra ma swoje rekordy, a sam zagrasz w nią z ekranu głównego",
      "Klocki nagradzają dobre ruchy: podwójne i potrójne linie, serie, czysta plansza i pięć gwiazdek do zdobycia w każdej partii",
      "Owocowy słoik stoi teraz obok Klocków jako dłuższa gra: w lobby wśród gier planszowych, a na ekranie głównym pod mini-grami. Nie wypada już w turnieju, Szybkiej serii ani wyzwaniu dnia. Rekordy zostają",
    ],
  },
  {
    version: "1.14.0",
    title: "Poprawka",
    date: "2026-12-22",
    changes: [
      "Nowa gra Poprawka dla 2-6 osób, studencka karcianka: dokładasz kartę z tym samym przedmiotem albo symbolem, a wygrywa ten, komu pierwszemu skończą się karty",
      "Kolokwium każe dobrać dwie karty, Dziekanka zabiera turę, a Przepisywanie zamienia całe ręce. Do tego Zmiana planu, Termin zerowy, Warunek i Sesja",
      "Rywale siedzą wokół stołu z zakrytymi kartami w ręku, karty latają między wami, a kto ma już tylko jedną, dostaje znacznik „ostatnia karta”",
      "Zagrywasz bez dobierania? Rośnie ci seria, a ostatnia karta kończy partię uderzeniem w stół i konfetti",
      "Gdy rywal zaszkodzi ci dokładnie w chwili, w której zaczyna się twoja tura, telefon wibruje teraz jak przy szkodzie, a nie jak przy zwykłej turze",
    ],
  },
  {
    version: "1.13.0",
    title: "Minigolf i zmiany w Owocowym słoiku",
    date: "2026-12-22",
    changes: [
      "Nowa gra Minigolf dla 2-6 osób: odciągasz palec jak w procy, puszczasz i piłka leci. Dziewięć dołków, wygrywa najmniej uderzeń",
      "Wszyscy grają naraz ten sam dołek, każdy swoją piłką i we własnym tempie. Piłki rywali toczą się na żywo obok twojej, a po dołku widać, kto go wygrał i kto prowadzi",
      "Dołki losują się z dwunastu i są coraz trudniejsze: woda, piasek, wiatrak, portal i przyspieszacze, a na trudnych wybierasz między ryzykiem a drogą naokoło",
      "Owocowy słoik: cudzy wynik nie zaczyna już twojego słoika od nowa, połączenia nie wystrzeliwują już owoców ze słoika, a arbuza wreszcie da się ułożyć, bo owoców jest dziesięć rodzajów, bez mandarynki",
    ],
  },
  {
    version: "1.12.0",
    title: "Owocowy słoik",
    date: "2026-12-21",
    changes: [
      "Nowa mini-gra: Owocowy słoik. Upuszczasz owoce do słoika, a dwa jednakowe łączą się w większy, od wiśni aż do arbuza",
      "Wszyscy dostają te same 120 owoców w tej samej kolejności. Jedno połączenie potrafi uruchomić całą serię, a przepełniony słoik kończy grę",
      "Po partii widać słoiki wszystkich graczy, a wynik trafia do rekordów. Gra wchodzi też do turnieju, Szybkiej serii i wyzwania dnia",
    ],
  },
  {
    version: "1.11.0",
    title: "Duże emotki i wspólny śmiech",
    date: "2026-12-21",
    changes: [
      "Emotki naprawdę widać: duża emotka z nickiem wskakuje nad planszę, zamiast migać przy małej kropce",
      "Wspólny śmiech: gdy dwie osoby wyślą tę samą emotkę w ciągu 3 sekund, wybucha ona na całym ekranie",
      "Pasek emotek zostaje otwarty, więc możesz wysłać kilka pod rząd, a po zbiciu pionka, zatopieniu statku czy wypadnięciu kapsla trzy pasujące emotki pojawiają się same",
      "Nowy zestaw: 😂 💀 😭 😡 👏 💩. W Kampus Tour emotki działają też w trakcie partii",
    ],
  },
  {
    version: "1.10.0",
    title: "Kapsle ze zmiennymi polami",
    date: "2026-12-21",
    changes: [
      "Kapsle: co rundę zmieniają się pola z punktami, Tarcza, Pierścień albo Wyspy, a kapsle zostają tam, gdzie stanęły. Miniatura „Potem” pokazuje pola następnej rundy, więc możesz ustawić się zawczasu",
      "Kapsle: po 5 pkt nie wracasz już na start, wraca tylko ten, kto wypadł",
      "Kapsle: w odsłonie najpierw widać, kto gdzie celował, potem kapsle ruszają w prawdziwym tempie, a zderzenia i wypadnięcia naprawdę czuć: stół lekko drga, a kapsel wylatuje przez lukę",
      "Kapsle: zdobyte punkty pojawiają się nad kapslem, a gdy wybije cię rywal, telefon zawibruje",
    ],
  },
  {
    version: "1.9.0",
    title: "Kapsle",
    date: "2026-12-21",
    changes: [
      "Nowa gra Kapsle dla 2-6 osób: przeciągasz palcem, ustawiasz kierunek i siłę, a potem wszystkie kapsle ruszają naraz i zderzają się na oczach stołu",
      "Kapsle zostają tam, gdzie stanęły, i stamtąd zaczynasz następną rundę. Możesz strzelić, wybić rywala przez lukę w bandzie albo wybrać „Zostań” i bronić miejsca",
      "Im bliżej środka tarczy, tym więcej punktów. Za 5 pkt wracasz na start, więc nikt nie przesiedzi całej partii na środku",
      "Nowe emotki w reakcjach: 👍 ❤️ 😮 😭 💀 💩",
    ],
  },
  {
    version: "1.8.1",
    title: "Koniec Sabotażu i Wyprawy",
    date: "2026-12-21",
    changes: ["Sabotaż i Wyprawa znikają z listy gier, bo się nie sprawdziły. Rozegrane w nich partie zostają w historii"],
  },
  {
    version: "1.8.0",
    title: "Spokojniejsze gry główne",
    date: "2026-12-19",
    changes: [
      "Spokojniejsze ekrany gier głównych: nagłówek mówi jedno, „Twój ruch”, „Ruch: Ola” albo „Twój wybór”, gdy wszyscy decydują naraz, a pod planszą nie powtarzamy, kto się zastanawia",
      "Po partii od razu widać zwycięzcę i twoje miejsce, z wynikiem gry w jednym wierszu, linijką o tym, czy prowadzisz w wieczorze, i „Rewanż” pod kciukiem. Zwycięzca dostaje krótką chwilę z wibracją",
      "Statki: twoja flota i plansza rywala mieszczą się na ekranie naraz, a rozstawianie ma jeden duży przycisk gotowości",
      "Chińczyk sam wybiera jedyny pionek, którym można ruszyć, a Labirynt ma całe sterowanie w jednym rzędzie",
      "Wyprawa: „Idę dalej” i „Wracam” działają jednym dotknięciem, a cała decyzja mieści się na ekranie także przy 6 osobach. Podróbka pokazuje w odsłonie duży tytuł, a Licytacja i Kropki i kreski trzymają punkty przy kropkach graczy",
      "Kalambury i Państwa-miasta bez objaśnień powtarzanych co rundę, a Kampus Tour otwiera decyzję od razu po zatrzymaniu pionka i ma „Jak grać” w trakcie partii",
      "Ekran wyboru gry jest krótszy: opis w jednym zdaniu, gracze nad trybami, bilans z każdym rywalem pod jego awatarem i opis tylko wybranego trybu",
    ],
  },
  {
    version: "1.7.1",
    title: "Poprawka czarnego ekranu w mini-grach",
    date: "2026-12-17",
    changes: ["Połowa mini-gier, m.in. Stój!, Sudoku i Balon, po starcie pokazywała czarny ekran. Znowu działają wszystkie"],
  },
  {
    version: "1.7.0",
    title: "Nowy ekran główny i cele po mini-grze",
    date: "2026-12-17",
    changes: [
      "Spokojniejszy ekran główny: na górze powrót do żywego pokoju i pola kodu, niżej wyzwanie dnia jako największy kafel z podglądem gry i twoim miejscem dziś",
      "Pod wyzwaniem dnia cele zamiast podpowiedzi: twój wynik i rekord, który możesz pobić albo musisz obronić",
      "Po mini-grze jedna linijka o tym, co najważniejsze: nowy rekord, awans albo ile brakuje do osoby wyżej, a pod nią tylko ty, osoba przed tobą i lider. Gdy wskakujesz na pierwsze miejsce, widzisz, kogo wyprzedzasz",
      "Każdy wynik widać raz i w tej samej jednostce co w rekordach, a gra solo kończy się bez przewijania, z „Jeszcze raz” pod kciukiem",
      "Nowy rekord i awans mają swoją krótką chwilę: wynik podskakuje w twoim kolorze, a telefon delikatnie wibruje",
      "Wersja strony i „Co nowego” są teraz na dole twojego profilu",
      "Na liście mini-gier wybrana gra nie chowa się już pod dolnym paskiem",
    ],
  },
  {
    version: "1.6.0",
    title: "Nowy wygląd",
    date: "2026-12-17",
    changes: [
      "Nowy wygląd całej strony: ciepłe, ciemnobrązowe tło zamiast szarego, brzoskwiniowy kolor głównych przycisków i nowe, czytelniejsze czcionki",
      "Przyciski akcji leżą zawsze na dole ekranu, w zasięgu kciuka, a gdy czekamy na ciebie, ekran obramowuje twój kolor",
      "Gry karciane (Licytacja na ślepo, Sabotaż, Memory) mają karty jak z papieru, a ujemna nagroda w Licytacji jest wyraźnie oznaczona słowem „Kara”",
      "Plansze, kafle i tabele są spokojniejsze i lepiej odcinają się od tła; w Statkach trafienia i zatopione statki są teraz różowoczerwone",
    ],
  },
  {
    version: "1.5.0",
    title: "Wspólne wyzwanie dnia i pojedynki",
    date: "2026-11-19",
    changes: [
      "Wyzwanie dnia jest takie samo dla wszystkich: pierwsza próba ma wspólny układ i tylko ona trafia do rankingu dnia. Kolejne próby to trening z nowym układem",
      "Seria dni z wyzwaniem: jeden opuszczony dzień w tygodniu jej nie przerywa. Serię i łączną liczbę dni widać na kafelku wyzwania i w profilu",
      "Kafle mini-gier pokazują podgląd gry zamiast ikony, a wybrana gra rusza na nim jak na ekranie instrukcji",
      "W pokoju nad listą mini-gier są propozycje „Dla was teraz”: gra, w którą ktoś jeszcze nie grał, wyrównany pojedynek o rekord i gry, których dziś nie było",
      "Pojedynki: w lobby i po partii widać bilans z każdym przy stole („Ty : Ola 7:4”), a na ekranie gry bilans w tej grze",
      "Rekord stołu: obok rekordu wszech czasów najlepszy wynik osób, które są teraz w pokoju",
      "Jaśniejsze karty i kafle, a podpisy sekcji zwykłą czcionką zamiast wersalików",
    ],
  },
  {
    version: "1.4.0",
    title: "Licytacja na ślepo",
    date: "2026-11-18",
    changes: [
      "Nowa gra dla 2-6 osób: Licytacja na ślepo. Co rundę odkrywa się nagroda, a wszyscy naraz kładą zakrytą kartę od 1 do 15. Równe karty się znoszą, a gdy nikt nie wygra, nagroda przechodzi do następnej rundy",
    ],
  },
  {
    version: "1.3.0",
    title: "Profil gracza",
    date: "2026-11-18",
    changes: [
      "Profil gracza: kółko z inicjałem na ekranie głównym pokazuje twoją historię partii, gry, rekordy, wygrane wieczory i bilans z osobami, z którymi grasz. Nick zmienisz teraz na profilu",
      "Profil każdego gracza otworzysz, dotykając jego nicku w rekordach albo w podsumowaniu wieczoru",
    ],
  },
  {
    version: "1.2.0",
    title: "Nowe lobby i powrót do partii",
    date: "2026-11-11",
    changes: [
      "Nowe lobby: gracze to rząd awatarów, kod pokoju zwija się do paska, a gry są w czytelnych grupach. Gospodarz może wyrzucić gościa, dotykając jego awatara",
      "Partię można przerwać: ikona wyjścia w nagłówku pozwala gospodarzowi zakończyć grę dla wszystkich, a każdemu wyjść z pokoju",
      "Partia przeżywa aktualizację strony: po krótkiej przerwie wszyscy sami wracają do tego samego pokoju i grają dalej, a przerwa nie zabiera czasu na ruch. Odświeżenie strony w trakcie takiej przerwy nie odbiera miejsca w pokoju",
      "Odświeżone ekrany Sabotażu, Wyprawy, Podróbki, Kalamburów i Państw-miast: więcej widać od razu, mniej trzeba liczyć",
      "Podróbka ma 60 nowych par pytań, Który rok? nową pulę wydarzeń, a Kalambury nową listę haseł",
      "Rekordy: wynik jest na pierwszym planie, widać, ile brakuje ci do lidera, a na górze czeka rekord, który najłatwiej teraz zdobyć",
      "Gdy gospodarz wyjdzie z pokoju albo straci połączenie na dłużej niż 15 sekund, jego rolę przejmuje ktoś obecny",
      "Zgubione połączenie mniej psuje: wejście kodem pod tym samym nickiem oddaje ci twoje miejsce w partii, a rewanż nie czeka na osobę, która straciła połączenie",
    ],
  },
  {
    version: "1.1.0",
    title: "Podróbka, Sabotaż i Wyprawa",
    date: "2026-11-09",
    changes: [
      "Trzy nowe gry dla większej ekipy: Sabotaż (3-6 osób, licytacja zakrytych kart), Wyprawa (2-6 osób, wspólny szlak i ryzyko powrotu) oraz Podróbka (3-6 osób, wykrywanie osoby z innym pytaniem)",
      "Jak grać: każda gra główna ma krótką kartę z zasadami. Rozwiniesz ją na ekranie gry przed startem, a w trakcie partii otworzysz ikoną z pytajnikiem, także jako widz (w Kampus Tour ikony w partii jeszcze nie ma)",
    ],
  },
  { version: "1.0.0", title: "Początek listy zmian", date: "2026-11-06", changes: ["Dodanie changelogu"] },
];

export const VERSION = CHANGELOG[0].version;

/** Południe, żeby strefa czasowa nie przesunęła daty na sąsiedni dzień. */
const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("pl", { dateStyle: "long" });

const Meta = ({ version, date }: { version: string; date: string }) => (
  <span className="text-sm text-fg-muted">
    <span className="font-mono text-[13px] tabular-nums">{version}</span> · {formatDate(date)}
  </span>
);

const Changes = ({ changes }: { changes: string[] }) => (
  <ul className="flex flex-col gap-3 text-[15px] leading-snug">
    {changes.map((change) => (
      <li key={change}>{change}</li>
    ))}
  </ul>
);

const [latest, ...older] = CHANGELOG;

/** Najnowsza wersja rozwinięta, starsze zwinięte do tytułu, numeru i daty (L-70). */
export function Changelog({ onBack }: { onBack: () => void }) {
  return (
    <Screen name="changelog" dropped={false}>
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <h1 className="screen-title">Co nowego</h1>
      <section aria-labelledby="najnowsza" className="tile flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h2 id="najnowsza" className="section-title leading-tight">
            {latest.title}
          </h2>
          <Meta version={latest.version} date={latest.date} />
        </div>
        <Changes changes={latest.changes} />
      </section>
      <h2 className="section-title">Wcześniej</h2>
      <ul className="flex flex-col divide-y divide-line rounded-tile bg-surface">
        {older.map(({ version, title, date, changes }) => (
          <li key={version}>
            <details className="group">
              <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                  <span className="font-bold">{title}</span>
                  <Meta version={version} date={date} />
                </span>
                <CaretDown size={14} className="shrink-0 text-fg-muted transition-transform duration-180 group-open:rotate-180" aria-hidden />
              </summary>
              <div className="px-3.5 pt-1 pb-4">
                <Changes changes={changes} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
