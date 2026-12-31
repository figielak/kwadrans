import { ArrowLeft, CaretDown } from "@phosphor-icons/react";
import { Screen } from "./ui.tsx";

/** Historia wersji strony, najnowsza na górze. Nowy wpis na początku listy to zarazem nowy numer wersji; `title` nazywa temat, zwykle gry. */
export const CHANGELOG: { version: string; title: string; date: string; changes: string[] }[] = [
  {
    version: "2.21.0",
    title: "Pod przykrywką: Agent wie",
    date: "2026-12-31",
    changes: [
      "Pod przykrywką ma nowy tryb „Agent wie”. Na karcie ze słowem widzisz też swoją stronę, więc agent od początku wie, że musi udawać",
      "Agent, który odpadnie, raz zgaduje słowo większości. Jeśli trafi, wygrywa sam",
      "Tryby Klasyczny i Z Pustym działają jak dotąd",
    ],
  },
  {
    version: "2.20.0",
    title: "Kim jestem? przy dużym stole",
    date: "2026-12-31",
    changes: [
      "W „Kim jestem?” zagra teraz do 15 osób naraz. Na Imprezie usiądźcie przy dużym stole i wybierzcie Czółko",
      "Każdy widzi hasła wszystkich oprócz swojego. W swojej kolejce zadajesz jedno pytanie, np. „Czy jestem człowiekiem?”, reszta mówi „tak” albo „nie” i pyta następna osoba",
    ],
  },
  {
    version: "2.19.1",
    title: "Pod przykrywką: nowe słowa",
    date: "2026-12-31",
    changes: [
      "Pod przykrywką ma nowe pary słów, mniej podobne do siebie, np. Jeż i Kaktus. Łatwiej wyłapać, kto ma inne słowo",
    ],
  },
  {
    version: "2.19.0",
    title: "Czółko: Kim jestem?",
    date: "2026-12-31",
    changes: [
      "Czółko ma nowy tryb „Kim jestem?” dla 3-6 osób, w pokoju i przy stole na Imprezie. Każdy gra na swoim telefonie i ma własne hasło, które widzą tylko inni",
      "Po kolei zadajecie na głos jedno pytanie na „tak” albo „nie”. Zgadnięcie klika osoba obok, a pomyłkę można cofnąć",
      "Gra trwa, aż zgadną wszyscy. Im szybciej zgadniesz, tym więcej punktów. Możesz się też poddać, wtedy dostajesz 0",
    ],
  },
  {
    version: "2.18.0",
    title: "Strona ze wszystkimi grami",
    date: "2026-12-31",
    changes: [
      "Strona games.figielak.dev/gry pokazuje teraz wszystkie gry, a nie osiem. Możesz wysłać ją komuś, kto nie zna Kwadransa",
      "Wybierasz, ile was jest, i zostają tylko gry dla tylu osób",
      "Każda gra główna ma swoją stronę z zasadami i zrzutami z partii",
      "Wszystkie mini-gry, planszówki, karty i Statki możesz tam od razu wypróbować, sam albo z botami. Wyniki z prób nie trafiają do rekordów",
    ],
  },
  {
    version: "2.17.0",
    title: "Kto z nas?, Tajna misja i Pod przykrywką",
    date: "2026-12-31",
    changes: [
      "Dwie nowe gry dla całej sali na Imprezie. Nie trzeba siadać do stołu, każdy dołącza ze swojego telefonu",
      "Kto z nas? (4-30 osób): 8 pytań o to, kto z was najbardziej pasuje. Głosujesz i typujesz, kto dostanie najwięcej głosów. Trafiony typ to 1 punkt",
      "W Kto z nas? jest pięć kategorii, w tym Sylwestrowe i Bez cenzury dla dorosłych. Gra nie pokazuje, kto na kogo głosował",
      "Tajna misja (5-30 osób) trwa w tle, także gdy gracie przy stołach. Wykonujesz po cichu trzy zadania i odgadujesz cudze. Zadanie potwierdzone przez świadka to 2 punkty, a odgadnięte 1 punkt",
      "Pod przykrywką (4-15 osób) to nowa gra przy dużym stole. Większość ma jedno słowo, agenci podobne, a nikt nie wie, po której jest stronie. Podajecie skojarzenia na głos, rozmawiacie i głosujecie, kto odpada",
      "Wyniki Kto z nas? i Tajnej misji widać na telewizorze, z podium i waszymi postaciami. W Kto z nas? wskazana osoba świeci na cały ekran swoim kolorem",
    ],
  },
  {
    version: "2.16.0",
    title: "Bez filtra: druga talia",
    date: "2026-12-31",
    changes: [
      "W Bez filtra gospodarz wybiera teraz talię. Oryginalna to dotychczasowe karty",
      "Talia AI to 80 nowych pytań i 150 nowych odpowiedzi napisanych przez AI. Jest ostrzejsza, dla dorosłych",
      "30 z tych pytań to zdania z luką, np. „Polak, Niemiec i ____ wchodzą do baru”. Po wybraniu karty widzisz całe zdanie",
    ],
  },
  {
    version: "2.15.0",
    title: "Impreza: sala i duży stół",
    date: "2026-12-31",
    changes: [
      "Na Imprezie jest jeden duży stół dla 15 osób. Najpierw siadacie, a potem gospodarz wybiera grę, np. Tajniaków albo Mafię",
      "Po partii gospodarz dotyka „Inna gra” i wszyscy wracają do wyboru gry, bez wracania na salę",
      "Przy każdej grze widać, ilu osób brakuje albo ile będzie oglądać. Goście mogą zaznaczyć, w co chcą zagrać",
      "Na sali wisi girlanda, a goście stoją jako postacie. Lider ma koronę",
      "Telewizor wygląda jak impreza: wasze postacie stoją na podium i siedzą przy stołach, a po wygranej cały ekran świeci kolorem zwycięzcy",
    ],
  },
  {
    version: "2.14.0",
    title: "Wyjście nie kończy gry",
    date: "2026-12-31",
    changes: [
      "Gdy ktoś wyjdzie z gry na trzy osoby lub więcej, reszta gra dalej. Wcześniej partia zwykle się kończyła",
      "Kto wyszedł, może wrócić na swoje miejsce z kartami i punktami: kodem pokoju pod tym samym nickiem, a na Imprezie przy tym samym stole",
      "Uśpiony telefon nie traci miejsca do końca partii, dopóki gra choć jedna osoba",
      "W Turnieju, Szybkiej serii i Igrzyskach można wrócić do końca serii. Za opuszczone gry nie ma punktów",
      "Podróbka i Anonimowe wyznania kończą się, gdy zostaną dwie osoby, bo we dwoje nic nie da się ukryć",
      "Uśpiony telefon nie anuluje już rundy w Podróbce, jeśli grają co najmniej cztery osoby i to nie jego właściciel jest Podróbką",
    ],
  },
  {
    version: "2.13.0",
    title: "Własna postać",
    date: "2026-12-31",
    changes: [
      "Złóż swoją postać: włosy, twarz, zarost, czapka, okulary i ubranie. Są też rzeczy na wygłupy, np. fryzura szalonego naukowca, kaczka na głowę i maska z rurką. Otwórz profil kółkiem u góry i wybierz „Zmień postać” albo dotknij siebie w lobby",
      "Tę samą postać widać na ekranie głównym, w lobby, na sali Imprezy, na telewizorze i w grach z postaciami, np. w 5 sekund, Rankingu Znajomych i Czółku",
      "Kolor postaci dalej zależy od koloru wybranego w pokoju",
      "W Pod przykrywką własna czapka i okulary są schowane, żeby nikogo nie zdradziły",
    ],
  },
  {
    version: "2.12.0",
    title: "5 sekund",
    date: "2026-12-31",
    changes: [
      "Nowa gra dla 2-6 osób, w zwykłym pokoju i przy stole na Imprezie. Masz 5 sekund, żeby wymienić na głos trzy przykłady, np. dodatki do pizzy",
      "Po „Start” są 2 sekundy na przeczytanie zadania. Potem wieżyczka się obraca, a ostatnia kulka spada równo z końcem czasu",
      "Odpowiedź zalicza następna osoba, a potem sama odpowiada. Każdy gra trzy razy, za zaliczoną odpowiedź jest 1 punkt",
      "Do wyboru zadania Normalne albo 18+",
      "Grajcie w jednym pokoju albo na rozmowie głosowej, bo musicie się słyszeć",
    ],
  },
  {
    version: "2.11.0",
    title: "Ranking Znajomych i Anonimowe wyznania",
    date: "2026-12-31",
    changes: [
      "Dwie nowe gry dla 3-6 osób, w zwykłym pokoju i przy stole na Imprezie. W obu wybieracie pytania Normalne albo 18+",
      "Ranking Znajomych: na pytanie, np. „Kto najgorzej kłamie?”, każdy w tajemnicy układa podium z trzech osób. Możesz wskazać też siebie",
      "Z waszych głosów powstaje wspólne podium, odsłaniane na scenie od trzeciego miejsca do pierwszego. Za każde trafione miejsce dostajesz punkt",
      "Anonimowe wyznania: odpowiadasz „Tak” albo „Nie” na osobiste pytanie i zgadujesz, ile osób przy stole odpowie „Tak”",
      "Dokładny typ daje 2 punkty, pomyłka o jeden daje 1. Gra pokazuje tylko liczbę odpowiedzi „Tak”, nigdy kto jak odpowiedział",
    ],
  },
  {
    version: "2.10.0",
    title: "Mafia",
    date: "2026-12-30",
    changes: [
      "Nowa gra dla 7-15 osób, każda na swoim telefonie. Na sali imprezy wybierz „Duży stół · Mafia”",
      "Telefon zastępuje prowadzącego: rozdaje role, prowadzi noc i liczy głosy. Wy rozmawiacie na głos i szukacie mafii",
      "Świt i wynik głosowania cały stół poznaje w tej samej chwili, a role dopiero po partii",
      "Około połowy osób dostaje kartę akcji do zagrania raz, w dzień: Podgląd, Kradzież, Wskrzeszenie i siedem innych",
      "Telefon może leżeć na stole: rolę widać tylko, gdy przytrzymasz kartę, a wybór potwierdzasz bez pokazywania imienia",
      "Dzwonek obok tytułu włącza dźwięki. Wystarczy jeden telefon na stole",
    ],
  },
  {
    version: "2.9.0",
    title: "Bez filtra",
    date: "2026-12-29",
    changes: [
      "Nowa gra dla 3-6 osób z czarnym humorem. Do pytania dobierasz najlepszą odpowiedź ze swoich sześciu kart",
      "Sędzia odkrywa odpowiedzi po jednej i czyta je na głos. Tylko on widzi teksty, reszta słucha, więc grajcie w jednym pokoju albo na rozmowie głosowej",
      "Po werdykcie wszyscy widzą zwycięską odpowiedź, a po chwili jej autora. Jego telefon zalewa jego kolor",
      "Sędzią jest każdy po dwa razy. W Bez filtra zagracie też przy stole na Imprezie",
    ],
  },
  {
    version: "2.8.0",
    title: "Tajniacy",
    date: "2026-12-29",
    changes: [
      "Podzielcie się na dwie drużyny i wybierzcie szefów wywiadu. Na wspólnej planszy czeka 25 haseł, a klucz znają tylko szefowie",
      "Wskazówki mówicie na głos, bez pisania. Szef wybiera w telefonie tylko liczbę haseł",
      "W pokoju zagrają 4-6 osób. Na Imprezie otworzycie też duży stół do Tajniaków dla maksymalnie 10 osób",
      "Wygrana liczy się każdemu w zwycięskiej drużynie, także szefowi",
      "Na sali imprezy pierwsze dotknięcie po czyimś przyjściu już nie przepada",
    ],
  },
  {
    version: "2.7.0",
    title: "Czółko",
    date: "2026-12-29",
    changes: [
      "Nowa gra dla 3-6 osób: przykładasz telefon do czoła, a reszta podpowiada ci hasło na głos. Masz 60 sekund, żeby zgadnąć jak najwięcej",
      "Do wyboru są trzy talie: Ogólne, Pokaż to (same gesty, bez mówienia) i Dla dorosłych",
      "Punkty dostaje też osoba, która najlepiej podpowiadała. Wskazuje ją zgadujący po swojej turze",
      "Gdy ktoś wyjdzie w trakcie, reszta gra dalej, dopóki zostają co najmniej dwie osoby",
      "Na imprezie w Czółko zagra też 3-10 osób na jednym telefonie, który krąży z rąk do rąk. Punkty trafiają do tabeli imprezy",
    ],
  },
  {
    version: "2.6.0",
    title: "Strony gier i zaproszenia z obrazkiem",
    date: "2026-12-28",
    changes: [
      "Osiem gier ma własną stronę z zasadami i zrzutami: Statki, Kalambury, Państwa-miasta, Chińczyk, Gomoku, Kropki i kreski, Memory i Kampus Tour. Znajdziesz je pod „Poznaj wszystkie gry” na ekranie głównym",
      "Przycisk „Zagraj” na stronie gry od razu tworzy pokój z tą grą",
      "Link do Kwadransa i zaproszenie do pokoju wysłane na czacie pokazują obrazek z gier i krótki opis",
      "Wulgarnego nicku nie da się już ustawić",
    ],
  },
  {
    version: "2.5.1",
    title: "Impreza: wyniki na telewizorze i powrót kodem",
    date: "2026-12-27",
    changes: [
      "Po aktualizacji strony powrót kodem do prawie pełnego pokoju albo stołu imprezy nie blokuje go już dla następnych osób. Wcześniej widziały, że jest pełny, choć było wolne miejsce",
      "Podsumowanie imprezy na telewizorze mieści się w całości, także ze wszystkimi tytułami. Wcześniej ostatni tytuł i dół podium uciekały poza ekran",
      "Gdy na telewizorze jest 7 stołów albo więcej, przy każdym widać więcej nicków",
    ],
  },
  {
    version: "2.5.0",
    title: "Impreza do 30 osób",
    date: "2026-12-27",
    changes: [
      "Zrób imprezę z ekranu głównego: jeden kod dla wszystkich, wspólna sala i kilka stołów naraz. Siadasz, gdzie chcesz, a w trakcie partii możesz oglądać",
      "Każda partia przy stole daje punkty do wspólnej tabeli. Na sali widać podium, kto jest wolny i w co grają inni, a kogoś z sali zaprosisz do swojego stołu",
      "Tabelę imprezy otworzysz na telewizorze: ma kod QR do dołączania, wszystkie stoły, punkty, historię i ogłasza każdy wynik",
      "Na koniec jest podsumowanie z mistrzem, podium, tytułami i twoim wynikiem. Przez dobę wrócisz do niego z ekranu głównego",
      "W lobby widać, kto dołączył do życzenia i kto został gospodarzem, a wybrana gra przelatuje z listy na swój ekran także u gości",
    ],
  },
  {
    version: "2.4.1",
    title: "Koniec czasu nie zabiera rund",
    date: "2026-12-27",
    changes: [
      "Gdy w mini-grze skończy się czas, zaliczone rundy zostają: w W pamięci, Trzech kubkach i Śledzeniu, a w Wieży postawione piętra. Wcześniej przepadało wszystko",
      "W Mapie liczą się wszystkie oddane strzały, a za każde brakujące miasto dochodzi 1000 km. Policz kropki, Kąt, Który rok?, Odcień, Środek, Tort i Nożyczki też zostawiają oddane odpowiedzi, a brakujące liczą z największą możliwą pomyłką",
      "W Balonie zostają zgarnięte punkty, a balony, na które zabrakło czasu, liczą się jak pęknięte",
    ],
  },
  {
    version: "2.4.0",
    title: "Dziesiątki z iskrą",
    date: "2026-12-25",
    changes: [
      "W Dziesiątkach kafle sprężynują pod palcem, a każda para wybucha w twoim kolorze. Im dłuższa seria, tym mocniej świeci ramka, a co 5 par z rzędu przez planszę idzie fala",
      "Bardzo szybka para to „Błyskawica!”, a w ostatnich 5 sekundach plansza bije razem z zegarem. Zasady i rekordy bez zmian",
    ],
  },
  {
    version: "2.3.2",
    title: "Nowe obrazki mini-gier",
    date: "2026-12-23",
    changes: ["Kafle mini-gier mają nowe obrazki: pokazują, co się w grze robi, i wyglądają jak ona po ostatnich zmianach. Te same obrazki ruszają się na ekranie z zasadami"],
  },
  {
    version: "2.3.1",
    title: "Powrót do mini-gry",
    date: "2026-12-23",
    changes: ["Po odświeżeniu strony w trakcie mini-gry znów masz przycisk „Start” i grasz od nowa w czasie, który został. Wcześniej ekran czekał na innych, aż minął limit"],
  },
  {
    version: "2.3.0",
    title: "Wszystkie mini-gry od nowa",
    date: "2026-12-23",
    changes: [
      "Odświeżyliśmy wszystkie 30 mini-gier: żywiej reagują na dotyk, po pomyłce pokazują, co poszło nie tak, a po partii widać, gdzie zyskujesz i gdzie tracisz",
      "Refleks nie liczy najgorszej rundy. W Stój! szybkie trafienie daje 2 punkty, a błąd zabiera 4. Stoper ma trzy próby: na 5, 10 i 7 sekund",
      "Przytrzymaj kończy się finałem z dwoma błyskami, Za zasłoną dwiema kulkami naraz, a Rytm ma trzy tempa",
      "Sekwencja zaczyna się od 3 kroków i przyspiesza. W pamięci szybciej się rozkręca, a w Trzech kubkach od 5. rundy zdarza się, że ruszają wszystkie naraz",
      "Na półce w Zakupach leżą przedmioty podobne do tych z listy. Mapa prowadzi od dużych miast do mniejszych, a Który rok? pokazuje drogę od twojej odpowiedzi do prawdziwej daty",
      "Tabela Schultego dolicza za pomyłkę 2 sekundy zamiast 3. Sudoku pokazuje, z czym kłóci się zła cyfra, a Dziesiątki mają zawsze od 4 do 8 par na planszy",
      "Policz kropki i Kąt mają własną klawiaturę i po każdej odpowiedzi pokazują pomyłkę na obrazku. Liczenie mówi, które działania idą ci najszybciej, a każda partia ma tyle samo trudnych",
      "Trzy idealne trafienia z rzędu poszerzają klocek w Wieży. W dwóch tortach jedna porcja ma być podwójna, a w Nożyczkach są kształty z dziurą i z dwóch wysp",
      "W Narysuj koło liczy się średnia z trzech najlepszych prób. Środek ma też łuki i łamane, a najgorsza runda odpada. W Odcieniu na koniec zapamiętujesz dwa kolory naraz",
      "Kolor liter, Obrót i Literówka mają zwrot na ostatnie 10 sekund: wybierasz słowo zamiast koloru, figura staje na skos, a szukasz jedynego poprawnego słowa",
      "W Balonie ryzyko bardziej się opłaca, bo balony wytrzymują od 4 do 31 stuknięć. W Śledzeniu dotykasz kulek, a powtórka pokazuje, gdzie zgubiła się twoja. Inny element co jakiś czas daje łatwą planszę",
      "Piętnaście gier z nowymi zasadami zaczyna rekordy od zera, bo starych wyników nie dałoby się uczciwie porównać: Stoper, Przytrzymaj, Za zasłoną, Rytm, Stój!, Narysuj koło, Środek, Nożyczki, Odcień, Balon, Kolor liter, Obrót, Literówka, Sekwencja i Trzy kubki. Historia partii i wygrane zostają",
    ],
  },
  {
    version: "2.2.1",
    title: "Poprawka wyników",
    date: "2026-12-23",
    changes: ["Twoje miejsce po gonitwie w Wyścigu kurczaków i po podejściu w Połowie tygodnia nie wyskakuje już na chwilę poza krawędź ekranu"],
  },
  {
    version: "2.2.0",
    title: "Połów tygodnia",
    date: "2026-12-23",
    changes: [
      "Na ryby ma Połów tygodnia: co poniedziałek nowe łowisko, a dla wszystkich ten sam pożyczony sprzęt i te same ryby. Masz trzy podejścia po 10 rzutów i liczy się najlepsze. Otwiera się po pierwszej wyprawie",
      "Podejścia i ranking wiszą na tablicy na przystani, a obok nich podium zeszłego tygodnia. Po podejściu ryby trafiają na wagę i od razu widać, kogo udało się minąć",
      "Ryby z Połowu tygodnia wracają do wody: dają punkty, ale nie monety ani album. Duża liczy się za połowę",
      "Każdy gatunek ma rekord: w albumie widać, kto ma najdłuższą rybę. Gdy ktoś pobije twój rekord, dowiesz się tego pod dzwonkiem w porcie",
      "Kafel Na ryby na ekranie głównym mówi, co nowego: pobity rekord, nowy połów albo twoje miejsce",
    ],
  },
  {
    version: "2.1.0",
    title: "Na ryby",
    date: "2026-12-23",
    changes: [
      "Nowa gra Na ryby dla jednej osoby, z ekranu głównego: wybierasz cień w wodzie, zarzucasz i holujesz. Trzymasz palec, żeby zwijać żyłkę, a gdy ryba szarpie, puszczasz",
      "W albumie czekają 24 gatunki z trzech łowisk, od płoci po legendarne ryby. Zapisuje się twoja najdłuższa ryba każdego gatunku, a za długie są medale. Nowy gatunek i pierwszy medal dają dodatkowe monety",
      "Za ryby dostajesz monety, a w sklepie kupujesz za nie wędki, spławiki, łodzie i echosondę. Nowy sprzęt widać przy łowieniu",
      "Postęp zapisuje się sam. Na inny telefon przeniesiesz go kodem z przycisku „Postęp”. Zapisz ten kod, bo uratuje postęp także po wyczyszczeniu przeglądarki",
      "Losowa gra na ekranie głównym to teraz mały przycisk obok „Wszystkie mini-gry”",
    ],
  },
  {
    version: "2.0.0",
    title: "Kwadrans 2.0",
    date: "2026-12-22",
    changes: [
      "Nowa gra Wyścig kurczaków dla 2-6 osób: wszyscy biegną naraz tym samym torem. Przytrzymujesz palec, żeby naładować skok, puszczasz, żeby skoczyć, a na końcu wali się most",
      "Nowa gra Klocki dla 1-6 osób: układasz drewniane klocki na planszy 7×7, a pełne rzędy i kolumny znikają. Zagrasz też sam, z ekranu głównego",
      "Igrzyska: Kapsle, Minigolf i Wyścig kurczaków po kolei w krótszych wersjach, ze wspólną tabelą i dogrywką przy remisie",
      "Owocowy słoik stoi teraz obok Klocków jako dłuższa gra i nie wypada już w turnieju, Szybkiej serii ani wyzwaniu dnia. Rekordy zostają",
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
      {older.length > 0 && (
        <>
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
        </>
      )}
    </Screen>
  );
}
