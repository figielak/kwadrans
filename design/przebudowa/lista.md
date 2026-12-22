# Lista zmian interfejsu

Faza 31, zadanie 31-04. Połączone trzy audyty: `audyt-claude.md` (C), `audyt-codex.md` (X) i `audyt-dotyk.md` (D), razem 122 uwagi.
Kolumna „Źródła” mówi, skąd punkt pochodzi: **C + X** to zgodna ocena dwóch niezależnych audytów. Kolumna „Zad.” to zadanie fazy 31.
Ścieżki i linie są w audytach pod podanymi numerami.

## Decyzje użytkownika

Punkty, w których audyty się różniły albo zmiana wykraczała poza plan. **22.12.2026 użytkownik przyjął wszystkie sześć propozycji** z ostatniej kolumny.

| Nr | Pytanie | Za jednym | Za drugim | Propozycja |
|---|---|---|---|---|
| S-1 | Co z kartą „Dla was teraz” po dotknięciu? (C-13, X-12, D-10) | C: trójka zostaje do końca partii, więc dotknięta karta nie znika | X: karta dalej wypada, a ekran wskazuje tę samą grę w siatce, bez powtórki na liście | Zostaje w miejscu, zaznaczona |
| S-2 | Gdzie toczy się głosowanie? (C-22, X-26) | C: karty na środku ekranu, stary wynik schodzi z drogi | X: zostaje w tacy, dostaje nagłówek „Głosuj na grę” i zegar; wynik dalej widać | Środek ekranu, z nagłówkiem i zegarem od X |
| S-3 | Jak podzielić Rekordy? (C-31, X-43) | C: dwie zakładki, każda krótka | X: skróty na górze do sekcji tej samej strony, wszystko w jednym miejscu | Dwie zakładki |
| S-4 | Główny przycisk, gdy gospodarz jest sam w pokoju? (C-11, X-08) | C: „Zaproś znajomych”, bo po to jest ten ekran | X: zostaje seria, tylko z jasnym napisem, że rusza od razu | „Zaproś znajomych”, seria z obrysem i napisem od X |
| S-5 | Układ „Rewanż / Inna gra / Do lobby”? (X-32) | `ZASADY.md` §4: „Rewanż” i „Inna gra” obok siebie, małe „Do lobby” pod nimi | `DESIGN.md` §3.5 i obecny ekran: „Rewanż” na całą szerokość na dole | Jak w `ZASADY.md`, bo przy sprzeczności wygrywa |
| S-6 | Czy naprawić przy okazji błędy nagłówka partii? (D-01, D-19) | Plan zostawia ekrany w trakcie partii bez zmian | To prawdziwe błędy: dotykając „Zakończ grę”, można trafić w graczy, a „Pokaż graczy” czasem nic nie pokazuje | Tak, jako osobna mała poprawka w 31-06, bez zmiany wyglądu |

## Wspólna baza (31-06)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-01 | wysoka | Nowy ekran zaczyna się od góry, z fokusem na tytule; „Wróć” przywraca miejsce, otwartą kartę i fokus. **[błąd]** | C-01, X-52, D-11, D-12 |
| L-02 | wysoka | Jedna odpowiedź na dotyk dla przycisków, ikon i kafli: ugięcie, odskok, jednakowy obrys klawiatury, hover tylko dla myszy. Wibracja tylko przy wyborze gry. | C-02, D-26, D-27 |
| L-03 | wysoka | Jeden kafel gry z wariantami i wspólnymi stanami: wybrany (obrys i znak), życzenia z inicjałami, za mało osób (przygaszona ikona, czytelny tekst z dokładnym brakiem). | C-03, X-10, D-14, D-22 |
| L-04 | wysoka | Taca nie zasłania elementu z fokusem ani pola w edycji. **[błąd]** | D-02, D-28 |
| L-05 | wysoka | Okno wyjścia otwiera się z fokusem na „Graj dalej”. **[błąd]** | D-07 |
| L-06 | średnia | Udostępnianie i kopiowanie mówi o błędzie i pokazuje tekst do ręcznego skopiowania. | D-25 |
| L-07 | średnia | Tryby i kolory działają strzałkami jak zwykłe pola wyboru. | D-13 |
| L-08 | średnia | Pasek reakcji nie znika podczas obsługi klawiaturą. | D-20 |
| L-09 | średnia | Tekst na kolorze gracza zawsze z pełnym kontrastem, stan pokazuje odznaka. | D-23 |
| L-10 | niska | Poziomy nagłówków oraz stany rozwinięcia dla czytników, poprawiane razem z każdym ekranem. | D-15, D-16 |
| L-11 | wysoka | Nagłówek partii: rozdzielone pola dotyku, „Pokaż graczy” tylko tam, gdzie coś otwiera. **[błąd]**, zależy od S-6 | D-01, D-19 |

## Lista mini-gier (31-08)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-12 | wysoka | Dotknięta karta „Dla was teraz” nie znika spod palca. **[błąd]**, S-1 | C-13, X-12, D-10 |
| L-13 | wysoka | „Dla was teraz” zajmuje najwyżej jedną trzecią ekranu, a pod nim jest skrót do kategorii. Kolejność gier w siatce się nie zmienia. | C-14, X-13 |
| L-14 | wysoka | „Losuj” jako krótka ruletka, dotknięcie ją kończy. | C-15 |
| L-15 | średnia | Taca po wyborze: większa miniatura, krótka wersja opisu bez ucięcia, z rekordów najpierw stół. | C-16, X-14 |
| L-16 | średnia | Gość: nazwa nad podglądem, podpis „Podgląd”, pierwszy rekord widoczny nad tacą; zmiana gry podmienia kartę w miejscu. | C-17, X-15 |
| L-17 | średnia | Na kaflach korona przy pierwszym miejscu i „Bez wyniku” zamiast pustego miejsca, także na liście solo. | X-06 |
| L-18 | niska | Powody bez zgrzytów językowych: „Ola · bez wyniku”, „Ola prowadzi · 1 para”. | X-16 |

## Ekran gry, Turniej i Igrzyska (31-09)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-19 | wysoka | Wybrany tryb i jego opis zawsze widoczne nad tacą, także w Statkach. | C-18, X-17 |
| L-20 | wysoka | Turniej: dobór gier zwinięty pod podsumowaniem, które po rozwinięciu pokazuje „Na pewno” i „Wykluczone” z autorami. | C-20, X-21 |
| L-21 | wysoka | Turniej: „Zmieniasz zestaw dla wszystkich” i informacja, że zmiana kasuje gotowość. | X-20 |
| L-22 | średnia | Ta sama scenka gry co na kaflu w lobby, powiększona u góry. | C-19 |
| L-23 | średnia | „Gotowi goście 0/3”, „Grają 4 osoby · 2 oglądają”. | X-18 |
| L-24 | średnia | Bilanse pod awatarami w jednej linii, z podpisem „Pojedynki · ty pierwszy”. | X-19 |
| L-25 | niska | Same losowane gry: „Wylosujemy 5 gier · ok. 8 min” zamiast pustych pasków. | X-22 |
| L-26 | niska | Igrzyska: konkurencje na jednej powierzchni, „Gramy we wszystkie · kolejność losowa”. | X-23 |

## Lobby i głosowanie (31-10)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-27 | wysoka | Kafel gry głównej mówi, w co się gra: scenka (C) i krótka wskazówka typu „8 rund · strzelacie razem” (X). Wybór użytkownika po 31-05: sama scenka, trzy w rzędzie; wskazówka dopiero na ekranie gry. | C-08, X-07 |
| L-28 | wysoka | Więcej gier w pierwszym widoku: bilans pod awatarami, niższe „Mini-gry” i „Turniej”. | C-09 |
| L-29 | wysoka | „Rozpocznij serię · 5 gier” z dopiskiem „Wszyscy od razu”, na Turnieju „Ustaw liczbę i gry”; główny przycisk według S-4. | C-11, X-08 |
| L-30 | wysoka | Głosowanie: nagłówek „Głosuj na grę”, pasek czasu, „Start po wszystkich głosach”, mniejsze „Do lobby”; miejsce według S-2. | C-22, X-26 |
| L-31 | średnia | Życzenia: gospodarz widzi je na górze z liczbą chętnych, gość ma w tacy „Chcesz zagrać w Kapsle” i „Cofnij”. | C-10, X-09 |
| L-32 | średnia | Mój głos: „Twój głos · Podróbka”, znak na karcie, liczba przy kropkach, „Możesz zmienić głos”. | X-27 |
| L-33 | średnia | Zwycięska gra przechodzi z karty głosowania w tytuł kolejnego ekranu, bez dodatkowego czekania. | C-23 |
| L-34 | niska | Dołączająca osoba wskakuje do rzędu. | C-12 |
| L-35 | niska | Paleta bez wolnych kolorów mówi „Wszystkie kolory zajęte”. | X-11 |

## Instrukcja, wyniki i turniej (31-11)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-36 | wysoka | Finał turnieju i Igrzysk: bohaterem jest tabela całej serii, a ostatnia gra idzie do „Szczegółów”. | C-26, X-35 |
| L-37 | wysoka | Między grami jedna linia o tym, co runda zmieniła w tabeli turnieju. | X-36 |
| L-38 | wysoka | Własny rekord oznaczony przy moim wierszu jako „Twój rekord”, a „Rekord gry!” tylko dla najlepszego wyniku wszystkich. | C-29, X-29 |
| L-39 | wysoka | Panel rekordów mówi, że chodzi o rekordy, a nie o ostatnią próbę: „Twój rekord dzieli od Igora 41 ms”. | X-28 |
| L-40 | wysoka | Odsłona: od razu widać pola z numerami miejsc i podpis „Wyniki · 2 z 6”. | C-27, X-31 |
| L-41 | wysoka | Pierwszy wynik solo w grach z tabelą: jedna duża liczba bez numeru miejsca, całość w 640 px. | X-30 |
| L-42 | wysoka | Instrukcja: po „Gotowy” zostaje czas do startu, a układ nie skacze; przycisk w tacy. | C-24, X-24 |
| L-43 | średnia | Instrukcja przy 6 osobach mieści się w 640 px: niższy podgląd, grupy „Czytają” i „Gotowi”, własny rekord nie powtarza się jako rekord stołu; poprawna lista dla czytników. | C-25, X-25, D-17, D-18 |
| L-44 | średnia | Układ „Rewanż / Inna gra / Do lobby” według S-5. | X-32 |
| L-45 | średnia | Własny wiersz: „Do miejsca wyżej · 1 pkt”. | X-33 |
| L-46 | średnia | Wieczór i pojedynki rozdzielone: jedna karta „Wieczór”, bilans z podpisem „Pojedynki w tej grze”, przy 3+ osobach w „Szczegółach”. | C-28, X-34 |
| L-47 | średnia | „Zakończ turniej” z potwierdzeniem. | X-37 |
| L-48 | średnia | Kampus Tour: akcje z boku poziomego okna, widoczny wykres i powód wygranej. | X-38, X-39 |
| L-49 | średnia | Tabela rund czytelna dla czytnika, najlepszy wynik ma znak, a nie tylko kolor. | D-21 |
| L-50 | średnia | Zegar głosowania i następnej gry nie zagłusza czytnika. | D-32 |

## Strona główna (31-12)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-51 | wysoka | Wybór gry bez nicku pokazuje pole nicku z nazwą gry i po zapisie ją uruchamia. **[błąd]** | X-05, D-03 |
| L-52 | wysoka | Cele bez mylącej strzałki i ucinania: „Prowadzi Kuba · 22 traf.”, „Goni cię Igor · 95,9%”. | C-05, X-01 |
| L-53 | wysoka | Wyzwanie dnia: „Liczy się tylko pierwsza próba”, a po niej „Dziś 3. z 3 · Zagraj trening”. | X-02 |
| L-54 | wysoka | Błędny kod da się zaznaczyć i zastąpić, błąd znika po pierwszej zmianie. **[błąd]** | X-03, D-04, D-08 |
| L-55 | średnia | „Wróć do …” jako wyraźny wiersz `raised` w dwóch liniach. | X-04 |
| L-56 | średnia | „Losowa gra”, lista i dłuższe gry jako zwarte kafle, tak by Słoik i Klocki było widać. Kolejność z `KONCEPT.md` §1 zostaje. | C-04, C-07 |
| L-57 | średnia | Widoczne granice pustych pól nicku i kodu. | D-09 |

## Rekordy (31-13)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-58 | wysoka | Rekordy i wygrane rozdzielone (S-3), ranking gry głównej zwinięty do lidera i mojego bilansu. | C-31, X-43 |
| L-59 | wysoka | Pełna nazwa gry w pierwszej linii, w drugiej lider z wynikiem i podpisana moja strata. | C-32, X-44 |
| L-60 | średnia | Trzy rekordy w zasięgu jako większe karty, reszta jako gęsta lista. | C-33 |
| L-61 | średnia | „Pobij” na początku rozwinięcia, rekordowa partia na żądanie. | X-45 |
| L-62 | średnia | „Zagraj solo” na stronie głównej, „Wybierz dla pokoju” u gospodarza. | X-46 |
| L-63 | średnia | „Bez twojego wyniku” i „Nikt jeszcze nie grał” zamiast dwóch znaczeń „nie grane”, z lepszym kontrastem. | X-47, D-24 |

## Profil, wieczór i Co nowego (31-14)

| Nr | Waga | Zmiana | Źródła |
|---|---|---|---|
| L-64 | wysoka | Długi nick mistrza nie rozpycha strony. **[błąd]** | D-05 |
| L-65 | wysoka | Od 7 osób podium zamienia się w listę wierszy. **[błąd]** | X-41, D-06 |
| L-66 | średnia | Tytuły jednej osoby w jednym bloku, najciekawszy wyczyn na początku. | C-35, X-40 |
| L-67 | średnia | Profil zaczyna się od awatara i jednej mocnej rzeczy, np. „Prowadzi w 7 grach”. | C-34 |
| L-68 | średnia | „Pokaż wszystkie” także przy rekordach w profilu. | X-48 |
| L-69 | średnia | „Seria 1. miejsc” i „Wygrane / partie” zamiast podpisów do odgadywania. | X-49, X-50 |
| L-70 | średnia | Co nowego: wersja ma tytuł z nazwami gier, najnowsza rozwinięta, starsze zwinięte. | C-36, X-53 |
| L-71 | niska | Słupek podium wygląda na dotykalny: stan naciśnięcia i znak profilu. | X-42 |
| L-72 | niska | Pusty profil ma przycisk „Wróć do wyboru gry”. | X-51 |

## Do sprawdzenia na telefonie (31-15)

D-29 (wycięcie ekranu i belka gestów), D-30 (przewijanie okien), D-31 (szybkie stuknięcia i przytrzymanie), D-33 (powiększenie 200% i większy tekst).
Poprawki tylko wtedy, gdy problem się potwierdzi.

## Odrzucone

| Uwaga | Powód |
|---|---|
| C-06, ruletka na stronie głównej | Solo losuje się wiele razy z rzędu, a wylosowaną grę i tak pokazuje instrukcja. Ruletka zostaje w pokoju, gdzie patrzą wszyscy. |
| C-21, ptaszki gotowości po kolei | Każdy ptaszek pojawia się już w chwili zgłoszenia, więc kolejka byłaby udawana. Zostaje jedno podbicie „Zagraj”. |
| C-30, doliczanie punktów | To liczby, które gracz chce od razu przeczytać. Napięcie daje już odsłona miejsc. |

## Ruch

Krzywe z zadania 31-06: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`. Tylko `transform` i `opacity`.
Przy ograniczonym ruchu elementy stają od razu na miejscu, zostaje najwyżej zmiana krycia.

| Nr | Miejsce | Dziś | Cel | Częstość | Propozycja |
|---|---|---|---|---|---|
| R-1 | Kafel i przycisk (L-02) | skala 0,98, ledwo widoczna | odpowiedź | dziesiątki razy | `scale(0.96)` w 100 ms, powrót 160 ms `--ease-out`; bez opóźniania akcji |
| R-2 | Kafel → taca (L-15) | taca zmienia się skokowo | skąd dokąd | kilka razy na wieczór | miniatura leci 260 ms `--ease-in-out`, podgląd w tacy przejmuje ją bez mignięcia; nowy wybór przerywa lot |
| R-3 | „Losuj” (L-14) | natychmiastowy przeskok | radość | kilka razy na wieczór | 8-10 skoków obrysu z rosnącym odstępem, razem do 1,2 s; dotknięcie kończy. Wyjątek od 300 ms, bo to sama treść tej chwili |
| R-4 | Koniec głosowania (L-33) | karty znikają | ciągłość | co kilka partii | wygrana karta rośnie do 1,04, pozostałe gasną do 40% w 200 ms; start gry nie czeka |
| R-5 | Odsłona miejsc (L-40) | wiersze wskakują w pustkę | napięcie | co partię w 3+ osoby | wiersz wchodzi w puste pole: `translateY(8px)` i krycie, 220 ms `--ease-out`, rytm jak dziś, całość do około 2 s |
| R-6 | Finał turnieju i mistrz wieczoru (L-36, L-66) | wszystko naraz | radość | raz na wieczór | miejsca od ostatniego, na końcu istniejące `record-pop` ze wspólną wibracją nagrody |
| R-7 | Dołączenie osoby (L-34) | mały ruch awatara | zmiana stanu | kilka razy na wieczór | wejście od `scale(0.9)` i krycia 0, 220 ms `--ease-out`; osoby zastane stoją od razu |

Bez ruchu zostają: rozwijanie kart Rekordów (szybkie przeglądanie), liczby w tabelach (czytanie), przejścia między całymi ekranami (najczęstsza nawigacja), siatka gier przy wejściu (opóźniałaby wybór) i zegary.

Największą różnicę zrobią R-1, R-2 i R-3 razem: to one składają się na wybieranie gry i trafiają do prototypów 31-05.
