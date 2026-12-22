# Przegląd wspólnej bazy ekranów, 31-07

Commit `2182967` (31-06), 22.12.2026. Ścieżki klienta są względne wobec `apps/web/src/`. Numery linii dotyczą tego commita.

**Przed 31-08** warto poprawić przede wszystkim obsługę gestu pomijającego losowanie, przywracanie miejsca i fokusu oraz widoczność pola po zmianie wysokości ekranu. W lokalnym buildzie pięć życzeń na jednym kaflu potrafi przejąć dotknięcie sąsiedniej gry. Problemy z lotem i losowaniem dotyczą na razie prototypu.

Sprawdziłem diff, decyzje 31:D-01 do D-07, wynik 31-06, L-01 do L-11, `ZASADY.md` §4–5 i `DESIGN.md`. Pomiary wykonałem w Chromium z emulacją dotyku, na danych z `skrypt/seed.ts`, w osobnych pokojach testowych. Domyślny rozmiar to 360×640 CSS px. Zmiana wysokości do 330 px sprawdza zachowanie układu. Nie miałem fizycznego telefonu, więc nie potwierdzam zachowania klawiatury systemowej, automatycznego przewijania Safari, wycięć ekranu, wibracji ani opóźnienia dotyku.

## Przyciski, taca i gracze

### B-01 · Wysoka · Życzenia przejmują dotyk sąsiedniej gry · L-03

`screens/Lobby.tsx:146–155,515–525,549`, `screens/MiniGames.tsx:58–70,86`

- **Scenariusz.** Gospodarz i pięciu gości. Wszyscy goście wskazują Minigolf. Dotknąć prawego brzegu Kapsli, 16 px poniżej góry kafla.
- **Skutek.** Kapsle kończą się na x = 120, Minigolf zaczyna się na 128. Pięć oznaczeń po 20 px i cztery przerwy po 2 px zajmują 108 px w kaflu szerokim na 104 px. Rząd zaczyna się na 118. Dla x = 119 `elementFromPoint` wskazał przycisk Minigolfa. W Memory rząd zasłania też ikonę. Poprzednie kropki zajmowały 66 px.
- **Poprawka.** Zostawić miejsce na oznaczenia wewnątrz kafla, np. dwa inicjały i licznik pozostałych, z pełną listą w opisie. Wyłączyć przechwytywanie wskaźnika przez dekorację. Sprawdzić również siatkę mini-gier.

### B-02 · Wysoka · Po zmniejszeniu wysokości taca przykrywa aktywne pole · L-04

`index.css:118–119,191–198`, `screens/ui.tsx:939–953`, `screens/Home.tsx:279–304,394–415`

- **Scenariusz.** Na starcie bez nicku dotknąć pola kodu przy 360×640. Zmienić wysokość do 330 px bez kolejnego Tab ani zmiany fokusu.
- **Skutek.** `#room-code` zachowuje fokus na y = 255–315, a taca zaczyna się na 246. W punkcie (130, 280) jest „Utwórz pokój”. `--tray` ma poprawne 84 px. Samo `scroll-padding-bottom` nie przewija już aktywnego pola, gdy maleje dostępny obszar. To odtworzenie D-28 w przeglądarce.
- **Poprawka.** Po zmianie rozmiaru widocznego obszaru lub tacy ponownie zmierzyć aktywne pole poza tacą i otwartym dialogiem. Przewinąć tylko o brakujący odcinek, z zapasem na obrys i błąd. Sprawdzić na telefonie wejście z linku i ręczne wpisywanie.

### B-03 · Średnia · Ugięcie zmniejsza obszar działania przycisku · L-02

`index.css:210–228`, `screens/Home.tsx:399`, `games/KampusTour.tsx:789–790,945`

- **Scenariusz.** Z zapisanym nickiem nacisnąć myszą „Utwórz pokój” w (92, 597), przytrzymać 250 ms i puścić bez ruchu. W Kampus Tour przy 640×360 przytrzymać „Rzuć”.
- **Skutek.** Lewy brzeg przycisku przesuwa się z 88 do 93,12 px. Puszczenie trafia w tacę i pokój nie powstaje. Kontrolnie po przywróceniu samej skali 0,98 w przeglądarce ten sam gest otwiera pokój. W Kampus Tour wysokość „Rzuć” spada z 48,80 do 46,85 px. Pomiar utraconego kliknięcia dotyczy myszy.
- **Poprawka.** Zostawić nieruchomy element obsługujący zdarzenia. Skalować warstwę wizualną z tłem i treścią. Sprawdzić krawędzie po pełnych 100 ms nacisku.

### B-04 · Średnia · Inicjały życzeń różnią się od awatarów · L-03

`screens/Lobby.tsx:198–204,216,520–523`, `packages/games/src/core.ts:143–161`

- **Scenariusz.** Ala i Ania wskazują Memory. Porównać rząd graczy z kaflem.
- **Skutek.** Awatary mają „Al” i „An”, kafel ma „A” i „A”. Wywołanie `initials([w.nick])` osobno dla każdego gracza uniemożliwia wykrycie powtórzeń. Rozróżnienie wzrokowe znów wymaga koloru.
- **Poprawka.** Obliczyć inicjały raz dla całego `view.players`, przypisać po id i przekazać razem z życzeniem. Zachować pełne nicki dla czytników.

### B-05 · Średnia · Inicjał traci kontrast przy zmianie gotowości · L-09

`screens/ui.tsx:306–312`, `index.css:40–42`, `packages/games/src/lobby.ts:7`, `DESIGN.md:216`

- **Scenariusz.** Stoper, czterech graczy. Obserwować czwartą kropkę przed zgłoszeniem gotowości i w kolejnych klatkach po nim.
- **Skutek.** Fioletowy inicjał `#8e7cff` na `raised` ma kontrast 4,46∶1, poniżej 4,5∶1 dla tekstu 14 px. Nowe `transition-colors` przez 180 ms równocześnie rozjaśnia tło i przyciemnia literę. Przykładowa klatka ma tekst RGB(78,67,124) na RGB(101,86,154). §5 dopuszcza przejścia kolorów stanu, ale tutaj w trakcie przejścia litera zlewa się z tłem.
- **Poprawka.** Przełączać parę tekst i tło natychmiast. Stan pokazać na pierścieniu lub odznace. Dla pustej kropki dobrać ciemniejszy token, np. `bg` daje z fioletem 5,62∶1, i uzgodnić opis w `DESIGN.md`.

## Nawigacja i klawiatura

### B-06 · Wysoka · Powrót z profilu zamyka kartę rekordu i gubi nick · L-01

`screens/trail.ts:35–38,47`, `screens/Records.tsx:70,228,327–331,361–375`

- **Scenariusz.** Bartek otwiera Rekordy, rozwija Stoper, wybiera Kubę klawiaturą i wraca.
- **Skutek.** Przed i po powrocie `scrollY = 2094`, lecz otwartych kart jest zero. Fokus ląduje na „Rekordy” na y = −2008. Tab skacze do „Zagraj” na początku listy, `scrollY = 42`. `opened` pamięta wczytane gry, a stan `open` znika wraz z `details`. Przycisk nicku nie ma id. Odtworzenie fokusu jest jednorazowe, nawet gdy docelowy element pojawi się później.
- **Poprawka.** Przechować osobno aktualnie otwartą grę i klucz wiersza z grą i nickiem. Najpierw odtworzyć kartę, potem pozycję i fokus na wierszu. Jeśli wiersz zniknął, użyć nagłówka tej karty.

### B-07 · Wysoka · Opóźnione przywracanie przewija ekran po użyciu Tab · L-01, L-04

`screens/trail.ts:27–51`, `screens/Profile.tsx:54–61,94–98,265–270`

- **Scenariusz.** Ze stopki profilu Bartka wejść w „Co nowego”. Opóźnić odpowiedzi API o 850 ms. Wrócić i od razu nacisnąć Tab.
- **Skutek.** „Zmień nick” ma fokus na y = 86. Po wczytaniu danych `ResizeObserver` przewija do 1725 px. Ten sam przycisk ma teraz y = −1639. Obsługa `focusin` jedynie zapisuje id. Oczekiwanie przerywają wskaźnik i kółko, klawiatura go nie przerywa.
- **Poprawka.** Przy pierwszej intencji nawigacji klawiaturą lub samodzielnej zmianie fokusu zakończyć oczekiwanie. Rozróżnić tę zmianę od własnego ustawienia fokusu przez hook.

### B-08 · Średnia · Powrót po grze ustawia fokus poza ekranem · L-01

`screens/trail.ts:33–38,47`, `screens/Lobby.tsx:122–131,537–542`, `screens/MiniGames.tsx:63–72,189–196`, `screens/Setup.tsx:184–190`, `App.tsx:94–119`

- **Scenariusz.** Przy sześciu osobach wybrać Balon na dole listy, uruchomić i przerwać grę. Osobno wybrać Memory z przewiniętego lobby, przerwać partię i wrócić przez „Gry”.
- **Skutek.** Partia zaczyna się od góry. Lista Balonu wraca do 1367 px z fokusem na tytule na y = −1277. Tab cofa do 0. Po Memory lobby wraca do 483 px, ale fokus zostaje na `body`. Lobby nie ma `h1`, a kafle nie mają id. Po zwykłym „Do lobby” z wyniku Stopera także wrócił tytuł poza ekranem. Serwer zachowuje wybór gry, więc powrót do ustawień lub listy mini-gier jest prawidłowy.
- **Poprawka.** Zachować klucz wyzwalacza, np. id gry i rodzaj listy, także gdy dotknięcie nie ustawia fokusu. Na powrocie użyć widocznego elementu. Dla nowego lobby zapewnić cel początkowy, np. tytuł dostępny dla czytników.

### B-09 · Średnia · Wyjście z pokoju przenosi kursor do pustego kodu · L-01

`screens/trail.ts:35–38,47`, `screens/Home.tsx:77,96–97,281–303`

- **Scenariusz.** Wpisać nick i cztery znaki istniejącego kodu. Po automatycznym dołączeniu wybrać „Wyjdź”.
- **Skutek.** Aktywnym elementem na starcie zostaje pusty `input#room-code`, choć adres nie zawiera już kodu. Pole jest jednym z nielicznych elementów z id. Hook odtwarza edycję po zakończeniu zadania. Samoczynnego otwarcia klawiatury systemowej nie potwierdziłem.
- **Poprawka.** Rozróżnić zakończenie sesji i lokalne „Wróć”. Po wyjściu z pokoju usunąć zapamiętany cel edycji. Zachować celowe ustawienie kursora przy pierwszym wejściu przez `/?kod=`.

### B-10 · Średnia · Powtórny profil usuwa poprzedni wpis ze ścieżki · L-01

`screens/trail.ts:10–15,24–27`, `screens/Profile.tsx:20–31,80,209–213`

- **Scenariusz.** Profil Bartka → „Z kim gra” → Ola → Bartek → „Wróć”.
- **Skutek.** Drugie otwarcie Bartka zaczyna się na 655 px. Ola po cofnięciu otwiera się na 0 zamiast 631 px. `Profile` dodaje kolejną wizytę, a `enter` uznaje pierwszą zgodność nazwy za cofnięcie i usuwa Olę.
- **Poprawka.** Identyfikować wizytę w stosie, np. przez klucz wpisu lub pozycję i nick. Rozróżniać otwarcie i cofnięcie.

### B-11 · Średnia · Powrót z „Co nowego” traci starsze partie · L-01

`screens/Profile.tsx:47–69,255–270`, `screens/Home.tsx:115–121`, `screens/trail.ts:16–17,28–43`

- **Scenariusz.** Własny profil Bartka → „Pokaż starsze” → stopka „Co nowego” → „Wróć”.
- **Skutek.** Historia wraca do pierwszej strony. Wysokość dokumentu spada z 3345 do 2365 px, przewinięcie z 2705 do 1725 px. Dalsze czekanie niczego nie zmieni. Fokus trafia na tytuł poza widokiem.
- **Poprawka.** Zachować wczytane strony na czas podglądu zmian lub odtworzyć ich liczbę przed przewinięciem. Przywrócić fokus przycisku wersji.

### B-12 · Średnia · Strzałka przenosi fokus bez wyboru, po wyborze koloru fokus znika · L-07

`screens/radios.ts:15–26`, `screens/Setup.tsx:64–88`, `screens/Lobby.tsx:266,290,391,407,696–704`

- **Scenariusz.** W Memory na „Średnia” nacisnąć →. W palecie kolorów nacisnąć → i Enter.
- **Skutek.** Fokus przechodzi na „Duża”, zaznaczona zostaje „Średnia” z opisem 4×6. Po zamknięciu palety fokus jest na `body`. Dodatkowe zatwierdzenie jest celowe według komentarza w `radios.ts`, lecz odbiega od zachowania grupy radiowej z L-07.
- **Poprawka.** Oddać fokus awatarowi po zamknięciu. Jeśli zmiana trybu ma wymagać potwierdzenia ze względu na gotowość gości, pokazać wybór lokalny i jawną akcję zatwierdzenia albo uzgodnić odstępstwo od L-07. Nie resetować gotowości przy samym przeglądaniu.

## Lot i losowanie przed 31-08

Poniższe przypadki sprawdziłem na `/dev/wybor`, wariant A. Kod pochodzi z prototypu 31-05. W tym commicie trafił do wspólnego modułu. Produkcyjny `MiniGames.tsx:175–186` jeszcze go nie wywołuje.

### B-13 · Wysoka · Po przewinięciu znika następne stuknięcie, a przytrzymanie uruchamia drugą akcję

`screens/motion.ts:57–72`, `screens/Wybor.tsx:126–159`

- **Scenariusz.** W trakcie „Losuj” przesunąć palec w górę i po około 100 ms ponownie dotknąć „Losuj”. W drugiej próbie podczas pokazu przytrzymać myszą „Losuj” przez 570 ms.
- **Skutek.** Przewijanie kończy się `pointercancel`. Następny gest dociera jako `pointerdown` i `pointerup`, ale jego kliknięcie przepada. Po przytrzymaniu puszczenie ponownie uruchamia losowanie. Globalny filtr przechwytuje pierwszy dowolny `click` w ciągu 400 ms. Po odmontowaniu hook usuwa tylko obsługę `pointerdown`, więc filtr może działać także na kolejnym ekranie.
- **Poprawka.** Powiązać pominięcie z konkretnym gestem i odpowiadającym mu kliknięciem. Usuwać blokadę po `pointercancel`, przed nowym gestem i przy odmontowaniu. Nie tłumić aktywacji z klawiatury. Sprawdzić również przytrzymanie dłuższe niż 400 ms.

### B-14 · Wysoka · Odmontowane losowanie zmienia wybór na kolejnym ekranie

`screens/motion.ts:68–72`, `screens/Wybor.tsx:126–159,638–655,665–683`

- **Scenariusz.** Uruchomić „Losuj” w A i przed końcem przejść klawiaturą na „B · Scena” przez Enter. Wskaźnik zakończyłby pokaz, więc ważna jest klawiatura.
- **Skutek.** Po przejściu widoczna była „Tabela Schultego”. Po około sekundzie samoczynnie pojawiły się „Nożyczki” z A. Zarejestrowałem jeszcze osiem wywołań wibracji. Wyzerowanie `finish.current` nie usuwa zaplanowanego `next`, który nadal wywołuje `setPicked` rodzica.
- **Poprawka.** Rozdzielić zakończenie z wynikiem od anulowania bez skutków. Trzymać uchwyt zegara u właściciela pokazu, kasować przy zastąpieniu i odmontowaniu. W 31-08 wysłać wybór przy dotknięciu zgodnie z D-06.

### B-15 · Średnia · Lot trwa po zniknięciu celu, a nowy wybór nie przerywa osiadania

`screens/motion.ts:17–25,35–45`, `screens/Wybor.tsx:608–625,643,658–663`

- **Scenariusz.** Dotknąć „Zagraj” i natychmiast „Wróć do wybierania”. Osobno zmienić grę około 310 ms po pierwszym wyborze. Próbę anulowania samej animacji wykonać przez `cancel()` na animacji kopii w `body`.
- **Skutek.** Po „Wróć” nad listą nadal leci kopia z instrukcji, bo odmontowano `Next`, a hook żyje w rodzicu. Po 260 ms `end()` zeruje uchwyt i zaczyna osobną animację 180 ms. Przy kolejnym wyborze stara animacja nadal miała stan `running`. W osobnej próbie jawne `cancel()` bez następnego `take` pozostawiło po 600 ms kopię i cel z `opacity: 0`. To ostatnie wymagało wywołania API w przeglądarce.
- **Poprawka.** Udostępnić jedno bezpieczne do ponownego wywołania anulowanie obu etapów. Powiązać je z czasem życia celu, obsłużyć `cancel`, odpiąć callbacki, usunąć kopię i przywrócić poprzednie krycie. Przed osiadaniem sprawdzać, czy cel nadal istnieje.

### B-16 · Niska · Włączenie ograniczonego ruchu w trakcie lotu nie zatrzymuje animacji

`screens/motion.ts:10,21–34,42–45`, `screens/Wybor.tsx:140–158`

- **Scenariusz.** Zmienić emulację `prefers-reduced-motion` na `reduce` około 40 ms po wyborze kafla.
- **Skutek.** Kopia nadal leci. Po zmianie preferencji zaczyna się jeszcze 180 ms osiadania na celu. `calm()` jest sprawdzane przy pobraniu pozycji startowej. Globalne skrócenie animacji CSS nie zatrzymuje WAAPI ani zegarów.
- **Poprawka.** Na zmianę preferencji zakończyć aktywny pokaz bez następnego efektu. Sprawdzać preferencję również przed uruchomieniem lotu i osiadania, usunąć nasłuch przy odmontowaniu.

## Pozostałe braki wspólnej bazy

### B-17 · Niska · Część przycisków nadal nie reaguje na naciśnięcie · L-02

`index.css:117,215–228,275–278`, `screens/ui.tsx:229–238,342`, `screens/Lobby.tsx:740`

- **Scenariusz.** Przytrzymać kod do skopiowania w jednoosobowym lobby, „Gry” na liście mini-gier albo rząd rozwijanych kropek podczas gry.
- **Skutek.** Natywne podświetlenie dotknięcia jest wyłączone. Te przyciski nie dostają `.btn`, `.press`, `.btn-icon` ani własnego stanu naciśnięcia. Reakcję widać dopiero po zwolnieniu przycisku.
- **Poprawka.** Dodać wspólny stan naciśnięcia na nieruchomym polu dotyku, z zachowaniem obrysu klawiatury. Dla małych ikon wystarczy zmiana tła.

### B-18 · Niska · Dwie kopie krzywych i nieużywany token

`index.css:93–96`, `screens/motion.ts:3–7,34,44`, `screens/Wybor.tsx:8,137,284,398`

- **Scenariusz.** Zbudować web i odczytać `getComputedStyle(document.documentElement).getPropertyValue("--ease-travel")`. Porównać krzywe WAAPI z CSS.
- **Skutek.** Wynik jest pusty. Brakuje użycia `--ease-travel` w CSS, więc token znika z buildu. Wartości `--ease-travel` i `--ease-settle` są wpisane ponownie w TS. Zmiana samego tokenu nie wpłynie na lot. `--ease-spring` jest używany przez `.press`.
- **Poprawka.** Wymusić obecność tokenów potrzebnych w JS w wynikowym CSS, odczytać ich rozwinięte wartości po załadowaniu stylów i przekazywać je do WAAPI. Nie przekazywać dosłownego `var(...)` do `easing`.

### B-19 · Niska · Skrypty nie rozróżniają błędu i sukcesu

`design/przebudowa/skrypt/baza.mjs:3,11–16,42`, `design/przebudowa/skrypt/naglowek.mjs:13–22`, `design/przebudowa/skrypt/shoot.mjs:76–80`

- **Scenariusz.** Uruchomić oba skrypty po buildzie. Dla „Zakończ grę” w Memory sprawdzić, co znajduje się w zgłoszonych punktach.
- **Skutek.** Wszystkie 11 prób nagłówka zgłasza 0×0 dla przycisków zamkniętych dialogów i 8% straty na ikonach. W Memory 20 z 256 próbek trafiło w kontener w zaokrąglonych rogach. Po wyzerowaniu promienia w przeglądarce liczba spadła do zera. To nie jest kolizja z kropkami. Z kolei `baza.mjs` akceptuje różnicę prawie 700 px, nie otwiera karty i nie sprawdza fokusu po powrocie. Zmienna `left` zawsze wynosi 0 i nie jest używana. Oba skrypty kończą się kodem 0 także przy wypisanych błędach pomiaru.
- **Poprawka.** Mierzyć widoczne przyciski, osobno otworzyć dialogi. Raportować trafienie w inną kontrolkę oddzielnie od tła narożnika. Sprawdzać konkretną kartę, fokus i położenie po ustaleniu widoku. Usunąć `left`, zebrać błędy scenariuszy i asercji oraz zwrócić niezerowy kod w razie niepowodzenia.

## Potwierdzone problemy zastane

Poniższe problemy są widoczne w badanych ścieżkach. Nie przypisuję ich zmianom z 31-06.

### B-20 · Średnia · Po Stoperze część reakcji wypada poza ekran · L-08, L-11

`screens/Game.tsx:512–539`, `screens/ui.tsx:371–380,425–438`

- **Scenariusz.** Dwie osoby kończą Stoper. Na wyniku gospodarz otwiera reakcje.
- **Skutek.** Kropki stoją za ikoną. Prawa krawędź ikony jest na x = 238, a pasek szeroki na 316 px wyrównuje się do niej. „Śmiech” ma x od −74 do −26, „Czaszka” od −22 do 26. Pierwszej emotki nie da się dotknąć. Przywrócenie poprzednich odstępów nagłówka zachowuje x = −74.
- **Poprawka.** Kotwiczyć pasek do dostępnej szerokości nagłówka. Sprawdzić skrajne emotki po zakończeniu partii przy 2, 3 i 6 osobach.

### B-21 · Średnia · Nicki w rankingu Klocków mają 32–36 px szerokości

`screens/Records.tsx:32–51,61–70,256–258`

- **Scenariusz.** Jako Bartek rozwinąć Klocki w Rekordach. Zmierzyć przyciski profili przy wyniku z drugim kryterium.
- **Skutek.** „Bartek (ty)” ma 32×48 px i 81 px szerokości treści. Kolejne przyciski mają 36×48 px. Wynik z `shrink-0` zabiera miejsce przyciskowi z `min-w-0`. To aktywne pola poniżej minimum z §4.
- **Poprawka.** Zapewnić nickowi co najmniej 48 px i przenieść drugie kryterium do kolejnej linii albo zrobić z całego wiersza przycisk profilu.

### B-22 · Średnia · Pola Kampus Tour są mniejsze niż przewiduje DESIGN §6

`games/KampusTour.tsx:237–245,789–790,846,863–881`, `DESIGN.md:264,279`

- **Scenariusz.** Po wybraniu postaci przez obie osoby w poziomie 640×360 otworzyć szczegóły Rektoratu.
- **Skutek.** Aktywny przycisk Rektoratu ma 34,13×49,05 px. „Zamknij” ma 48,80×48,80 px. Korekta skali dotyczy `.btn`, a pola planszy jej nie używają. `DESIGN.md` wprost wyłącza pola Kampus Tour z wyjątku dla gęstych plansz.
- **Poprawka.** Zapewnić wybór pola z celem minimum 48×48 px, np. przez powiększenie aktywnego fragmentu planszy przed wyborem. Nie nakładać niewidocznych pól na sąsiadów.

## Wyniki kontroli bez dodatkowych uwag

- `pnpm --filter web build`, `pnpm typecheck` i `pnpm test` zakończyły się powodzeniem. Vite ostrzegł o wielkości paczki. Vitest zgłosił 4632 zaliczone testy i jedną oczekiwaną porażkę serwera.
- `baza.mjs` wypisał same „ok”. W `naglowek.mjs` każdy z 11 badanych widoków miał 640 px wysokości. Nie odtworzyłem nakładania się wyjścia i kropek. W Memory na sześć osób ikony zajmują y = 16–64, kropki 64–112. W Licytacji pasek czasu zaczyna się na 113. Po Stoperze z bohaterem wyniku kropki nie udają przycisku. Rozwinięcie listy graczy w Memory działa.
- **Taca i okna.** W Stoperze solo instrukcja, gra i wynik mieściły się w 640 px. Po wyniku sześciu osób dało się przewinąć „Szczegóły” ponad tacę. W Memory u gospodarza i gościa oraz w Kampus Tour w poziomie fokus wyjścia trafiał na „Graj dalej”. Drugi Enter w próbach gospodarza pozostawiał grę aktywną. Sprawdziłem też okno „Jak grać” w poziomie i wyjście po obrocie do pionu. L-05 bez potwierdzonej regresji.
- **Fokus i udostępnianie.** Pierwsze otwarcie strony bez kodu zostawia fokus na `body`. Link z kodem ustawia go w polu kodu. W Państwach-miastach pierwsze pole zachowało autofocus. W Memory zwykły pasek reakcji pozostał otwarty z fokusem na emotce, a Escape oddał fokus. Dla L-06 po wyłączeniu udostępniania i schowka pojawił się link do ręcznego skopiowania.
- **Ruch.** Nowe `.press` używa tylko `transform` i `opacity`. Oba etapy `useFlight` animują tylko `transform`. W `.btn` pozostały przejścia tła i obramowania, a w liczniku szerokości. To dotychczasowe wyjątki opisane w §5. Nie znalazłem nowej animacji wymiarów układu. Z ograniczeniem ruchu ustawionym przed wyborem nie było lotu ani sekwencji losowania, a przejścia CSS trwały 0,01 ms. Szybka zmiana kafla w trakcie samego lotu i odmontowanie całego właściciela hooka usuwały kopię.
- **Zakres.** Reguły `:hover` dla `.btn-ghost` i `.btn-icon` mają oba warunki z `mobile-native`, czyli `hover: hover` i `pointer: fine`. Wspólny kafel i dalsze stany L-03 są rozłożone na 31-08 i 31-10. L-10 jest przypisane do kolejnych ekranów. Nie liczę tych odroczeń jako regresji bazy. Nie znalazłem drugiego systemu tokenów ani nowej biblioteki animacji.

## Odpowiedzi po poprawkach (Claude, 31-07)

Poprawione 21 z 22 uwag. „Próba” to nazwa w `skrypt/baza.mjs`, który odtwarza scenariusz z uwagi i kończy się błędem, gdy wróci.

| Uwaga | Co zrobiono | Sprawdzone |
|---|---|---|
| B-01 | do trzech kółek, od czterech osób dwa i „+N”; oznaczenia nie łapią wskaźnika | próba, lobby i lista mini-gier |
| B-02 | po zmianie wysokości ekranu albo tacy pole w edycji wysuwa się nad tacę o brakujący odcinek | próba 330 px; zachowanie na telefonie niesprawdzone |
| B-03 | ugięty `.btn` i `.press` zachowuje pełne pole dotyku | próba myszą przy krawędzi |
| B-04 | inicjały liczone raz dla całego pokoju | próba i test `wishDots` |
| B-05 | puste kółko na `bg` (5,62∶1), bez przejścia koloru | zrzut |
| B-06 | otwarta karta jest w stanie ekranu, wiersz ma klucz z grą i nickiem | próba |
| B-07 | klawisz albo fokus gdzie indziej kończy przywracanie | próba z API opóźnionym o 850 ms |
| B-08 | kafle mają klucze, lobby ma tytuł dla czytników; gdy elementu nie widać, fokus dostaje pierwszy widoczny | próby: lista i lobby |
| B-09 | pola tekstowe nie są zapamiętywane | próba |
| B-10 | wizytę rozpoznaje głębokość i nick | próba |
| B-11 | „Co nowego” otwiera się wewnątrz profilu, więc doczytana historia zostaje | próba |
| B-12 | fokus wraca na awatar; strzałki celowo tylko przenoszą fokus, zapisane w `ZASADY.md` §5 | próba |
| B-13 | blokada kliknięcia należy do jednego gestu, znika po przewinięciu, nowym geście i odmontowaniu, nie dotyczy klawiatury | `/dev/wybor` |
| B-14 | pokaz oddaje swoje zegary, odmontowanie kasuje je bez skutków | `/dev/wybor` |
| B-15 | jedno przerwanie obu etapów, kopia znika z celem | `/dev/wybor` |
| B-16 | zmiana preferencji kończy lot i pokaz | `/dev/wybor` |
| B-17 | przyciski bez tła dostają tło `raised` pod palcem | zrzut wiersza rekordu |
| B-18 | krzywe w `@theme static`, JS czyta tokeny | build zawiera `--ease-travel` |
| B-19 | skrypty mierzą widoczne przyciski, osobno kolizje, i zwracają kod 1 przy błędzie | oba kończą się kodem 0 |
| B-20 | pasek reakcji zostaje na ekranie | próba po Stoperze na dwie osoby |
| B-21 | drugie kryterium pod wynikiem, nick ma co najmniej 48 px | próba na wszystkich kartach |
| B-22 | bez zmian: to plansza gry, a ekrany gier są poza zakresem fazy 31 | do osobnego zadania |
