# Audyt układu: Claude

Faza 31, zadanie 31-02. Podstawa: 60 zrzutów 360×640 (`spis.md`) i kod w `apps/web/src/screens/`. Bez zmian w kodzie.
Styl „Ciepłe drewno” zostaje: fonty, kolory i ikony są spójne i nie wymagają wymiany. Problemem jest hierarchia, droga do gry i brak odpowiedzi na dotyk.
Pliki bez ścieżki leżą w `apps/web/src/screens/`. Oznaczenie **[błąd]** to coś, co działa źle, a nie kwestia gustu.

## Wspólne dla wielu ekranów

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-01 | wysoka | brak w całym `apps/web/src`, przełączanie w `Home.tsx:114-125`, `App.tsx:89-120` | **[błąd]** Nowy ekran otwiera się w miejscu, do którego był przewinięty poprzedni. „Co nowego” otwarte ze stopki profilu startuje w środku listy (`nowosci-01`). | Przy zmianie ekranu ustawiać przewinięcie na górę, a przy „Wróć” przywracać poprzednie miejsce. |
| C-02 | wysoka | `Lobby.tsx:526`, `MiniGames.tsx:53`, `index.css:196` | Wybór gry odpowiada tylko skalą 0,98 i obrysem. Żadna z tych akcji nie wibruje, nic nie łączy dotkniętego kafla z tacą, w której gra się pojawia. | Jedna wspólna odpowiedź kafla: wyraźne ugięcie, odskok, krótka wibracja i widoczne przejście miniatury do tacy. |
| C-03 | średnia | `Lobby.tsx:526`, `MiniGames.tsx:53`, `Setup.tsx:147` | Ta sama czynność „wybierz grę” ma trzy wyglądy: ikona na `surface`, podgląd na `raised`, ikona z obrysem 2 px. | Jeden kafel gry z wariantami (podgląd albo ikona, rozmiar), te same stany wyboru i życzeń. |

## Strona główna

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-04 | średnia | `Home.tsx:49` (`home-03`) | „Sam” to siedem równorzędnych rzeczy: wyzwanie, dwa cele, losowa, lista, Słoik i Klocki. Treść ma 774 px, więc dłuższe gry chowają się pod tacą i nikt o nich nie wie. | Wyzwanie jako jedyny duży kafel, a „Losowa”, lista, Słoik i Klocki jako zwarty rząd małych kafli z podglądem. |
| C-05 | średnia | `Home.tsx:49` (`home-03`, `home-07`) | Nazwy ucinają się przy najważniejszych informacjach: „Policz kr…”, „Jeden wspólny układ dla ws…”, „12 mi…”. | Krótsza linia stanu, a w celach nazwa gry w całości i wynik w drugiej linii. |
| C-06 | niska | `Home.tsx:213-226` | „Losowa gra” startuje od razu, bez pokazania, co wypadło. Losowanie nie ma żadnego napięcia. | Krótka ruletka po miniaturach, ta sama co w pokoju. Dotknięcie ją kończy. |
| C-07 | niska | `Home.tsx:223` | Link „Wszystkie mini-gry (30)” łamie się w dwie linie i stoi obok przycisku o innym wyglądzie. | Kafel tej samej wysokości co „Losowa gra”. |

## Lobby

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-08 | wysoka | `Lobby.tsx:526-560` (`lobby-02`, `lobby-03`) | Gry główne, czyli najważniejsza treść, wyglądają najsłabiej: jednakowe brązowe kafle z cienką ikoną. Mini-gry mają podglądy. Lista nie zachęca i trudno ją przejrzeć wzrokiem. | Nieruchoma scenka gry na kaflu, jak w mini-grach, bez koloru na kategorię. |
| C-09 | wysoka | `Lobby.tsx:90` (`lobby-03`) | Przy 6 osobach w pierwszym widoku mieszczą się 3 gry główne z 11. Miejsce zajmują gracze, bilanse i dwa duże kafle. Treść ma 1171-1310 px. | Bilans pod awatarami zamiast osobnego panelu, niższe „Mini-gry” i „Turniej”, a na górze jeden wiersz gier podpowiedzianych stołowi. |
| C-10 | średnia | `Lobby.tsx:90`, `WishMarks` (`lobby-03`, `lobby-07`) | Życzenie gościa to kropka 12 px w rogu kafla. Gospodarz może jej nie zobaczyć, bo gra jest niżej. | Gry z życzeniami trafiają do wiersza na górze, z awatarem proszącego. Nowe życzenie wskakuje. |
| C-11 | średnia | `Lobby.tsx:718` (`lobby-01`) | Sam w pokoju gracz ma wypełnioną „Szybką serię”, choć najważniejsze jest zaproszenie. Udostępnianie to mała ikona. | Dopóki gospodarz jest sam, wypełnionym przyciskiem jest „Zaproś znajomych”, a seria ma obrys. |
| C-12 | niska | `Lobby.tsx:204` | Dołączenie osoby, czyli najweselszy moment lobby, to mały ruch jednego awatara. | Awatar wskakuje z odbiciem, z krótką wibracją u gospodarza. |

## Lista mini-gier

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-13 | wysoka | `MiniGames.tsx:98-107`, `forYou.ts:31` (`mini-01` → `mini-03`) | **[błąd]** Dotknięta karta „Dla was teraz” znika spod palca: wybrana gra jest pomijana na liście i w jej miejsce wchodzi inna. Wygląda, jakby wybrało się nie tę grę. | Ustalić trójkę przy wejściu na ekran i zmieniać ją dopiero po partii albo gdy zmieni się skład. |
| C-14 | wysoka | `MiniGames.tsx:139` (`mini-01`) | 30 gier na 1944 px, bez skrótów. „Dla was teraz” zajmuje pół ekranu, a z siatki widać tylko górę pierwszego rzędu. | „Dla was teraz” jako rząd trzech kafli albo przewijany w bok, pod nim przyklejone kategorie. |
| C-15 | wysoka | `MiniGames.tsx:181-185` | „Losuj” od razu przeskakuje do wyniku i przewija listę. Najlepszy moment do zabawy mija bez śladu. | Ruletka: podświetlenie skacze po kaflach, zwalnia i staje, potem miniatura leci do tacy. Najwyżej około 1,2 s, dotknięcie kończy. |
| C-16 | średnia | `MiniGames.tsx:139` (`mini-02`) | Taca po wyborze ma podgląd 48 px, ucięty opis i rekord 11 px, więc wybór wydaje się mniejszy niż karta, którą się dotknęło. | Większa miniatura i nazwa, jedna linia pod spodem. Opis jest i tak na instrukcji. |
| C-17 | średnia | `MiniGames.tsx:139` (`mini-05`) | U gościa po wyborze gospodarza lista znika i pojawia się zupełnie inny ekran, bez przejścia. | Karta wybranej gry wjeżdża na listę, a zmiana gry podmienia ją w miejscu. |

## Ekran gry głównej, Turniej i Igrzyska

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-18 | wysoka | `Setup.tsx:23` (`setup-05`, `setup-02`) | Drugi rząd trybów Statków chowa się pod tacą już przy 2 osobach, a opis wybranego trybu nie jest widoczny. `DESIGN.md` §3.2 obiecuje, że wszystko mieści się nad tacą. | „Jak grać” jako ikona w nagłówku karty zamiast wiersza 54 px. |
| C-19 | średnia | `Setup.tsx:23` (`setup-01`) | Ekran jest formularzem: nic nie zapowiada, w co się zaraz zagra. | Ta sama scenka co na kaflu w lobby, powiększona u góry; kafel „otwiera się” w ten ekran. |
| C-20 | średnia | `Setup.tsx:147` (`setup-03`) | Turniej to 30 kafli z ikonami i tryb „Dotknij, aby”, który trzeba zrozumieć przed pierwszym dotknięciem. | Domyślnie tylko długość i „Zagraj”, a dobór gier zwinięty. Dotknięcie przełącza: losowo, na pewno, bez. |
| C-21 | niska | `Lobby.tsx:424` (`setup-04`) | Komplet gotowych nie ma momentu: notka po prostu zamienia się w przycisk. | Ptaszki wskakują po kolei, a „Zagraj” raz się podbija. |

## Głosowanie

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-22 | wysoka | `ui.tsx:62`, `Game.tsx:934` (`glosowanie-01`) | Głosowanie jest dodatkiem w tacy pod starym wynikiem, który dalej dominuje. Czas to mała szara liczba. | Na czas głosowania karty są bohaterem ekranu: podglądy gier, duże kropki głosów i pasek czasu. |
| C-23 | średnia | `ui.tsx:62` | Po rozstrzygnięciu od razu rusza gra. Nie widać, co wygrało i czy zdecydował los. | Zwycięska karta przechodzi w tytuł instrukcji następnej gry, bez dodatkowego czekania. |

## Instrukcja mini-gry

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-24 | średnia | `ui.tsx:973` (`intro-02`, `intro-03`) | „Gotowy” stoi w treści, a na każdym innym ekranie główna akcja jest w tacy. Po dotknięciu przycisk znika i cały układ zjeżdża o około 25 px. | Przycisk do tacy, a po dotknięciu notka tej samej wysokości. |
| C-25 | niska | `ui.tsx:973` (`intro-02`) | Gotowość pokazują naraz kropki w nagłówku i lista zdań na dole. | Zostawić jedno: kropki z ptaszkiem, bliżej przycisku. |

## Wyniki po partii

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-26 | wysoka | `Game.tsx:329`, `:455-480` (`wynik-12`) | Koniec turnieju pokazuje jako bohatera wynik ostatniej mini-gry („40 ms”). Tabela turnieju jest dopiero niżej, za panelem rekordów, a zwycięzca to mały tekst w nagłówku. Finał całej serii jest najsłabszym wynikiem w aplikacji. | Bohaterem jest tabela turnieju z odsłoną od ostatniego miejsca, a ostatnia gra trafia do „Szczegółów”. |
| C-27 | wysoka | `ui.tsx:519` (`wynik-08`) | W trakcie odsłony górna połowa ekranu jest pusta, bez zapowiedzi. Napięcie wygląda jak ładowanie. | Miejsca widoczne od razu jako puste pola z numerami, które się wypełniają. |
| C-28 | średnia | `Game.tsx:410-445` (`wynik-07`, `wynik-10`) | Pod wynikiem to samo opowiadają trzy elementy: „Do lidera wieczoru”, bilans i tabela wieczoru. | Jedna karta „Wieczór” z linią i tabelą, a bilans pokazywać przy 2 osobach. |
| C-29 | średnia | `Records.tsx:91` (`wynik-09`) | „Nowy rekord!” świeci także przy 4. miejscu, bo chodzi o rekord własny. Ta sama plakietka oznacza rekord całej gry. | „Twój rekord” dla własnego, „Rekord gry!” dla pierwszego miejsca, z mocniejszą nagrodą. |
| C-30 | niska | `ui.tsx:519` | Liczby pojawiają się gotowe. | Punkty doliczają się krótko w wierszu zwycięzcy; przy ograniczonym ruchu od razu. |

## Rekordy

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-31 | wysoka | `Records.tsx:310`, `:453` (`rekordy-01`) | Ekran ma około 6000 px, czyli ponad 9 ekranów telefonu. Ranking wygranych jest na samym dole. | Dwie zakładki: „Mini-gry” i „Gry główne”. Ranking gry zwinięty do lidera i mojego miejsca. |
| C-32 | wysoka | `Records.tsx:205` (`rekordy-01-cale`) | Nazwy gier są nie do odczytania: „Licze…”, „Trzy …”, „Dziesią…”, „W pa…”. Szerokość zabiera wynik do 45%. | Nazwa w pierwszej linii na całą szerokość, wynik i lider w drugiej. |
| C-33 | średnia | `Records.tsx:205-265` | 28 jednakowych kart w jednym rytmie. Nie widać, gdzie warto spróbować. | „W zasięgu” (3 najbliższe) jako większe karty, reszta jako gęsta lista bez osobnych kafli. |

## Profil, podsumowanie wieczoru, Co nowego

| Nr | Waga | Miejsce | Problem | Propozycja |
|---|---|---|---|---|
| C-34 | średnia | `Profile.tsx:80-110` (`profil-01`) | Profil zaczyna się od tabelek i nie ma w nim osoby: brak awatara i czegoś, czym można się pochwalić. | Duży awatar i jedna najmocniejsza rzecz („Prowadzi w 7 grach”), dopiero potem liczby. |
| C-35 | średnia | `Evening.tsx:23` (`wieczor-01`) | Podsumowanie pojawia się od razu w całości. Finał wieczoru nie ma kulminacji, a przy dwóch osobach wszystkie tytuły ma jedna. | Słupki od ostatniego miejsca, na końcu mistrz z nagrodą. Przy jednym właścicielu tytuły w jednej karcie. |
| C-36 | niska | `Changelog.tsx` (`nowosci-01`) | Wszystkie wersje rozwinięte dają 8476 px. | Rozwinięta najnowsza, starsze zwinięte do numeru i daty. |

## Trzy zmiany, które dałyby najwięcej

1. **Jeden kafel gry, który żyje** (C-02, C-03, C-08, C-13): scenka na każdym kaflu, wyraźna odpowiedź na dotyk i lot do tacy. To codzienna czynność i sedno prośby o satysfakcję z wybierania.
2. **„Losuj” jako ruletka** (C-15, C-06): mała zmiana, a zamienia obojętny przycisk w chwilę, na którą patrzy cały pokój.
3. **Finał z prawdziwym bohaterem** (C-26, C-27, C-22): turniej, odsłona i głosowanie dostają środek ekranu zamiast stać pod wynikiem ostatniej partii.

## Ograniczenia

- Zrzuty nie pokazują ruchu ani wibracji; uwagi o nich pochodzą z kodu.
- Liczby i kolejność w danych testowych są zmyślone, więc ich nie oceniałem.
- Nie sprawdzałem kontrastu, czytników ekranu ani zachowania na prawdziwym telefonie: to zadanie 31-03b.
