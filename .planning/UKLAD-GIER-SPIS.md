# Spis układu gier głównych (faza 22)

Spis do zadania 22-01: co poprawić na ekranach 13 gier głównych i we wspólnej skorupie partii. Decyzje użytkownika (22-02) idą do kolumny „Decyzja”:
**tak**, **nie** albo **zmiana: …**. Zadania 22-03..22-10 biorą tylko wiersze z „tak” albo „zmiana”.

Zrzuty: `.playwright-mcp/22/<gra>-<stan>-<n>.png` (poza gitem), 360×640, `n` to liczba grających (2 i komplet: 4 albo 6, Sabotaż i Podróbka 3 i 6).
Partie rozegrały boty przez prawdziwy serwer dev (skrypt Playwright, ruchy przez pokój z `net.ts`, każdy sprawdzony przez `validateMove`), nicki „Gracz N”.
Stany: `setup` (gospodarz), `setup-gosc`, `setup-gotowi`, `tura` (mój ruch), `czekanie` (czekam na innych), chwila kluczowa (nazwa w pliku),
`obserwator` (przebieg z 2-3 osobami i jednym oglądającym), `wynik`, `wynik-gosc`, `wynik-obserwator`.

Kryteria z planu fazy: **1** w sekundę wiem, jaka faza i czyj ruch; **2** żadna liczba ani zdanie dwa razy; **3** bez objaśnień powtarzanych co turę (od zasad jest „?”);
**4** moja akcja mieści się w 360×640 bez przewijania; **5** jedna wypełniona akcja, kolor gracza dla mojej; **6** wynik najpierw pokazuje zwycięzcę, moje miejsce i dalszy krok (Rewanż).

Zadanie: wiersz trafi do zadania z kolumny „Zad.”, jeśli zostanie przyjęty.

## A. Wspólna skorupa (`screens/Game.tsx`, `screens/ui.tsx`, `screens/Setup.tsx`)

| Id | Gdzie | Stan | Kr. | Co widać | Propozycja | Zrzut | Zad. | Decyzja |
|---|---|---|---|---|---|---|---|---|
| W01 | wynik | po partii, 4-6 osób | 2, 6 | Pigułki (po jednej na gracza) stoją nad bohaterem i powtarzają listę miejsc. Przy 4 osobach zajmują 1/3 ekranu; przy 6 bohater ma nad tacą miejsce na 1-2 wiersze, a moje miejsce jest pod tacą (w Wyprawie i Podróbce nie widać mnie wcale). W Memory i Chińczyku wynik gry (pary, pionki w domu) jest tylko w pigułkach, w wierszach bohatera go brak. | Po partii bez pigułek: bohater od góry, wynik gry (pary, pionki, punkty) w wierszu bohatera, punkty wieczoru tylko w tabeli wieczoru pod spodem. | `wyprawa-wynik-6`, `podrobka-wynik-6`, `kalambury-wynik-6`, `memory-wynik-6`, `chinczyk-wynik-4`, `kropki-i-kreski-wynik-4` | 22-04 | tak |
| W02 | wynik | po partii | 2 | „+1” nad pigułką zwycięzcy wisi w nagłówku obok nazwy gry, oderwane od czegokolwiek. | Usunąć razem z pigułkami (W01); zwycięzcę mówi bohater. | `labirynt-wynik-4`, `kropki-i-kreski-wynik-4` | 22-04 | tak |
| W03 | wynik | 6 osób | 6 | Odsłona wierszy co 0,6 s, tytuł na końcu: przy 6 osobach około 4 s pustego kafla, zanim widać zwycięzcę. | Krok 0,3 s przy 5-6 osobach albo stały limit odsłony (np. 2 s na całość). | `memory-wynik-w-trakcie-odslony-6`, `sabotaz-wynik-w-trakcie-odslony-6` | 22-04 | tak |
| W04 | nagłówek | gry naraz, czekam | 1 | „Czekamy na: 5 graczy” nie mieści się w linii z ikonami „?”, wyjście, reakcje: ikony spadają do drugiej linii, a kropki do trzeciej, nagłówek rośnie. | Krótszy status („Czekasz na 5 osób”) i ikony zawsze w pierwszej linii, tekst się ucina. | `wyprawa-czekanie-6`, `podrobka-czekanie-6`, `licytacja-czekanie-6` | 22-03 | tak |
| W05 | nagłówek | gry naraz, moja decyzja | 1 | Gdy wszyscy decydują naraz, nagłówek pokazuje samą nazwę gry („Wyprawa”, „Podróbka”, „Sabotaż”, „Licytacja na ślepo”), nie fazę ani że to mój wybór. | „Twój wybór” w kolorze gracza, w fazach bez wyboru nazwa fazy („Głosowanie”, „Odsłona”). | `wyprawa-tura-6`, `podrobka-tura-6`, `sabotaz-pierwsza-karta-6`, `podrobka-glosowanie-6` | 22-03 | tak |
| W06 | pod planszą | czekam na ruch rywala | 2 | Pod planszą zdanie o tym, kto ma ruch („Gracz 2 się zastanawia…”, „szuka pary…”, „dokłada albo otwiera licytację”, „rzuca kośćmi…”), choć nagłówek mówi już „Ruch: Gracz 2”. | Usunąć zdanie; zostaje nagłówek. W tym miejscu ostatni ruch rywala, jeśli gra go ma. | `piec-w-rzedzie-czekanie-2`, `kropki-i-kreski-czekanie-4`, `memory-czekanie-6`, `sabotaz-czekanie-6`, `kampus-tour-czekanie-4` | 22-05, 22-07, 22-09 | tak |
| W07 | taca | moja tura, nic nie wybrane | 5 | Wyszarzony przycisk z podpowiedzią („Wybierz pole”, „Wybierz kreskę”, „Dotknij pionka”, „Dotknij pola z kropką”, „Gotowe”). Zgodne z ZASADY §4 (wybór, potem osobny przycisk), ale w Chińczyku pionek wskazuje plansza. | Zostawić wzorzec. Wyjątek: Chińczyk z jednym ruchomym pionkiem nie potrzebuje kroku wyboru (patrz C02). | `piec-w-rzedzie-tura-2`, `kropki-i-kreski-tura-4`, `labirynt-tura-4`, `chinczyk-wybor-pionka-4` | n/d | tak |
| W08 | taca | czekam po swoim „Dalej” | 1, 5 | „Czekamy na: Gracz 2, Gracz 3, Gracz 4, Gracz 5, Gracz 6…” w wypełnionym niebieskim polu w dwóch liniach: wygląda jak przycisk. | Notka w tacy jak u obserwatora (klepsydra, „Czekamy na 5 osób”), bez wypełnienia. | `kalambury-czekanie-6` (też Państwa-miasta, `PanstwaMiasta.tsx:142`) | 22-08 | tak |
| W09 | Setup | gospodarz, gra z trybami | 4 | Opis, „Jak grać” i tryby zajmują cały ekran: lista graczy schowana pod tacą, widać tylko „Gracze · Gotowość 0/3”. Przy 6 osobach bez trybów lista też się nie mieści, „Oglądają” niewidoczne. | Gracze jako rząd awatarów (jak w lobby) nad trybami; opis w jednym zdaniu. | `chinczyk-setup-4`, `memory-setup-6`, `labirynt-setup-4`, `kalambury-setup-6`, `sabotaz-setup-6`, `kampus-tour-setup-2` | 22-10 | tak |
| W10 | Setup | każdy | 3 | Opis gry ma 3-5 linii i mówi to samo co pierwszy punkt „Jak grać”. | Opis skrócić do jednego zdania (`BLURBS`), resztę zostawić w „Jak grać”. | `kampus-tour-setup-2`, `kalambury-setup-6` | 22-10 | tak |
| W11 | nagłówek | Kampus Tour w partii | 1 | Brak „?” z kartą „Jak grać” (znany błąd z fazy 15). | Dodać `RulesButton` do nagłówka Kampusu. | `kampus-tour-tura-4` | 22-03 | tak |
| W12 | nagłówek | Statki, rozstawianie, czekam | 1 | Po mojej gotowości nagłówek mówi „Ruch: Gracz 2”, choć rozstawiają obaj naraz. Obserwator widzi „Czekamy na: 2 graczy”. | „Czekamy na: Gracz 2”, jak w innych fazach równoczesnych. | `statki-rozstawianie-czekam-2`, `statki-rozstawianie-obserwator-2` | 22-03 | tak |

## B. Gry

| Id | Gra | Stan | Kr. | Co widać | Propozycja | Zrzut | Zad. | Decyzja |
|---|---|---|---|---|---|---|---|---|
| G01 | Gomoku | czekanie | 2 | „Gracz 2 się zastanawia…” (W06). Poza tym ekran czysty: plansza, nagłówek, jedna akcja. | Tylko W06. | `piec-w-rzedzie-czekanie-2` | 22-05 | tak |
| S01 | Statki | bitwa, moja tura i czekanie | 1, 4 | Duży jest cel, własna flota to miniatura pod zgięciem: żeby zobaczyć, gdzie strzela rywal, trzeba przewinąć. | Czekając, widzę własną flotę dużą (tam teraz pada strzał), w swojej turze cel; miniatura drugiej planszy mieści się na ekranie. | `statki-czekanie-2`, `statki-tura-2` | 22-06 | tak |
| S02 | Statki | rozstawianie | 4, 5 | Taca ma trzy przyciski: „Obróć” (wyszarzony), „Losuj”, „Zgłaszam gotowość”; ostatni łamie się na dwie linie. | „Obróć” i „Losuj” jako mniejszy rząd nad tacą, gotowość na całą szerokość. | `statki-rozstawianie-2` | 22-06 | tak |
| S03 | Statki | po strzale | 1 | Zrzut 1,2 s po strzale łapie przejazd plansz nałożonych na siebie (cel i flota widoczne naraz, nieczytelne). | Sprawdzić długość przejścia; plansza zmienia się bez nakładki albo szybciej. | `statki-zatopienie-2` | 22-06 | tak |
| C01 | Chińczyk | czekanie | 1 | Dolny pasek mówi „Ty wyrzucasz 4 · Bez szóstki, tura przechodzi”, a nagłówek już „Ruch: Gracz 2”: czas teraźniejszy myli, czyj to rzut. | Czas przeszły dla poprzedniego ruchu („Wyrzuciłeś 4, bez szóstki”) albo pasek z rzutem bieżącego gracza. | `chinczyk-czekanie-4` | 22-06 | tak |
| C02 | Chińczyk | wybór pionka | 4 | Plansza pokazuje możliwe pionki, ale ruch wymaga jeszcze przycisku „Dotknij pionka”. | Bez zmian przy kilku pionkach (zasada §4). Przy jednym ruchomym pionku przycisk od razu „Ruch pionkiem”. | `chinczyk-wybor-pionka-4` | 22-06 | tak |
| C03 | Chińczyk | wynik, 4 osoby | 2 | Pigułki po partii z kropkami pionków w domu (4 wiersze) przed bohaterem (W01). | Jak W01. | `chinczyk-wynik-4` | 22-04 | tak |
| M01 | Memory | czekanie | 2 | „Gracz 2 szuka pary…” (W06). Plansza 4×6 i nagłówek mieszczą się przy 6 osobach. | Tylko W06. | `memory-czekanie-6` | 22-05 | tak |
| K01 | Kalambury | wybór hasła | 3 | Środek ekranu pusty, jedno zdanie „Gdy czas minie, dostaniesz pierwsze hasło z listy.” co rundę; hasła na dole. | Zdanie usunąć (jest w „?”), hasła wyżej, pod nagłówkiem. | `kalambury-wybor-hasla-6` | 22-08 | tak |
| K02 | Kalambury | odsłona po 1. rundzie | 2 | Tabela „+15  15”: w pierwszej rundzie przyrost i suma to ta sama liczba. | W pierwszej rundzie sam przyrost; od drugiej oba. | `kalambury-odslona-6` | 22-08 | tak |
| K03 | Kalambury | zgadłem, czekam | 2 | „Trafione: Gracz 1” nad tacą i „Trafione! Czekamy na resztę.” w tacy mówią to samo. | Jedno zdanie w tacy; lista trafień bez mnie. | `kalambury-zgaduje-6` | 22-08 | tak |
| K04 | Kalambury | czekanie po odsłonie | 1, 5 | Lista czekających w wypełnionym polu (W08). | Jak W08. | `kalambury-czekanie-6` | 22-08 | tak |
| L01 | Labirynt | wynik | 2 | Pigułki po partii z „ściany 5” przy każdym: liczba z trakcie partii, po końcu bez znaczenia. | Usunąć razem z W01. | `labirynt-wynik-4` | 22-04 | tak |
| L02 | Labirynt | moja tura | 4, 5 | Dwa rzędy sterowania: przełącznik „Pionek / Ściana (5)” i wyszarzone „Dotknij pola z kropką”. Mieści się, ale akcja zajmuje 1/4 ekranu. | Przełącznik i przycisk w jednym rzędzie (przełącznik jako dwie małe ikony obok przycisku). | `labirynt-tura-4` | 22-05 | tak |
| D01 | Kropki i kreski | partia | 2 | Rząd wyników „G1 0 · G2 0 · G3 0 · G4 0” pod nagłówkiem powtarza kropki graczy z nagłówka. | Wynik kwadratów jako liczba przy kropce w nagłówku (zamiast punktów wieczoru w trakcie partii), rząd usunąć. | `kropki-i-kreski-tura-4`, `kropki-i-kreski-czekanie-4` | 22-05 | tak |
| B01 | Sabotaż | czekanie | 2 | „Gracz 2 dokłada albo otwiera licytację.” (W06) i podpis „Teraz” na stosie gracza z ruchem: trzy razy to samo z nagłówkiem. | Zostaje podświetlony stos, zdanie i „Teraz” usunąć. | `sabotaz-czekanie-6` | 22-07 | tak |
| B02 | Sabotaż | licytacja, czekam | 2 | „Deklaracja 1 · ty” i „Teraz decyduje: Gracz 2” pod kartami, nagłówek „Ruch: Gracz 2”. | Zostaje „Deklaracja 1 · ty”, „Teraz decyduje” usunąć. | `sabotaz-licytacja-6` | 22-07 | tak |
| B03 | Sabotaż | pierwsza karta | 1 | Nagłówek „Sabotaż” (W05) i pusta karta „Wybierz kartę na swój stos.” | Nagłówek „Twój wybór”; zdanie zostaje jako jedyna instrukcja tej fazy. | `sabotaz-pierwsza-karta-6` | 22-07 | tak |
| X01 | Wyprawa | moja decyzja | 3, 4, 5 | Wybór w dwóch krokach: „Idę dalej / Wracam”, potem wyszarzone „Gotowe” i zdanie „Bez Gotowe po czasie wracasz.”; karta zagrożenia wchodzi pod tacę. | Dotknięcie „Idę dalej” albo „Wracam” od razu zatwierdza (zmiana możliwa do końca fazy), bez „Gotowe” i bez zdania. Tylko układ: ruch `choose` się nie zmienia. | `wyprawa-tura-6` | 22-07 | tak |
| X02 | Wyprawa | podsumowanie wyprawy | 2 | Każdy z 6 graczy ma wiersz „zdobyte +0 · utracone −0 · bank 0”: przy wyprawie bez łupu same zera. | Pokazywać tylko niezerowe wartości; wiersz bez zmian jako sam nick i bank. | `wyprawa-podsumowanie-6` | 22-07 | tak |
| X03 | Wyprawa | początek wyprawy | 2 | Kafel „Niesiesz 0 / W banku 0 / Resztki szlaku 0” z dużym „0” na starcie każdej wyprawy. | Kafel w jednej linii, duża liczba dopiero gdy niesiesz więcej niż 0. | `wyprawa-tura-6` | 22-07 | tak |
| P01 | Podróbka | pisanie | 3 | Co rundę: „Odpowiedz na swoje pytanie. Jedna osoba dostała inne.” i „Nie zdążysz? Liczy się to, co już wpisane. Enter też wysyła.” | Oba zdania tylko w 1. rundzie albo wcale (są w „?”). | `podrobka-tura-6` | 22-07 | tak |
| P02 | Podróbka | głosowanie | 3, 4 | Trzy objaśnienia naraz („W rozmowie broń odpowiedzi…”, „Nie można głosować na siebie.”, „Bez Gotowe po czasie nie ma głosu.”), 6 odpowiedzi nie mieści się nad tacą. | Zostaje jedno zdanie; własna odpowiedź bez podpisu „Nie można…” (nie jest dotykalna). | `podrobka-glosowanie-6` | 22-07 | tak |
| P03 | Podróbka | odsłona | 1 | Rozstrzygnięcie to jedno długie zdanie „Najwięcej głosów (3 głosy): Gracz 1, ale to nie Podróbka. Podróbka uciekła: Gracz 6.” | Duży tytuł („Podróbka uciekła: Gracz 6” albo „Złapana: Gracz 6”), pod nim krótko głosy. | `podrobka-odslona-6` | 22-07 | tak |
| Z01 | Licytacja | wybór i czekanie | 2 | Rząd wyników graczy (6 kafelków) pod nagrodą powtarza kropki z nagłówka. | Jak D01: wynik przy kropce w nagłówku, rząd usunąć. | `licytacja-tura-6`, `licytacja-pozno-6` | 22-07 | tak |
| Z02 | Licytacja | czekam po wyborze | 2 | „Zatwierdzone: 11. Czekasz na pozostałych.” w tacy i „Czekamy na: 5 graczy” w nagłówku. | W tacy samo „Zatwierdzone: 11”. | `licytacja-czekanie-6` | 22-07 | tak |
| Q01 | Państwa-miasta | pisanie | 5 | Taca „0/6 · STOP · Dalej”: dwa przyciski z obrysem, „Dalej” znaczy „następne pole”, a w słowniku „Dalej” to przejście po odsłonie. | „Dalej” zamienić na strzałkę „Następne pole” (ikona), STOP zostaje główną akcją. | `panstwa-miasta-tura-6` | 22-08 | tak |
| Q02 | Państwa-miasta | po moim STOP | 1, 2 | Nagłówek „STOP! Gracz 1 oddaje kartkę” u samego Gracza 1 (bez „ty”) i pod nim „Czekamy, aż reszta skończy pisać.” | U siebie „Oddałeś kartkę”, zdanie pod spodem usunąć. | `panstwa-miasta-czekanie-6` | 22-08 | tak |
| Q03 | Państwa-miasta | głosowanie | 3 | „Dotknij cudzej odpowiedzi, żeby ją odrzucić. Swoich nie oceniasz.” w każdej rundzie. | Tylko w 1. rundzie. | `panstwa-miasta-glosowanie-6` | 22-08 | tak |
| T01 | Kampus Tour | kupno, karta | 4, 5 | Decyzja wymaga dodatkowego dotknięcia „Dotknij, aby przejść do decyzji”, dopiero potem przyciski. | Okno decyzji od razu po zatrzymaniu pionka. | `kampus-tour-kupno-4`, `kampus-tour-karta-4` | 22-09 | tak |
| T02 | Kampus Tour | budowa | 2 | Zdanie „Budujesz: Wydział Elektryczny · Wyższe poziomy po zebraniu kompletu” zawija się i nachodzi na zdarzenie pod spodem. | Jedna linia: nazwa pola; uwaga o komplecie tylko gdy blokuje poziom. | `kampus-tour-budowa-4` | 22-09 | tak |
| T03 | Kampus Tour | podsumowanie | 6 | Wynik to okno na obróconej planszy: lista miejsc, „Rewanż”, „Inna gra”, „Plansza”, obok otwarty pasek reakcji; tytułu zwycięzcy nie widać od razu. | Wyrównać z W01-W03: tytuł zwycięzcy, moje miejsce, potem szczegóły; pasek reakcji zamknięty. | `kampus-tour-wynik-4`, `kampus-tour-wynik-2` | 22-09 | tak |
| T04 | Kampus Tour | partia | 2 | Cztery narożne kafle graczy mają „wygrane 0” (punkty wieczoru) obok majątku: zero przy każdym. | Bez „wygrane” w trakcie partii (jak kropki w innych grach, zero nie jest widoczne). | `kampus-tour-tura-4` | 22-09 | tak |

## C. Bez uwag

Ekrany, które spełniają kryteria i nie wymagają zmian: Gomoku (moja tura, obserwator, wynik 2 os.), Memory (moja tura przy 6 os.),
Labirynt (obserwator), Kalambury (rysowanie), Sabotaż (moja tura i podsumowanie rundy), Licytacja (odsłona), Państwa-miasta (podsumowanie rundy, przewijane zgodnie z ZASADY §4).

## Uwagi

- Propozycje zmian zasad: brak. Każdy wiersz to tylko układ, bez zmiany `validateMove`, kształtu stanu i `stateVersion`.
- Nicki w zrzutach są krótkie („Gracz N”); długie nicki trzeba sprawdzić przy zrzutach „po” (22-12).
