# Zasady gier

Opis zasad tak, jak działają w kodzie (`packages/games/src/<id>.ts`). Przeczytaj sekcję gry, zanim ją zmienisz;
po zmianie zasad popraw też ten plik. Źródłem prawdy jest kod i testy (`<id>.test.ts`), tu jest skrót.
Reguły platformy (limit tury, rewanż, walkower, obserwatorzy) są w `KONCEPT.md`, sekcja 3.
„Ktoś znika” opisuje świadome wyjście przy co najmniej dwóch pozostałych osobach. Samo rozłączenie zostawia gracza w partii i wynikach.

| Nazwa w UI | `id` / plik | Gracze | Limit tury | Typ |
|---|---|---|---|---|
| Kampus Tour | `kampus-tour` | 2-4 | 60 s | planszowa, po kolei (wybór postaci naraz) |
| Chińczyk | `chinczyk` | 2-4 | 60 s (Szybki 20 s) | planszowa, po kolei |
| Statki | `statki` | 2 | 90 s rozstawianie, 60 s strzał | ukryty stan |
| Gomoku | `piec-w-rzedzie` | 2 | 60 s | po kolei |
| Memory | `memory` | 2-6 | 60 s | po kolei, ukryty stan |
| Labirynt | `labirynt` | 2-4 | 60 s | planszowa, po kolei |
| Państwa-miasta | `panstwa-miasta` | 2-6 | zależny od fazy | równoczesna |
| Kalambury | `kalambury` | 2-6 | zależny od fazy | równoczesna, ukryty stan |
| Kropki i kreski | `kropki-i-kreski` | 2-4 | 60 s | po kolei |
| Podróbka | `podrobka` | 3-6 | 30 s odpowiedź, 60 s głos, 15 s odsłona | równoczesna, ukryty stan |
| Anonimowe wyznania | `anonimowe-wyznania` | 3-6 | 30 s wybór, 8 s odsłona | tajne odpowiedzi |
| Ranking Znajomych | `ranking-znajomych` | 3-6 | 30 s wybór, 8 s odsłona | tajne podium |
| 5 sekund | `piec-sekund` | 2-6 | 15 s start, 2 s czytanie, 5 s odpowiedź, 12 s ocena | na głos |
| Bez filtra | `bez-filtra` | 3-6 | 40 s odpowiedź, 20 s na każdą czytaną kartę, 30 s wybór, 8 s werdykt | równoczesna, ukryty stan |
| Tajniacy | `tajniacy` | 4-6, na dużym stole 4-10 | 120 s składy, 90 s wskazówka, 60 s decyzja | drużynowa, ukryty klucz |
| Mafia | `mafia` | 7-15, tylko duży stół na Imprezie | 30 s karty i noc, 60 s + 10 s na żywą osobę rozmowa, 30 s głos, 20 s dogrywka, 10 s werdykt | drużynowa, ukryte role |
| Tajna misja | `tajna-misja` | 5-30, sala Imprezy | przez cały wieczór | sekretne zadania i demaskowanie |
| Kto z nas? | `kto-z-nas` | 4-30, sala Imprezy | 8 pytań po 30 s, po każdym 10 s wyniku | anonimowe głosowanie i typowanie |
| Pod przykrywką | `pod-przykrywka` | 4-15, tylko duży stół na Imprezie | 30 s słowo, 30 s na każde skojarzenie, 60 s + 5 s na żywą osobę rozmowa, 30 s głos, 20 s dogrywka, 45 s strzał, 10 s werdykt | ukryte słowa i role |
| Czółko | `czolko` | 3-6, na dużym stole 3-15 („Kim jestem?”) | 45 s start, 63 s zgadywanie, 30 s poprawki; „Kim jestem?” 60 s na kolejkę | po kolei, ukryty stan |
| Licytacja na ślepo | `licytacja` | 2-6 | 20 s wybór, 10 s odsłona | równoczesna, ukryty stan |
| Kapsle | `kapsle` | 2-6 | 25 s celowanie, 10 s odsłona | równoczesna, ukryty stan |
| Minigolf | `minigolf` | 2-6 | 60 s dołek, 20 s odsłona | równoczesna, ukryty stan |
| Poprawka | `poprawka` | 2-6 | 25 s na całą turę | po kolei, ukryty stan |
| Wyścig kurczaków | `wyscig-kurczakow` | 2-6 | 55 s gonitwa, 12 s tabela | równoczesna |
| Refleks | `refleks` | 1-6 | 60 s | mini-gra |
| Sekwencja | `simon` | 1-6 | 300 s | mini-gra |
| Stoper | `stoper` | 1-6 | 60 s | mini-gra |
| Tabela Schultego | `schulte` | 1-6 | 180 s | mini-gra |
| Kolor liter | `stroop` | 1-6 | 90 s | mini-gra |
| Liczenie | `liczenie` | 1-6 | 90 s | mini-gra |
| Narysuj koło | `kolo` | 1-6 | 120 s | mini-gra |
| Odcień | `kolor` | 1-6 | 180 s | mini-gra |
| Policz kropki | `kropki` | 1-6 | 120 s | mini-gra |
| Który rok? | `rok` | 1-6 | 270 s | mini-gra |
| Środek | `srodek` | 1-6 | 60 s | mini-gra |
| Stój! | `stoj` | 1-6 | 60 s | mini-gra |
| Śledzenie | `sledzenie` | 1-6 | 360 s | mini-gra |
| Wieża | `wieza` | 1-6 | 180 s | mini-gra |
| Rytm | `rytm` | 1-6 | 60 s | mini-gra |
| Inny element | `inny` | 1-6 | 90 s | mini-gra |
| Obrót | `obrot` | 1-6 | 90 s | mini-gra |
| Literówka | `literowka` | 1-6 | 90 s | mini-gra |
| Mapa | `mapa` | 1-6 | 180 s | mini-gra |
| Kąt | `kat` | 1-6 | 120 s | mini-gra |
| Przytrzymaj | `przytrzymaj` | 1-6 | 120 s | mini-gra |
| Balon | `balon` | 1-6 | 120 s | mini-gra |
| W pamięci | `w-pamieci` | 1-6 | 300 s | mini-gra |
| Dziesiątki | `dziesiatki` | 1-6 | 90 s | mini-gra |
| Tort | `tort` | 1-6 | 120 s | mini-gra |
| Zakupy | `zakupy` | 1-6 | 80 s | mini-gra |
| Za zasłoną | `zaslona` | 1-6 | 120 s | mini-gra |
| Nożyczki | `nozyczki` | 1-6 | 60 s | mini-gra |
| Sudoku | `sudoku` | 1-6 | 120 s | mini-gra |
| Trzy kubki | `kubki` | 1-6 | 180 s | mini-gra |
| Owocowy słoik | `sloik` | 1-6 | 360 s | dłuższa gra solo, schemat mini-gry |
| Klocki | `klocki` | 1-6 | 300 s | dłuższa gra solo, schemat mini-gry |
| Na ryby | `ryby` | 1 | brak | solo z zapisem postępu, poza pokojami |

Nazwy w UI zmieniały się (2026-10-10), `id`, nazwy plików i typów zostały stare: Sekwencja = `simon`, Kolor liter = `stroop`,
Odcień = `kolor`, Gomoku = `piec-w-rzedzie`. Ranking w SQLite jest po `id`, więc `id` nie wolno zmieniać.

## 1. Mini-gry (wspólny schemat)

**Ktoś znika.** W mini-grach, Klockach i Owocowym słoiku serwer od razu domyka brakujący wynik ruchem zegara. Osobie poza grą nie zapisuje rekordu.

- Wyzwanie losuje serwer w `setup` (to samo dla wszystkich) i od razu wysyła w widoku. `playerView` zwraca cały stan,
  więc nic nie jest ukryte (da się podejrzeć; świadoma decyzja, komentarze `ponytail:`).
- Partia toczy się na kliencie. Każdy gracz wysyła jeden ruch `{ type: "result", ... }`; drugi ruch tego samego gracza jest odrzucany.
  Wyjątki: Narysuj koło (do 10 ruchów na gracza), Tabela Schultego, Policz kropki, Kąt, Który rok?, Wieża, Balon, Sudoku, Sekwencja, W pamięci, Trzy kubki, Śledzenie, Mapa, Odcień, Środek, Tort i Nożyczki (dodatkowy ruch `progress` po każdym trafieniu, rundzie, klocku, balonie albo wpisanej cyfrze).
- Serwer odrzuca tylko nierealne wartości. Wynik liczy serwer tam, gdzie się da (Refleks, Narysuj koło, Odcień, Policz kropki, Który rok?, Środek, Stój!, Śledzenie, Wieża, Rytm, Mapa, Kąt, Przytrzymaj, Balon, W pamięci, Tort, Zakupy, Za zasłoną, Nożyczki, Trzy kubki, Owocowy słoik, Klocki),
  w reszcie ufa klientowi.
- Partia zaczyna się ekranem instrukcji (platforma, nie zasady gry): przy co najmniej dwóch grających „Start” zgłasza gotowość (wiadomość pokoju `begin`).
  Gdy gotowi są wszyscy albo minie `INTRO_SECONDS` (15 s), serwer daje wspólne 3-2-1 (`COUNTDOWN_SECONDS = 3`), po którym wszyscy ruszają naraz.
  Rewanż skraca instrukcję do `REMATCH_INTRO_SECONDS` (5 s); kolejna gra turnieju ma 15 s. Ruchy podczas instrukcji i odliczania są odrzucane.
  Pełny limit tury rusza dopiero po odliczaniu i nie odnawia się od wyników ani postępu.
  Jeden grający czeka na „Start” bez limitu instrukcji i rusza od razu bez odliczania, także w zwykłym pokoju i turnieju.
  „Jeszcze raz” w pokoju `solo` pomija instrukcję i od razu zaczyna nową partię po decyzji gracza. Pierwsza partia, zwykły rewanż oraz kolejna gra turnieju pokazują instrukcję.
- `waitingFor` = gracze bez wyniku. Po limicie `timeoutMove` wpisuje najgorszy możliwy wynik.
  Wyjątki: Sekwencja, W pamięci, Trzy kubki, Śledzenie, Wieża, Mapa, Policz kropki, Kąt, Balon, Który rok?, Odcień, Środek, Tort i Nożyczki liczą to, co gracz zdążył zrobić.
  W grach na sumę błędów brakująca runda dostaje najgorszy błąd, w tabeli rund stoi tam „brak”, a ekran mówi, ilu odpowiedzi zabrakło. Ruch `progress` niesie tam dotychczasowe odpowiedzi (w Sekwencji długość serii),
  serwer trzyma ostatnie (`partial`) i po limicie liczy z nich wynik jak z oddanych. Zwlekanie nic nie daje: brak odpowiedzi nigdy nie jest lepszy od pomyłki.
  Po odświeżeniu partia idzie od nowa, a pierwsza nowa odpowiedź zastępuje zapisany postęp (w Sekwencji postęp zostaje i gra idzie dalej od niego).
- Koniec, gdy wszyscy oddali wynik. Ranking liczy `rankResults` (core.ts): zwycięzca tylko przy 2+ graczach i bez remisu
  na pierwszym miejscu; gra solo nie ma zwycięzcy (nie nabija statystyk).
- Gry rozstrzygające remis średnim czasem (Kolor liter, Liczenie, Inny element, Obrót, Literówka, Dziesiątki, Stój!) porównują średnią
  zaokrągloną do ms (`averageMs`), tą samą w miejscach partii i w `record.tie`; różnica ułamka ms to remis.
  W rekordach brak drugiego kryterium (stare zapisy) stoi za znanym, dwa braki remisują, brak nigdy nie liczy się jak zero; SQL i `compareRecords` mają ten sam porządek.
- **Rekordy od zera (2026-12-23, wersja 2.3.0):** Stoper, Przytrzymaj, Za zasłoną, Rytm, Stój!, Narysuj koło, Środek, Nożyczki, Odcień, Balon, Kolor liter, Obrót, Literówka,
  Sekwencja i Trzy kubki dostały zasady, po których stare wyniki są nieporównywalne. Serwer raz kasuje ich rekordy z rekordową partią (wersja 4 bazy w `stats.ts`);
  historia partii, wygrane i pojedynki zostają. W pozostałych mini-grach rekordy zostają bez przeliczania.
- Odświeżenie strony w trakcie = partia od nowa na kliencie. `nonce` w stanie (Stoper, Narysuj koło, Rytm, Sudoku) służy tylko do tego,
  żeby rewanż zamontował komponent od nowa.
- Ranking, miejsca i rekord mini-gry składa `ranked` (core.ts). Wyjątek: Narysuj koło ma własne `isOver`, bo gracz oddaje do 10 wyników
  i partia kończy się dopiero po próbach wszystkich (`waitingFor`), a nie po pierwszym wyniku każdego; komparator jest ten sam.
- Policz kropki, Kąt i Który rok? mają trzy świadome kopie szkieletu zasad rund (pokaz, odpowiedź, `progress`, wynik po limicie).
  Różnią się zakresem odpowiedzi, wynikiem po limicie i odsłoną, więc wspólny moduł zasad powstanie dopiero przy czwartej takiej grze
  albo zmianie kształtu ruchu; wspólny jest już ekran (`Szacowanie.tsx` dla Policz kropki i Kąta).

### Refleks (`refleks`)
- 12 rund (`ROUNDS`). W każdej pole zmienia kolor po losowym opóźnieniu 1-3 s (12 opóźnień z serwera), gracz dotyka jak najszybciej.
  Liczba rund jest stała, żeby losowe opóźnienia nie zmieniały tego, ile da się ugrać (dawniej 30 s i liczba trafień).
- Każda runda daje jeden czas reakcji 100-1000 ms. Falstart (dotknięcie przed zmianą albo reakcja poniżej 100 ms) i reakcja ponad 1 s
  liczą się jak 1000 ms (`PENALTY_MS`) i runda przepada; po falstarcie 0,8 s przerwy. Obie kary to pomyłka: wibracja 60 i powód
  („Falstart!” albo „Za wolno!”) w kolorze ostrzeżenia z kosztem kary, który stoi do następnego bodźca; falstart ma też błysk pola jak przy błędzie w Stój!.
- Jedno spóźnienie to jedna kara: przez 0,3 s po „Za wolno!” (`LATE_GRACE_MS`) dotknięcie jest ignorowane, a nie liczone jako falstart następnej rundy.
- Czas reakcji liczy ekran od pierwszej klatki z bodźcem do znacznika dotyku (`stimulus.ts`, ZASADY §5); dotknięcie przed pierwszą klatką to falstart.
  Rekordy sprzed zmiany (2026-10-31) liczone od zmiany stanu są o mniej więcej pół do jednej klatki wyższe i zostają bez przeliczania.
- Jeden ruch z `times`: 12 czasów w ms (int). Wynik liczy serwer (`score`): zaokrąglona średnia w ms z 11 najlepszych rund (`COUNTED`),
  mniej lepiej, równe to remis. Jedna najgorsza runda zawsze odpada, więc pierwsza kara nic nie kosztuje, a każda następna dodaje około 65 ms.
  Rekordy sprzed tej zmiany (2026-12-23) są średnią z 12 rund, więc są trochę wyższe; zostają bez przeliczania.
- Walidacja: lista pusta albo dokładnie 12 liczb całkowitych 100-1000. Pusta lista = limit czasu = 1000 ms, czyli najgorszy możliwy wynik.
- Stan trzyma też `times` każdego gracza (tabela i ślad rund na końcu; liczba kar to czasy równe 1000).

### Sekwencja (`simon`)
- Sekwencja 100 kolorów (0-3), najwyżej dwa takie same z rzędu. Klient pokazuje pierwsze n, gracz powtarza, potem n+1 itd. Pierwsza seria ma 3 kroki (`START`), więc pomyłka w niej daje 0.
- Pokaz przyspiesza: pole świeci `max(220, 450 − 20·(n − 3))` ms (`litMs`), przerwa jest zawsze 150 ms (`GAP_MS`), żeby dwa takie same pola było widać osobno.
  Do 2026-12-23 seria zaczynała się od 1 kroku, a pokaz miał stałe 450 ms; rekordy z tamtej wersji skasowano.
- Wynik: `score` = najdłuższa powtórzona seria, więcej lepiej. Walidacja: liczba całkowita 0-100.
- Po ukończeniu serii klient wysyła `{ type: "progress", score }`. Serwer zapisuje ostatnią zaliczoną serię w `progress`.
  Postęp nie maleje, powtórzenie tej samej wartości nie dodaje serii; wynik końcowy nie może być mniejszy niż zapisany postęp.
  Obcy gracz, ułamek, wartość poza zakresem i ruch po wyniku są odrzucane. Dotychczasowy model zaufania klientowi pozostaje.
- Limit 300 s ma stały klucz `run`: postęp i wynik rywala nie odnawiają czasu, także przy jednym graczu.
  Po limicie serwer oddaje ostatni zapisany postęp (0, jeśli gracz niczego nie ukończył).
  To celowy wyjątek od najgorszego wyniku timeoutu, żeby nie gubić zdobytej serii; zaczęta, nieukończona seria nie daje punktu.
- Odświeżenie zachowuje postęp serwera. Po Start klient pokazuje kolejną serię po ostatniej zaliczonej;
  pomyłka i timeout oddają ten sam osiągnięty wynik. Po rewanżu nowa sekwencja i pusty postęp.
- Pomyłka: wibracja 60, przez 1 s widać na zwykłym ekranie gry złe pole (drży), zaraz po nim podświetlone właściwe i zdanie „Krok 4 z 7: było koło”; potem plansza gaśnie (180 ms) i idzie wynik. Limit w tej chwili niczego nie zmienia, bo oddaje ten sam zapisany postęp. Potem tabela, a pod nią u tego gracza cała seria z zaznaczonym krokiem pomyłki (tylko lokalnie, znika po odświeżeniu).
- Limit jest skończony, niezależnie od bufora 100 kolorów. Model czasu dla najwolniejszego pokazu: `T(N) ≈ N + (0,6+d)·N(N+1)/2`,
  gdzie `d` to założony średni czas decyzji na pole, a nie pomiar; nie obiecujemy ukończenia dowolnej serii w 300 s.
  Nie dodajemy szybkości jako drugiego kryterium: równe serie to remis.
- Rekordy sprzed 2026-12-23 skasowano, a utraconych serii dawnych timeoutów nie odtwarzamy.

### Stoper (`stoper`)
- Trzy próby z celami 5, 10 i 7 s (`TARGETS_MS`), te same w każdej partii, żeby wyniki dało się porównać. Przed każdą odliczanie 3, 2, 1 (dotknięcia ignorowane);
  w pokoju pierwszą próbę odlicza już platforma, więc rusza od razu. Licznik biegnie od 0, po 3 s znika, gracz dotyka przy celu.
  Próba bez dotknięcia kończy się sama po 1,5 celu (`giveUp`) i liczy się jak zatrzymana w tej chwili.
- Po próbie odsłona: licznik dobiega do zatrzymanego czasu, potem werdykt i odchyłka ze znakiem. Pomiar jest wtedy już zamknięty; dotknięcie pomija pokaz.
  Po trzeciej próbie wynik idzie na serwer dopiero po odsłonie (do 2,5 s), żeby ekran wyniku jej nie wyprzedził.
- Grający nie widzi limitu tury po starcie (tykający pasek zdradzałby czas), a przy liczeniu w głowie nic się na ekranie nie rusza.
- Wynik: `deviation` = średnia odchyłka bez znaku, zaokrąglona do ms (int, od 0 do `WORST_MS` = 7333), mniej lepiej. Limit czasu: `WORST_MS`.
- Ruch może też zawierać `tries`: trzy czasy zatrzymania w pełnych ms, każdy od 0 do 1,5 celu, zgodne z `deviation`.
  Serwer zachowuje je w mapie `tries` na potrzeby wyników i rekordowej partii. Ruch bez `tries` i timeout pozostają dozwolone.
- Dawniej (do 2026-12-23) była jedna próba na 10 s, a jeszcze wcześniej losowy cel 6-14 s. Te rekordy skasowano, bo jedna szczęśliwa próba
  jest łatwiejsza niż średnia z trzech. `stateVersion` 1: trwająca dawna partia wraca do lobby.

### Tabela Schultego (`schulte`)
- Siatka 5×5 z liczbami 1-25 w losowym układzie, dotykasz po kolei od 1.
- Wynik: `ms` + 2000 ms za każdą pomyłkę (`total`), mniej lepiej. Do 2026-12-23 kara wynosiła 3000 ms.
  Serwer zapisuje karę w wyniku (`penalty`); wynik bez tego pola liczy się po 3000 ms. Stare rekordy zostają bez przeliczania,
  więc te z pomyłkami są o 1 s za każdą pomyłkę gorsze, niż byłyby dziś.
- Pomyłki przy liczbach: wynik niesie `misses`, czyli 25 liczb całkowitych ≥ 0 (ile pomyłek padło podczas szukania danej liczby, suma równa `mistakes`).
  Pole jest opcjonalne: starsze wyniki i limit czasu go nie mają. Nie wpływa na ranking, służy znakom X na wykresie.
- Walidacja: `ms` od 3750 (25 × 150 ms) do 180000, `mistakes` int ≥ 0.
- Nowy wynik ma `completed: boolean` w stanie. Klient zgłasza ukończenie (brak pola w ruchu oznacza `true`);
  `completed: false` jest dozwolone tylko w zaufanym kontekście `{ source: "timeout" }`, nigdy z JSON klienta.
  Timeout: 180000 ms, 0 pomyłek, puste `splits` i `completed: false`.
- Każde ukończenie jest przed nieukończeniem, także 170 s + 6 pomyłek = 182 s. Ukończeni są porównywani po czasie z karami;
  nieukończeni remisują ze sobą. Ten sam komparator ustala zwycięzcę, ranking i miejsca w turnieju.
- Nowy timeout nie daje rekordu: `record.score` zwraca nieskończoność jako sygnał dla filtra serwera;
  stan JSON i baza zawierają wyłącznie skończone liczby. Ekran pokazuje „Nieukończono”, bez panelu nowego rekordu.
  Przewaga w sekundach jest pokazywana tylko między dwoma ukończonymi wynikami.
- Stare rekordy i detail bez `completed` pozostają historyczne, bez dopisywania statusu i bez przeliczania.
  Sam czas 180000 ms ani wynik z karami nie dowodzi timeoutu; dawny nierozpoznawalny timeout może nadal wyprzedzać nowe ukończenie.
- Międzyczasy: wynik niesie `splits`, czyli 25 czasów szukania kolejnych liczb (int ≥ 0 ms, suma równa `ms`).
  Pusta lista jest dozwolona (limit czasu). Nie wpływają na ranking, służą tylko do ekranu końcowego.
- W trakcie partii „Twój czas” zawiera już kary, a pasek pod planszą pokazuje znalezione liczby. Po ostatniej liczbie wynik idzie od razu na serwer,
  a ekran gry stoi jeszcze na czas fali w kolorze gracza i przechodzi płynnie w wynik (razem 0,95 s, dotknięcie skraca, przy ograniczonym ruchu od razu wynik).
- Solo ekran końcowy to jedna duża liczba, pod nią rozbicie kary („13,8 s + 2 pomyłki (4 s)”), wykres z X przy pomyłkach i bladą linią
  najlepszej partii z tego telefonu (`localStorage`, `mg.schulte.best`, tylko do porównania, poza rekordami) oraz liczba szukana najdłużej.
- Ekran końcowy w pokoju: pod tabelą wyników wiersz z przewagą („Gracz 1 wygrywa o 0,3 s”, tylko gdy jest zwycięzca) i wykres międzyczasów
  (linia na gracza w jego kolorze, kropka na najdłużej szukanej liczbie, w legendzie „najdłużej 17 (4,1 s)”).
- Bez trybów: znalezione liczby zostają widoczne, jak w oryginale. Dotknięcie już znalezionej liczby nic nie robi.
- Postęp rywali: po każdym trafieniu (poza ostatnim) klient wysyła `{ type: "progress", found }` (int 1-24, tylko gracz bez wyniku).
  Serwer zapisuje go w `progress` i pokazuje jako pierścień na kropkach graczy (po ich dotknięciu pasek i `12/25`). Wartość nie musi rosnąć
  (po odświeżeniu gracz zaczyna od 1) i nie wpływa na wynik.
- Limit przez `turn()` ze stałym kluczem: ruch `progress` nie odnawia 180 s, nawet gdy gra już tylko jedna osoba.
- Ekran: trafiony kafelek błyska na zielono, pomyłka na czerwono z potrząśnięciem; lokalny zegar ma etykietę „Twój czas”.

### Kolor liter (`stroop`) i Liczenie (`liczenie`)
Wspólne zasady w `quiz.ts` (dzielą je też Inny element, Obrót i Literówka). Ekran Koloru liter i tych trzech gier to wspólny `Quiz.tsx`, a Liczenie ma własny (`Liczenie.tsx`) z tym samym przebiegiem.
- 30 s pytań z czterema odpowiedziami; serwer losuje pulę 200 pytań, powtarzaną po wyczerpaniu. Rozmiar puli nie ogranicza liczby trafień.
- Pomyłka blokuje na 1 s (inaczej losowe klepanie byłoby szybsze niż myślenie).
- Wynik: `times` (czasy poprawnych) i `errors`. Ranking jak w Refleksie: trafienia, potem niższa średnia. `errors` nie wpływa na ranking, ale jest widoczne w pasku statystyk i w wynikach.
- Ekran końcowy: tabela z miejscem (puchar u zwycięzcy), trafieniami, średnim czasem (od 1 s w sekundach) i błędami; pod nią notka, jak liczony jest ranking.
- Trafienie błyska na zielono licznikiem trafień (albo punktów), bo od razu jest nowe pytanie; pomyłka błyska czerwono z potrząśnięciem na dotkniętej odpowiedzi.
- Walidacja wspólna sześciu quizów (także Inny element, Obrót, Literówka, Dziesiątki): każdy czas całkowity 0-30000 ms,
  suma ≤ 30000 ms, `errors` całkowite 0-30. Pierwsza pomyłka może paść od razu, kolejne najwcześniej co 1000 ms:
  trzydziesta przed końcem rundy, trzydziesta pierwsza dopiero po jej końcu. Suma czasów nie jest powiększana o blokady,
  bo w Inny element i Dziesiątkach czasy trafień już zawierają blokady tego samego zadania.
  Są to konieczne granice danych, nie dowód prawdziwości pomiaru klienta. Limit czasu: zero trafień.
- Ekran zachowuje każde trafienie, także poniżej 150 ms, i cały czas ponad 5 s. Czasy to różnice zaokrąglonych
  znaczników monotonicznego zegara w pełnych ms; 0 ms może wynikać z rozdzielczości zegara. Od końca 30000 ms
  nowe odpowiedzi nie są przyjmowane, wynik jest wysyłany raz. Pula pytań i dostaw zapętla się jak dotychczas.
  Historyczne rekordy i detail Liczenia i Innego elementu pozostają bez przeliczania; nowe wyniki używają poprawionego pomiaru.
- **Kolor liter**: nazwa koloru (CZERWONY, NIEBIESKI, ŻÓŁTY, ZIELONY) napisana kolorem liter; odpowiedź to kolor liter, nie słowo.
  W 25% plansz słowo zgadza się z kolorem (żeby nie dało się grać „zawsze inny”): dokładnie jedna w każdej kolejnej czwórce plansz,
  na losowej pozycji. Zgodne plansze są szybsze, więc każda partia ma ich tyle samo.
  Plansza nigdy nie jest identyczna z poprzednią (także na styku zapętlonej puli), bo wyglądałoby to jak brak reakcji; ten sam kolor z innym słowem może się powtórzyć.
  **Odwrócenie**: plansze pokazane od 20. sekundy (`TWIST_MS`, ostatnie 10 s) pytają o słowo, nie o kolor liter (`answer`). Decyduje chwila pokazania, więc pytanie, które już stoi, się nie zmienia.
  Zmianę widać na plakietce „Teraz słowo!” i obrysie pytania w kolorze gracza, z wibracją nowej fazy 40; zegar się nie zatrzymuje.
  Po pomyłce pytanie zostaje przez sekundę blokady z zaznaczoną dobrą odpowiedzią i zdaniem „Litery były zielone. Słowo cię oszukało!”.
  Seria świeci od 5, 10 i 20 trafień, a po partii widać najdłuższą serię i najszybszą odpowiedź (tylko na tym telefonie, serwer ich nie zapisuje).
  Dawne partie były bez odwrócenia i z powtórkami plansz, więc ich rekordy skasowano.
- **Liczenie**: działania losowane z czterech typów potasowanymi czwórkami (w każdej kolejnej czwórce po jednym, więc w puli po 50): `a + b` (10-99), `a − b` (a 20-99, b 10-a, wynik ≥ 0),
  `a × b` (2-9 × 2-12), `a : b` (dzielnik 2-9, wynik 2-12, zawsze bez reszty). Złe odpowiedzi to typowe pomyłki
  blisko poprawnej: ±1, ±2, ±10, ±20 przy dodawaniu i odejmowaniu, ±1, ±2, ±a, ±b przy mnożeniu, ±1, ±2, ±3 przy dzieleniu;
  dodatnie i bez powtórek. Liczby z działania nie ma wśród opcji: działanie z wynikiem równym `a` albo `b` (49 : 7) jest losowane od nowa w tym samym rodzaju.
  Od 2026-12-23 w każdej czwórce dokładnie jedno działanie ma przeniesienie dziesiątki: losowo dodawanie (suma jedności co najmniej 10) albo odejmowanie (jedności `a` mniejsze niż `b`).
  Wcześniej wśród pierwszych 12 działań było ich od 0 do 6.
  Dawne partie miały rodzaje i przeniesienia losowane osobno; ich rekordy zostają bez przeliczania, a te z łatwych partii może być trudniej pobić.
  Ekran: przez sekundę blokady po pomyłce w polu działania stoi rozwiązanie („37 + 28 = 65”) i różnica („Wybrane 85, o 20 za dużo”), a dobra odpowiedź ma neutralną ramkę.
  Od 5, 10 i 15 trafień z rzędu ramka działania ma coraz mocniejszy kolor gracza, a pomyłka ją gasi; seria nie wpływa na wynik.
  Przez ostatnie 5 s pod działaniem stoi odliczanie. Po czasie wynik idzie od razu na serwer, a ekran gry przechodzi płynnie w wynik.
  Koniec: solo duży wynik, a pod wynikiem średni czas każdego rodzaju działań i dwa pierwsze pomylone działania z rozwiązaniem (`liczenieShow.ts`).
  Które działania były pomyłką, wie tylko ekran, na którym toczyła się partia, więc po odświeżeniu i w rekordowej partii z pomyłkami tej części nie ma.

### Narysuj koło (`kolo`)
- Limit 120 s na wszystkie próby, wspólny termin od końca instrukcji: ani próba, ani koniec prób rywala go nie odnawia.
- Do 10 prób palcem, liczy się średnia z trzech najlepszych (`COUNTED`), a brakująca do trzech liczy się jak 0. Punkty rysunku w układzie 0-1 względem kwadratowego płótna.
- Na środku płótna jest mała kropka (pomoc w wyobrażeniu sobie koła); ocena nie zależy od położenia rysunku.
- Każda próba to osobny ruch `result` z `points` (20-1000 punktów, wszystkie w 0-1). Pusta lista kończy pozostałe próby
  (zostaje średnia z dotychczasowych trzech najlepszych); to też ruch po limicie czasu.
- Ocenę liczy serwer (`judge`), klient woła tę samą funkcję przed wysłaniem i niedokończonego koła nie wysyła, więc nie zużywa próby.
  Odrzucony rysunek: potrząśnięcie płótna i powód pod nim, bez wibracji (ruch zignorowany, nie pomyłka).
- `judge`: obcina rysunek po pełnym obrocie (zakładka nie liczy się), dopasowuje okrąg (metoda Kåsy), potem:
  - poniżej 0,9 obrotu albo mniej niż 20 punktów: `unfinished`, 0 pkt,
  - promień poniżej 0,15: `small`, 0 pkt,
  - inaczej `score = 1000 × (1 − 4 × średni błąd promienia / r)² × (1 − przerwa)`, gdzie przerwa między początkiem
    a końcem liczona w częściach obwodu, pierwsze 3% za darmo.
- `judge` zwraca też dopasowany okrąg (`circle`). Po próbie przez 0,5 s kolor biegnie po rysunku od początku do końca (zielony blisko okręgu, czerwony od 10% promienia), a procent w środku koła dobiega razem z nim;
  potem pojawia się przerywany okrąg, znak najgorszego miejsca, „Najlepsza próba!”, „W trójce” albo „Poza trójką” i jedno zdanie o błędzie, który kosztował najwięcej
  (`diagnose` w `koloShow.ts`: przerwa, koniec obok początku, owal, falowanie, jedno wgniecenie). Dotknięcie płótna od razu zaczyna następną próbę i przerywa odsłonę.
- Nad płótnem stoi rząd dziesięciu prób z małymi rysunkami (te z trójki w kolorze gracza) i średnia, od trzeciej próby. Po odświeżeniu strony zamiast wcześniejszych rysunków są same oceny.
- Od trzeciej próby „Zostaw ten wynik i zakończ”. Dziesiąta próba jest wysyłana po 1,8 s, żeby było widać jej ocenę.
- Wynik 0-1000 (dziesiąte części procenta), więcej lepiej. Stan trzyma trzy najlepsze próby (`top`) i oceny wszystkich po kolei (`scores`).
  Rekordy sprzed średniej z trzech (jedna najlepsza próba) skasowano, bo dziś trudniej byłoby je pobić.
- Ekran końcowy: karta na gracza w kolejności rankingu (nick, duży wynik), pod nią trzy najlepsze próby z przerywanym idealnym okręgiem i oceną; bez osobnej tabeli wyników.
- Koniec, gdy każdy ma 10 prób (pusta lista kończy pozostałe). Dlatego Koło nie używa `ranked`: koniec zależy od `waitingFor`, nie od pierwszego wyniku (ZASADY-GIER §1).

### Odcień (`kolor`)
- 5 kolorów HSB; każdy widać 2 s, potem gracz odtwarza go suwakami barwy (0-359), nasycenia i jasności (0-100).
- W dwóch ostatnich rundach (`PAIR_FROM`) przez te same 2 s widać dwa kolory obok siebie, a dopiero po ich zniknięciu wiadomo, który odtworzyć: jego miejsce zajmuje podgląd, drugie zostaje puste.
  Drugi kolor (`decoys`) jest odległy od celu o 30-70 punktów (`DECOY_RANGE`), a strona celu jest losowa.
- Kolory losowane bez prawie szarych i prawie czarnych: nasycenie 25-100, jasność 30-100.
- Jeden ruch z 5 kolorami (wszystkie składowe int). Wynik liczy serwer: suma odległości, czyli podwojonych ΔE (CIEDE2000), każda ucięta do 100,
  zapisana w dziesiątych częściach (int). Mniej lepiej. CIEDE2000 jest bliższe temu, co widzi oko: dawne CIE76 za tę samą widoczną różnicę odejmowało od 9 do 25 punktów.
  Podwojenie trzyma typowy wynik z pamięci tam, gdzie był (około 85%), a losowy strzał daje około 30%.
- Po limicie czasu oddane kolory liczą się normalnie, a każdy brakujący kosztuje 100. Dotychczasowe `guesses` niesie ruch `progress` po każdym „Zatwierdź kolor”;
  nie odnawia limitu 180 s (`turn` ma stały klucz). Na ekranie końcowym brakująca odpowiedź to puste pole z podpisem „brak”.
- Rekordy sprzed zmiany (pięć pojedynczych kolorów, CIE76) skasowano, bo nie są porównywalne.
- Ekran: pasek `Stats` z licznikiem „Kolor 1/5” i średnią dotychczasowych, wzór i podgląd mają ten sam rozmiar (duże pole wydaje się jaśniejsze i bardziej nasycone), suwaki startują losowo,
  przycisk „Zatwierdź kolor” w kolorze gracza; wszystko mieści się na 360×640. Po zatwierdzeniu, także ostatniego koloru, wzór i odpowiedź stoją obok siebie, a suwaki zostają na miejscu:
  na każdym jest znak wzoru, pasek pomyłki od gałki gracza (0,4 s; na barwie krótszą drogą, także przez brzeg) i podpowiedź z `hints`
  („za ciemny”, „za mało nasycony”, „za bardzo w stronę żółci”; progi: jasność 8, nasycenie 10, barwa 10°) albo „blisko”.
  Zgodność w % (100 − odległość) dobiega przez 0,5 s; od 96% „Nie do odróżnienia!” z błyskiem i wibracją 25, od 90% „Bardzo blisko”,
  a gdy odpowiedź jest bliżej drugiego koloru niż celu, „Bliżej drugiego koloru”. Po ostatnim kolorze wynik idzie na serwer po 2,5 s albo po „Zobacz wynik”.
- Tabela wyników pokazuje średnią zgodność w %; kolejność ta sama co po sumie odległości. Pod tabelą notka „więcej znaczy lepiej”,
  nad parami legenda „wzór | odpowiedź”; wszystkie procenty z jednym miejscem po przecinku.

### Policz kropki (`kropki`)
- 10 rund, w każdej 8-40 kropek (bez nakładania, odstęp środków ≥ 0,08) widocznych 1,5 s, potem gracz wpisuje liczbę.
  Razem w partii jest zawsze 240 kropek (`TOTAL`, losowanie do skutku przez `withSum`): błąd rośnie z liczbą kropek, więc każda partia jest równie trudna.
  Rundy idą od najmniejszej liczby kropek do największej (od 2026-12-23; wcześniej losowo). Zestaw liczb, suma i punktacja są te same,
  więc stare rekordy zostają. Gracz może się domyślić, że kolejna runda nie ma mniej kropek; to świadoma decyzja.
- Jeden ruch z 10 odpowiedziami (int 0-99). Wynik liczy serwer: suma |odpowiedź − liczba kropek|, mniej lepiej.
- Po limicie czasu oddane odpowiedzi liczą się normalnie, a każda brakująca dostaje błąd `max(n, 99-n)`, gdzie `n` to liczba kropek.
  Listę krótszą niż 10 (poza pustą) przyjmuje tylko ruch zegara (`source: "timeout"`), nie klient.
  Żadna dozwolona odpowiedź 0-99 nie daje większego błędu; przy tym samym błędzie obowiązuje remis.
  Stare rekordy i detail z timeoutem liczonym jak zera pozostają bez przeliczania. Historia obejmuje obie metody.
- Bez tolerancji: każda kropka różnicy to 1 punkt karny, w obie strony tak samo.
- Ruch `progress` (dotychczasowe `answers`, od 1 do 10) po każdej odpowiedzi, także ostatniej: rywale widzą z niego pasek „3/10” w pigułce gracza,
  a po limicie powstaje z niego wynik. Nie odnawia limitu (`turn` ma stały klucz), może spaść po odświeżeniu strony.
- Ekran: kwadratowy kafel stoi w tym samym miejscu we wszystkich fazach (kropki, pole odpowiedzi, porównanie).
  Pod nim stoi na stałe klawiatura gry (cyfry, „Usuń”, „Zatwierdź”), więc klawiatura telefonu się nie otwiera; działa też fizyczna (cyfry, Backspace, Enter).
  Po każdej odpowiedzi kropki wracają na ekran i przez 0,6 s zapalają się od lewej kolorem gracza, a „Było” dobiega do prawdziwej liczby.
  Potem stoi różnica ze znakiem i słowo oceny
  („Idealnie!”, „O włos!” do 2 kropek, w Kącie do 3°). „Dalej” działa od razu. Przy ograniczonym ruchu wszystko stoi od razu.
  Koniec solo: duży wynik, wykres pomyłek runda po rundzie i jedno zdanie o nawyku („Zwykle o 2 za mało”), w pokoju tabela rund i to samo zdanie. Po limicie ekran mówi, ilu odpowiedzi zabrakło, a w tabeli stoi tam „brak”;
  wynik idzie na serwer dopiero po „Wyniki” na ostatnim porównaniu. Ekran (`Szacowanie.tsx`) dzieli z Kątem.

### Kąt (`kat`)
Przebieg i ekran jak w Policz kropki (`Szacowanie.tsx`); inny jest rysunek, zakres odpowiedzi i wynik po limicie czasu.
- 10 rund, w każdej kąt widoczny 1,5 s (`SHOW_MS`), potem gracz wpisuje jego miarę w stopniach.
- Serwer losuje rundy, te same dla wszystkich. Runda `{ angle, rotation }`, obie liczby całkowite w stopniach: `angle` 5-175 (`MIN`, `MAX`),
  `rotation` 0-359 to kierunek pierwszego ramienia, drugie leży pod `rotation + angle`. Bez kątów wklęsłych, więc nie trzeba oznaczać mierzonej strony.
- Od 2026-12-23 każda partia ma po jednym kącie z dziesięciu równych przedziałów zakresu 5-175, w losowej kolejności (wcześniej każdy kąt niezależnie).
  Punktacja bez zmian, stare rekordy zostają; te ze szczęśliwych zestawów może być trudniej pobić. Pod koniec można zgadywać, jakich kątów jeszcze nie było; to świadoma decyzja.
- Jeden ruch z 10 odpowiedziami (int 0-180, `MAX_ANSWER`). Wynik liczy serwer: suma |odpowiedź − kąt|, mniej lepiej, bez tolerancji.
- Po limicie czasu oddane odpowiedzi liczą się normalnie, a każda brakująca dostaje najgorszy możliwy błąd, czyli `max(kąt, 180 − kąt)`
  (nie zera jak w kropkach: zero przy kącie 10° byłoby prawie trafieniem).
- Ruch `progress` (dotychczasowe `answers`, od 1 do 10) po każdej odpowiedzi, także ostatniej: rywale widzą z niego pasek „3/10” w pigułce gracza,
  a po limicie powstaje z niego wynik. Nie odnawia limitu (`turn` ma stały klucz), może spaść po odświeżeniu strony.
- Ekran: wierzchołek na środku kwadratowego kafla, oba ramiona tej samej długości (40% boku). Po odpowiedzi
  ramię w kolorze gracza startuje z jego odpowiedzi i przez 0,6 s obraca się do prawdziwego miejsca, razem z liczbą „Było”; zostaje przerywane ramię odpowiedzi
  i zamalowany wycinek pomyłki. Wokół stoi podziałka co 15° z podpisami 45, 90 i 135, liczona od pierwszego ramienia; w trakcie zadania jej nie ma.
  Potem różnica ze znakiem i ocena. „Dalej” działa od razu, a przy ograniczonym ruchu wszystko stoi od razu.
- Zdanie na końcu (`katShow.ts`) osobno ocenia kąty ostre i rozwarte („Ostre kąty zawyżone, rozwarte zaniżone”), a gdy nie ma takiej różnicy, jest wspólne z Policz kropki.

### Który rok? (`rok`)
- 10 rund, w każdej jedno wydarzenie historyczne, wynalazek albo premiera; gracz ustawia rok suwakiem w zakresie 1900-2025.
- Pula `EVENTS` w `rok.ts`: ok. 160 wydarzeń z jednoznacznym rokiem w czterech działach (historia świata, historia Polski,
  wynalazki i technologia, popkultura i sport); tekst nie zawiera czterocyfrowej liczby, premiera to rok pierwszej premiery.
  Serwer losuje z niej 10 różnych wydarzeń, te same dla wszystkich: 3 sprzed 1950, 2 z lat 1950-1979, 2 z lat 1980-1999 i 3 od 2000 (`EPOCHS`),
  w losowej kolejności. To proporcje całej puli, więc partie są podobnie trudne; rekordy sprzed tej zmiany (losowanie z całej puli) zostają w tym samym rankingu.
- Jeden ruch z 10 odpowiedziami (int 1900-2025). Wynik liczy serwer: suma |odpowiedź − rok|, mniej lepiej.
- Po limicie czasu partii oddane odpowiedzi liczą się normalnie, a każda brakująca dostaje najgorszy możliwy błąd, czyli `max(rok − 1900, 2025 − rok)`.
  Listę krótszą niż 10 (poza pustą) przyjmuje tylko ruch zegara (`source: "timeout"`), nie klient; tak samo w Odcieniu, Środku, Torcie i Nożyczkach.
- Limit rundy 20 s jest na kliencie: po czasie zatwierdza się rok ustawiony na suwaku. Suwak startuje na środku (1962).
  Limit partii na serwerze: 270 s. Model pełnej partii: 10 × (20 s + 2,5 s odsłony) + 3 s na dostarczenie wyniku
  = 228 s; zapas 42 s (około 18,4%), co przekracza minimum 10 s. To zatwierdzony wyjątek od progu 20%
  z ZASADY §3, który wymagałby 273,6 s. Rundy i odsłony kończą się automatycznie, bez dodatkowych kliknięć;
  3 s sieci to założenie modelu, nie pomiar ani gwarancja czasu rzeczywistego.
- Limit zwiększono z 240 do 270 s; liczba rund, zakres lat i punktacja pozostają bez zmian. Dawne rekordy,
  wygrane i zapisane partie pozostają bez przeliczania i kasowania. Nowe wyniki trafiają do tego samego rankingu,
  który obejmuje partie o różnych limitach czasu; nie gwarantuje to pełnej porównywalności historii.
- Ruch `progress` (dotychczasowe `answers`, od 1 do 10) po każdej odpowiedzi, także ostatniej: rywale widzą z niego pasek „3/10” w pigułce gracza,
  a po limicie powstaje z niego wynik. Nie odnawia limitu (`turn` ma stały klucz), może spaść po odświeżeniu strony.
- Ekran: kafel z tekstem wydarzenia, dużym rokiem między przyciskami −1 / +1 i suwakiem na całą szerokość z kreskami co 5 lat i podpisami co 25,
  nad nim pasek czasu rundy w kolorze gracza (ostatnie 10 s ostrzegawczy, jak pasek limitu).
  Po zatwierdzeniu, najwyżej przez 2,5 s, na torze stoi własny rok (kolor gracza), a pierścień i duży rok jadą od niego do prawdziwego (do 0,7 s, dłużej przy większej pomyłce).
  Potem pojawia się ocena („25 lat za późno”, do 3 lat „Blisko!”, bez pomyłki „Idealnie!”) i nowa suma, a dotknięcie kafla skraca odsłonę; bez dotknięcia następna runda wskakuje sama.
  Przez pierwsze 0,4 s rundy „Zatwierdź” nie działa, żeby podwójne stuknięcie nie oddało roku ze środka suwaka. Po dziesiątej rundzie wynik idzie na serwer.
- Ekran końcowy: lista 10 wydarzeń z prawdziwym rokiem i pomyłką ze znakiem, z zaznaczonym własnym najlepszym strzałem i najdalszym; w pokoju pod każdym wydarzeniem
  pomyłki wszystkich graczy, najbliższa w jego kolorze (w trakcie tylko własne, po końcu wszystkich).

### Środek (`srodek`)
- 10 rund, w każdej linia na kwadratowym polu; gracz dotyka jej połowy. Rodzaje (`KINDS`) idą zawsze w tej samej kolejności,
  żeby każda partia była tak samo trudna: 4 proste, 3 łuki, 3 łamane. Losuje się ich wygląd i miejsce; cała linia leży co najmniej 0,05 od krawędzi.
- Prosta: kąt dowolny, długość 0,5-0,9 boku pola. Łuk: skręca łącznie o 2-3,2 radiana, coraz mocniej ku jednemu końcowi, więc nie ma osi symetrii, która zdradzałaby połowę.
  Łamana: trzy różne ramiona (18-25%, 30-35% i reszta, w losowej kolejności) i dwa zagięcia po 46-109° w przeciwne strony, więc nigdy się nie przecina.
  Dłuższy bok ramki łuku i łamanej ma 0,65-0,85 boku pola. Linie są długie, bo niedokładność palca jest stała (kilka px), a pomyłka oka rośnie z długością.
- Jeden ruch z 10 punktami dotknięcia (`x`, `y` w ułamkach pola). Wynik liczy serwer, więc nie zależy od rozmiaru telefonu.
- Liczy się punkt linii najbliższy dotknięciu, a błąd rundy to jego odległość od połowy mierzona po linii, w procentach jej długości (koniec = 50%, więcej się nie da).
  Każda runda waży więc tyle samo, niezależnie od długości. Odchylenie w bok nic nie kosztuje: liczy się tylko to, czy gracz dobrze ocenił połowę.
- Strefa akceptacji: dotknięcie dalej niż 60 umownych px od linii (pole ma bok 300 px; strefa jest w px, bo dotyczy palca) nie jest odpowiedzią.
  Strefa jest szeroka, żeby dało się celować obok linii i nie zasłaniać jej palcem (lupa nad kaflem tego nie załatwiała).
  Ekran je ignoruje bez kary, serwer odrzuca cały ruch z takim punktem. Dzięki temu przypadkowe stuknięcie w puste pole nie psuje rundy.
- Wynik = suma 9 najmniejszych błędów (`COUNTED`), zapisana w dziesiątych częściach procenta (int), mniej lepiej. Najgorsza runda odpada, więc jedna wpadka nie przekreśla partii.
- Po limicie czasu oddane rundy liczą się normalnie, a każda brakująca kosztuje 100% (`MAX_ERROR`, dwa razy więcej niż najgorsza uczciwa runda). Najgorsza runda dalej odpada,
  więc pierwsza brakująca nic nie kosztuje. Pusta lista = 9 × 100%. Dotychczasowe `taps` niesie ruch `progress` po każdej rundzie; nie odnawia limitu 60 s (`turn` ma stały klucz).
- Rekordy sprzed zmiany (10 prostych, suma wszystkich rund) skasowano, bo nie są porównywalne.
- Ekran: kwadratowy kafel z linią (poprzeczne kreski na końcach). Liczy się miejsce podniesienia palca: punkt można przytrzymać
  i przesunąć. W trakcie celowania pierścień pokazuje najbliższy punkt linii
  (tylko w strefie akceptacji). Puszczenie poza strefą: potrząśnięcie linii i „Dotknij bliżej linii”, bez wibracji (to nie pomyłka), runda trwa dalej.
  Po puszczeniu przez 1 s widać własny punkt (kolor gracza), prawdziwą połowę (pierścień), błąd między nimi, a obok każdej z dwóch części linii jej udział
  („47,5%” i „52,5%”). Pod kaflem stoi błąd w %.
  Kolor według celności: do 2% zielony z „Idealnie!” (do 0,5% „W punkt!”), błyskiem od połowy do końców, wibracją 25 i serią od dwóch trafień z rzędu, do 8% zwykły, dalej ostrzegawczy;
  taka pomyłka, gdy jest najgorsza w partii, ma dopisek „na razie odpada”.
  Potem sama wskakuje następna runda (dotknięcie kafla po 0,3 s kończy odsłonę wcześniej); po dziesiątej wynik idzie na serwer.
- Ekran końcowy: jedna tabela, rundy 1-10 w kolumnach, gracze w wierszach (kolejność rankingu). Liczby w kolorach celności, runda, która odpadła, przekreślona,
  najlepszy w rundzie (bez remisu) ma tło w kolorze gracza. Pod tabelą wszystkie własne strzały na jednej linii i jedno zdanie (`habit` w `srodekShow.ts`):
  stałe odchylenie w jedną stronę albo rodzaj linii, na którym gracz traci najwięcej.

### Stój! (`stoj`)
- 30 s. Jedno duże pole zapala się na zielono (dotknij) albo czerwono (nie wolno), potem na chwilę gaśnie i przychodzi następny bodziec.
- Tempo rośnie: odstęp między bodźcami maleje liniowo z czasem partii od 1000 ms do 500 ms. Bodziec widać przez 0,6 odstępu,
  ale dotknięcie liczy się aż do pojawienia się następnego. Harmonogram (`SCHEDULE`) wynika ze stałych, jest ten sam w każdej partii.
- Losowe jest tylko to, które bodźce są czerwone: dokładnie co trzeci (`round(N / 3)`), w kolejności potasowanej na serwerze.
- Jedno dotknięcie na bodziec. Zielony = trafienie, czerwony = błąd. Dotknięcie szybciej niż 200 ms od pojawienia się (`MIN_REACTION_MS`)
  to spóźniony palec z poprzedniego bodźca albo zgadywanie: ekran je ignoruje, a bodziec dalej czeka. Przepuszczony zielony nic nie kosztuje (brak punktu).
- Czas reakcji liczy ekran od pierwszej klatki z bodźcem do znacznika dotyku, jak w Refleksie.
- Jeden ruch z `taps`: czas reakcji na każdy bodziec w ms (int) albo `null`, gdy nie było dotknięcia. Wynik liczy serwer:
  `times` (reakcje na zielone) i `errors` (dotknięte czerwone).
- Trafienie do 400 ms (`FAST_MS`) to 2 punkty, wolniejsze 1, błąd zabiera 4, nie mniej niż 0, więcej lepiej (najwięcej 54). Przy remisie niższa średnia reakcji; dwa wyniki bez trafień to remis,
  a zero punktów z trafieniami jest wyżej niż zero bez trafień.
- Kara jest punktowa, nie blokadą 1 s jak w innych grach na czas: blokada zjadałaby kolejne bodźce, a −4 przy 1/3 czerwonych
  i tak zeruje nawet szybkie klepanie na oślep (2 × 27 − 4 × 14 < 0).
- Stan trzyma też `taps` każdego gracza, `stateVersion` 1. Dawne partie (trafienie 1 punkt, błąd −2, dotknięcia od 100 ms) nie mają `taps`;
  ich rekordy skasowano 2026-12-23.
- Walidacja: najwyżej tyle czasów, ile bodźców, każdy od 200 ms do odstępu swojego bodźca. Pusta lista = limit czasu = 0 pkt.
- Ekran: zielony z napisem „Dotknij”, czerwony z dłonią i „Stój!” (kolor nie jest jedynym sygnałem), bez przejścia. Trafienie gasi pole, pokazuje „+2” albo „+1”
  z czasem i puszcza falę spod palca, większą przy szybszej reakcji (znika najpóźniej z następnym bodźcem). Błąd to „−4”, czerwony błysk z potrząśnięciem i wibracja 60.
  Czerwone zostawione w spokoju: „Dobrze!” po zgaśnięciu. Przegapione zielone: „Poprzednie: za późno” u góry następnego bodźca, bo do niego dotknięcie jeszcze się liczyło.
- Ekran końcowy: tabela z punktami, średnim czasem i błędami (wspólna z `Quiz.tsx`), a pod nią przebieg partii: słupek na każdy bodziec i jedno zdanie o tym, co zabrało najwięcej punktów.

### Śledzenie (`sledzenie`)
- Do 20 rund. W każdej 8 identycznych kulek na kwadratowym polu, 3 z nich (cele) są podświetlone przez 1,5 s, potem wszystkie
  ruszają się i stają (`moveMs`: 3 s w pierwszej rundzie, o 0,5 s dłużej w każdej następnej, 5 s od piątej); gracz wskazuje 3 kulki.
- Limit serwera: 360 s. Model pełnej partii: 20 × (0,7 s oczekiwania + 1,5 s podświetlenia
  + 3 × 2 s wskazywania + 1 s odsłony) + 95 s ruchu + 3 s na dostarczenie wyniku = 282 s. Zapas wynosi 78 s (około 27,7%),
  co spełnia co najmniej 20% i 10 s. Czas wskazywania i budżet sieci są założeniami, nie pomiarem człowieka;
  instrukcja poprzedza start limitu, a trzecie wskazanie zatwierdza bez dodatkowego kliknięcia.
- Limit zwiększono z 300 do 360 s; liczba rund i punktacja pozostają takie same. Stare rekordy, `tie` i zapisane partie
  pozostają bez przeliczania i kasowania. Nowe wyniki trafiają do tego samego rankingu, który obejmuje partie
  o różnych limitach czasu; nie gwarantuje to pełnej porównywalności historii.
- Pierwsza pomyłka kończy partię (jak w Sekwencji): runda jest zaliczona tylko z kompletem 3 celów.
- Tempo rośnie: prędkość kulek to 0,3 boku pola na sekundę w pierwszej rundzie i o 0,06 więcej w każdej następnej (w dwudziestej ok. 1,45).
  Wszystkie kulki w rundzie mają tę samą prędkość.
- Ruch: każda kulka leci po prostej i odbija się od krawędzi pola, kulki przenikają przez siebie (mijanie się jest tym trudnym momentem).
  Pozycja to wzór od czasu (`position(ball, round, t)`, fala trójkątna na każdej osi), bez symulacji krokowej: ta sama funkcja
  na serwerze i w ekranie, więc u wszystkich ruch jest identyczny.
- Serwer losuje dla każdej rundy 8 kulek: start (`x`, `y`) i kierunek (`angle`). Celami są kulki o indeksach 0-2 (pozycje są losowe,
  więc osobne losowanie indeksów nic by nie dało). Na starcie i po zatrzymaniu kulki się nie nakładają
  (promień 0,06 boku, odstęp środków co najmniej 0,14 na starcie i 0,15 po zatrzymaniu, czyli 49 px na polu 328 px), w trakcie ruchu mogą.
- Równe rundy: trudna mijanka (`passes`) to zbliżenie celu i innej kulki na mniej niż promień. Serwer losuje układ, aż runda ma ich `passesAim(round)` = round(2 + 0,9 × runda od 0) ±1,
  czyli 2 w pierwszej i 19 w dwudziestej. To średnia zwykłego losowania, więc wyzwanie zostaje takie samo, a znika szczęście (dawniej w pierwszej rundzie zwykle 1-6).
- Stare rekordy zostają bez przeliczania: tempo kulek i punktacja są te same, a od piątej rundy także czas ruchu. Krótszy ruch w rundach 1-4 i czytelniejsze mijanki trochę ułatwiają początek.
- Jeden ruch z `picks`: wskazania z kolejnych rozegranych rund, w każdej dokładnie 3 różne indeksy kulek (int 0-7), kolejność bez znaczenia.
  Wynik liczy serwer: `rounds` = liczba rund od początku z kompletem celów, `hits` = trafione cele (0-2) w pierwszej rundzie z błędem.
  Wszystko po pierwszym błędzie jest ignorowane.
- Ranking: więcej rund wyżej, przy równych więcej `hits` („prawie się udało” wygrywa z pudłem); równe oba to remis.
- Walidacja: najwyżej 20 rund, każda to 3 różne liczby całkowite 0-7. Pusta lista = 0 rund i 0 trafionych.
- Ruch `progress` z dotychczasowymi `picks` po każdym zatwierdzeniu, także złym. Po limicie zostają zaliczone rundy, a bez wskazań w następnej 0 trafionych.
  Limit przez `turn()` ze stałym kluczem: postęp nie odnawia 360 s.
- Ekran: kwadratowy kafel na całą szerokość; cele podświetlone kolorem gracza, w ruchu wszystkie jednakowe, z obrysem i połyskiem, żeby przy mijaniu było widać dwie kulki.
  Która jest na wierzchu, zależy od pozycji startowej, nie od tego, czy jest celem. Po zatrzymaniu gracz dotyka kulek: wybiera się najbliższa dotknięciu (do 0,12 boku), ponowne dotknięcie odznacza,
  trzeci wybór zatwierdza. Dla klawiatury i czytnika kulki to przyciski „Kulka 1” do „Kulka 8” według końcowej pozycji (od góry, przy równym y od lewej).
  Potem przez 1 s widać prawdziwe cele: trafione dostają kolejno ptaszki, a przed następną rundą widać „Runda 5, Szybciej!”. Pomyłka to wibracja 60 i powtórka zgubienia:
  2 s ruchu wokół chwili, gdy przeoczony cel był najbliżej wskazanej zamiast niego kulki (`lost` w `sledzenieShow.ts`), w tempie 0,75, ze śladami obu. Dotknięcie ją kończy; wynik idzie na serwer po niej.
  Ruch kulek jest treścią gry, więc działa także przy `prefers-reduced-motion`.

### Trzy kubki (`kubki`)
- Do 20 rund (`ROUNDS`). W każdej trzy identyczne kubki w rzędzie (miejsca 0-2 od lewej), pod jednym jest kulka: kubek z kulką
  jest uniesiony przez 1 s w pierwszej rundzie i 0,6 s w dalszych (`showMs`), opada, potem kubki zamieniają się miejscami, a na końcu gracz dotyka kubka.
- Pierwsza pomyłka kończy partię (jak w Śledzeniu i Sekwencji).
- Tempo rośnie (runda `r` od 0): liczba zamian `swapCount(r)` = 4 + r (od 4 do 23), czas jednej zamiany
  `swapMs(r)` = max(150, 500 − 25·r) ms (150 ms od piętnastej rundy). Tasowanie trwa najwyżej 3,6 s.
- Serwer losuje dla każdej rundy miejsce kulki `ball` (0-2) i listę zamian `swaps`: pary miejsc `[a, b]`, a ≠ b, albo karuzela `[a, b, c]`.
  Kubek z każdego miejsca listy idzie na następne, z ostatniego na pierwsze (`moveCup`).
- **Karuzela** przesuwa wszystkie trzy kubki naraz, w losową stronę i w czasie jednej zamiany. W rundzie jest ich `carousels(r)` = min(3, ⌊(r + 1) / 5⌋):
  od rundy 5 jedna, od 10 dwie, od 15 trzy; zastępują zwykłe zamiany, nigdy pierwszą i nigdy jedna po drugiej.
  Do 2026-12-23 były same pary, a kulkę zawsze było widać 1 s; rekordy z tamtej wersji skasowano.
  Ta sama para nie pada dwa razy z rzędu, także odwrócona (druga zamiana cofałaby pierwszą).
  Gdzie kulka jest po tasowaniu, liczy `ballAt(round)`: ta sama funkcja na serwerze i w ekranie.
- Jeden ruch z `picks`: wskazane miejsce (int 0-2) w kolejnych rozegranych rundach.
  Wynik liczy serwer: liczba rund od początku, w których `picks[i] === ballAt(rounds[i])`. Wszystko po pierwszym błędzie jest ignorowane.
- Ranking: więcej rund wyżej, bez drugiego kryterium (przy trzech kubkach nie ma „prawie”); równe to remis bez zwycięzcy.
- Walidacja: najwyżej 20 wskazań, każde to liczba całkowita 0-2. Pusta lista = 0 rund.
- Ruch `progress` z dotychczasowymi `picks` po każdym wskazaniu, także złym. Po limicie zostają zaliczone rundy.
  Limit przez `turn()` ze stałym kluczem: postęp nie odnawia 180 s.
- Ekran: trzy identyczne kubki z krawędzią i cieniem na kaflu, kulka w kolorze gracza, pod kaflem pasek 20 rund. W zamianie jeden kubek idzie łukiem z tyłu (górą, mniejszy),
  drugi z przodu (dołem, większy); w karuzeli z tyłu idzie ten, który przechodzi przez całą szerokość.
  Dotknięcie kafla wybiera najbliższy kubek. Trafienie: kubek się unosi, kulka wyskakuje i po 0,6 s rusza następna runda.
  Pomyłka: wibracja 60, najpierw unosi się wskazany, pusty kubek, zaraz po nim właściwy; po 1 s idzie wynik.
  Ruch kubków jest treścią gry, więc działa także przy `prefers-reduced-motion`.
- Ekran końcowy: tabela wyników z liczbą rund („7 rund”). Po pomyłce gracz ma pod nią „Pokaż, gdzie była”: ostatnie tasowanie z widoczną kulką,
  nie szybciej niż 0,35 s na zamianę (tylko lokalnie, znika po odświeżeniu).

### Wieża (`wieza`)
- Do 60 pięter. Pole ma szerokość 1. Na dole leży podstawa o szerokości 0,4 na środku pola; każdy następny klocek ma szerokość
  poprzedniego i jeździ w poziomie od krawędzi do krawędzi pola, a gracz zatrzymuje go dotknięciem.
- Odchyłka od poprzedniego klocka najwyżej 0,02 (`SNAP`) to trafienie idealne: klocek wyrównuje się i zachowuje szerokość.
  Większa odchyłka: zostaje tylko część wspólna z poprzednim klockiem, reszta jest ucinana.
- Seria: trzecie idealne trafienie z rzędu (`GROW_FROM`) i każde następne w tej serii poszerza położony klocek o 0,03 (`GROW`),
  po równo w obie strony, najwyżej do szerokości podstawy i bez wychodzenia poza pole. Ucięcie zeruje serię.
- Część wspólna węższa niż 0,02 (`MIN_WIDTH`) to pudło i koniec partii. Pierwszy klocek zawsze trafia (przy podstawie 0,4 nie da się
  odjechać dalej niż o 0,3), pudło jest możliwe dopiero na zwężonej wieży.
- Tempo rośnie: prędkość klocka to 0,5 pola na sekundę na pierwszym piętrze i o 0,03 więcej na każdym następnym.
- Serwer losuje dla każdego piętra stronę, z której startuje klocek (`sides`, true = z lewej). Pozycja to wzór od czasu
  (`left(fromLeft, level, width, t)`, fala trójkątna lewej krawędzi w `[0, 1 − width]`), bez symulacji krokowej: ta sama funkcja
  na serwerze i w ekranie.
- Niedotknięty klocek spada sam po 5 s (`MAX_STOP_MS`) tam, gdzie akurat jest.
- Jeden ruch ze `stops`: czasy zatrzymania kolejnych klocków w ms od ich startu (int 0-5000). Wynik liczy serwer (`build`):
  `height` = liczba położonych klocków, `width` = szerokość ostatniego położonego (przy 0 klocków szerokość podstawy).
  Czasy po pudle są ignorowane. Stan trzyma też czasy każdego gracza (`stops`), z których ekran końcowy i rekordowa partia rysują wieżę.
- Rekordy sprzed serii (limit 30 pięter, bez poszerzania) zostają bez przeliczania, choć dziś łatwiej o wyższą wieżę; ich rekordowa partia nie ma rysunku.
- Ranking: wyższa wieża wyżej, przy równych szerszy ostatni klocek; równe oba to remis.
- Walidacja: najwyżej 60 czasów, każdy całkowity 0-5000. Pusta lista = 0 pięter.
- Ruch `progress` (dotychczasowe `stops`, od 1 do 59) po każdym położonym klocku poza sześćdziesiątym. Wysokość liczy serwer i pokazuje rywalom
  (pierścień na kropkach graczy, po ich dotknięciu pasek i `10/60`), a po limicie z tych czasów powstaje wynik: postawione piętra i szerokość ostatniego klocka. Po oddaniu wyniku pierścień jest pełny, a pigułka pokazuje wysokość z wyniku.
  Limit przez `turn()` ze stałym kluczem: ruch `progress` nie odnawia 180 s, nawet gdy gra już tylko jedna osoba.
  Zapas (model, nie pomiar): przy jednym pełnym przejeździe klocka tam i z powrotem na każde piętro wszystkie 60 trwa około 71 s, a z końcem partii 72 s.
- Ekran: kwadratowy kafel, widać 8 górnych pięter, klocki w kolorze gracza. Dotknięcie kafla zatrzymuje klocek, który krótko osiada (wibracja 8).
  Ocena stoi obok położonego piętra, nigdy na torze następnego klocka: „Idealnie!”, w serii „Idealnie ×3” (i „+3%”, gdy klocek rośnie) albo strata „−8%” w procentach pola.
  Błysk idealnego trafienia obejmuje tyle pięter, ile ma seria (najwyżej 8). Ucięty kawałek odpada na zewnątrz w stronę błędu.
  Co 10 pięter jest linia z numerem, a niebo za wieżą zmienia się (zachód, zmierzch, noc, gwiazdy). Statystyki: wysokość, szerokość i seria.
  Pudło to wibracja 60: klocek przez 0,35 s stoi obok wieży, luka jest zaznaczona, a napis mówi „Za wcześnie” albo „Za późno” i ile brakło (w procentach pola
  do najwęższego klocka, który by się utrzymał); po 1 s wynik.
- Ekran końcowy: pod wynikami całe wieże wszystkich graczy obok siebie w jednej skali, klocek z pudła jako obrys; w solo też piętro, na którym ucięto najwięcej.
  Ruch klocka jest treścią gry, więc działa także przy `prefers-reduced-motion`.

### Owocowy słoik (`sloik`)
- To nie jest mini-gra (`long`): trwa do 5 minut, więc nie wchodzi do Turnieju, Szybkiej serii, wyzwania dnia ani losowania. Rekordy, instrukcja, wspólny start i limit działają jak w mini-grach.
- Gracz upuszcza owoce do słoika. Dwa jednakowe owoce, które się zetkną, łączą się w jeden większy, a połączenia mogą iść łańcuchem.
- Kolejność owoców losuje serwer (`queue`), ta sama dla wszystkich: zawsze 120 sztuk, po 24 z pięciu najmniejszych rodzajów, tylko potasowane.
  Równy zestaw daje równą szansę na rekord. Gracz widzi owoc bieżący i następny.
- 10 rodzajów, od najmniejszego (promień): wiśnia 4, truskawka 5,5, winogrono 7, pomarańcza 8,5, jabłko 10,5, gruszka 12,5, brzoskwinia 15,5,
  ananas 19,5, melon 24, arbuz 28. Arbuz to 512 wiśni, a cały zestaw 744, więc da się go ułożyć, ale rzadko. W fizyce każdy jest kołem. Słoik ma szerokość 100 i wysokość 125, ściany sięgają w górę bez końca.
- **Punkty**: połączenie dwóch owoców rodzaju `k` (od 1) daje `k(k+1)/2`: dwie wiśnie 1 pkt, dwie truskawki 3, dwa winogrona 6, dwa arbuzy 55.
  Dwa arbuzy znikają. Łańcuch nie mnoży punktów. Przykład: dwie wiśnie dają truskawkę (1 pkt), ta dotyka drugiej truskawki i powstaje winogrono (3 pkt), razem 4 pkt.
- **Łączenie**: w odległości do 0,15 od styku. Nowy owoc powstaje w połowie drogi ze średnią prędkością, z największym promieniem, który się tam mieści (co najmniej 2),
  i rośnie 60 na sekundę; gdy jest ściśnięty o ponad 5% mniejszego promienia, czeka. Dopóki rośnie, nie łączy się. Jeden owoc łączy się najwyżej raz na tick:
  przy trzech stykających się jednakowych pierwszeństwo ma para ze starszym owocem, trzeci zostaje.
- **Łańcuch**: połączenie owocu, który sam powstał z połączenia najwyżej 60 ticków wcześniej, ma numer o 1 większy. Służy tylko do pokazania.
- **Zrzut**: środek owocu startuje na wysokości 139, a gdy coś tam jest, tuż nad tym. Owoc spada o 0,2 obok celu,
  na przemian w lewo (pierwszy) i w prawo, bez wychodzenia za ścianę: inaczej owoce puszczane w tym samym miejscu stałyby w idealnie wyważonej wieży. Między zrzutami co najmniej 30 ticków (0,5 s).
- **Koniec próby**, co nastąpi pierwsze: przepełnienie (owoc starszy niż 60 ticków wystaje ponad brzeg przez 90 kolejnych ticków, czyli 1,5 s),
  uspokojenie słoika po ostatnim owocu albo 18 000 ticków (300 s). Punkty zdobyte do tej chwili zostają. Zrzuty po końcu są ignorowane.
- **Fizyka** (`step`): stały krok 1/60 s, 4 podkroki, tylko `+ - * /`, `Math.sqrt`, `min` i `max`, więc telefon i serwer liczą to samo.
  Grawitacja 600, masa proporcjonalna do promienia, tarcie 0,35, opór toczenia 0,3, tłumienie stykających się 1/s, odbicie 0,1 powyżej 40 na sekundę,
  prędkość najwyżej 600, ale w górę 40, a na boki 80: bez tego rosnący owoc wystrzeliwał sąsiadów ze słoika. Wypychanie 0,2 głębokości na podkrok i najwyżej 80 na sekundę, luz 0,03, margines szukania styków 1.
  Słoik zasypia (staje), gdy przez 20 ticków każdy owoc jest wolniejszy niż 1,5 na sekundę i żaden nie rośnie; budzi go następny zrzut.
  Liczniki przepełnienia biegną także we śnie.
- Jeden ruch z `drops`: lista `[x, tick]`, `x` w dziesiątych części jednostki. Serwer odtwarza całą próbę (`replay`) i sam liczy wynik.
- Walidacja: najwyżej 120 zrzutów, liczby całkowite, `x` od promienia do szerokości minus promień danego owocu, `tick` 0-17 999, kolejne co najmniej o 30 większe.
  Pusta lista = limit czasu = 0 pkt.
- Ranking: więcej punktów wyżej, przy równych większy największy owoc uzyskany z połączenia (`top`, 0 bez połączeń); równe oba to remis.
  Przykład: 420 pkt z ananasem wygrywa z 420 pkt z brzoskwinią, a dwa razy 420 pkt z ananasem to remis.
- Limit 360 s: próba trwa najwyżej T = 300 s, więc L = max(1,2·T, T + 10 s). Ekran sam oddaje wynik najpóźniej 345 s po starcie, żeby ukryta karta nie skończyła się zerem.
- Stan trzyma dla gracza `score`, `top`, `used` (zrzucone owoce) i `bodies` (słoik na koniec, zaokrąglony do rysowania), bez listy zrzutów.
- Podgląd rywali: punkty kanałem `live` (`score`).
- Ekran: przeciągnięcie celuje, puszczenie palca upuszcza owoc. Puszczenie przed upływem 0,5 s od poprzedniego czeka na swoją kolej.
  Nagłówek pokazuje czas próby (300 s), a nie limit platformy.

### Klocki (`klocki`)
- To nie jest mini-gra (`long`): trwa do 4 minut, więc nie wchodzi do Turnieju, Szybkiej serii, wyzwania dnia ani losowania. Rekordy, instrukcja, wspólny start i limit działają jak w mini-grach.
- Gracz przeciąga drewniane klocki na planszę 7×7. Pełny rząd albo pełna kolumna znika i zwalnia miejsce.
  Napięcie: zamknąć linię od razu czy poczekać i zamknąć kilka naraz za dużo więcej punktów. Klocków nie da się obracać, a po zniknięciu linii nic nie spada.
- **Zestaw**: zawsze te same 48 klocków (180 pól) w trzech etapach po 16. Etapy idą po kolei, w każdym kolejność tasuje serwer (`queue`), ta sama dla wszystkich.
  Równy zestaw daje równą szansę na rekord, a jego koniec sprawia, że rekordu nie robi sama cierpliwość.
  - Kształty (`/` dzieli rzędy, `#` to pole): dot `#`, h2 `##`, h3 `###`, h4 i h5 to 4 i 5 pól w rzędzie, v2-v5 to samo w kolumnie,
    c1 `##/#.`, c2 `##/.#`, c3 `#./##`, c4 `.#/##`, q 2×2, Q 3×3, r1 `###/###`, r2 `##/##/##`,
    l1 `#./#./##`, j1 `.#/.#/##`, l2 `###/#..`, j2 `#../###`, l3 `##/.#/.#`, j3 `##/#./#.`, l4 `..#/###`, j4 `###/..#`,
    t1 `###/.#.`, t2 `.#./###`, t3 `#./##/#.`, t4 `.#/##/.#`, s1 `.##/##.`, z2 `.#/##/#.`, k1 `###/#../#..`, k4 `..#/..#/###`.
  - Etap 1 (51 pól): dot h2 v2 h3 v3 c1 c2 c3 c4 q q h4 v4 l1 j1 t1.
  - Etap 2 (58 pól): h2 v2 h3 v3 c1 c4 q h4 v4 t2 t3 l2 j2 s1 z2 r1.
  - Etap 3 (71 pól): h3 v3 c2 c3 q t4 l3 j3 l4 j4 h5 v5 k1 k4 r2 Q.
- **Taca**: 3 widoczne miejsca, na start pierwsze trzy klocki. W miejsce zużytego od razu wchodzi następny z kolejki, więc n-te uzupełnienie jest u wszystkich takie samo.
  Gdy kolejka się skończy, miejsce zostaje puste. Przykład: taca A, B, C, następny D; po położeniu B taca to A, D, C.
- **Odrzucenie**: raz na partię, w dowolnej chwili, dowolny klocek z tacy, za 0 pkt. W jego miejsce też wchodzi następny.
- **Położenie**, po kolei: sprawdzenie (cały klocek na planszy, wszystkie pola wolne), wstawienie pól, znalezienie wszystkich pełnych rzędów i kolumn, usunięcie ich razem, punkty, uzupełnienie tacy, sprawdzenie końca.
- **Punkty**: 1 za każde położone pole i `10·n²` za `n` linii zamkniętych jednym klockiem: 10, 40, 90, 160. Bez serii i mnożników.
  Przykład: klocek z 4 pól zamyka rząd i kolumnę naraz, więc daje 4 + 40 = 44 pkt i usuwa 7 + 7 − 1 = 13 pól.
- **Gwiazdki** za 100, 200, 300, 420 i 550 pkt (`STARS`): nagroda w trakcie partii i na końcu, bez wpływu na ranking. Piąta zwykle wymaga zamykania kilku linii naraz.
- **Koniec**, co nastąpi pierwsze: zużyty cały zestaw; żaden klocek z tacy się nie mieści, a odrzucenie jest już zużyte; 240 s. Punkty zdobyte do tej chwili zostają.
  Przykład: nic się nie mieści, ale odrzucenie zostało: partia trwa, gracz odrzuca jeden klocek i jeśli następny pasuje, gra dalej, a jeśli nie, to koniec.
- Jeden ruch `{ type: "result", moves: [slot, x, y][] }`: `slot` 0-2, `x`, `y` to lewy górny róg prostokąta klocka (kolumna i rząd od 0), odrzucenie to `[slot, -1, -1]`.
  Serwer odtwarza całą listę (`replay`) i sam liczy wynik.
- Walidacja: najwyżej 48 kroków z liczb całkowitych, każdy dozwolony w swojej chwili; puste miejsce, nachodzenie, drugie odrzucenie albo krok po końcu odrzuca całą listę.
  Lista może skończyć się wcześniej (koniec czasu), bo 240 s mierzy telefon. Pusta lista = limit czasu = 0 pkt.
- Ranking: więcej punktów wyżej, przy równych mniej pól zajętych na końcu (`left`); równe oba to remis.
  Przykład: 450 pkt i 7 pól wygrywa z 450 pkt i 12 polami, a dwa razy 450 pkt i 7 pól to remis.
- Limit 300 s: 48 decyzji po 5 s (założenie) to twardy limit próby T = 240 s, a L = max(1,2·T, T + 10 s) = 288 s, zaokrąglone w górę do 300 s.
- Stan trzyma dla gracza `score`, `left`, `lines` (zamknięte linie), `best` (najwięcej linii naraz), `used` (zużyte klocki, z odrzuconym) i `board` (7 rzędów planszy na koniec jako maski bitowe), bez listy ruchów.
- Podgląd rywali: punkty kanałem `live` (`score`).
- Ekran: klocek wisi nad palcem (dolna krawędź 48 px wyżej), a cień przyskakuje do najbliższego dozwolonego położenia w promieniu 0,6 pola; bez cienia klocek wraca na tacę bez kary.
  „Odrzuć klocek” włącza wybór na tacy, drugie dotknięcie go anuluje, a gdy nic nie pasuje, wybór włącza się sam. Po końcu 1,5 s widać powód i planszę, potem wynik.
  Nagłówek pokazuje czas próby (240 s), a nie limit platformy.
- Nagroda rośnie ze skutkiem. Położenie: pola wskakują i lekka wibracja. Linia: fala błysku od klocka, odłamki, drgnięcie planszy i punkty nad planszą. Kilka naraz: „Podwójna!”, „Potrójna!”, „Poczwórna!” i mocniejsze wszystko.
  Osobne napisy mają też pusta plansza („Czysta plansza!”), trzeci i kolejny klocek z rzędu zamykający linię („Seria 3!”) i nowa gwiazdka. Napisy nie dają punktów, a efekty nie blokują następnego klocka.

### Rytm (`rytm`)
- Trzy rundy w stałej kolejności: wolno 80 BPM, szybko 120 BPM, średnio 100 BPM (`INTERVALS`, odstępy 750, 500 i 600 ms). Tempa są te same
  w każdej partii, żeby wyniki dało się porównać; `nonce` tylko odróżnia partie (rewanż montuje grę od nowa).
- Runda: 1 s ciszy, metronom gra 4 uderzenia (`BEATS`) i cichnie, a gracz stuka 6 razy (`TAPS`) dalej w tym samym tempie. Szóste stuknięcie kończy rundę;
  bez niego kończy ją okno 8 odstępów od ostatniego uderzenia (`windowOf`). Potem 1,6 s werdyktu i następne tempo. Cała partia trwa około 25 s.
- Dotknięcia w trakcie metronomu i do 0,3 s po jego ostatnim uderzeniu (`GUARD_MS`) nie są stuknięciami: można stukać razem z metronomem bez kary.
  Ekran pokazuje przy nich tylko małą falę, a serwer odrzuca wynik z takim czasem.
- Jeden ruch z `taps`: dla każdej rundy lista czasów w ms (int) od ostatniego uderzenia metronomu.
- Wynik liczy serwer (`deviation`, `total`): odstępy to różnice kolejnych czasów, pierwszy liczy się od ostatniego uderzenia metronomu.
  Błąd stuknięcia = różnica względem odstępu metronomu, ucięta do jego połowy; każde brakujące z 6 liczy się jak najgorsze, czyli pół odstępu.
  Wynik = średnia z 18 błędów, zaokrąglona do ms, od 0 do 308; mniej lepiej, równe to remis.
- Ucięcie do połowy: zgubione uderzenie kosztuje 14-21 ms wyniku, więc jedna wpadka nie przekreśla partii, a klepanie na oślep nie jest lepsze niż brak stuknięć.
- Odchyłka liczy się z odstępów, nie od idealnej siatki metronomu: przy siatce mały błąd tempa kumuluje się i po rozjechaniu
  o pół uderzenia wynik jest przypadkowy.
- Walidacja: dokładnie 3 listy, w każdej najwyżej 6 czasów całkowitych od 300 do 8 odstępów, ściśle rosnących; runda może być pusta. Pusta lista rund = limit czasu = 308 ms.
- Stan trzyma `intervals`, `results` i `taps` (listy rund każdego gracza), `stateVersion` 1. Dawne partie miały jedną próbę 10 s po 8 uderzeniach
  (`interval`, płaskie `taps` albo brak); ich rekordy skasowano 2026-12-23, bo liczyły się inaczej.
- Grający nie widzi limitu tury ani licznika sekund (tykanie co sekundę podawałoby tempo 60 BPM).
- Jedyna gra z dźwiękiem: metronom klika (WebAudio), błyska polem (pierwsze uderzenie mocniej) i wibruje 30. Bez gestu
  (start sam po 15 s instrukcji) albo przy wyciszonym telefonie zostaje wahadło, błysk i wibracja, więc gra jest grywalna bez dźwięku.
- Ekran: wahadło bije w skrajnych położeniach i gaśnie, gdy gracz przejmuje tempo („Teraz ty”); przy ograniczonym ruchu stoi. Każde policzone stuknięcie
  daje falę spod palca i zapala jedną z 6 kropek, ale nie mówi, czy było równe. Ślad rundy pokazuje to dopiero po niej: kropka nad linią to za wcześnie,
  pod linią za późno, pusty krążek to zgubione uderzenie (spóźnienie o co najmniej pół odstępu albo brak stuknięcia).
- Ekran końcowy: średnia odchyłka, ślad trzech rund i jedno zdanie o tym, co kosztowało najwięcej; w pokoju także tabela odchyłek w każdym tempie.
  Kolor odchyłki: do 25 ms zielony, ponad 75 ms ostrzegawczy.

### Inny element (`inny`)
Wynik, walidacja, ranking i ekran końcowy jak w Kolorze liter (`quiz.ts`, `Quiz.tsx`); inne jest tylko to, co widać na planszy.
- 30 s. Siatka identycznych symboli, jeden się różni; dotykasz tego jednego.
- Serwer losuje 200 plansz, te same dla wszystkich. Plansza `{ cols, rows, odd, base, other }`: wszystkie pola mają symbol `base`,
  pole `odd` ma `other`. Symbol to `{ sides, angle, hue, light, size }` (wielokąt foremny, obrót w stopniach, barwa i jasność HSL, rozmiar w % pola symbolu).
- Siatka rośnie z każdym trafieniem na przemian o kolumnę i wiersz: 2×2, 3×2, 3×3, 4×3 … 6×6 na planszy 8 i dalej bez zmian
  (`MAX_SIDE = 6`: przy 360 px kafel ma wtedy 48 px), poza oddechem.
- **Oddech** (`isBreath`): plansze 9, 14, 19 … (dziesiąta i co piąta dalej, licząc od 1) to siatka 3×3 z innym kształtem (czworokąt albo pięciokąt i figura o jeden bok inna).
  Daje szybkie trafienie po trudnym szukaniu; nie zużywa rodzaju z kompletu.
- `other` różni się od `base` dokładnie jednym polem. Rodzaje różnicy idą potasowanymi kompletami, żeby każda partia miała ich po równo
  (kształt jest łatwiejszy niż odcień): plansze 0-3 i 4-7 mają każdy z czterech rodzajów raz, dalej każda kolejna trójka trudnych plansz
  ma raz obrót, odcień i rozmiar. Różnica maleje liniowo
  od planszy 0 do planszy 16 (`HARD`), dalej jest stała:
  - **obrót**: trójkąt, `angle` ± od 40° do 8°,
  - **odcień**: jasność (nie barwa, więc działa też dla daltonistów) dobrana tak, żeby kontrast do reszty był w danej planszy taki sam dla każdego koloru: od 1,80 do 1,13 (`luminance`, `contrast` jak w WCAG).
    Dawna stała różnica 20-5 punktów HSL dawała na końcu od 1,05 do 1,24 zależnie od barwy; średnia została ta sama. Jasność bazowa rośnie, aż figura ma do pola co najmniej 3:1,
  - **rozmiar**: `size` ± od 20 do 10 punktów przy bazowym 80,
  - **kształt**: `sides` n kontra n ± 1, n = `3 + floor(i / 3)`; nigdy mniej niż 3 boki. Poza oddechem tylko na planszach 0-7 (`SHAPE_BOARDS = 8`,
    dopóki siatka rośnie): inna liczba boków rzuca się w oczy nawet na 6×6, więc dalej zostają same subtelne różnice.
  Barwa bazowa, kąt bazowy, znak różnicy i pole `odd` są losowe.
- Pomyłka blokuje na 1 s i plansza zostaje (numer planszy = liczba trafień). Czas trafienia liczy się od pierwszego pokazania planszy;
  zachowujemy cały czas szukania, także ponad 5 s.
- Podczas blokady siatka zostaje jasna, a dotknięte pole ma krzyżyk, więc można dalej szukać wzrokiem. Dawniej siatka gasła i dotknięte pole wyglądało na inne.
- Po 30 s ostatnia plansza stoi jeszcze 1,5 s z zaznaczonym szukanym symbolem („Był tutaj: trochę większy”). Wynik jest już policzony i idzie na serwer po odsłonie.
- Stare rekordy zostają bez przeliczania; oddech i jasna siatka po pomyłce zwykle podnoszą nowe wyniki o 1-2 trafienia.
- Limit czasu: zero trafień.

### Obrót (`obrot`)
Przebieg, walidacja i ekran końcowy jak w Kolorze liter (`quiz.ts`, `Quiz.tsx`); inne są plansze i punktacja.
- 30 s. Dwie figury z klocków obok siebie i dwie odpowiedzi: „Ta sama” (druga figura to pierwsza po obrocie) albo „Lustro”
  (druga to lustrzane odbicie pierwszej, też obrócone).
- Serwer losuje 200 par, te same dla wszystkich. Para `{ a, b, mirror }`: `a` i `b` to listy pól `[x, y]` dosunięte do rogu (0, 0);
  ekran niczego nie liczy, tylko rysuje.
- Figura `a` to losowo rosnące poliomino (każdy klocek styka się bokiem z innym) z `min(4 + floor(i / 3), 7)` klocków:
  4 w parach 0-2, potem o jeden więcej co 3 pary, od pary 9 zawsze 7 (`MIN_CELLS`, `MAX_CELLS`).
- Figura jest zawsze chiralna (jej odbicie nie jest żadnym z jej czterech obrotów), inaczej pytanie nie miałoby odpowiedzi,
  i nie ma symetrii obrotowej (po 180° nie wygląda tak samo), inaczej obrót o 180° nic by nie zmieniał, a 90° i 270° wyglądałyby tak samo;
  taka figura jest losowana od nowa.
- `b` to `a` (albo odbicie `a`, gdy `mirror`) obrócone o 90, 180 albo 270°. Sześć rodzajów planszy (3 kąty × ta sama/lustro)
  idzie potasowanymi szóstkami: w każdej kolejnej szóstce par każdy rodzaj raz, więc każda partia ma ich tyle samo.
  Dawne partie miały kąt i `mirror` losowane osobno.
- **Finał na skos**: w parach pokazanych od 20. sekundy (`TILT_MS`, ostatnie 10 s) druga figura jest przekręcona dodatkowo o 45° (`TILT`).
  Pary i odpowiedzi się nie zmieniają. Decyduje chwila pokazania, więc para, która już stoi, się nie przekręca.
  Zmianę widać na plakietce „Teraz na skos!” i obrysie pytania w kolorze gracza, z wibracją nowej fazy 40; zegar się nie zatrzymuje.
  Dawne partie były bez finału na skos, więc ich rekordy skasowano 2026-12-23.
- Obie figury pary mają na ekranie tę samą skalę, dobraną do większego wymiaru pary, więc rozmiar niczego nie zdradza.
- Po pomyłce para zostaje przez sekundę blokady: druga figura obraca się i nakłada na pierwszą (`fit`). Ta sama pasuje w całości i zielenieje,
  a w lustrze klocki, które nie trafiają, świecą kolorem ostrzeżenia. Zaznaczona jest też dobra odpowiedź.
- Seria świeci od 5, 10 i 20 trafień, a po partii widać najdłuższą serię i najszybszą odpowiedź (tylko na tym telefonie, serwer ich nie zapisuje).
- Pomyłka blokuje na 1 s i zabiera punkt, potem przychodzi następna para (druga próba przy dwóch odpowiedziach byłaby darmowa).
  Sama kara punktowa nie wystarcza: klepanie na oślep daje średnio 0, ale z dużym rozrzutem, blokada go zmniejsza.
- Wynik = trafienia − pomyłki, nie mniej niż 0, więcej lepiej. Przy remisie niższa średnia czasu trafień; dwa wyniki bez trafień to remis.
  Liczy go klient jak w Kolorze liter (serwer zna `mirror`, więc mógłby liczyć sam z listy odpowiedzi, gdyby ktoś zaczął oszukiwać).
- Limit czasu: zero trafień i zero pomyłek.
- Ekran końcowy: tabela z punktami, średnim czasem i błędami (jak w Stój!).

### Literówka (`literowka`)
Przebieg, walidacja, punktacja i ekran końcowy jak w Obrocie (`quiz.ts`, `Quiz.tsx`); inne są plansze.
- 30 s. Plansza to 4 słowa w siatce 2×2 (`WORDS`): trzy napisane poprawnie, jedno z błędem ortograficznym. Gracz dotyka błędnego.
- Błędy są tylko trzech rodzajów: ó/u, rz/ż, ch/h („żeka”, „chałas”). Lista par `[poprawne, błędne]` jest w `literowka-dane.ts` (`PAIRS`):
  co najmniej 300 par, po około jednej trzeciej na rodzaj błędu, małe litery, 4-12 liter. Błędna forma nie może być prawdziwym słowem (odpadają pary typu morze/może, lód/lud).
- Serwer losuje 200 plansz, te same dla wszystkich: tasuje listę par i rozdaje po 4 na planszę, a po wyczerpaniu listy tasuje od nowa,
  więc w pierwszych 84 planszach (na tyle starcza lista 336 par) żadne słowo się nie powtarza. Jedna z czterech par pokazuje formę błędną, pozostałe poprawną.
  Plansza `{ words, wrong }`: `wrong` to pozycja błędnego słowa (0-3), losowana po równo.
- **Finał na odwrót**: plansze pokazane od 20. sekundy (`FLIP_MS`, ostatnie 10 s) mają te same słowa w przeciwnej pisowni (`board`):
  trzy z błędem i jedno poprawne, które trzeba znaleźć. Stoi ono na pozycji `wrong`, więc stan gry się nie zmienia.
  Decyduje chwila pokazania, więc plansza, która już stoi, zostaje bez zmian. Zmianę widać na plakietce „Teraz znajdź poprawne!”
  nad słowami i obrysie siatki w kolorze gracza, z wibracją nowej fazy 40; zegar się nie zatrzymuje.
  Dawne partie były bez finału i z krótszą listą słów, więc ich rekordy skasowano 2026-12-23.
- Pomyłka blokuje na 1 s i zabiera punkt, potem przychodzi następna plansza (bez drugiej próby). Przez blokadę błędne słowo poprawia się na oczach gracza,
  a nad siatką stoi „ogród, nie ogrud”: zwykle chodzi o słowo przeoczone, w finale o dotknięte. Dobra odpowiedź jest zaznaczona.
- Po partii widać najdłuższą serię, najszybszą odpowiedź i „Do zapamiętania”: poprawną pisownię najwyżej trzech ostatnich słów z pomyłek
  (tylko na tym telefonie, serwer ich nie zapisuje). Seria świeci od 5, 10 i 20 trafień.
- Wynik = trafienia − pomyłki, nie mniej niż 0, więcej lepiej. Przy remisie niższa średnia czasu trafień; dwa wyniki bez trafień to remis.
  Liczy go klient jak w Obrocie (serwer zna `wrong`, więc mógłby liczyć sam z listy odpowiedzi, gdyby ktoś zaczął oszukiwać).
- Limit czasu: zero trafień i zero pomyłek.
- Ekran: „Które słowo ma błąd?”, pod nim cztery kafle ze słowami; na końcu tabela z punktami, średnim czasem i błędami (jak w Obrocie).

### Mapa (`mapa`)
- 10 rund, w każdej nazwa miasta; gracz wskazuje je na konturze Polski (sam kontur, bez rzek i województw).
  Miasta z poprzednich rund zostają na mapie jako kropki z nazwą, więc każda runda pomaga w następnej.
- Serwer losuje 10 różnych miast z puli 62 (`CITIES` w `mapa-dane.ts`, od największego), te same i w tej samej kolejności dla wszystkich.
  Partia idzie od łatwych do trudnych (`TIERS`): 3 miasta z 15 największych, 4 z następnych 20, 3 z pozostałych 27.
  Do 2026-12-23 losowanie było z całej puli naraz, a odkryte miasta znikały; rekordy z tamtej wersji zostają w tym samym rankingu.
  Pula to miasta od ok. 55 tys. mieszkańców; z konurbacji śląskiej tylko Katowice i Gliwice, bez miast przyklejonych do większych
  (Sosnowiec, Pabianice, Pruszków), bo różnica kilku km byłaby zgadywaniem.
- Pole gry to prostokąt geograficzny `BOUNDS` (13,9-24,3°E, 48,9-54,95°N), odwzorowanie liniowe: `x` to długość, `y` szerokość (północ u góry).
  Kafel ma proporcje `ASPECT` (szerokość pola ściśnięta `cos 52°`), więc Polska wygląda jak na zwykłej mapie; zniekształcenie
  na północy i południu do ok. 6% dotyczy tylko rysunku, nie wyniku.
- Jeden ruch z 10 punktami (`x`, `y` w ułamkach pola). Wynik liczy serwer, więc nie zależy od rozmiaru telefonu.
- Błąd rundy = odległość po ortodromie (haversine, R = 6371 km) od wskazanego punktu do miasta, zaokrąglona do pełnych km.
  Wynik = suma z 10 rund w km (int), mniej lepiej.
- Punkt poza konturem Polski jest ważną odpowiedzią (liczy się sama odległość). Punkt poza polem (`x` albo `y` poza 0-1) odrzuca cały ruch.
- Runda bez odpowiedzi po limicie czasu kosztuje 1000 km (`MAX_ERROR`, więcej niż przekątna pola, czyli niż najgorsza uczciwa runda), oddane rundy liczą się normalnie.
  Pusta lista = 10 × 1000 km. Listę krótszą niż 10 przyjmuje tylko ruch zegara (`source: "timeout"`), nie klient.
- Ruch `progress` z dotychczasowymi `taps` (1-10 punktów w polu) po każdym „Zatwierdź”.
- Limit 180 s na całą partię, bez limitu na rundę; `turn()` ze stałym kluczem, więc postęp go nie odnawia.
- Kontur (`OUTLINE`) pochodzi z Natural Earth 1:50m (domena publiczna), uproszczony do 126 punktów (dokładność ok. 2 km).
- Ekran: nazwa miasta nad mapą, dotknięcie stawia znacznik w kolorze gracza, kolejne dotknięcie albo przeciągnięcie go przenosi,
  „Zatwierdź” kończy rundę. Potem przez 1,5 s widać prawdziwe miejsce (pierścień), linię do znacznika i odległość w km:
  do 20 km na zielono z „Idealnie!”, do 50 km „Blisko!”, ponad 150 km kolorem ostrzeżenia. Od dwóch strzałów do 50 km z rzędu stoi obok „Seria 2”; seria to tylko napis, nie punkty.
- Ekran końcowy: suma i mapa z 10 miastami, ich nazwami, moimi strzałami i odległością przy każdym (w solo zamiast tabeli). W pokoju pod mapą jest tabela rund (miasto, km każdego gracza, najlepszy w rundzie na tle w swoim kolorze).
  Ponad 999 km komórka pokazuje „999+” (cztery cyfry nie mieszczą się na 360 px); pełna odległość jest w podpowiedzi komórki i w sumie.
  Runda bez odpowiedzi ma w tabeli „brak”, a pod mapą stoi, ile takich rund doliczono; na mapie są tylko miasta z odpowiedzią.

### Przytrzymaj (`przytrzymaj`)
- 5 rund (`ROUNDS`). W każdej po 1 s przerwy pole świeci się przez czas celu i gaśnie, potem gracz przykłada palec i trzyma go tak długo,
  jak świeciło pole. Po puszczeniu odsłona: pod paskiem celu rośnie pasek gracza, potem werdykt i odchyłka; dotknięcie pomija pokaz.
- Piąta runda to finał: po 2 s przerwy pole świeci dwa razy z ciemną przerwą 0,7 s, a gracz trzyma tyle, ile oba błyski trwały razem.
  Finałem jest zawsze najdłuższy z celów (co najmniej 3 s), a błyski (`flashes`) to losowe 30-70% i reszta, sumą dokładnie cel.
- Muśnięcie krótsze niż 0,3 s (`MIN_HOLD_MS`, po stronie ekranu) nie liczy się i nie kończy rundy: pole drgnie i można spróbować od nowa.
- Cele (`targets`) losuje serwer: 5 czasów w pełnych ms, każdy 1000-5000 (`MIN_MS`, `MAX_MS`), te same dla wszystkich.
  Suma celów to zawsze 15 000 ms (`TOTAL_MS`, losowanie do skutku przez `withSum`): odchyłka rośnie z długością celu, więc każda partia jest równie trudna.
  Bez `nonce`: pięć losowych ms praktycznie się nie powtarza, więc rewanż montuje ekran od nowa po samych celach.
- `stateVersion` 1 od finału: trwająca dawna partia wraca do lobby. Rekordy sprzed finału (do 2026-12-23) skasowano, bo dawna
  piąta runda była łatwiejsza.
- Jeden ruch z `holds`: czasy trzymania w ms (int) w kolejnych rundach, mierzone na kliencie między dotknięciem a puszczeniem.
- Wynik liczy serwer: odchyłka rundy (`deviation`) = |czas trzymania − cel|, ucięta do celu; wynik = suma z 5 rund w ms (int), mniej lepiej,
  równe to remis. Ucięcie sprawia, że puszczenie od razu i trzymanie bez końca kosztują tyle samo.
- Walidacja: lista pusta albo dokładnie 5 czasów, każdy całkowity od 0 do 10 000 (`2 × MAX_MS`). Pusta lista = limit czasu = suma celów,
  czyli najgorszy możliwy wynik.
- Ekran sam kończy trzymanie po dwukrotności celu (dalej odchyłka i tak jest ucięta). Grający nie widzi limitu tury ani żadnego licznika
  sekund (podawałyby czas), jak w Stoperze i Rytmie.
- Stan trzyma też `holds` każdego gracza: w pokoju ekran końcowy to jedna tabela (w wierszu gracza suma, pod nim odchyłki rund ze znakiem, nad nimi cele; najlepszy w rundzie wyróżniony),
  a solo duży wynik, jedna wskazówka („Zwykle trzymasz za krótko”) i rundy drobno pod spodem.

### Balon (`balon`)
- 10 balonów po kolei (`BALLOONS`). Każde stuknięcie pompuje balon i dodaje do niego 1 punkt.
- Wytrzymałości balonów (`limits`) to zawsze komplet 4, 7, 10, …, 31 (`LIMITS`, od `MIN_SAFE` do `MAX_SAFE`) w kolejności tasowanej przez serwer,
  tej samej dla wszystkich: tyle stuknięć balon wytrzymuje, następne go rozrywa. Pierwsze 4 stuknięcia są zawsze bezpieczne, a zakres podaje instrukcja.
  Ryzyko ma się opłacać: stop zawsze na 4 daje 40 pkt bez pęknięć, najlepszy stały stop (16) daje 96 pkt i cztery pęknięcia.
  Suma to zawsze 175 (`TOTAL`), a ta sama strategia stop daje w każdej partii ten sam wynik (stały komplet zamiast samej stałej sumy, ZASADY §3).
  Dawne partie miały komplet 11-20, a wcześniej wytrzymałości 1-30 o sumie 155 (`withSum`); ich rekordy skasowano 2026-12-23.
  Komplet 11-20 dawał 110 pkt bez ryzyka (stop na 11); w nowym ten wynik nadal da się przebić, ale trzeba ryzykować i pamiętać, które balony już były.
- „Zgarnij” dopisuje punkty balonu do sumy i daje następny balon. Pęknięcie daje za ten balon 0 (zgarnięte wcześniej punkty zostają).
  Zgarnąć można też pusty balon (0 stuknięć, 0 punktów, bez pęknięcia).
- Po każdym balonie gracz poznaje jego wytrzymałość (`spare`): po zgarnięciu „Wytrzymałby jeszcze 3” albo „W ostatniej chwili!”, po pęknięciu „Przepadło 16 pkt”.
  Komplet jest stały, więc uważny gracz coraz lepiej wie, co zostało, a ostatni balon może znać dokładnie.
- Jeden ruch z `pumps`: liczba stuknięć w każdym z 10 balonów (int 0-32; 32 to zawsze pęknięcie). Wynik liczy serwer (`score`):
  balon z `pumps[i] > limits[i]` jest pęknięty i daje 0, inaczej daje `pumps[i]`; `score` = suma (0-175), `popped` = liczba pękniętych.
- Ranking: więcej punktów wyżej, przy równych mniej pękniętych balonów; równe oba to remis.
- Walidacja: dokładnie 10 liczb całkowitych 0-32 albo pusta lista. Pusta lista = najgorszy wynik: 0 punktów i 10 pękniętych.
  Krótszą listę przyjmuje tylko ruch zegara: po limicie zgarnięte balony zostają, a brakujące, razem z właśnie pompowanym, liczą się jak pęknięte.
- Ruch `progress` (dotychczasowe `pumps`, od 1 do 10) po każdym balonie, także ostatnim: rywale widzą z niego pasek „3/10” w pigułce gracza,
  a po limicie powstaje z niego wynik. Nie odnawia limitu (`turn` ma stały klucz), może spaść po odświeżeniu strony.
  Punktów rywali w trakcie nie widać na ekranie: zdradzałyby, ile balon wytrzymuje (sam stan jest jawny, §1).
- Ekran: kwadratowy kafel z balonem w kolorze gracza, dotknięcie kafla pompuje. Rozmiar balonu zależy tylko od liczby stuknięć,
  nie od wytrzymałości, tak samo ugięcie i drżenie po stuknięciu. Pod kaflem „Zgarnij 12 pkt”, a niżej pasek 10 balonów (punkty albo znak pęknięcia) i zdanie o ostatnim balonie.
  Po zgarnięciu balon odlatuje, widać „+12”, a suma błyska; po pęknięciu lecą strzępy, pole drga, widać „Pękł!” i jest wibracja 60. Następny balon po 0,8 s, wynik po ostatnim balonie po 1,2 s, a napis gaśnie w pełne 1,6 s.
  Na końcu tabela (w solo zwinięta pod „Balon po balonie”): ile każdy balon wytrzymywał i ile stuknięć zrobił każdy gracz (pęknięty: przekreślona czerwona liczba, pusty: szare 0, brakujący po limicie: „brak”).

### W pamięci (`w-pamieci`)
- Do 12 rund (`ROUNDS`). W każdej na ekranie pojawia się liczba startowa, a po niej kolejne działania („+7”, „−3”, „×2”), każda pozycja
  przez 1 s w rundach 1-3 i 1,5 s dalej (`showMs`, `SHOW_MS`); wyniku pośredniego nie widać. Na końcu gracz wpisuje, ile wyszło.
  Do 2026-12-23 każda pozycja stała 1,5 s; rekordy z tamtej wersji zostają.
- Ciąg się wydłuża: runda `i` (od 0) ma `i + 2` działań (`START_OPS`), ostatnia 13. Każda runda to nowy ciąg, nie przedłużenie poprzedniego.
- Pierwsza zła odpowiedź kończy partię (jak w Sekwencji i Śledzeniu).
- Serwer losuje `rounds` (`{ start, ops: { op, n }[] }`), te same dla wszystkich: start 1-9, działanie to +1..9, −1..9, ×2 albo ×3,
  losowane tak, żeby wartość po każdym kroku była w 1-99 (`MAX_VALUE`). Działania liczy się po kolei od lewej (`value(round)`).
- Runda z `n` działaniami ma zawsze `floor(n / 3)` mnożeń (od 0 w pierwszej do 4 w ostatniej) na potasowanych miejscach,
  pozostałe to + albo −. Działanie nie cofa poprzedniego (po „+2” nie przyjdzie od razu „−2”, ani odwrotnie). Gdy przed mnożeniem wartość przekracza 49, ciąg losuje się od nowa (te same miejsca mnożeń).
  Dawne partie miały rodzaj każdego działania losowany osobno; ich rekordy zostają bez przeliczania.
- Jeden ruch z `answers`: odpowiedzi w kolejnych rozegranych rundach (int 0-999, `MAX_ANSWER`). Wynik liczy serwer:
  `rounds` = liczba poprawnych odpowiedzi od początku, `diff` = odchyłka odpowiedzi od wyniku w pierwszej rundzie niezaliczonej
  (brak odpowiedzi w tej rundzie = 999, komplet 12 rund = 0). Wszystko po pierwszym błędzie jest ignorowane.
- Ranking: więcej rund wyżej, przy równych mniejsza odchyłka („prawie dobrze” wygrywa ze strzałem na oślep); równe oba to remis.
- Walidacja: najwyżej 12 liczb całkowitych 0-999. Pusta lista = 0 rund i odchyłka 999.
- Ruch `progress` z dotychczasowymi `answers` po każdej odpowiedzi, także złej. Po limicie zostają zaliczone rundy, a odchyłka to 999, jeśli następnej odpowiedzi nie było.
  Limit przez `turn()` ze stałym kluczem: postęp nie odnawia 300 s.
- Ekran: kafel, pozycje ciągu wskakują jedna po drugiej (dwa takie same działania z rzędu widać jako dwa), nad nim numer rundy
  i działania, pod nim pasek 12 rund i własna klawiatura cyfr, zawsze w tym samym miejscu (działa też klawiatura komputera). Po dobrej odpowiedzi liczba z fajką zostaje
  na kaflu, który krótko błyska na zielono (bez wibracji), i od razu następna runda. Po złej wibracja 60: odpowiedź drży, zaraz po niej widać prawdziwy wynik.
  Po 1 s plansza gaśnie (180 ms) i wynik idzie sam, bez potwierdzenia. Komplet rund wysyła wynik natychmiast.
  Pod wynikiem gracz ma cały ciąg z wartością po każdym działaniu (tylko lokalnie). Odświeżenie pokazuje zapisany wynik.

### Dziesiątki (`dziesiatki`)
Wynik, walidacja, ranking i tabela końcowa jak w Kolorze liter (`quiz.ts`, `Results` z `Quiz.tsx`); inny jest przebieg planszy.
- 30 s. Siatka 4×4 (`SIDE`) z liczbami 1-9. Gracz dotyka dwóch pól, które w sumie dają 10 (`TARGET`); pola nie muszą sąsiadować.
  Trafiona para znika, a w jej miejsce wchodzą dwie nowe liczby.
- Serwer losuje to samo dla wszystkich: planszę startową `board` (16 liczb) i dostawy `refills` (400 liczb w zapętlanej puli dostaw).
  Para nr `n` (liczona od 0) dostaje `refills[2n]` w pierwszym dotkniętym polu i `refills[2n + 1]` w drugim.
  Dwie liczby jednej dostawy nigdy nie dają razem 10 (inaczej opłacałoby się klepać w te same dwa pola).
- Od 2026-12-23 na planszy jest zawsze od 4 do 8 par (`MIN_PAIRS`, `MAX_PAIRS`) i najwyżej cztery takie same liczby (`MAX_SAME`, `isFair`).
  Plansza startowa jest losowana do skutku. Dostawa, która by to zepsuła, zmienia się na najbliższą pasującą: najpierw rośnie druga liczba (po 9 jest 1), potem pierwsza;
  obie dalej nie dają razem 10. Test sprawdza wszystkie dozwolone plansze: zawsze da się tak dobrać. Liczy to `take` (ta sama funkcja na ekranie i w testach),
  bo plansza gracza zależy od tego, które pary wybrał. Wcześniej wystarczała jedna para, więc partie średnio miały od 5 do 13 par naraz.
  Stare rekordy zostają bez przeliczania; te z bardzo łatwych plansz może być trudniej pobić.
- Pierwsze dotknięcie zaznacza pole, dotknięcie zaznaczonego pola je odznacza (bez kary). Drugie pole, które nie daje 10, to pomyłka:
  blokada 1 s, zaznaczenie znika, plansza zostaje, a pod nią stoi rachunek („7 + 4 = 11, o 1 za dużo”).
- Ekran: po trafieniu nowe liczby są na planszy od razu, czytelne i do dotknięcia; wskakują sprężyście, a z pól pary lecą odłamki. Każde dotknięcie ugina kafel, zapala go kolorem gracza i puszcza z niego obwódkę.
  Efekty nie łapią dotyku i nie wstrzymują następnej pary. Ramka planszy rozgrzewa się z każdą parą z rzędu (najmocniej od 15), a pomyłka ją gasi.
  Co 5 par z rzędu przez planszę idzie fala, a pod nią stoi „Seria 10!”; para szybsza niż 0,9 s (`FAST_MS`) to „Błyskawica!”. Nic z tego nie wpływa na wynik.
  Przez ostatnie 5 s pod planszą stoi odliczanie, a ramka uderza co sekundę. Po czasie wynik idzie od razu na serwer, a plansza przechodzi falą w ekran wyniku.
  Koniec: solo duży wynik, który dobiega od zera, a w każdej partii wykres czasu moich par i zdanie o tempie (`dziesiatkiShow.ts`).
- Czas pary liczy się od poprzedniej pary (albo startu) do drugiego dotknięcia; zachowujemy cały czas szukania, także ponad 5 s.
- Wynik liczy klient (jak w Kolorze liter), serwer odrzuca tylko nierealne wartości. Limit czasu: zero par.

### Tort (`tort`)
- 5 tortów (`CAKES`), każdy okrągły; gracz dzieli go cięciami od środka do brzegu na podaną liczbę równych kawałków.
- Podwójna porcja (`DOUBLE`): w tortach na 4 i 6 kawałków pierwszy kawałek zgodnie z zegarem od gotowego cięcia (`double`, znak „×2”) ma być dwa razy większy
  od pozostałych, czyli 2/5 i 2/7 tortu. Zawsze te same dwa torty, żeby każda partia była tak samo trudna; to one bez tej zasady dzieliły się prawie „na krzyż”.
  Rekordy sprzed tej zasady (same równe torty) zostają bez przeliczania, choć dziś trudniej je pobić. Tort bez pola `double` dzieli się po równo.
- Liczby kawałków to potasowane 3, 4, 5, 6, 7 (każda dokładnie raz w partii). Każdy tort ma jedno gotowe cięcie pod losowym kątem
  (`first`, int 0-359°), to samo dla wszystkich; bez niego obrót całości byłby dowolny i nie byłoby czego odsłaniać jako ideału.
- Gracz stawia pozostałe `pieces − 1` cięć; każde to kąt w stopniach (liczba, 0 ≤ kąt < 360, niekoniecznie całkowita).
- Jeden ruch z 5 listami kątów, i-ta ma dokładnie `pieces − 1` pozycji. Wynik liczy serwer.
- Błąd tortu (`error`): kawałki to odstępy między kolejnymi cięciami po okręgu (razem z gotowym); błąd = suma |kawałek − jego należna wielkość| / 2 (należna: 360°/n, a przy podwójnej porcji 360°/(n + 1) i dwa razy tyle),
  w procentach całego tortu. Czyli tyle tortu trzeba by przełożyć między talerzami, żeby każdy miał równo.
  Kolejność cięć na liście nie ma znaczenia. Dwa cięcia w tym samym miejscu to kawałek o zerowej szerokości (dozwolone, po prostu drogie).
- Najgorszy uczciwy tort to wszystkie cięcia na gotowym: (n − 1)/n tortu, a z podwójną porcją n/(n + 1); najwyżej 85,7% (7 kawałków albo 6 z podwójnym).
- Wynik = suma błędów z 5 tortów, zapisana w dziesiątych częściach procenta (int), mniej lepiej.
- Po limicie czasu pokrojone torty liczą się normalnie, a każdy brakujący, także niedokończony, kosztuje 100% (`MAX_ERROR`, więcej niż najgorszy uczciwy tort).
- Ruch `progress` z dotychczasowymi `cuts` po każdym „Pokrój”; nie odnawia limitu 120 s (`turn` ma stały klucz).
- Ekran: kwadratowy kafel z tortem, nad nim liczba kawałków. Gotowe cięcie jest w kolorze tekstu, własne w kolorze gracza.
  Dotknięcie tortu stawia cięcie pod kątem palca (dopóki brakuje) i można je od razu przeciągnąć; dotknięcie do 24 px ekranu (`GRAB_PX`) od odcinka
  własnego cięcia łapie najbliższe z nich i przesuwa (odległość od odcinka, nie kąt, więc tak samo przy środku i przy brzegu);
  dalsze dotknięcie nie rusza żadnego cięcia, tylko stawia nowe, jeśli brakuje. Gotowego cięcia nie da się ruszyć. Po komplecie cięć przycisk „Pokrój” (kolor gracza).
  Każdy z pięciu tortów ma inne ciasto; ozdobą jest tylko równy krem na brzegu, bo wzorów dałoby się użyć jako podziałki. Podwójna porcja jest lekko rozjaśniona, gdy ma już koniec.
  Po „Pokrój” (wibracja 25) przez 1,5 s kawałki stoją rozsunięte: za duże w kolorze ostrzeżenia z „+4%”, za małe przyciemnione z „−4%” (od 1% tortu, zawsze co najmniej
  największa odchyłka). Położenia idealnych cięć nie pokazujemy: jeden zły kawałek przesuwa wszystkie następne cięcia, więc wyglądały na złe. Pod tortem błąd w %;
  kolor według celności: do 2% zielony z „Idealnie!”, bez oznaczeń i z błyskiem, do 8% zwykły, dalej ostrzegawczy. Potem sam wskakuje następny tort; po piątym wynik idzie na serwer.
- Ekran końcowy: jedna tabela, torty 1-5 w kolumnach (z liczbą kawałków), gracze w wierszach. Najlepszy w rundzie (bez remisu) ma tło w kolorze gracza. Pod liczbami pokrojone torty każdego gracza.

### Zakupy (`zakupy`)
- Jedna runda. Przez 10 s (`SHOW_MS`) widać listę zakupów: 10 przedmiotów (`LIST`, emoji). „Mam!” kończy pokaz wcześniej, bez premii: czas liczy się dopiero od półki. Potem lista znika i pojawia się półka
  z 20 przedmiotami (`SHELF`): 10 z listy i 10 innych, wymieszane. Gracz zaznacza te, które były na liście, i zatwierdza „Gotowe”.
- Serwer losuje to samo dla wszystkich: `items` to 20 różnych przedmiotów z puli `ITEMS` w kolejności na półce, `listed` to 10 różnych
  indeksów półki w kolejności na liście (inna niż na półce, żeby miejsce niczego nie podpowiadało).
- **Bliźniaki**: 6 z 10 przedmiotów spoza listy (`TWINS`) jest podobnych do czegoś z listy. Serwer losuje 6 różnych grup podobnych (`SIMILAR`, np. 🍋 🍌 🌽), z każdej jeden przedmiot trafia
  na listę, a drugi tylko na półkę, na przemian losowo, więc sam widok pary nie zdradza odpowiedzi. Pozostałe 4 na liście i 4 obok są losowe.
  Do 2026-12-23 wszystkie przedmioty spoza listy były losowe; rekordy z tamtej, łatwiejszej wersji zostają w tym samym rankingu.
- Zaznaczyć można dowolnie wiele przedmiotów, od 0 do 20. Pustą półkę też można zatwierdzić (0 punktów z prawdziwym czasem).
- Jeden ruch z `picked` (zaznaczone indeksy półki, różne, int 0-19, kolejność bez znaczenia) i `ms` (czas od pokazania półki do dotknięcia „Gotowe”,
  int 0-50 000, `MAX_MS`). Wynik liczy serwer (`score`): `hits` = zaznaczone z listy, `wrong` = zaznaczone spoza listy,
  `score` = `hits − wrong`, nie mniej niż 0 (dolna granica jak w Obrocie), czyli 0-10. Strzał w ciemno może więc kosztować punkt,
  a zaznaczenie całej półki daje 0.
- Ranking: więcej punktów wyżej, przy równych krótszy czas zaznaczania (`ms`); równe oba to remis.
- Limit czasu = pusta półka z `ms` = 50 000: 0 punktów z najgorszym czasem (przegrywa z uczciwie zatwierdzoną pustą półką).
- Limit tury serwera: 80 s. Po 50 s wybierania (`MAX_MS`) klient automatycznie oddaje aktualne zaznaczenia
  tym samym ruchem co „Gotowe”, z `ms` = 50 000; nie oddaje pustej półki zamiast wybranych produktów.
  Serwerowy timeout jest zabezpieczeniem dla klienta, który nie dostarczył żadnego wyniku, i nadal wpisuje pustą półkę.
- Ręczne „Gotowe” kończy pomiar przy `pointerdown`, niezależnie od chwili puszczenia palca.
  Klawiatura działa przez `click` z `detail=0`. Wspólna blokada wysyłki pozwala wysłać wynik tylko raz,
  także przy zbiegu dotknięcia, click i automatycznego oddania.
- Model limitu: `T = 10 s` pokazu + `50 s` wyboru + `3 s` na dostarczenie wyniku = `63 s`.
  Budżet sieci to założenie, nie pomiar. Limit 80 s daje 17 s zapasu (około 27%), spełnia co najmniej 20% i 10 s.
- Dotychczasowe rekordy i detail pozostają bez przeliczania lub resetu. Historia obejmuje dotychczasowy pomiar click
  i nowy pointerdown; pełna porównywalność dawnych czasów nie jest gwarantowana.
- Bez ruchu `progress` (jedna runda).
- Ekran: lista w siatce 5×2 z paskiem upływającego czasu i „Mam!”, potem półka 5×4; dotknięcie kafla zaznacza i odznacza (obwódka w kolorze gracza),
  pod spodem „Gotowe”. W pasku statystyk liczba zaznaczonych z 10 i czas.
- Kasa: „Gotowe” zatrzymuje czas i od razu podlicza zaznaczone po kolei na tej samej półce („+1”, „−1”, przy pierwszym złym wibracja 60), najwyżej około 1,6 s;
  na końcu widać zapomniane, a komplet bez błędu świeci. Potem idzie wynik z czasem z chwili „Gotowe”. Dotknięcie kończy pokaz od razu, a przy `prefers-reduced-motion` całość stoi 0,6 s.
- Ekran końcowy: wyniki w jednym krótkim wierszu („8 pkt · 12,3 s”) i jedna półka z odpowiedzią. U grającego nad nią stoi „8 trafionych, 1 zły, 2 zapomniane”,
  trafienie ma fajkę, zły przedmiot krzyżyk, zapomniany przerywaną ramkę. W solo widać tylko listę i złe zaznaczenia (7 w rzędzie), żeby wynik mieścił się bez przewijania; w pokoju przy przedmiotach są kropki z inicjałami tych, którzy je zaznaczyli.

### Za zasłoną (`zaslona`)
- 8 rund (`ROUNDS`). W każdej po 1 s przerwy kulka rusza z lewej i toczy się w prawo ze stałą prędkością, po chwili znika za zasłoną.
  Gracz dotyka pola w chwili, gdy kulka powinna dotrzeć do mety (słupek z flagą na końcu zasłony). Potem odsłona: zasłona idzie w górę i odkrywa kulkę,
  która stoi tam, gdzie naprawdę była w chwili dotknięcia (bez cofania i dojazdu), a na końcu wskakuje werdykt z odchyłką; dotknięcie pomija pokaz.
- Rundy 7 i 8 to finał: po 2,5 s przerwy obie kulki ruszają naraz, każda na swoim torze, i dotyka się toru tej, która jest na mecie. Do met dojeżdżają
  co najmniej 0,7 s po sobie (`FINAL_GAP_MS`; odstęp robi `visible`). To dalej dwa zwykłe pomiary, a odsłona obu czeka, aż zatrzymane są obie.
  Kształt stanu i ruchu się nie zmienia, więc `stateVersion` zostaje. Rekordy sprzed finału (do 2026-12-23) skasowano, bo było łatwiej.
- Rundy (`rounds`) losuje serwer, te same dla wszystkich. Każda to dwa niezależne czasy w pełnych ms: `visible` 800-2000
  (`MIN_VISIBLE`, `MAX_VISIBLE`: tyle kulkę widać) i `hidden` 1000-4000 (`MIN_HIDDEN`, `MAX_HIDDEN`: tyle jedzie za zasłoną do mety).
  Suma `hidden` to zawsze 20 000 ms (`TOTAL_HIDDEN`, losowanie do skutku przez `withSum`): odchyłka rośnie z czasem za zasłoną,
  więc stała suma wyrównuje partie. `visible` nie wchodzi do wyniku i jest losowane swobodnie.
  Z obu czasów wynika i prędkość kulki, i szerokość zasłony (`hidden / (visible + hidden)` toru), więc obie zmieniają się co rundę.
  Bez `nonce`: 16 losowych ms praktycznie się nie powtarza, więc rewanż montuje ekran od nowa po samych rundach.
- Jeden ruch z `taps`: czasy w ms (int) od zniknięcia kulki do dotknięcia w kolejnych rundach, mierzone na kliencie.
- Wynik liczy serwer: odchyłka rundy (`deviation`) = |czas dotknięcia − `hidden`|, ucięta do `hidden`; wynik = suma z 8 rund w ms (int),
  mniej lepiej, równe to remis. Ucięcie sprawia, że dotknięcie od razu po zniknięciu i brak dotknięcia kosztują tyle samo (jak w Przytrzymaj).
  Czas `visible` nie wchodzi do wyniku.
- Walidacja: lista pusta albo dokładnie 8 czasów, każdy całkowity od 0 do 8000 (`2 × MAX_HIDDEN`). Pusta lista = limit czasu = suma `hidden`,
  czyli najgorszy możliwy wynik.
- Dotknięcie, gdy kulkę jeszcze widać albo przez 0,3 s po jej zniknięciu (`tapCounts`, po stronie ekranu), jest ignorowane bez kary i bez żadnego efektu (wyjątek od potrząśnięcia w Środku: to część zasad,
  nie chybiony ruch); liczy się pierwsze dotknięcie po tym czasie.
- Ekran sam kończy rundę po dwukrotności `hidden` (dalej odchyłka i tak jest ucięta). Grający nie widzi limitu tury ani żadnego licznika
  sekund (podawałyby czas), jak w Stoperze, Rytmie i Przytrzymaj.
- Bez ruchu `progress` (8 krótkich rund).
- Ekran: tor poziomy, kulka w kolorze gracza, kierunek zawsze w prawo. Meta to słupek na końcu zasłony, nie krawędź pola: za nią zostaje kawałek toru
  ze ściśniętą skalą, żeby w odsłonie każde spóźnienie było widać i różniło się od innych. Cały tor jest przyciskiem. Kolor odchyłki jak w Stoperze: do 100 ms zielony, ponad 500 ms ostrzegawczy.
- Stan trzyma też `taps` każdego gracza. Ekran końcowy: jedna wskazówka („Zwykle dotykasz za wcześnie”) i wykres, gdzie kropka rundy leży przed metą
  albo za nią (solo także duży wynik), a w pokoju tabela w ms: rundy 1-8 w kolumnach, gracze w wierszach, najlepszy w rundzie (bez remisu) z tłem w kolorze gracza.

### Nożyczki (`nozyczki`)
- 5 kształtów (`SHAPES`), te same dla wszystkich; gracz jednym ruchem palca przecina każdy prostą tak, żeby obie części miały równe pole.
- Rodzaje (`KINDS`) idą zawsze w tej samej kolejności, żeby każda partia była tak samo trudna, a losuje się ich wygląd: dwie plamy, plama z dziurą,
  dwie osobne wyspy (druga ma promień 0,60-0,72 pierwszej, więc sama linia między nimi nie dzieli po równo), na końcu długi i powyginany.
- Dłuższy bok kształtu ma 0,68-0,80 boku pola: przesunięcie linii o 10 px kosztuje zwykle 5-7 punktów, więc liczy się oko, a nie grubość palca (dawniej około 9).
  Kształt jest losowo przesunięty w polu (margines 0,05 od krawędzi), żeby środek kafla niczego nie podpowiadał.
- Każdy kształt to jeden gęsty wielokąt (współrzędne 0-1 w ułamkach pola, zaokrąglone do 3 miejsc). Dziura i druga wyspa są dołączone mostkiem o zerowej szerokości,
  który nie ma pola. Dziury się nie liczy, a obie wyspy liczą się razem. Ekran rysuje ten sam wielokąt, bez obrysu, więc pole na ekranie i na serwerze jest to samo.
- Rekordy sprzed zmiany kształtów (pięć mniejszych plam) skasowano, bo nie są porównywalne.
- Cięcie to prosta przez punkt dotknięcia i punkt puszczenia palca (`a`, `b`), przedłużona w obie strony; jak długi był ruch, nie ma znaczenia.
- Wynik liczy serwer: `split` obcina wielokąt do obu stron prostej, `share` to udział jednej strony w polu kształtu.
  Gdy prosta tnie kształt na więcej niż dwa kawałki, liczą się strony prostej (kawałki po tej samej stronie się sumują).
- Błąd kształtu = |udział − 50%| w punktach procentowych (części 53% i 47% to błąd 3,0), od 0 do 50. Kierunek ruchu nie ma znaczenia.
- Cięcie nie jest odpowiedzią, gdy punkty leżą bliżej niż 0,05 boku pola (`MIN_CUT`: kierunek prostej byłby przypadkowy)
  albo mniejsza część ma poniżej 1% pola kształtu (`MIN_PART`: prosta minęła kształt albo ledwie go drasnęła).
  Ekran je ignoruje bez kary, serwer odrzuca cały ruch z takim cięciem (jak strefa akceptacji w Środku).
- Jeden ruch z 5 cięciami. Wynik = suma błędów, zapisana w dziesiątych częściach punktu procentowego (int), mniej lepiej.
- Po limicie czasu oddane cięcia liczą się normalnie, a każdy nieprzecięty kształt kosztuje 50 punktów (`MAX_ERROR`, tyle co cięcie obok kształtu; każda uczciwa runda kosztuje mniej).
- Ruch `progress` z dotychczasowymi `cuts` po każdym cięciu; nie odnawia limitu 60 s (`turn` ma stały klucz).
- Ekran: kwadratowy kafel z wycinanką z papieru, w każdej rundzie w innym kolorze. Przeciąganie pokazuje prostą przez cały kafel w kolorze gracza i kropkę tam, gdzie zaczął się ruch; puszczenie tnie.
  Ruch, który nie jest cięciem: potrząśnięcie i powód („Za krótki ruch…” albo „Linia minęła kształt”), bez wibracji (to nie pomyłka), runda trwa dalej.
  Po cięciu (wibracja 25) biegnie iskra, a przez 1,5 s części stoją rozsunięte, każda ze swoim udziałem („53,0%”). Na większej w kolorze ostrzeżenia zaznaczony jest nadmiar,
  aż do równoległej prostej, przy której byłoby po równo (`half`). Pod kaflem błąd: do 1 zielony z „Idealnie!” i błyskiem, bez nadmiaru, do 5 zwykły, dalej ostrzegawczy.
  Potem sam wskakuje następny kształt; po piątym wynik idzie na serwer.
- Ekran końcowy: jedna tabela, kształty 1-5 w kolumnach, gracze w wierszach. Najlepszy w rundzie (bez remisu) ma tło w kolorze gracza. Pod liczbami pocięte kształty każdego gracza.

### Sudoku (`sudoku`)
- Plansza 4×4 (`SIZE`), bloki 2×2, cyfry 1-4: w każdym wierszu, kolumnie i bloku każda cyfra dokładnie raz.
  6 pól jest danych (`GIVENS`), 10 do wpisania (`BLANKS`). Plansza jest ta sama dla wszystkich i ma dokładnie jedno rozwiązanie.
- Losowanie na serwerze w `setup`: pełna poprawna siatka (wzorzec bazowy z potasowanymi cyframi, wierszami w pasach, kolumnami w pasach
  i samymi pasami), potem usuwanie pól w wylosowanej kolejności, dopóki rozwiązanie zostaje jedno. Gdy usuwanie utknie powyżej 6 danych,
  losujemy od nowa.
- Równa trudność (od 2026-12-23): na starcie 3 albo 4 pola mają tylko jedną możliwą cyfrę, a wpisywanie wszystkich takich pól naraz
  zapełnia planszę dokładnie w 3 krokach. Inną planszę losujemy od nowa (zostaje około 40% losowań). To miara układu, nie pomiar czasu ludzi.
  Stare rekordy zostają bez przeliczania; te z łatwiejszych plansz może być trudniej pobić.
- Stan (= widok, nic nie jest ukryte): `puzzle` (16 pól wiersz po wierszu, 0 = puste), `solution` (16 cyfr) i `nonce` (losowany po planszy).
  Plansz jest mało, więc rewanż może wylosować tę samą; ekran montuje się od nowa po `nonce`, a dawne partie bez niego po planszy.
- Przebieg: gracz dotyka pustego pola, potem jednej z cyfr 1-4. Dobra cyfra zostaje w polu, zła nie zostaje i liczy się jako pomyłka.
  Partia kończy się po wypełnieniu ostatniego pola. Pól danych i już wypełnionych nie da się zmienić.
- Wynik: `ms` + 5000 ms za każdą pomyłkę (`PENALTY_MS`, `total`), mniej lepiej, bez drugiego kryterium; równe = remis bez zwycięzcy.
- Walidacja: `ms` od 3000 (10 × 300 ms) do 120000, `mistakes` int ≥ 0.
- Nowy wynik ma `completed: boolean` w stanie. Klient zgłasza ukończenie (brak pola w ruchu oznacza `true`);
  `completed: false` jest dozwolone tylko w zaufanym kontekście `{ source: "timeout" }`, nigdy z JSON klienta.
  Timeout: 120000 ms, 0 pomyłek i `completed: false`.
- Każde ukończenie jest przed nieukończeniem, także 60 s + 13 pomyłek = 125 s. Ukończeni są porównywani po czasie z karami;
  nieukończeni remisują ze sobą. Ten sam komparator ustala zwycięzcę, ranking i miejsca w turnieju.
- Nowy timeout nie daje rekordu: `record.score` zwraca nieskończoność jako sygnał dla filtra serwera;
  stan JSON i baza zawierają wyłącznie skończone liczby. Ekran pokazuje „Nieukończono”, bez panelu nowego rekordu.
  Przewaga w sekundach jest pokazywana tylko między dwoma ukończonymi wynikami.
- Stare rekordy i detail bez `completed` pozostają historyczne, bez dopisywania statusu i bez przeliczania.
  Sam czas 120000 ms ani wynik z karami nie dowodzi timeoutu; dawny nierozpoznawalny timeout może nadal wyprzedzać nowe ukończenie.
  Serwer ufa klientowi co do czasu i pomyłek (jak w Tabeli Schultego), przebiegu nie sprawdza.
- Postęp rywali: po każdej dobrej cyfrze (poza ostatnią) klient wysyła `{ type: "progress", filled }` (int 1-9, tylko gracz bez wyniku).
  Serwer zapisuje go w `progress` i pokazuje jako pierścień na kropkach graczy (po ich dotknięciu pasek i `4/10`). Wartość nie musi rosnąć
  (po odświeżeniu gracz zaczyna od nowa) i nie wpływa na wynik.
- Limit przez `turn()` ze stałym kluczem: ruch `progress` nie odnawia 120 s, nawet gdy gra już tylko jedna osoba.
- Bez trybów (jedna wielkość planszy), bez notatek w polach.
- Ekran: siatka 4×4 z grubszą linią między blokami, wybrane pole ma obwódkę w kolorze gracza, pod siatką 4 przyciski cyfr.
  Wybór pola rozjaśnia jego wiersz, kolumnę i blok. Dobra cyfra błyska na zielono, a gdy domyka wiersz, kolumnę lub blok, te pola błyskają kolorem gracza.
  Zła cyfra przez 0,9 s stoi w polu w kolorze ostrzeżenia razem z tymi samymi cyframi, z którymi się kłóci (gdy są widoczne), z potrząśnięciem i wibracją 60.
  Lokalny zegar „Twój czas” zawiera już kary.
- Po ostatniej cyfrze wynik idzie od razu na serwer, a ekran gry stoi jeszcze na czas rozbłysku blok po bloku i przechodzi płynnie w wynik
  (0,95 s, dotknięcie skraca, przy ograniczonym ruchu od razu wynik).
- Ekran końcowy: solo jedna duża liczba i rozbicie kary („18,4 s + 1 pomyłka (5 s)”), w pokoju tabela wyników, rozbicie kar przy osobach z pomyłkami i wiersz z przewagą zwycięzcy (tylko gdy jest zwycięzca), bez wykresu.

## 2. Gomoku (`piec-w-rzedzie`)

- Plansza 15×15, dwóch graczy stawia na zmianę; zaczyna `players[0]`.
- Wygrywa 5 lub więcej w linii (poziomo, pionowo, po skosie); dłuższa linia też wygrywa.
- Pełna plansza bez linii = jawny remis: `isOver` zwraca `{ ranking: [oba] }` bez zwycięzcy (wcześniej `{}`, jak gra przerwana).
- Limit czasu: losowe wolne pole.

## 3. Statki (`statki`)

- Tryb wybiera gospodarz w lobby (`modes` w definicji gry, `MODES` w `statki.ts`); nieznany albo brak = `klasyczny` (domyślny).
  Lista jest ułożona od najkrótszej partii do najdłuższej.
  Rewanż gra w tym samym trybie, ranking liczy wszystkie tryby razem.

  | Tryb | Plansza | Flota | Stykanie |
  |---|---|---|---|
  | `szybki` | 8×8 | 4, 3, 2, 2 | nie |
  | `hasbro` | 10×10 | 5, 4, 3, 3, 2 | tak |
  | `klasyczny` | 10×10 | 4, 3, 3, 2, 2, 2, 1, 1, 1, 1 | nie |
  | `flota` (Flota wojenna) | 12×12 | 6, 5, 4, 4, 3, 3, 2, 2 | nie |

- Statki proste. Bez stykania: nie mogą się dotykać, także rogami. Ze stykaniem: nie mogą się tylko nakładać.
- **Faza `placing`** (obaj naraz): serwer losuje każdemu poprawną flotę. `place` podmienia całą flotę (walidacja `isValidFleet`),
  `ready` zamyka ustawianie, `unready` je otwiera z powrotem (dopóki drugi gracz nie jest gotowy). Gdy obaj gotowi, zaczyna się bitwa.
  Limit czasu: `ready` z aktualnym ustawieniem.
- **Faza `battle`**: zaczyna `players[0]`. Pudło oddaje turę, trafienie daje kolejny strzał.
- Zatopienie: pola statku dostają wynik `sunk`, a wszystkie pola dookoła (także po skosie) są oznaczane `around`
  i nie da się już w nie strzelić. W trybie ze stykaniem pól dookoła się nie oznacza (może tam stać inny statek).
- Wygrywa ten, kto zatopi całą flotę przeciwnika. Limit czasu: strzał w losowe nieostrzelane pole.
- Limit przez `turn(state)`: całe rozstawianie ma jeden licznik 90 s (`PLACING_SECONDS`), którego nie odnawia ani `place`,
  ani `ready`, ani `unready` (inaczej dałoby się przeciągać rozstawianie bez końca). W bitwie 60 s od nowa po każdym strzale.
- **Ukrywanie stanu**: `playerView` pokazuje właścicielowi wszystkie jego statki, pozostałym (przeciwnik, obserwator) tylko zatopione.

## 4. Chińczyk (`chinczyk`)

**Ktoś znika.** Kolejka omija osobę, która wyszła. W jej turze przepada też wybór pionka i dodatkowy rzut. Przygaszone pionki zostają na planszy i czekają na powrót na zwykłych zasadach:
można je zbić, a na jej polu startowym dalej są bezpieczne. Po powrocie rzuca, gdy przyjdzie jej kolej. Miejsca na końcu dzielą obecni: gdy pierwszy skończył ktoś, kto potem wyszedł i nie wrócił,
wygrywa następna w rankingu obecna osoba. Klasyczny kończy się, gdy najwyżej jedna obecna osoba nie ma jeszcze kompletu; staje ona w rankingu za tymi, którzy skończyli.

- 2-4 graczy, każdy ma 4 pionki. Tor ma 40 pól, potem 4 pola domku końcowego.
- Pozycje liczone od własnego startu: −1 domek startowy, 0-39 tor, 40-43 domek końcowy. Starty co 10 pól; przy dwóch graczach
  naprzeciw siebie (0 i 20).
- Jedna kostka. Wyjście z domku startowego tylko na 6 (na pozycję 0).
- Ruch musi zmieścić się w torze: nie wolno przeskoczyć pozycji 43. Nie wolno stanąć na własnym pionku (także w domku końcowym).
- W domku końcowym nie wolno przeskakiwać własnych pionków, także wchodząc z toru: żaden własny pionek nie może stać
  na polach 40-43 między pozycją startową a docelową.
- Zbicie: pionki przeciwników stojące na tym samym polu toru wracają do domku startowego.
- Pole startowe jest bezpieczne, gdy stoi na nim pionek właściciela (jego pozycja 0): rywal nie może na nim stanąć
  (ruch niedozwolony, przeskoczyć wolno). Obcy pionek na cudzym polu startowym nie jest chroniony, więc wychodzący go zbija.
- Szóstka daje kolejny rzut, także wtedy, gdy nie było możliwego ruchu. Trzecia szóstka z rzędu kończy turę bez ruchu.
- Gdy gracz nie ma żadnego pionka na torze i nie może się ruszyć, ma do 3 rzutów w turze.
- Jedyny możliwy ruch wykonuje się sam; faza `move` (wybór pionka) jest tylko przy 2+ możliwościach.
  Pionki w domku startowym są nierozróżnialne: ruszyć można tylko pierwszym.
- Gracz kończy, gdy wszystkie 4 pionki są w domku końcowym; trafia do `ranking` i wypada z kolejki (bez dodatkowego rzutu,
  nawet po szóstce). Gra toczy się do pełnego rankingu: gdy zostaje jeden gracz, dopisywany jest na końcu.
- Limit czasu: rzut albo losowy z możliwych pionków. Limit przez `turn(state)`: klucz zmienia się po każdym rzucie i ruchu.

**Tryby** (`MODES`): powyżej opisany jest **Klasyczny** (`klasyczny`, domyślny, 60 s). **Szybki** (`szybki`, 20 s, partia na około 10 minut) zmienia:
- Start: jeden pionek stoi już na pozycji 0, trzy w domku startowym.
- Wyjście z domku startowego na 1 albo 6 (kolejny rzut dalej tylko po szóstce).
- Bez dokładnego rzutu: gdy pozycja + oczka przekracza 43, pionek wchodzi na najdalsze wolne pole domku końcowego
  dalsze niż jego pozycja (gdy takiego nie ma, ruchu nie ma). Własne pionki w domku wolno przeskakiwać.
- Zbicie daje dodatkowy rzut. Wejście pionka z toru do domku końcowego też (zawsze jeden dodatkowy rzut, także po szóstce).
- Koniec: pierwszy gracz z 3 pionkami w domku końcowym wygrywa i partia kończy się od razu. Reszta rankingu:
  więcej pionków w domku końcowym, potem większa suma pozycji. Równa para daje to samo miejsce: `isOver` zwraca wtedy
  `places` (np. 1, 2, 2, 4), a `ranking` trzyma stabilną kolejność graczy. Klasyczny nie ma `places`, bo kończy się pełnym rankingiem.

## 5. Państwa-miasta (`panstwa-miasta`)

**Ktoś znika.** Na osobę, która wyszła, nie czekamy w żadnej fazie. Jej wyjście nie oznacza STOP, ale STOP dany wcześniej zostaje.
To, co wpisała w bieżącej rundzie (także nieoddany szkic), idzie do głosowania i liczy się do powtórzeń. Oddany głos zostaje, a bez głosu nie wlicza się do progu większości.
Po powrocie odzyskuje punkty, szkic i głos i gra od bieżącej fazy. Za rundy, w których nic nie wpisała, ma 0 punktów.

- 2-6 graczy, 5 rund. Każda runda na inną literę z `ABCDEFGHIJKLMNOPRSTUWZ` (bez powtórek w partii). Ł nie losuje się:
  z państw jest na nią tylko Łotwa, więc kategoria Państwo byłaby w tej rundzie systemowo słabsza. Dawne partie z Ł zostają bez zmian.
  `playerView` wysyła litery przyszłych rund jako puste; `nonce` w stanie służy tylko do montowania komponentu od nowa przy rewanżu.
- Kategorie: Państwo, Miasto, Zwierzę, Roślina, Rzecz, Imię. Odpowiedź do 30 znaków.
- **Pisanie (`write`, 90 s)**: wszyscy naraz. Ruch `write` z `done: false` to szkic zapisywany w tle; `done: true` oddaje kartkę.
  Pierwsze oddanie kartki (z kompletem albo bez) to STOP: licznik reszty startuje od nowa na 7 s.
  Po czasie serwer oddaje za gracza jego ostatni szkic.
- **Głosowanie (`vote`, 45 s)**: każdy raz wysyła listę odrzucanych odpowiedzi (nie swoich). Odpowiedź odpada, gdy odrzuci ją
  ponad połowa pozostałych głosujących (kto nie zdążył przed limitem, głosuje „nic nie odrzucam”). Odpowiedź pusta albo na złą literę odpada sama (Ł to inna litera niż L). Limit czasu: nic nie odrzucam.
- **Punkty za kategorię**: 15 jedyna ważna odpowiedź w kategorii, 10 ważna i unikalna, 5 powtórzona, 0 brak lub odrzucona.
  Powtórki porównuje `normalize`: bez wielkości liter, polskich znaków i nadmiarowych spacji.
- **Podsumowanie (`summary`, 20 s)**: następna runda, gdy wszyscy klikną „Dalej” (`next`) albo minie czas. Po 5. rundzie od razu koniec.
- Wygrywa suma punktów; przy remisie na górze nie ma zwycięzcy.
- **Ukrywanie stanu**: w pisaniu każdy widzi tylko swój szkic, w głosowaniu tylko swój głos; potem wszystko jest jawne.
- Limit przez `turn(state)`: klucz `faza:runda:stop`, więc licznik startuje od nowa przy zmianie fazy, rundy i przy STOP. W kluczu nie ma id gracza, bo po powrocie jest nowe.

## 6. Kampus Tour (`kampus-tour`)

**Ktoś znika.** Tury osoby, która wyszła, od razu rozgrywa zegar: rzuca, odkrywa karty i płaci, ale niczego nie kupuje ani nie rozbudowuje, a przy długu sprzedaje najtańsze pola. Jej pola działają jak dotąd: płaci się na nich czynsz i można je wykupić. Kto wróci, gra dalej tym, co mu zostało.

2-4 graczy (limit 4 to decyzja, nie przeoczenie), 6 postaci do wyboru. Balans ekonomii i jego historia: podsekcja „Balans” na końcu tej sekcji.

### Plansza (32 pola, indeksy zgodnie z ruchem wskazówek zegara)

| Pola | Co |
|---|---|
| 0 | Początek |
| 1, 2 | grupa 0, cena 10: Automat z kawą, Automat z przekąskami |
| 3, 4, 6 | grupa 1, cena 15: Biblioteka PRz, Hala sportowa PRz, Rektorat |
| 5, 13, 21 | Karty Dziekanatu |
| 7, 29 | Ksero, Stołówka (cena 30, czynsz z rzutu) |
| 8, 9, 10 | grupa 2, cena 20: Wydziały Mechaniczny, Elektryczny, Chemiczny |
| 11 | Kolokwium |
| 12, 14, 15 | grupa 3, cena 25: Hala Podpromie, Stadion Stali, Zalew Rzeszowski |
| 16 | Juwenalia |
| 17, 18, 19 | grupa 4, cena 30: Ulica 3 Maja, Galeria Rzeszów, Millenium Hall |
| 20, 22, 23 | grupa 5, cena 35: Kino, Kręgielnia, Klub studencki |
| 24, 25, 26 | grupa 6, cena 40: Bulwary nad Wisłokiem, Okrągła kładka, Pomnik Czynu Rewolucyjnego |
| 27 | Bilet MPK |
| 28 | Opłata za akademik (15 zł do banku) |
| 30, 31 | grupa 7, cena 50: Zamek Lubomirskich, Rynek |

### Start i tura
- Gotówka: 200 zł + 20 zł za każde dalsze miejsce w kolejce (wyrównuje przewagę pierwszego ruchu).
- Faza `pick`: wszyscy naraz wybierają postać, każda tylko raz. Potem tury po kolei od `players[0]`.
- Rzut dwiema kośćmi, ruch o sumę. Przejście przez Początek (albo stanięcie na nim) daje 40 zł kieszonkowego.
- Dublet daje kolejny rzut po rozliczeniu pola. Trzeci dublet z rzędu: od razu na Kolokwium, bez ruchu.
- Fazy po rzucie: `card`, `buy`, `buyout`, `build`, `sell`, `juwenalia`; po rozliczeniu `finish` (kolejny rzut po dublecie albo następny gracz).

### Pola do kupienia
- Wolne pole: faza `buy`, jeśli gracza stać (`buy` albo `skip`). Nie stać: nic się nie dzieje.
- Własne pole (także zaraz po kupnie lub wykupieniu): faza `build`, jeśli jest co budować i stać na kolejny poziom.
- Cudze pole: czynsz dla właściciela, potem ewentualnie wykupienie.

### Czynsz (P = cena pola)
- Bez budynków: P/10 (zaokrąglone); komplet grupy podwaja.
- Z budynkami, poziomy 1-4: 0,4P / P / 2P / 4P (zaokrąglone). Mnożnik za komplet już się nie dolicza.
- Ksero i Stołówka: suma oczek × 2 przy jednym polu, × 5 przy obu. Nie da się na nich budować.
- Juwenalia na polu mnożą czynsz (patrz niżej); karta „Nocny autobus MPK” dodatkowo × 2.

### Budowa
- Tylko na polu, na którym gracz właśnie stoi. Jednym ruchem `build` można wskoczyć o kilka poziomów.
- Poziomy 1-3 kosztują po P/2 (zaokrąglone), poziom 4 (landmark) kosztuje P.
- Bez kompletu grupy najwyżej poziom 2; poziom 3 i landmark tylko z kompletem.
- Utrata kompletu (wykup, sprzedaż pola z grupy) nie zrzuca poziomów: postawiony poziom 3 zostaje i daje swój czynsz,
  ale wyżej można budować dopiero po odzyskaniu kompletu.

### Wykupienie (`buyout`)
- Po zapłaceniu czynszu można wykupić cudze pole za 2 × wartość (cena + koszt postawionych budynków); pieniądze dostaje właściciel,
  budynki zostają. Juwenalia na wykupionym polu też zostają (pole nie wraca do banku); przepadają dopiero przy sprzedaży bankowi albo bankructwie.
- Nie dotyczy landmarków. Oferta jest tylko, gdy gracza stać, i nie ma jej, gdy na czynsz trzeba było sprzedawać pola.

### Dług, sprzedaż, bankructwo
- Gdy gotówki brakuje na czynsz, opłatę lub kartę, a gotówka + sprzedaż pól wystarczy: faza `sell`. Gracz sprzedaje pola bankowi
  za połowę wartości (zaokrąglone w dół, razem z budynkami), aż starczy; dług spłaca się sam.
- Gdy nawet sprzedaż wszystkiego nie wystarczy: bankructwo. Gotówka idzie do wierzycieli (po równo, reszta przepada),
  pola wracają do banku bez budynków.
- Pole, które wraca do banku, traci Juwenalia.

### Pola specjalne
- **Kolokwium** (pole 11): samo stanięcie na nim nic nie robi. Trafia się tam przez trzeci dublet albo kartę „Spóźnienie na zajęcia”:
  pionek idzie na pole 11 bez kieszonkowego i tura się kończy. W następnej turze gracz rzuca:
  - ma kartę „Zaliczenie w pierwszym terminie”: zużywa ją (wraca na spód talii) i rusza się normalnie, dublet daje kolejny rzut,
  - dublet: zdaje, rusza się o oczka, ale bez dodatkowego rzutu,
  - inaczej: traci tę turę; w kolejnej jest już wolny.
- **Juwenalia** (pole 16): gracz, który ma choć jedno pole, wybiera własne pole z mnożnikiem czynszu. Pierwsze Juwenalia w partii × 2,
  kolejne × 3, × 4 itd. (licznik wspólny dla wszystkich). Naraz tylko jedno pole: nowe Juwenalia zastępują stare.
- **Bilet MPK** (pole 27): tura kończy się od razu (także po dublecie). W następnej turze zamiast rzutu można `travel` na dowolne
  inne pole: bez kieszonkowego za Początek, bez dodatkowego rzutu; kości są rzucane tylko po to, żeby policzyć czynsz
  za Ksero i Stołówkę. Zwykły rzut zużywa niewykorzystany bilet.
- **Opłata za akademik** (pole 28): 15 zł do banku.

### Karty Dziekanatu (18 kart, `CARDS`)
- Talia tasowana w `setup`. Karta jest dobierana z wierzchu (faza `card`), efekt działa po ruchu `card` (odkrycie), karta wraca na spód.
  „Zaliczenie” zostaje u gracza do użycia; po bankructwie gracza jego Zaliczenia wracają na spód talii.
- Gotówka z banku: +30, +20, +15, +25. Do banku: −30, −10, −20.
- Korepetycje: każdy płaci graczowi 5 zł, ale najwyżej tyle, ile ma (nie wpędza w dług).
- Składka na imprezę: gracz płaci każdemu po 5 zł.
- Remont w akademiku: 5 zł za każdy poziom budynków, 20 zł za każdy landmark.
- Spóźnienie na zajęcia: na Kolokwium. Zaliczenie w pierwszym terminie: karta do zachowania.
- Zgubiona legitymacja: 3 pola wstecz (bez kieszonkowego), pole jest rozliczane.
- Idź na: Początek (0), Rynek (31), Juwenalia (16), Automat z kawą (1). Ruch do przodu, mijając Początek dostaje się kieszonkowe,
  pole docelowe jest rozliczane.
- Nocny autobus MPK: na najbliższe Ksero albo Stołówkę do przodu, właścicielowi podwójny czynsz.

### Koniec gry
- **Bankructwo**: zostaje jeden gracz.
- **Monopol**: 3 pełne grupy kolorów (Ksero i Stołówka się nie liczą) kończą grę od razu; monopolista wygrywa niezależnie od majątku.
- **Limit**: po 20 rundach wygrywa największy majątek (gotówka + wartość pól z budynkami); przy równym majątku na górze remis bez zwycięzcy.
- Ranking: żyjący według majątku (monopolista pierwszy), potem bankruci od ostatniego do pierwszego.

### Limit tury i widok
- `timeoutMove`: `pick` losowa wolna postać; `buy`, `build`, `buyout` pominięcie; `juwenalia` najdroższe własne pole;
  `card` odkrycie; `sell` najtańsze pole; w pozostałych rzut (czyli Bilet MPK przepada).
- `playerView` ukrywa kolejność talii (zostaje `deckSize`). `events` to 4 ostatnie zdarzenia, UI zamienia je na tekst.
- `stats` (majątek co rundę, zapłacony czynsz, dochód z pól, dublety) służy tylko ekranowi podsumowania. Czynsz liczy się w kwocie faktycznie oddanej:
  bankrut oddaje tylko swoją gotówkę i tyle trafia do statystyk (i zdarzenia `rent`); sama wypłata się nie zmienia.

### Balans

start 200 zł (+20 zł za każde dalsze miejsce), kieszonkowe 40 zł, czynsz P/10 (cała grupa x2), z budynkami 0,4P / P / 2P / 4P; bez kompletu grupy do poziomu 2 (poziom 3 i landmark z kompletem), jazda Biletem MPK bez kieszonkowego. Zmiany po 4 partiach testowych (2026-10-07): poziom 3 od pierwszej tury i czynsze 60-100 zł przy pustych kieszeniach dawały szybkie bankructwa, a MPK zamieniał się w darmowy komplet. Do sprawdzenia w kolejnych partiach; jeśli monopol dalej będzie łatwy przez grupy dwupolowe, liczyć tylko grupy trzypolowe.

Druga nazwa w grupie „Rano” jest robocza (Automat z przekąskami).

## 7. Memory (`memory`)

**Ktoś znika.** Kolejka omija osobę, która wyszła, a karta, którą odkryła bez pary, od razu wraca na odwrót. Zebrane pary zostają na planszy i czekają na powrót.
Pudło leży do następnego odkrycia jak zwykle, także gdy wyjdzie jego autor albo osoba, na którą przeszła tura. Wyjście w swojej turze daje następnej osobie pełny limit; wyjście kogoś innego i powrót nie zmieniają kolejki ani zegara.

- 2-6 graczy, wspólna plansza zakrytych kart, na każdej jeden z 18 symboli (`SYMBOLS`), każdy symbol dokładnie na dwóch kartach.
- Tryb wybiera gospodarz w lobby (`MODES` w `memory.ts`); nieznany albo brak = `srednia`. Ranking liczy wszystkie tryby razem.

  | Tryb | Plansza | Pary |
  |---|---|---|
  | `mala` (Mała) | 4×4 | 8 |
  | `srednia` (Średnia) | 4 kolumny × 6 rzędów | 12 |
  | `duza` (Duża) | 6×6 | 18 |

- `setup` losuje z 18 symboli tyle, ile par, i tasuje karty. Zaczyna `players[0]`.
- Jeden ruch `{ card }` (indeks karty): odkrycie zakrytej karty. Nie można odkryć karty zebranej ani drugi raz pierwszej karty tury.
- Pierwsza karta tury zostaje odkryta (`first`). Druga karta:
  - **para**: obie karty zostają odkryte u gracza (`owner`), ten sam gracz rusza dalej,
  - **pudło**: tura od razu przechodzi na następnego gracza, a `miss` trzyma indeksy obu kart do następnego odkrycia (ich symbole są wtedy w `faces`).
    Ekran pokazuje je przez 1,5 s (`MISS_MS` w `Memory.tsx`) albo krócej, jeśli następny gracz odkryje kartę wcześniej.
- Koniec, gdy wszystkie pary są zebrane. Wygrywa najwięcej par (`rankResults`); remis na pierwszym miejscu = bez zwycięzcy.
- Limit 60 s na każde odkrycie. Limit czasu: losowa zakryta karta.
- **Ukrywanie stanu**: `playerView` jest taki sam dla wszystkich (także obserwatora) i zawiera symbole tylko kart zebranych,
  `first` i `miss`. Symbol z `miss` zostaje w widoku także po zakryciu kart na ekranie (każdy go już widział).

## 8. Turniej (`turniej`)

Seria mini-gier puszczana po kolei w jednym pokoju. To nie jest gra z rejestru `GAMES`: każda gra turnieju to zwykła partia mini-gry
(instrukcja, limit, wynik i ranking jak w sekcji 1), a pokój sumuje punkty. Zasady w `turniej.ts`, przebieg w `LobbyRoom.ts`.

- Gracze: wszyscy z miejscem (1-6). Nowa osoba dołączająca w trakcie ogląda. Powrót uczestnika serii opisuje §2.4 KONCEPT.md.
- Konfiguracja `{ length, must, skip }` (sprawdza ją `cleanConfig`). Liczbę gier ustawia gospodarz (wiadomość pokoju `pickTournament`),
  a gry zaznacza **każdy w pokoju**, także oglądający (wiadomość `markGame`: jedna gra na raz, `must`, `skip` albo `any`, funkcja `mark`).
  Lista jest wspólna i wygrywa ostatnie zaznaczenie; spory gracze rozstrzygają między sobą, aplikacja ich nie rozsądza.
  Każda zmiana kasuje gotowość gości. Pokój pamięta, kto ostatni zaznaczył grę (`markedBy` w `RoomView`), i ekran pokazuje przy niej kropkę w kolorze tego gracza.
  - `length`: liczba gier, od `MIN_LENGTH` (3) do liczby niewykluczonych mini-gier, domyślnie `DEFAULT_LENGTH` (8); wartość spoza zakresu jest przycinana,
  - `must`: gry, które będą na pewno; gdy jest ich więcej niż `length`, długość rośnie do ich liczby,
  - `skip`: gry wykluczone; po wykluczeniu muszą zostać co najmniej 3 gry,
  - nieznane `id`, gra jednocześnie w `must` i `skip` albo niecałkowita długość: konfiguracja odrzucona.
- Losowanie na starcie (`draw`): wszystkie `must` i losowe z reszty puli, bez powtórzeń, w potasowanej kolejności.
- Punkty za grę (`gamePoints`): liczba graczy ze ściśle gorszym miejscem. Przy 4 graczach bez remisów 3/2/1/0, remisujący dostają tyle samo.
  Miejsca z remisami podaje `places` mini-gry (`rankPlaces` w core.ts). Gra przerwana (np. przez błąd) daje wszystkim 0.
- Tabela (`standings`): suma punktów malejąco, potem liczba wygranych gier. Wygrana gra to samodzielne 1. miejsce przy 2+ graczach.
  Numer miejsca (`tablePlaces`): identyczna para punkty/wygrane to to samo miejsce (np. remis po dogrywce: 1., 1.); punktów to nie zmienia.
- Między grami: wyniki gry i tabela; następna gra rusza, gdy wszyscy grający klikną „Dalej”, najpóźniej po `NEXT_SECONDS` (15 s).
- Koniec po ostatniej grze. Zwycięzcą jest samodzielny lider tabeli (punkty, potem wygrane gry). Przy remisie na szczycie dolosowywana jest
  jedna gra dogrywki: spoza rozegranych i wykluczonych, a gdy takich nie ma, dowolna niewykluczona. Po dogrywce remis zostaje bez zwycięzcy.
  Turniej solo nie ma zwycięzcy ani dogrywki.
- **Ktoś znika.** Przy dwóch lub więcej pozostałych osobach bieżąca gra trwa dalej, przy jednej przepada bez punktów. Kto opuścił grę, nie dostaje za nią punktów i nie daje ich innym.
  Do końca serii może wrócić z wcześniejszymi punktami: do tej samej gry od razu, w przerwie od następnej, a w trakcie gry, która ruszyła bez niego, najpierw ją ogląda. Nie blokuje „Dalej”.
  Tabela, dogrywka i zwycięzca dotyczą obecnych, więc nieobecny lider nie wygrywa. Kto wrócił w trakcie ostatniej gry, stoi w tabeli końcowej z tym, co zdobył wcześniej.
- Zakończyć turniej przed czasem może tylko gospodarz. Rewanż po turnieju losuje gry od nowa z tą samą konfiguracją.
- Ranking w SQLite: pojedyncze gry zapisują się jak poza turniejem, zwycięzca turnieju dodatkowo pod `id` `turniej`.

## 9. Kalambury (`kalambury`)

**Ktoś znika.** Osoba, która wyszła, nie zgaduje i nikt na nią nie czeka: runda kończy się, gdy zgadli albo spasowali wszyscy obecni. Punkty za wcześniejsze trafienie zostają, także rysującemu.

- Wyjście rysującego w trakcie rysowania kończy rundę odsłoną bez punktów dla kogokolwiek (`broken`), także za wcześniejsze trafienia. Przed wyborem hasła nie ma czego odsłaniać, więc od razu wybiera następna osoba.
- Kolejka omija nieobecnych. Każda kolejka mija raz: kto wróci przed swoją, rysuje normalnie, a opuszczona albo przerwana przepada. Partia nigdy nie ma więcej rund niż na starcie.
- „Runda 2/3” liczy tylko rundy, które się odbywają (`playerView`), a w stanie `round` dalej wskazuje kolejkę i jej hasła. Gdy nikt obecny nie ma już kolejki, partia się kończy.
- Wracający w trakcie rysowania zgaduje dalej i nie poznaje hasła.

- 2-6 graczy. Rysuje się po kolei: w rundzie `r` rysuje `players[r % n]`, reszta zgaduje. Tryb wybiera gospodarz w lobby
  (`MODES` w `kalambury.ts`): `krotka` (Krótka, każdy rysuje raz, domyślna) albo `dluga` (Długa, każdy rysuje dwa razy).
- Hasła: `WORDS` w `kalambury-dane.ts`, ogólne jednowyrazowe rzeczowniki. `setup` losuje 3 hasła na każdą rundę, w całej partii bez powtórek.
  `nonce` w stanie służy tylko do montowania komponentu od nowa przy rewanżu.
- **Wybór (`choose`, 15 s)**: rysujący wybiera jedno z trzech haseł rundy (`{ type: "choose", index }`, 0-2). Limit czasu: pierwsze hasło.
- **Rysowanie (`draw`, 2 × 40 s)**: dwie połowy (`half` 0 i 1), każda z własnym limitem `HALF_SECONDS` (40 s).
  - ekran pokazuje jeden pasek 80 s na całe rysowanie (w pierwszej połowie dolicza drugą); podział widać tylko po odsłoniętej literze (pojawia się od razu, bez animacji i bez wibracji),
  - pierwsza połowa kończy się ruchem `{ type: "hint" }` wykonywanym przez serwer za rysującego po limicie.
    `validateMove` dopuszcza go wyłącznie w `draw`, przy `half: 0`, za rysującego i z zaufanym kontekstem `source: "timeout"`.
    Klient, także rysujący, nie może odsłonić litery wcześniej. Brak kontekstu oznacza klienta; `source` w treści ruchu
    nie zmienia źródła walidacji. Hint odsłania jedną losową literę hasła (`rng`, indeks w `revealed`), ustawia `half: 1`
    i zmienia klucz `turn` na drugą połowę. Kolejny hint odpada, także od timeoutu.
  - rysujący wysyła kreski: `{ type: "line", points, start, color }`, gdzie `points` to płaska lista par x, y (liczby całkowite 0-1000,
    parzysta długość, 2-200 liczb w ruchu); `start: true` zaczyna nową kreskę, `false` dokleja punkty do ostatniej (bez kreski odpada).
    `color` to indeks palety 0-5 (`INKS`: biały, żółty, zielony, niebieski, brązowy, gumka); liczy się tylko przy `start`, doklejone punkty
    mają kolor swojej kreski. Gumka (`ERASER`, 5) to kreska w kolorze płótna, grubsza od zwykłej; dla zasad to zwykły kolor.
    Cały rysunek ma najwyżej `MAX_POINTS` (2000) punktów; ruch, który by go przekroczył, odpada. Ekran wysyła kreski paczkami co 200 ms (`SEND_MS`), a cały rysunek jest w stanie gry, więc odświeżenie niczego nie gubi.
    `{ type: "undo" }` usuwa ostatnią kreskę, `{ type: "clear" }` czyści rysunek (bez kresek odpada) i odkłada go do `cleared`.
    `undo` przy pustym rysunku przywraca odłożony (`cleared`), więc przypadkowe „Wyczyść” da się cofnąć;
    bez kresek i bez odłożonego rysunku `undo` odpada. Odłożony rysunek zna tylko rysujący.
  - zgadujący wysyła `{ type: "guess", text }` (do 30 znaków, po obcięciu spacji niepusty). Hasło porównuje `normalize`:
    bez wielkości liter, polskich znaków i nadmiarowych spacji. Trafienie dopisuje gracza do `guessed` (treść nie trafia nigdzie),
    pudło trafia do czatu rundy (`chat`), który widzą wszyscy. Najwyżej `MAX_GUESSES` (30) pudeł na gracza w rundzie.
    Kto zgadł albo spasował, nie strzela dalej. Rysujący nie zgaduje.
  - `{ type: "pass" }`: zgadujący rezygnuje z rundy (w obu połowach). Limit drugiej połowy: `pass` za każdego, kto jeszcze nie zgadł.
  - `waitingFor`: w pierwszej połowie rysujący (to jego limit kończy się literą), w drugiej zgadujący, którzy nie zgadli ani nie spasowali.
    Runda kończy się, gdy wszyscy zgadujący zgadli albo spasowali, w dowolnej połowie.
- **Punkty rundy**: zgadujący według kolejności trafień 10, 8, 6, 5, 4 (`GUESS_POINTS`), rysujący 3 za każdego, kto zgadł (`DRAWER_POINTS`).
- **Odsłona (`reveal`, 6 s)**: hasło, kto zgadł i punkty rundy. Następna runda, gdy wszyscy klikną „Dalej” (`next`) albo minie czas.
  Po ostatnim rysowaniu od razu koniec (`over`); hasło i rysunek ostatniej rundy zostają w widoku.
- Wygrywa suma punktów; przy remisie na górze nie ma zwycięzcy.
- **Ukrywanie stanu**: listy haseł nie ma w widoku. W wyborze trzy hasła (`choices`) widzi tylko rysujący, a w rysowaniu hasło (`word`)
  zna tylko rysujący; reszta i obserwator dostają `hint` (każda litera jako „_”, odsłonięta litera jawnie, spacje zostają). Od odsłony hasło jest jawne.
- Limit przez `turn(state)`: klucz `faza:runda:połowa`, więc licznik startuje od nowa przy zmianie fazy, rundy i połowy, a nie przy kresce ani strzale.

## 10. Labirynt (`labirynt`)

**Ktoś znika.** Kolejka omija osobę, która wyszła. Jej ścianki i przygaszony pionek zostają na swoich miejscach i czekają na powrót, ale pionek nie zajmuje pola:
wchodzi się na nie zwykłym krokiem, a nie przeskakuje, bo pionek, którym nikt nie ruszy, mógłby zamknąć reszcie jedyną drogę. Po powrocie znów zajmuje pole. Jeśli stoi na nim już ktoś inny,
oba pionki stoją razem, dopóki jeden się nie ruszy. Ścianka nadal musi zostawić tej osobie drogę do celu. Gdy ktoś dojdzie do mety, reszta obecnych dzieli drugie miejsce.

- Tryb wybiera gospodarz w lobby (`MODES` w `labirynt.ts`); nieznany albo brak = `klasyczny`.

  | Tryb | Plansza | Ścianki na gracza (2 / 3 / 4 os.) |
  |---|---|---|
  | `klasyczny` | 9×9 | 10 / 7 / 5 |
  | `szybki` | 7×7 | 6 / 4 / 3 |

- Pionki startują na środku krawędzi, kolejność miejsc zgodnie z ruchem wskazówek zegara: `players[0]` na dole,
  przy 2 osobach drugi u góry, przy 3-4 kolejni po lewej, u góry i po prawej. Cel: dowolne pole przeciwległej krawędzi. Zaczyna `players[0]`.
- W turze jeden ruch: krok pionkiem (`step`) albo ścianka (`wall`).
- Krok: o jedno pole w pionie lub poziomie, nie przez ściankę. Gdy na sąsiednim polu stoi pionek, przeskakuje się go prosto;
  jeśli za nim jest ścianka, krawędź albo inny pionek, wolno stanąć skośnie obok niego (z jego pola, nie przez ściankę). Nad dwoma pionkami się nie skacze.
- Ścianka ma długość 2 pól i zaczepia się w punkcie przecięcia linii (`x`, `y` od 0 do rozmiaru − 2), poziomo (`h`, między wierszami `y` i `y+1`,
  kolumny `x` i `x+1`) albo pionowo (`v`). Nie może nachodzić na inną ani krzyżować się z nią (ten sam punkt, druga orientacja)
  i nie może odciąć żadnemu graczowi drogi do celu (pionki nie zasłaniają drogi). Ścianki z puli się kończą.
- `pass` tylko wtedy, gdy pionek nie ma żadnego kroku (możliwe przy 3-4 osobach).
- Koniec: pierwszy, kto stanie na polu celu, wygrywa (także przy 3-4 osobach, bez pełnego rankingu). Remisu nie ma.
- Limit czasu: przekazany `rng` losuje jeden z legalnych kroków pionka, w tym przeskok lub krok skośny.
  Nie musi to być najkrótsza droga do celu. Po czasie nie stawia się ścianek; `pass` tylko wtedy, gdy nie ma żadnego kroku.
- Nic nie jest ukryte: widok to cały stan.
- Ekran: dotknięcie pola z kropką tylko wybiera krok (duch pionka); ruch wysyła „Idź w górę” / „Przeskocz w lewo” / „Idź w prawo i w dół”
  (kierunek tak, jak widzi go gracz) albo drugie dotknięcie tego samego pola. Ścianka jak dotąd: podgląd, „Obróć”, „Postaw”.

## 11. Podróbka (`podrobka`)

**Ktoś znika.** Kto wyszedł, nie gra do końca bieżącej rundy: nikt na niego nie czeka, brak jego odpowiedzi nie anuluje rundy, a niezatwierdzony tekst zostaje tajny.
Odpowiedź i głos zatwierdzone przed wyjściem zostają, ale tej osoby nie można już wskazać. Wyjście Podróbki przed odsłoną od razu anuluje rundę i ją odsłania.
W następnych rundach osoba poza grą nie jest Podróbką: jej rolę losuje się spośród obecnych. Kto wrócił, gra od następnej rundy z dawnymi punktami.
Do głosowania trzeba trzech osób. Gdy w rundzie zostają dwie i nie obie zagłosowały, runda jest anulowana, a gdy tylko dwie zostają w partii, kończy się ona od razu z dotychczasowymi punktami (to zwykły wynik, nie walkower).
Rozłączony bez wyjścia zostaje w partii. Bez odpowiedzi odpada tylko z bieżącej rundy, a od następnej gra dalej; na jego odpowiedź czekamy co rundę do końca limitu.

Gra w wykrywanie osoby z innym pytaniem. Każdy odpowiada na prywatne pytanie, jedna losowa osoba (Podróbka) dostaje inne, ale podobne.
Po ujawnieniu pytania większości i wszystkich odpowiedzi gracze tajnie głosują na podejrzanego. Wersja 1 bez czatu, głosu, własnych pytań, AI, drużyn,
trybów (`modes` brak), eliminacji i integracji z turniejem. Najlepiej gra się przy stole albo na zewnętrznej rozmowie głosowej; bez rozmowy można głosować
na podstawie samych odpowiedzi.

- 3-6 graczy, `ROUNDS = 6` rund w partii. Stałe w `podrobka.ts` (w `index.ts` z przedrostkiem `PODROBKA_`): `ROUNDS = 6`, `WRITE_SECONDS = 30`,
  `VOTE_SECONDS = 60`, `SUMMARY_SECONDS = 15`, `ANSWER_MAX = 30`. Stan ma też `nonce` z `rng` w `setup`; każdy ruch niesie `nonce` i numer rundy,
  więc stary ruch nie trafi do nowej rundy ani do rewanżu.
- Obserwatorzy i osoby bez miejsca oglądają. Nikt nie rusza w osobnej turze, kolejność graczy to kolejność `players`.

### Losowanie

- Serwer tasuje pulę par przez `shuffle` z `core.ts` i bierze `ROUNDS` par: w partii nie ma powtórzeń pary. Dla każdej pary losuje kierunek,
  czyli które z dwóch pytań dostanie większość.
- W każdej rundzie jest dokładnie jedna Podróbka, wybierana jednakowo prawdopodobnie spośród graczy. Role losuje się niezależnie w każdej rundzie:
  można być Podróbką kilka razy w partii albo wcale. Nie ma rotacji ani zasady „każdy raz”, bo zdradzałaby późniejsze role.
- Losowość wyłącznie z `rng`; ten sam seed daje ten sam stan.
- Pula to 60 ręcznie przygotowanych par (`podrobka-dane.ts`): stabilne `id`, dwa różne pytania do 90 znaków (jednostki UTF-16) i wspólna wskazówka
  formatu odpowiedzi do 30 znaków (np. „Liczba”). Po 20 par liczbowych, o przedmiotach i jedzeniu oraz o miejscach i codziennych sytuacjach;
  kategorie służą redakcji i nie są wysyłane. Obie wersje pary mają być grywalne, odpowiedzi tego samego rodzaju i nakładające się,
  bez oczywistego zdradzenia roli jednostką czy rzędem wielkości, pytania proste i niewrażliwe. Pula nie jest sekretem (jest w kodzie współdzielonym z frontendem);
  gwarancja dotyczy tylko niewysyłania przydziału, cudzych szkiców i głosów.

### Fazy

Fazy: `write`, `vote`, `summary`, `over`. Limity liczy serwer od wejścia w fazę; szkic, odpowiedź ani głos ich nie odnawiają.
Klucz `turn()` to `nonce:runda:faza`. Po końcu `waitingFor = []`, limit 0.

**A. Odpowiedzi (`write`, 30 s)**
- Każdy widzi tylko swoje pytanie, wskazówkę formatu, jedno pole odpowiedzi i „Gotowe”. Podczas pisania nikt nie wie, czy jest Podróbką.
  Wspólny komunikat: „Odpowiedz na swoje pytanie. Jedna osoba dostała inne.”
- Odpowiedź to krótki tekst do `ANSWER_MAX = 30` jednostek UTF-16 (tyle samo w Zod i `maxLength`). Serwer usuwa zewnętrzne białe znaki i sprowadza ciągi
  białych znaków do pojedynczej spacji; zachowuje polskie litery i wielkość liter i nie ocenia prawdziwości.
- Ruch `write { nonce, round, answer, done }`. Szkic (`done: false`) zapisuje tekst bez kończenia pisania, może być pusty, nie zmienia `waitingFor`
  i nie odnawia czasu. Klient wysyła go co najwyżej co 500 ms przy zmianie. „Gotowe” (`done: true`) wysyła aktualny tekst, nie czeka na szkic
  i po przyjęciu blokuje edycję; pustej odpowiedzi klient zatwierdzić nie może.
- Lokalny tekst, którego klient nie wysłał, nie jest ruchem. Po limicie serwer zatwierdza ostatni zapisany szkic (timeout, `source: "timeout"`);
  puste zatwierdzenie jest legalne wyłącznie z tym kontekstem, klient nie może się pod nie podszyć. Niewysłane ostatnie znaki mogą przepaść.
- Gdy wszyscy zatwierdzili: przejście do `vote`. Kto ma pustą odpowiedź (np. uśpiony telefon), odpada z tej rundy: nie głosuje i nie można go wskazać.
  Jeśli pusta jest odpowiedź Podróbki albo zostają mniej niż trzy odpowiedzi, **runda jest anulowana**: wszyscy 0 pkt,
  bez głosowania, od razu `summary` z jawnym powodem „Brak odpowiedzi: …”. Anulowana runda zużywa jedną z `ROUNDS`.
- Po wysłaniu gracz widzi własne pytanie i odpowiedź oraz „Czekamy na: …”.

**B. Głosowanie (`vote`, 60 s)**
- Wszyscy, także obserwator, widzą pytanie większości i wszystkie odpowiedzi podpisane nickami. Uczestnik może dodatkowo zajrzeć do własnego wcześniejszego
  pytania (Podróbka tak rozpoznaje swoją rolę). Pytanie Podróbki nie jest jeszcze publiczne. W instrukcji prosimy, by bronić odpowiedzi, a nie cytować
  prywatne pytanie. To wspólny czas na rozmowę i wybór, bez osobnego odliczania dyskusji.
- Ruch `vote { nonce, round, target }`. Każdy grający, także Podróbka, wskazuje jednego innego gracza. Nie wolno głosować na siebie, obserwatora
  ani id spoza partii. Wybór lokalny można zmieniać do „Gotowe” i nie jest ruchem; zatwierdzony głos jest nieodwołalny.
- Jawne jest tylko, kto już zagłosował, nie na kogo. Po wszystkich decyzjach natychmiast następuje odsłona.
- Po limicie brak głosu to wstrzymanie (`target: null`), bez losowania oskarżenia. Wstrzymanie zatwierdza tylko serwer z kontekstem timeoutu;
  niezatwierdzony wybór lokalny nie jest głosem.

**C. Odsłona (`summary`, 15 s)**
- Pokazuje oba pytania, Podróbkę, wszystkie odpowiedzi i głosy, przyrost punktów i sumy. Punkty liczą się raz, przy wejściu w odsłonę, nie przy „Dalej”.
- Ruch `next { nonce, round }`: gotowość. „Dalej” od wszystkich albo timeout (`next` za każdego, kto jeszcze nie kliknął) otwiera kolejną rundę.
- Po ostatniej rundzie stan przechodzi od razu w `over` bez `summary` i bez `next`; jej odsłona zostaje widoczna bez limitu.

### Wykrycie i punktacja

- **Wykrycie**: Podróbka jest wykryta, gdy dostała **samodzielnie najwięcej głosów i co najmniej 2**. Nie potrzeba większości bezwzględnej.
  Remis na prowadzeniu to brak wykrycia, bez dogrywki. Gdy najwięcej głosów dostała inna osoba, Podróbka również uciekła.
- Zwykły gracz dostaje **2 pkt** za własny głos na Podróbkę, także gdy grupa jej nie wykryła.
- Podróbka dostaje **3 pkt** za uniknięcie wykrycia, pod warunkiem oddania własnego głosu. Wykryta albo wstrzymana dostaje 0. Jej głos wlicza się
  do głosów, ale nie daje punktów za wskazanie kogokolwiek.
- Pozostali i wstrzymujący się dostają 0. Wszyscy bez głosu to 0 dla wszystkich. Runda anulowana: 0 dla wszystkich.
- Zakres sumy na gracza to 0-18 (`ROUNDS * 3`). Punktacja 2/3 jest propozycją startową, nie wynikiem pomiaru.

### Koniec partii

- Wygrywa największa suma. Równe sumy dają wspólne miejsca także na dalszych pozycjach (`places` przez `rankPlaces`, `isOver` przez `rankResults`).
  Remis na szczycie to brak zwycięzcy, bez rozstrzygania szybkością ani rolą.
- Ekran końcowy: pełny ranking, tabela punktów z sześciu rund (anulowane rundy oznaczone, nie tylko zerem) i rozwijana historia odsłon.
- Wygrana trafia do rankingu gier głównych pod `podrobka`. Brak `record`, rekordów solo, wyzwania dnia i turnieju.

### Limity i skończoność

- `timeoutMove`: w `write` zatwierdzenie ostatniego zapisanego szkicu (może być puste, wtedy ta osoba odpada z rundy), w `vote` wstrzymanie
  (`target: null`), w `summary` `next`. Wszystkie trzy przechodzą przez `validateMove` z kontekstem timeoutu.
- `waitingFor`: w `write` osoby bez zatwierdzonej odpowiedzi (szkice listy nie zmieniają), w `vote` osoby bez zatwierdzonej decyzji,
  w `summary` osoby bez `next`, w `over` pusto.
- Górna granica czekania: `6 × (30 + 60) + 5 × 15 = 615 s` (10 min 15 s), bez opóźnień sieci i pracy serwera. To tylko granica,
  **nie obiecujemy typowej długości partii**; zwykła gra jest krótsza.
- Wyjście gracza w trakcie partii: „Ktoś znika” na początku sekcji.
  Chwilowe rozłączenie uruchamia zwykłe timeouty.

### Widoki (`playerView`)

Widok jest budowany z jawnej listy dozwolonych pól, nie z pełnego stanu. Żaden widok nie niesie przyszłych par, przyszłych ról, ziarna,
id bieżącej pary ani indeksu kierunku. Klient dostaje tylko tekst potrzebnego pytania.

| Faza | Uczestnik | Czekający (już zatwierdził) i obserwator |
|---|---|---|
| `write` | własne pytanie, wskazówka, własny szkic i zatwierdzenie; publiczne punkty i lista gotowych | czekający widzi własne pytanie i odpowiedź oraz „Czekamy na: …”, nie widzi cudzych szkiców; obserwator: numer rundy, punkty i gotowość, bez pytań i szkiców |
| `vote` | pytanie większości, wszystkie odpowiedzi, własne wcześniejsze pytanie i własny głos; lista, kto zagłosował | czekający: to samo; obserwator: pytanie większości, odpowiedzi i gotowość, bez głosów |
| `summary`, `over` | oba pytania, Podróbka, wszystkie odpowiedzi i głosy, punkty ukończonej rundy | ten sam publiczny wynik |

Historia odsłoniętych rund jest publiczna. Gracz spoza partii dostaje widok obserwatora (`playerView(state, "")`).

### Ekran

Pion, wspólna skorupa `Game.tsx`. Pisanie: „Runda 2/6”, pytanie, wskazówka formatu, pole z licznikiem długości, „Gotowe”. Głosowanie: pytanie większości
i wiersze odpowiedzi z nickami; dotknięcie cudzego wiersza wybiera podejrzanego (obrys w kolorze gracza, znaczek i `aria-pressed`), własny wiersz jest nieaktywny
z wyjaśnieniem, „Gotowe” zatwierdza, po głosie odpowiedzi zostają widoczne. Odsłona: oba pytania, kto miał inne, wynik oskarżenia z uzasadnieniem
remisu, punkty i „Dalej”. Pola i akcje min. 48 px, ekran mieści się na 360×640 bez poziomego scrolla.

### Balans

Nie jest potwierdzony. Do sprawdzenia w próbie z ludźmi dla 3, 4 i 6 osób: długość rund, czytelność instrukcji, odsetek wykryć,
pary zbyt oczywiste lub nierozróżnialne oraz punktacja 2/3.

## 12. Kropki i kreski (`kropki-i-kreski`)

**Ktoś znika.** Kolejka omija osobę, która wyszła, a kolejny ruch należny za zamknięty kwadrat przepada. Jej kreski i kwadraty zostają na planszy i czekają na powrót.
Partia trwa do ostatniej kreski, a wygrywa najwięcej kwadratów wśród osób, które są w grze.

Gra w zamykanie kwadratów. Gracze po kolei dorysowują kreski między sąsiednimi kropkami; kto zamknie kwadrat, dostaje punkt i rusza jeszcze raz.

- 2-4 graczy, po kolei, zaczyna `players[0]`. Stałe w `kropki-i-kreski.ts`: `TURN_SECONDS = 60`, `MODES` (poniżej).
- Tryb wybiera gospodarz w lobby; nieznany albo brak = `srednia`. Tryb zmienia tylko rozmiar planszy, rewanż gra w tym samym trybie,
  wszystkie tryby liczą się do jednego rankingu. Rozmiar `n` to liczba kwadratów na bok, kropek jest `n + 1` na bok.

  | Tryb | Rozmiar `n` | Kropki | Kwadraty | Kreski |
  |---|---|---|---|---|
  | `mala` | 3 | 4×4 | 9 | 24 |
  | `srednia` (domyślny) | 5 | 6×6 | 25 | 60 |
  | `duza` | 7 | 8×8 | 49 | 112 |

### Ruch i punkty

- Ruch `line { id }`: jedna wolna kreska między dwiema sąsiednimi kropkami. Numeracja kresek: poziome `y*n+x` (`x` od 0 do `n−1`, `y` od 0 do `n`),
  potem pionowe `n*(n+1)+y*(n+1)+x` (`x` od 0 do `n`, `y` od 0 do `n−1`). Zajęta lub nieistniejąca kreska jest odrzucana.
- Kreska zamykająca 1 lub 2 kwadraty (kwadrat jest zamknięty, gdy ma wszystkie 4 boki) daje tyle punktów, ile kwadratów zamknęła, i **obowiązkowy kolejny ruch tej samej osoby**.
  Zamknięty kwadrat należy do tej osoby i ma jej kolor.
- Kreska bez zamkniętego kwadratu oddaje ruch następnej osobie w kolejności `players`.

### Koniec

- Ostatnia wolna kreska kończy partię od razu, bez kolejnego ruchu. Wygrywa najwięcej kwadratów.
- Remis na szczycie nie ma zwycięzcy: `isOver` zwraca samo `ranking`, a `places` podaje miejsca z remisami (wspólny komparator przez `ranked`).
  Przy 2 osobach liczba kwadratów jest nieparzysta w każdym trybie (9, 25, 49), więc remisu nie ma; przy 3-4 osobach jest możliwy.
- Wynik to liczba zamkniętych kwadratów; pełny ranking po kwadratach.

### Reszta

- Nic nie jest ukryte: `playerView` to cały stan, obserwator widzi to samo.
- Losowość tylko w `timeoutMove`.
- Limit tury 60 s. Po czasie serwer wykonuje `timeoutMove`: losową wolną kreskę z przekazanego `rng` (może zamknąć kwadrat, wtedy tura trwa dalej i dostaje nowy limit).
- Ekran: pion, mieści się na 360×640. Dotknięcie kreski tylko ją wybiera (podgląd), ruch wysyła przycisk potwierdzenia; pola dotykowe min. 48 px.

## 13. Licytacja na ślepo (`licytacja`)

**Ktoś znika.** Na osobę, która wyszła, nie czekamy ani przy wyborze, ani przy odsłonie. Nie wykłada karty, więc nie znosi cudzej oferty. Karta zatwierdzona przed wyjściem jest nieodwołalna:
zostaje w swojej rundzie, może się znieść i może zdobyć pulę. Za każdą rundę bez karty odpada jej przy odsłonie jedna losowa karta z ręki, więc po powrocie wszyscy mają ich tyle samo.
Punkty czekają. Kto wróci przed odsłoną, wybiera jeszcze w tej rundzie, w czasie, który został. Ostatnią rundę rozgrywają karty samych obecnych.

Licytacja o nagrody zakrytymi kartami. W każdej rundzie odkrywa się nagroda, a wszyscy naraz kładą jedną kartę z ręki.
Równe karty się znoszą, nagrodę bierze najlepsza karta bez pary. Nazwy i oprawa są własne, gra nie ma trybów (`modes` brak).

- 2-6 graczy, wszyscy ruszają naraz. Stałe w `licytacja.ts` (w `index.ts` z przedrostkiem `LICYTACJA_`): `ROUNDS = 15`, `HAND = 15`,
  `PRIZES` (poniżej), `CHOOSE_SECONDS = 20`, `REVEAL_SECONDS = 10`.
  Stan ma też `nonce` z `rng` w `setup` (odróżnia partię od rewanżu, czyści lokalny wybór na ekranie).
- Nazwa w UI ma trzy słowa wbrew `ZASADY.md` §1 (decyzja użytkownika, jak przy Kropkach i kreskach).

### Karty i nagrody

- Każdy gracz ma rękę kart od 1 do `HAND` (15), każdą wartość raz. Zagrana karta odpada do końca partii.
- `PRIZES`: 15 nagród, każda wartość raz: od −5 do −1 i od +1 do +10 (razem +40). Kolejność tasuje `rng` w `setup`, skład jest stały.
- Jawne dla wszystkich: punkty, odkryta nagroda i pula, pozostałe ręce wszystkich (wynikają z zagranych kart), zbiór nagród jeszcze nieodkrytych
  i przebieg wszystkich rozstrzygniętych rund. Tajna jest kolejność nieodkrytych nagród i karta wybrana w bieżącej rundzie do rozstrzygnięcia.

### Przebieg rundy

1. Serwer odkrywa następną nagrodę i dokłada ją do **puli** (pula to lista nagród; zwykle jedna, więcej po przeniesieniu).
2. Każdy potajemnie wybiera kartę z ręki. Dotknięcie wybiera, „Gotowe” zatwierdza. Do zatwierdzenia wybór jest lokalny i zmienny, potem nieodwołalny.
   Jawna jest gotowość, nigdy wybrana karta. Ruch `play` powstaje przy zatwierdzeniu.
3. Gdy wszyscy zatwierdzili (albo dostali ruch timeoutu), serwer odkrywa komplet naraz. Karty, które zagrała więcej niż jedna osoba, **znoszą się**.
4. Kierunek wyznacza znak **najnowszej** nagrody w puli: dodatnia, wygrywa najwyższa karta bez pary; ujemna, wygrywa najniższa karta bez pary.
   Zwycięzca rundy dostaje sumę całej puli (może być ujemna), pula się zeruje.
5. Gdy żadna karta nie zostaje bez pary, nikt nie bierze puli i **przechodzi ona do następnej rundy** razem z następną nagrodą.
6. Zagrane karty odpadają z rąk wszystkich, także te zniesione.

Przykłady: nagroda +7, karty 12, 12, 9: dwunastki się znoszą, 9 bierze +7. Nagroda −4, karty 3, 3, 8, 1: trójki się znoszą, 1 bierze −4.
Dwie osoby kładą 6 i 6 o +3: pula przechodzi; w następnej rundzie odkrywa się −2, pula to +3 i −2, kierunek ujemny (najnowsza),
karty 2 i 10: 2 bierze +1.

### Odsłona i koniec

- Po rozstrzygnięciu rundy (poza ostatnią) jest **odsłona** (`reveal`, `REVEAL_SECONDS` wspólnie): karty wszystkich, zniesione pary, zwycięzca rundy i punkty.
  Następna runda rusza po `next` od wszystkich albo po limicie (`next` za każdego, kto jeszcze nie kliknął).
- **Ostatnia runda rozstrzyga się sama**: w rundzie `ROUNDS` każdy ma jedną kartę, więc po odsłonie przedostatniej rundy serwer od razu
  kładzie ostatnie karty, rozstrzyga rundę i przechodzi w `over`, bez wyboru i bez dodatkowego `next`. Ostatnia odsłona zostaje w widoku bez limitu.
- Pula, która po ostatniej rundzie została bez zwycięzcy, przepada.
- Wygrywa najwięcej punktów. Równe punkty dają wspólne miejsca (`places` przez `rankPlaces`, 1, 1, 3, ...), remis na szczycie to brak zwycięzcy (`rankResults`).
  Bez dodatkowego tie-breaka. Zakres wyniku gracza: od −15 do +55.

### Ruchy

Każdy ruch niesie `nonce` i numer rundy; ruch z innym `nonce` lub numerem odpada.

| Ruch | Faza | Znaczenie |
|---|---|---|
| `{ type: "play", card }` | `choose` | zatwierdzenie karty z własnej ręki (liczba całkowita 1-15) |
| `{ type: "next" }` | `reveal` | gotowość do następnej rundy |

Fazy: `choose`, `reveal`, `over`. `validateMove` jest jedynym strażnikiem: sprawdza fazę, `nonce`, numer rundy, miejsce przy stole, kartę w ręce
i brak wcześniejszego zatwierdzenia; duplikat odpada. Obserwator nigdy nie rusza.

### Limity i skończoność

- Timeout wyboru to losowa karta z własnej ręki (z przekazanego `rng`), timeout odsłony to `next`. Oba ruchy są legalne także w normalnej grze.
- Klucz `turn()`: `nonce:runda:faza`. Ruch innego gracza terminu nie odnawia; nowa runda liczy 20 s od nowa.
- `waitingFor`: w `choose` osoby bez zatwierdzonej karty, w `reveal` osoby bez `next`, w `over` pusto.
- Górna granica czekania: `14 × 20 + 14 × 10 = 420 s` (7 min), bez opóźnień sieci i serwera.

### Widoki (`playerView`)

- **Gracz**: stan publiczny, własna ręka, własna zatwierdzona karta w bieżącej rundzie i lista osób gotowych. Cudze karty dopiero po rozstrzygnięciu.
- **Obserwator** (`""`, także nieznane id) widzi tylko stan publiczny, bez niczyjej karty przed rozstrzygnięciem.
- Żaden widok nie niesie kolejności nieodkrytych nagród ani ziarna; nieodkryte nagrody idą jako posortowany zbiór.

### Ekran i odbiór

- Pion, mieści się na 360×640: „Runda 3/15”, duża karta nagrody z pulą, nieodkryte nagrody w jednym wierszu, gracze z punktami i znakiem gotowości.
  Na dole własna ręka jako siatka 5×3 kart (min. 48 px), wybrana karta w kolorze gracza z drugim sygnałem zaznaczenia, i „Gotowe”.
  Po zatwierdzeniu tekst „Czekasz na pozostałych”. W odsłonie karty wszystkich, zniesione pary przekreślone, zwycięzca rundy w swoim kolorze, „Dalej”.
- Odbiór w `/dev`: pełna partia 2 i 6 graczy z obserwatorem, runda z przeniesioną pulą, ruch po limicie i rewanż z nowym `nonce`.

### Balans

Nie jest potwierdzony. Do obserwacji: częstość przenoszenia puli przy 2 osobach i to, czy 20 s wystarcza przy 6.

## 14. Kapsle (`kapsle`)

**Ktoś znika.** Serwer od razu pasuje i potwierdza odsłonę. Kapsel zostaje na stole, można go zbić, a po wypadnięciu wraca na start jak każdy.

Zręcznościowa gra na okrągłym stole. W każdej rundzie wszyscy potajemnie ustawiają strzał swoim kapslem, potem wszystkie ruszają naraz,
zderzają się i zatrzymują. Punkty daje pole, na którym kapsel stanął. Następna runda zaczyna się z tych samych miejsc, ale z innym układem pól,
więc każdy strzał ustawia też następny. Gra nie ma trybów (`modes` brak).

- 2-6 graczy, wszyscy ruszają naraz. Stałe w `kapsle.ts` (w `index.ts` z przedrostkiem `KAPSLE_`): `ROUNDS = 8`, `AIM_SECONDS = 25`,
  `REVEAL_SECONDS = 10` i stałe stołu oraz ruchu podane niżej.
- Stan ma `nonce` z `rng` w `setup` (odróżnia partię od rewanżu, czyści lokalne celowanie na ekranie).
- Losowe są tylko kolejność odległości startowych i układy pól. Przebieg strzałów jest w pełni wyznaczony przez stan i strzały.
- `stateVersion = 2`: stan trzyma położenia kapsli między rundami i układy pól wszystkich rund.

### Stół i układ

- Odległości w **jednostkach stołu** (j.), czas w sekundach. Środek stołu to (0, 0). Kąty w stopniach: 0 w prawo, rosną zgodnie z ruchem wskazówek zegara
  (oś y w dół, jak w SVG), więc 90 to dół, a 270 góra.
- `TABLE_RADIUS = 100`, `CAP_RADIUS = 6`. Wszystkie kapsle mają tę samą masę. Środek kapsla dotyka krawędzi w odległości `RIM = 94` (100 − 6).
- **Starty**: gracz z miejsca `i` (od 0) przy `n` graczach stoi pod kątem `90 + i × 360 / n`, wszyscy w tej samej odległości od środka.
  Miejsce wyznacza start gracza przez całą partię.
- **Odległość startu**: `START_RADII = [72, 82]`, każda przypisana do czterech rund; kolejność tasuje `rng` w `setup`.
  Pierwsza dotyczy wszystkich, następne tylko kapsli wracających na start przed daną rundą. Odległości następnych rund są tajne dla wszystkich.
- **Luki**: `n` przerw w krawędzi, każda szeroka na `GAP_DEGREES = 36` i dokładnie w połowie między sąsiednimi startami (`90 + (i + 0,5) × 360 / n`).
  Luka obejmuje swoje końce (odchylenie dokładnie 18 stopni to jeszcze luka). Reszta krawędzi odbija.
- **Kapsle zostają na stole**: następna runda zaczyna się dokładnie tam, gdzie kapsle stanęły.
- **Powrót na start** przed następną rundą mają tylko kapsle, które wypadły. Powrót następuje po odsłonie, razem z nową rundą.
  Środka nikt nie broni bez końca, bo pola co rundę się zmieniają.
- **Zajęty start**: wracający kapsel musi mieć środek co najmniej `START_CLEARANCE = 12,5` j. od środków innych kapsli. Gdy start jest za blisko, sprawdzane są kolejne
  miejsca na tym samym okręgu, przesunięte o +3, −3, +6, −6, ... stopni (`START_SHIFT = 3`), i brane jest pierwsze wolne.
  Wracające kapsle ustawiają się po kolei według miejsc, po kapslach, które zostały na stole.

### Strzał

- Strzał to kierunek (`angle`, liczba całkowita 0-359) i siła (`power`, liczba całkowita 1-100).
- **Gest**: przeciągnięcie palcem w dowolnym miejscu planszy, w stronę, w którą ma polecieć kapsel. Kąt to kierunek od początku do końca przeciągnięcia,
  zaokrąglony do stopnia (360 to 0). Siła to długość przeciągnięcia podzielona przez `FULL_DRAG = 0,5` boku planszy, razy 100, zaokrąglona i przycięta do 1-100.
  Przeciągnięcie krótsze niż `MIN_DRAG = 0,04` boku planszy, dotknięcie i przerwany gest nie zmieniają strzału
  (najsłabszy strzał z gestu ma więc siłę 8; serwer przyjmuje też słabsze).
- Strzał można poprawiać dowolnie wiele razy do „Strzel”; do tego momentu jest tylko na telefonie gracza. „Strzel” zatwierdza nieodwołalnie.
- Gracz widzi własną strzałkę i siłę, ale nie przewidywane miejsce zatrzymania.
- **„Zostań”**: zamiast strzału można zostawić kapsel tam, gdzie stoi. Decyzja jest tak samo tajna i nieodwołalna jak strzał.

### Ruch kapsli

- **Zasięg**: swobodny kapsel przejeżdża dokładnie `power × RANGE_PER_POWER`, `RANGE_PER_POWER = 2,4` j. (siła 100 to 240 j.).
- **Tarcie**: stałe opóźnienie `DECELERATION = 80` j./s², aż do pełnego zatrzymania; nie ma osobnego progu prędkości.
  Prędkość początkowa to `√(2 × 80 × zasięg)`, najwyżej około 196 j./s, a swobodny strzał trwa najwyżej około 2,45 s.
- **Odbicie**: kapsel od krawędzi i kapsel od kapsla mają współczynnik `BOUNCE = 0,85`, a w grze na 2 osoby kapsel od kapsla `DUEL_BOUNCE = 0,5`
  (przy starcie naprzeciw siebie czołowe zderzenie odrzucałoby obu od środka): prędkość zbliżania wzdłuż linii styku
  zamienia się w prędkość oddalania × ten współczynnik. Składowa styczna się nie zmienia, nie ma obrotów. Zderzenie nigdy nie dodaje energii.
- **Krawędź i luka**: liczy się chwila, w której środek kapsla poruszającego się na zewnątrz dochodzi do 94 j. W luce kapsel **wypada**:
  od razu znika ze stołu i nikogo już nie potrąci. Poza luką odbija się. Kapsel stojący przy luce nie wypada.
- Kapsel bez strzału stoi, ale można go potrącić; wtedy porusza się i punktuje jak każdy inny.

**Obliczanie** (na serwerze, jedna symulacja dla wszystkich):

1. Krok ma `STEP = 1/960` s. W kroku najpierw przesuwają się wszystkie kapsle (z tarciem), potem sprawdzane są luki, potem zderzenia.
   Najszybszy kapsel przejeżdża w kroku mniej niż swój promień, więc nie może przeskoczyć innego.
2. Styk to odległość środków ≤ 12 j. albo środek na 94 j. poza luką, z tolerancją `EPSILON = 0,000001`.
3. **Równoczesne styki** rozwiązuje się razem, ze wspólnego stanu prędkości sprzed zderzenia: impulsy tylko odpychają i są najmniejsze, przy których
   każdy styk kończy z prędkością oddalania co najmniej równą prędkości zbliżania razy współczynnik odbicia. Najwyżej `CONTACT_ITERATIONS = 64` powtórzeń,
   wcześniej koniec, gdy poprawka spadnie poniżej `EPSILON`. Kolejność zatwierdzeń, miejsc i id nie wpływa na wynik.
4. Nakładanie się kapsli jest usuwane po równo z obu stron, dla wszystkich par naraz, najwyżej `OVERLAP_ITERATIONS = 8` razy,
   do nakładki poniżej `OVERLAP_TOLERANCE = 0,001` j.; kapsel nie wychodzi przy tym poza 94 j. i nie wypada.
5. Symulacja kończy się, gdy nic się nie rusza. Przy sześciu kapslach trwa najwyżej około 6 s (energia zderzeń nie rośnie, tarcie ją zabiera);
   `MAX_SECONDS = 8` to tylko bezpiecznik, po którym kapsle zatrzymują się tam, gdzie są.

Z powodu kroku położenie po zderzeniu lub odbiciu może różnić się od rachunku ciągłego najwyżej o 1 j. na każde odbicie w prostych przykładach
z jednym lub dwoma kapslami. Swobodny strzał jest dokładny.

### Punkty i koniec

- **Co rundę inny układ pól** (`GOALS`). Zmieniają się tylko punkty: stół, krawędź, luki i kapsle zostają bez zmian.

  | Układ | Pola |
  |---|---|
  | Tarcza (`tarcza`) | kręgi o promieniu 13, 25, 45 i 60 (`RINGS`): 5, 3, 2 i 1 pkt |
  | Pierścień (`pierscien`) | pas 24-34 to 5 pkt, 18-40 to 3, do 52 to 2, do 60 oraz środek (do 18) to 1 |
  | Wyspy (`wyspy`) | kilka wysp: środek o promieniu 13 to 5 pkt, reszta wyspy do 22 to 3, poza wyspami 0 |

- **Kolejność układów** losuje `setup` z `LAYOUT_ORDERS`: pierwsza i ósma runda to Tarcza, ten sam układ nigdy nie wypada dwa razy pod rząd,
  każdy jest co najmniej dwa razy. Widać układ bieżącej rundy i następnej, dalsze są tajne.
- **Wyspy**: `ceil(n / 2)`, czyli 1, 2, 2, 3 i 3 przy 2-6 graczach. Środki leżą `ISLAND_DISTANCE = 38` j. od środka stołu, na wprost równo wybranych luk,
  a od której luki zacząć, losuje `rng` osobno na każdą rundę. Przy parzystej liczbie graczy każdy start ma tak samo daleko do najbliższej wyspy.
- W Tarczy **5 pkt wymaga co najmniej 3/4 kapsla na polu 5**:
  za linię może wystawać najwyżej ćwierć jego średnicy (3 j.), więc środek kapsla leży do 10 j. od środka stołu. **Pozostałych kręgów wystarczy dotknąć** brzegiem:
  środek do 31, 51 i 66 j. Te same reguły działają w innych układach, po obu stronach pasa: w Pierścieniu 5 pkt to środek kapsla 27-31 j. od środka stołu,
  3 pkt 12-46, 2 do 58, a 1 do 66 i poniżej 12 j. W Wyspach 5 pkt to do 10 j. od środka wyspy, 3 do 28. Obowiązuje tolerancja `EPSILON`, liczy się najlepszy krąg.
  Liczy się położenie nieruchomego kapsla przed zaokrągleniem do pokazania.
- Kapsel, który wypadł, ma 0. Za potrącenia nie ma punktów. Kapsel, który się nie ruszył, punktuje za miejsce, w którym stoi: na starcie 0 w każdym układzie, na polu tyle co ono.
- Po 8 rundach wygrywa najwięcej punktów (zakres 0-40). Równe punkty dają wspólne miejsca (`rankPlaces`: 1, 1, 3, ...),
  remis na szczycie to brak zwycięzcy (`rankResults`). Bez dodatkowego tie-breaka.

Przykłady (Tarcza, gdy nie podano inaczej; gracz A ma miejsce 0, czyli start na dole):

- **Prosto**: start 72, A strzela 270 z siłą 30 (72 j.): staje na środku, 5 pkt. Siła 34 (81,6 j.) to 9,6 j. za środkiem, 5 pkt; siła 35 (84 j.) to 12 j., 3 pkt.
- **Dotknięcie**: start 72, A strzela 270 z siłą 23 (55,2 j.): staje 16,8 j. od środka. Kapsel tylko zachodzi brzegiem na pole 5, więc dostaje 3 pkt.
- **Od krawędzi**: 2 graczy, start 72, B nie strzela. A strzela 90 z siłą 63 (151,2 j.): po 22 j. odbija się, z pozostałych 129,2 j. zostaje
  129,2 × 0,85² ≈ 93,3 j., więc staje niecały 1 j. przed środkiem (z tolerancją 1 j.), 5 pkt.
- **Czołowo**: 2 graczy, start 72, obaj strzelają w środek z siłą 30. Zderzają się 6 j. od środka z zasięgiem 6 j., cofają o 6 × 0,5² = 1,5 j.
  i stają około 7,5 j. od środka: po 5 pkt.
- **Wybicie**: 4 graczy, start 72. B (lewa strona) strzela w środek: 0 z siłą 30. A strzela 246 z siłą 97, trafia B po około 0,4 s,
  B wylatuje przez lukę między sobą a C (lewo, góra) i ma 0, a A zatrzymuje się w pobliżu środka i ma 5. C i D nie strzelały i mają 0.
- **Następna runda**: A stanął 20 j. od środka (3 pkt) i zaczyna stamtąd; gdy wybierze „Zostań” i nikt go nie ruszy, dostaje kolejne 3 pkt.
  B stanął 5 j. od środka (5 pkt) i też zostaje, a C wypadł, więc wraca na start.
- **Inny układ**: A stoi 28,8 j. od środka. W Tarczy dostaje 3 pkt, a gdy następna runda to Pierścień, „Zostań” daje mu 5 pkt.
- **Remis**: po 8 rundach A 21, B 21, C 14: miejsca 1, 1, 3, bez zwycięzcy.

### Fazy i ruchy

Fazy: `aim` (celowanie), `reveal` (odsłona), `over`. Każda runda, **także ósma**, ma odsłonę; `over` przychodzi dopiero po niej,
żeby wszyscy zobaczyli ostatni strzał.

Każdy ruch niesie `nonce` i numer rundy; ruch z innym `nonce` lub numerem odpada.

| Ruch | Faza | Znaczenie |
|---|---|---|
| `{ type: "shoot", angle, power }` | `aim` | zatwierdzenie strzału |
| `{ type: "stay" }` | `aim` | „Zostań”: kapsel nie rusza z miejsca |
| `{ type: "pass" }` | `aim` | brak strzału; tylko z zegara (`context.source === "timeout"`) |
| `{ type: "next" }` | `reveal` | gotowość do następnej rundy, w ósmej do wyników |

- `validateMove` jest jedynym strażnikiem: sprawdza miejsce przy stole, `nonce`, rundę, fazę, zakres i brak wcześniejszego ruchu w tej fazie. Obserwator nigdy nie rusza.
- Ostatnie zatwierdzenie w `aim` rozstrzyga rundę dokładnie raz: symulacja, punkty, odsłona. Ostatnie `next` zaczyna nową rundę albo kończy partię.

### Limity i skończoność

- Po limicie celowania serwer wykonuje `pass`, nie losowy strzał: przypadkowy strzał mógłby popsuć rundę innym. Niezatwierdzona strzałka przepada.
  Po limicie odsłony wykonuje `next`.
- Klucz `turn()`: `nonce:runda:faza`. Zatwierdzenie innego gracza nie odnawia terminu.
- `waitingFor`: osoby bez ruchu w bieżącej fazie, w `over` pusto.
- Górna granica czekania: `8 × (25 + 10) = 280 s`, bez opóźnień sieci i serwera.
- Wyjście gracza w trakcie partii rozliczają reguły platformy (`KONCEPT.md` sekcja 3). Chwilowe rozłączenie uruchamia zwykłe timeouty;
  po powrocie gracz odzyskuje swój zatwierdzony strzał.

### Widoki (`playerView`)

- **Jawne**: gracze, runda, faza, układ pól bieżącej rundy (`layout`) i następnej (`next`, w ósmej `null`), położenia kapsli na początku bieżącej rundy, kto już zatwierdził, punkty razem i w każdej rozegranej rundzie,
  a po rozstrzygnięciu powtórka ostatniej rundy.
- **Tajne**: cudzy strzał do rozstrzygnięcia (także to, czy był to `stay` albo `pass`) odległości startu następnych rund i układy pól dalszych niż następna. Gracz widzi własny zatwierdzony strzał.
- **Obserwator** (`""`, także nieznane id) widzi tylko to, co jawne.
- **Powtórka** (tylko ostatnia runda, starsze zostawiają same punkty): strzały wszystkich, położenia kapsli co `SAMPLE_SECONDS = 0,05` s
  oraz w chwilach potrąceń, odbić i wypadnięć, lista potrąceń (chwila i para; tylko przy prędkości zbliżania co najmniej `HIT_SPEED = 5` j./s),
  chwile i miejsca wypadnięć, położenia końcowe i punkty rundy. Znika, gdy zaczyna się celowanie następnej rundy; po ósmej zostaje.
  Ma najwyżej `MAX_FRAMES = 240` klatek: po limicie odpadają klatki dodatkowe, nigdy regularne ani ostatnia. Ostatnia klatka to dokładnie położenia końcowe.
  Współrzędne są zaokrąglone do 0,01 j. dopiero po policzeniu punktów.

### Ekran i odbiór

- Pion, mieści się na 360×640: „Runda 3/8”, okrągły stół z podpisanymi polami i wyraźnymi lukami, w rogu miniatura pól następnej rundy, kapsle w kolorach graczy z inicjałami,
  własny z dodatkowym znakiem. Układ stołu jest taki sam na każdym telefonie. Na dole „Zostań” i „Strzel”, nad planszą siła, po zatwierdzeniu „Czekasz na pozostałych”.
- Odsłona odtwarza ruch na podstawie danych serwera, bez liczenia fizyki na telefonie. Najpierw przez 0,4 s widać strzałki wszystkich, potem ruch
  w prawdziwym tempie, a gdy trwał dłużej niż 3 s, przyspieszony do 3 s. Zderzenia, wypadnięcia i zdobyte punkty są zaznaczone na stole.
  Punkty przy kropkach w nagłówku rosną dopiero po powtórce.
  Potem widać punkty rundy każdego gracza, a kapsle, które wypadły, są oznaczone. Kto wraca na start, widzi o tym napis. Przycisk „Dalej”, w ósmej rundzie „Wyniki”.
- Odbiór w `/dev`: pełna partia 2 graczy z obserwatorem i partia 6 graczy, limit czasu i odświeżenie w obu fazach, ostatni strzał, rewanż z nowym `nonce`.

### Balans

Zmierzony symulacją 600 pełnych partii botów na każdą liczbę graczy, z błędem celowania do ±5 stopni i ±15% siły, bez prób z ludźmi:

- miejsca przy stole są równe (różnice średnich do około 1,2 pkt na partię przy średniej 21-24),
- żaden stały cel nie wystarcza: kto co rundę strzela w środek stołu, wygrywa 0,2-0,5 raza tak często jak przeciętny gracz (na samej Tarczy 1,5-2,1 raza),
- najlepiej wypada bot, który co rundę celuje w najbliższe pole 5 pkt; boty polujące na rywala albo ustawiające się pod następną rundę wygrywają rzadziej od niego,
- układy dają podobnie dużo: średnio 2,4-3,4 pkt na gracza w rundzie,
- remis na szczycie kończy 10-21% partii, rund bez punktów jest 5% w duecie i 0-2% przy większej liczbie osób, wypada 0,2-1,7% kapsli na rundę.

## 15. Minigolf (`minigolf`)

**Ktoś znika.** Serwer od razu pasuje za tę osobę i przechodzi dalej przy odsłonie. Po powrocie gra od następnego dołka, a opuszczone liczą się jak nieukończone.

Wszyscy grają naraz ten sam dołek, każdy własną piłką i we własnym tempie. Gdy skończą wszyscy, pokój ogląda odsłonę i przechodzi do następnego dołka.
Wygrywa najmniejsza suma uderzeń. Piłki przenikają przez siebie, trybów (`modes`) nie ma.

- 2-6 graczy. Stałe w `minigolf.ts` (w `index.ts` z przedrostkiem `MINIGOLF_`): `PLAY_SECONDS = 60`, `REVEAL_SECONDS = 12`,
  `MAX_STROKES = 6`, `FAILED = 7` i stałe toru oraz ruchu podane niżej. Dołki są w `minigolfHoles.ts`.
- Partia ma `HOLES_PER_LEVEL = 3` dołki z każdej z trzech trudności, razem **9**: najpierw łatwe, potem średnie, na końcu trudne.
  `setup` losuje je przez `rng` z puli 12 (po cztery na trudność), bez powtórek.
- Poza dołkami losowy jest tylko `nonce` z `rng` w `setup` (odróżnia partię od rewanżu). Po uderzeniu nic nie jest losowe: pudło jest zawsze skutkiem celowania.

### Tor

- Odległości w **jednostkach toru** (j.), czas w sekundach. Tor mieści się w pionowym prostokącie `COURSE_WIDTH = 100` na `COURSE_HEIGHT = 125`,
  lewy górny róg to (0, 0). Kąty jak w Kapslach: 0 w prawo, rosną zgodnie z ruchem wskazówek zegara, więc 270 to góra.
- `BALL_RADIUS = 2,5`, `CUP_RADIUS = 4`.
- Dołek to zwykłe dane: `id`, `name`, start piłki `tee`, środek dołka `cup`, zamknięty wielokąt `outline` (każdy jego bok to ściana) oraz opcjonalnie
  `walls` (dodatkowe ściany, odcinki), `sand` i `water` (wielokąty), `boosters` (prostokąt `x, y, w, h` i kierunek `angle` w stopniach),
  `gates` (przejścia wiatraka: odcinek `wall` i przedział zamknięcia `closed`) i `portals` (wejście `from`, wyjście `to`, kierunek `angle` w stopniach).
- Na piasku, w wodzie, na przyspieszaczu i w portalu liczy się **środek** piłki.

| Dołek | `id` | Trudność | Pomysł |
|---|---|---|---|
| Prosta | `prosta` | łatwy | siła: 85 j. prosto do dołka |
| Zakręt | `zakret` | łatwy | odbicie od ukośnej bandy w rogu |
| Plaża | `plaza` | łatwy | pas piasku w poprzek, trzeba uderzyć mocniej |
| Brama | `brama` | łatwy | kierunek: przejście szerokie na 18 j. |
| Wiatrak | `wiatrak` | średni | chwila: jedyne przejście jest otwarte przez 24 z 60 tyknięć |
| Skrót nad wodą | `skrot-nad-woda` | średni | mostek szeroki na 8 j. między wodą, z prawej suche przejście na 22 j. |
| Tunel | `tunel` | średni | portal na drugą połowę toru, siła przechodzi razem z piłką |
| Rozpęd | `rozped` | średni | przyspieszacz niesie przez łuk; jedyny dołek, na który solver potrzebuje dwóch uderzeń |
| Młyn na skróty | `mlyn-na-skroty` | trudny | prosto przez wiatrak otwarty przez 14 z 60 tyknięć albo naokoło z prawej |
| Wyspa | `wyspa` | trudny | mostek szeroki na 8 j. prosto do dołka albo brzegiem i od góry |
| Serpentyna | `serpentyna` | trudny | dwie ściany z wąską przerwą (10 j.) na skróty i szeroką dalej |
| Pod prąd | `pod-prad` | trudny | prawie pełna siła pod prąd albo naokoło przez piasek |

Współrzędne są tylko w `minigolfHoles.ts`. Test przeszukuje uderzenia i sprawdza, że każdy dołek da się przejść w najwyżej trzech (11 z 12 w jednym, Rozpęd w dwóch).
Każdy trudny dołek ma linię ryzykowną i bezpieczną, więc ostatni może jeszcze zmienić wynik.

### Uderzenie

- Uderzenie to kierunek (`angle`, liczba całkowita 0-3599, w **dziesiątych stopnia**) i siła (`power`, liczba całkowita 1-100).
- **Gest to proca**: palec odciąga się w dowolnym miejscu toru, a piłka leci w **przeciwną** stronę w chwili puszczenia. Przycisku nie ma.
  Siła to `(odciągnięcie / FULL_DRAG)^DRAG_CURVE × 100`, zaokrąglona i przycięta do 1-100, gdzie odciągnięcie jest częścią szerokości toru,
  `FULL_DRAG = 0,8`, a `DRAG_CURVE = 1,5`: przy słabych uderzeniach palec ma dłuższą drogę, więc łatwiej o precyzję (połowa gestu to siła 35).
- Odciągnięcie krótsze niż `MIN_DRAG = 0,08` szerokości nic nie robi, więc **powrót palcem do początku anuluje** strzał. Przerwany gest też.
- Strzałka przy piłce pokazuje kierunek, a jej długość rośnie z siłą od 8,5 do 32,5 j., najwyżej do pierwszej ściany. **Nie pokazuje zasięgu**, odbić ani miejsca zatrzymania:
  ile to jest „siła 43”, gracz ma wyczuć. Liczbę siły widać nad torem w trakcie gestu.

### Ruch piłki

- **Zasięg** swobodnej piłki to dokładnie `power × RANGE_PER_POWER`, `RANGE_PER_POWER = 2` j. (siła 100 to 200 j.).
- **Tarcie**: stałe opóźnienie `DECELERATION = 80` j./s² do pełnego zatrzymania, na piasku `SAND_DECELERATION = 320`, więc piasek skraca drogę czterokrotnie.
  Prędkość początkowa to `√(2 × 80 × zasięg)`, najwyżej około 179 j./s, a swobodne uderzenie trwa najwyżej około 2,24 s.
- **Przyspieszacz** dodaje jadącej piłce `BOOST = 240` j./s² w swoim kierunku, dopóki jej prędkość nie przekracza `MAX_SPEED = 180` j./s. Tarcie działa dalej, a piłka na przyspieszaczu nie staje, najwyżej zawraca.
- **Ściana** odbija z `BOUNCE = 0,8`: prędkość zbliżania prostopadła do ściany zamienia się w oddalanie × 0,8, składowa wzdłuż ściany się nie zmienia.
  Styk to odległość środka piłki od odcinka mniejsza niż 2,5 j. Liczy się najbliższy punkt odcinka, więc od **końca ściany** piłka odbija się jak od słupka.
  W rogu ściany działają kolejno, od najgłębszego styku, najwyżej `CONTACTS = 4` w jednym kroku.
- **Dołek** łapie piłkę, której środek jest najwyżej 4 j. od środka dołka, a prędkość nie przekracza `CAPTURE_SPEED = 70` j./s. Szybsza **przelatuje**
  bez zmiany toru. Za mocne uderzenie wpada więc jeszcze, gdy piłce zostało najwyżej około 30 j. drogi.
- **Woda** kończy ruch natychmiast.
- **Wiatrak** zamyka przejście w ścianie w stałym cyklu `CYCLE_TICKS = 60` tyknięć, po `TICKS_PER_SECOND = 20` na sekundę, czyli co 3 s.
  Chwila ruchu to `tick + 20 × czas od uderzenia`, liczona modulo 60. Przejście jest zamknięte dla chwil od `closed[0]` (włącznie) do `closed[1]` (bez niej)
  i działa wtedy jak zwykła ściana, a otwartego nie ma. **Nie zamyka się na piłce**: jeśli w chwili zamknięcia środek piłki jest bliżej niż 2,45 j. od odcinka,
  przejście zostaje otwarte, aż piłka z niego wyjedzie. Tak samo dla piłki, która w nim stanęła i jest uderzana dalej.
- **Portal** przenosi piłkę, której środek jest najwyżej `PORTAL_RADIUS = 4` j. od wejścia, na środek wyjścia. Prędkość zostaje, a kierunek nadaje wyjście.
  Działa w jedną stronę, więc nie ma pętli. W portalu piłka nie staje.

**Obliczanie** (na serwerze): krok ma `STEP = 1/480` s. W kroku piłka przesuwa się z tarciem i przyspieszaczem miejsca, w którym była, a potem sprawdzane są
po kolei: ściany (z zamkniętymi przejściami), portal, dołek, woda. Najszybsza piłka przejeżdża w kroku mniej niż 0,4 j., więc nie przeskoczy ściany ani dołka.
Ruch kończy się postojem, dołkiem albo wodą; `MAX_SECONDS = 8` to bezpiecznik, po którym piłka staje tam, gdzie jest.
Położenie po postoju jest zaokrąglone do 0,01 j. i z niego zaczyna się następne uderzenie.
Z powodu kroku położenie po odbiciu może różnić się od rachunku ciągłego najwyżej o 1 j. na każde odbicie.

### Liczenie uderzeń

- Każde uderzenie to 1. **Woda** to dodatkowe 1, a piłka wraca tam, skąd uderzono.
- Na dołek jest najwyżej 6 uderzeń, **kary się w to wliczają**. Kto po uderzeniu ma ich 6 i nie trafił, kończy dołek z wynikiem 7.
  Trafienie szóstym uderzeniem to 6.
- Po 60 s każdy, kto nie skończył, dostaje 7. Niepuszczony gest przepada.
- Wygrywa najmniejsza suma. Równe sumy dają wspólne miejsca (`rankPlaces`: 1, 1, 3, ...), remis na szczycie to brak zwycięzcy (`rankResults`).

Przykłady (Prosta, uderzenie 2700, czyli prosto w górę; do środka dołka jest 85 j.):

- **Trafienie**: siła 43 (86 j.) wpada. Siła 40 (80 j.) staje 5 j. przed środkiem, a 41 (82 j.) już wpada, bo zatrzymałaby się 3 j. od środka.
- **Za szybko**: siła 59 jeszcze wpada. Siła 60 (120 j.) mija dołek z prędkością ponad 70 j./s, po 102,5 j. odbija się od górnej ściany
  i z pozostałych 17,5 j. przejeżdża 17,5 × 0,8² = 11,2 j.: staje w (50, 18,7), 6,3 j. od środka. Siła 70 wpada dopiero w drodze powrotnej.
- **Woda na piątym**: w Skrócie nad wodą gracz ma 4 uderzenia, piąte wpada do wody. Piąte i kara dają 6, więc dołek kończy się wynikiem 7.
  Gdyby wpadł do wody czwartym, miałby 5 i jeszcze jedno uderzenie.
- **Limit czasu**: A trafił drugim (2), B po trzech uderzeniach czeka do końca czasu (7).
- **Remis**: sumy A 9, B 9, C 12: miejsca 1, 1, 3, bez zwycięzcy.

### Fazy i ruchy

Fazy: `play` (gra), `reveal` (odsłona), `over`. Odsłonę ma każdy dołek, także ostatni; `over` przychodzi dopiero po niej.
Każdy ruch niesie `nonce` i numer dołka `hole` (od 1); ruch z innym odpada.

| Ruch | Faza | Znaczenie |
|---|---|---|
| `{ type: "stroke", angle, power, tick, stroke }` | `play` | uderzenie; `stroke` to dotychczasowe uderzenia z karami + 1, więc podwójne dotknięcie liczy się raz |
| `{ type: "pass" }` | `play` | koniec dołka z wynikiem 7; tylko z zegara (`context.source === "timeout"`) |
| `{ type: "next" }` | `reveal` | gotowość do następnego dołka, po ostatnim do wyników |

- `tick` (0-59) to położenie wiatraka, które widział gracz w chwili puszczenia. Serwer liczy ruch od niego, więc opóźnienie sieci nic nie zmienia.
  Każda wartość jest dozwolona, bo na każdą można poczekać. Na dołku bez wiatraka zawsze 0, inna wartość odpada.
- `validateMove` jest jedynym strażnikiem: miejsce przy stole, `nonce`, dołek, faza, zakres, numer uderzenia i to, czy gracz jeszcze gra. Obserwator nigdy nie rusza.
- Ostatni kończący dołek od razu zaczyna odsłonę, więc jej czas obejmuje też jego ostatnie uderzenie.
- Klucz `turn()`: `nonce:dołek:faza`. Uderzenia nie odnawiają terminu.
- `waitingFor`: w `play` ci, którzy nie skończyli dołka, w `reveal` bez „Dalej”, w `over` pusto.
- Górna granica czekania: 9 × (60 + 12) s, czyli niecałe 11 minut. Odsłona mieści ostatni ruch (zwykle do 3 s) i czytanie.

### Widoki (`playerView`)

- Nic nie jest tajne poza kolejnymi dołkami: grający, kto skończył i obserwator (`""`) widzą przez cały czas piłki, tory, uderzenia i wyniki wszystkich.
  Rywalizacja na oczach jest ważniejsza niż to, że da się podejrzeć cudzą linię: siły uderzenia ekran nie podaje, a limit 60 s nie pozwala długo czekać.
  Celowania rywala nie widać, bo klient go nie wysyła.
- Tory zostają w stanie tylko do następnego dołka. Tor ma próbki co `SAMPLE_SECONDS = 0,1` s, w chwilach odbić i na końcu, zaokrąglone do 0,01 j.,
  oraz listę odbić z prędkością zbliżania co najmniej `HIT_SPEED = 5` j./s.

### Ekran i odbiór

- Pion, mieści się na 360×640: „Dołek 1/9” z nazwą, tor, własna piłka w kolorze gracza. W trakcie gry nie ma tacy, więc tor jest większy; taca z „Dalej” pojawia się w odsłonie.
- Piłka toczy się w prawdziwym czasie według próbek serwera; dopiero potem można celować dalej. Odświeżenie pokazuje stojącą piłkę bez powtórki.
- **Rywale na żywo**: cudze piłki toczą się w chwili uderzenia, także podczas mojego ruchu, lekko przezroczyste i pod moją.
  Na starcie stoją wokół mojej, żeby było widać każdą. Liczba uderzeń i znak ukończenia
  zmieniają się dopiero, gdy piłka stanie. Trafienie rywala ogłasza `Moment` („Ola: w dołku za 2”).
- **Prawie**: piłka, która minęła dołek najwyżej o 6,5 j. od jego środka, daje „O włos!”, a gdy przejechała nad samym dołkiem, „Za mocno!”. To tylko obraz, wynik się nie zmienia.
- **Odsłona**: zaczyna się, gdy staną wszystkie piłki. Pokazuje tory wszystkich, kto wygrał dołek (najmniej uderzeń, remis bez zwycięzcy) i co z prowadzeniem w całej partii.
  Przycisk „Dalej”, po ostatnim „Wyniki”.
- **Wiatrak**: zamknięte przejście to różowa belka, a skrzydło zasłania je dokładnie przez ten czas. Po puszczeniu wiatrak czeka na odpowiedź serwera i rusza razem z piłką.
  Gdy gracz skończył i w odsłonie wiatrak stoi blady. Każdy uderza w innej chwili, więc piłka rywala może przejechać przez belkę zamkniętą u mnie.
- Własna woda wibruje jak pomyłka, a własne trafienie krótko (`cup`). Trafienie sypie konfetti w kolorze gracza, za pierwszym razem większe, u rywala małe.
  Uderzona piłka ściska się i ciągnie smugę, najmocniejsze odbicie własnej piłki raz drga torem, reszta to pierścienie odbić, plusk i pył.

## 16. Poprawka (`poprawka`)

**Ktoś znika.** Kolejka omija osobę, która wyszła, a wyjście w swojej turze od razu ją kończy, także po dobraniu i po Terminie zerowym. Jej ręka leży zakryta poza grą, nie wraca do talii i czeka bez zmian na powrót.
Kolokwium, Dziekanka, Sesja i Przepisywanie dotyczą tylko obecnych, w obu kierunkach. Gdy zostają dwie osoby, Zmiana planu działa jak w duecie. Limit tur się nie zmienia, a po końcu tej ręki się nie odkrywa.

Studencka gra karciana z ukrytymi rękami i własną talią. Dokładasz kartę pasującą przedmiotem albo symbolem lub dobierasz jedną.
Kto pierwszy zostanie bez kart, wygrywa. Nazwy, karty i oprawa są własne, gra nie ma trybów (`modes` brak), rekordu ani `live`.

- 2-6 graczy, po kolei. Zaczyna `players[0]`, miejsca rotuje platforma. Stałe w `poprawka.ts` (w `index.ts` z przedrostkiem `POPRAWKA_`):
  `CARDS` (78 kart), `SUBJECTS`, `GRADES`, `MAX_HAND = 18`, `TURN_SECONDS = 25`, `MIN_TURNS = 90`, `KOLOKWIUM_DRAW = 2`,
  `handSize(n)` (`HAND_SMALL = 7` dla 2-3 osób, `HAND_BIG = 5` dla 4-6) i `turnLimit(n)` (najmniejsza wielokrotność liczby graczy, nie mniejsza niż `MIN_TURNS`: 90, a przy 4 osobach 92).
- Stan ma `nonce` z `rng` w `setup` (odróżnia partię od rewanżu) i `turn`, numer tury od 1.

### Talia

Przedmioty: Matma, Fizyka, Chemia, Polski (`matma`, `fizyka`, `chemia`, `polski`). Id karty to jej pozycja w `CARDS` (0-77), stała w każdej partii,
więc samo id zdradza kartę i jest tak samo tajne jak ona.

| Karta | Symbol | Sztuk | Przedmiot | Efekt |
|---|---|---|---|---|
| Ocena 2, 3, 3,5, 4, 4,5, 5 | wartość oceny | 48 (każda dwa razy na przedmiot) | tak | brak |
| Kolokwium | `kolokwium` | 8 (2 na przedmiot) | tak | następna osoba dobiera 2 i normalnie gra |
| Dziekanka | `dziekanka` | 4 | tak | następna osoba traci turę |
| Zmiana planu | `zmiana` | 4 | tak | kierunek się odwraca; przy 2 osobach rywal traci turę |
| Termin zerowy | `termin` | 4 | tak | od razu grasz jeszcze jedną pasującą kartę |
| Warunek | `warunek` | 4 | dowolny | wybierasz przedmiot i dobierasz 1 |
| Przepisywanie | `przepisywanie` | 3 | dowolny | wybierasz przedmiot i osobę, która ma mniej kart niż zostało tobie; zamieniacie się rękami |
| Sesja | `sesja` | 3 | dowolny | wybierasz przedmiot, wszyscy pozostali dobierają po 1 |

- `setup` tasuje talię z `rng`. Pierwsza ocena w potasowanej talii zaczyna stos, potem każdy dostaje `handSize(n)` kart z wierzchu.
- **Karta pasuje**, gdy ma ten sam przedmiot, ten sam symbol albo nie ma przedmiotu. Po karcie bez przedmiotu liczy się wybrany przedmiot:
  pasuje tylko on albo inna karta bez przedmiotu.

### Tura

1. Zagraj jedną pasującą kartę albo dobierz 1. Dobrać wolno zawsze, także z pasującą kartą w ręce.
2. Dobraną kartę możesz od razu zagrać (tylko ją) albo zostawić. Ten wybór jest zawsze, także gdy karta nie pasuje;
   natychmiastowy koniec tury zdradziłby to reszcie stołu.
3. Po Terminie zerowym grasz drugą pasującą kartę albo kończysz. Gdy żadna nie pasuje, tura kończy się sama. Za brak drugiej karty nic się nie dobiera.
   Kolejny Termin zerowy daje kolejne zagranie. To wciąż ta sama tura i ten sam zegar.

**Kolejność efektów**: karta schodzi z ręki → przedmiot → dobranie z Warunku → pusta ręka kończy grę → pozostałe efekty → następna osoba.
Ostatnia karta wygrywa więc bez swoich efektów, poza Warunkiem, który dobiera wcześniej.

- **Kary się nie sumują**: na Kolokwium nie odpowiada się Kolokwium. Przerwa na odpowiedź powiedziałaby wszystkim, kto je trzyma.
- **Nie ma okrzyku przy ostatniej karcie**: refleks przegrywa z opóźnieniem sieci, więc ostatnią kartę oznacza ekran.
- **Przepisywanie**: porównuje się jawne liczby kart po zejściu Przepisywania z ręki. Gdy ktoś ma ściśle mniej, trzeba wskazać taką osobę;
  gdy nikt, celu nie wolno podać i karta zmienia tylko przedmiot.
- **Limit ręki**: najwyżej `MAX_HAND` (18) kart. Dobrania ponad limit przepadają, a kto dobiera z 18 kartami, tylko kończy turę.
- **Pusta talia**: stos bez wierzchniej karty tasuje się z `rng` i staje się talią. Gdy dalej jest pusto, dobiera się tyle, ile jest;
  gracz, który nie dobrał nic, tylko kończy turę.

Przykłady:
- **Warunek jako ostatnia karta**: Ania zagrywa Warunek i wybiera Chemię. Ręka jest pusta, ale najpierw dobiera 1, więc zostaje z jedną kartą i gra trwa.
  Warunek nigdy nie kończy partii: pod nim na stosie leży co najmniej jedna karta, więc zawsze jest co dobrać.
- **Przepisywanie, gdy nikt nie ma mniej**: Ania ma 3 karty, w tym Przepisywanie, Bartek 2. Po zagraniu Ani zostają 2, czyli tyle samo.
  Ania wybiera tylko przedmiot. Gdyby Bartek miał 1 kartę, musiałaby go wskazać: zostałaby z 1, a on z 2.
- **Kolokwium przy 17 kartach**: następna osoba dobiera 1 zamiast 2, ma 18 i normalnie gra. Druga karta zostaje w talii.
- **Pusta talia**: w talii jest 1 karta, na stosie 10. Kolokwium dokłada się jako jedenasta; następna osoba dobiera tę jedną,
  10 kart spod Kolokwium tasuje się w nową talię i z niej idzie druga karta. Na stosie zostaje samo Kolokwium.
- **Limit z remisem**: po turze 90 zostało Ani 2, Bartkowi 2, Celinie 5. Ania i Bartek mają wspólne 1. miejsce, Celina 3., zwycięzcy nie ma.

### Koniec

- Pierwsza pusta ręka kończy partię od razu. Bez niej partia kończy się po turze `turnLimit(n)`; dodatkowe zagranie nie jest nową turą, a pominięta osoba tury nie zużywa.
- Miejsca według liczby pozostałych kart, mniej jest lepiej, równe liczby dzielą miejsce (`rankPlaces`). Wspólna najmniejsza liczba przy limicie to brak zwycięzcy (`rankResults`).

### Ruchy i fazy

Fazy: `play`, `drawn` (po dobraniu), `extra` (po Terminie zerowym), `over`. Każdy ruch niesie `nonce` i `turn`; ruch z innymi odpada.

| Ruch | Faza | Znaczenie |
|---|---|---|
| `{ type: "play", card, subject?, target? }` | `play`, `drawn`, `extra` | karta z własnej ręki, która pasuje; w `drawn` tylko dobrana. `subject` jest wymagany przy karcie bez przedmiotu i zakazany przy pozostałych, `target` tylko według reguły Przepisywania |
| `{ type: "draw" }` | `play` | dobranie 1 karty |
| `{ type: "pass" }` | `drawn`, `extra` | koniec tury |
| `{ type: "timeout" }` | `play`, `drawn`, `extra` | tylko z `context.source === "timeout"`: w `play` dobiera 1 i kończy turę, w `drawn` i `extra` tylko kończy |

### Limit czasu

- `TURN_SECONDS = 25` na całą turę, z dobraniem i dodatkowym zagraniem. **Wyjątek od 60 s** (`ZASADY.md` §3): przy 6 osobach czeka się na pięć tur, a ruch to zwykle jedno spojrzenie na stos.
- Klucz `turn()`: `nonce:turn`. Zmienia się tylko z turą, dlatego ruch po limicie zawsze ją kończy; samo przejście do `drawn` zatrzymałoby zegar.
- Górna granica: 92 tury po 25 s, około 38 min, gdyby nikt nigdy nie zagrał karty.

### Widoki (`playerView`)

- **Wszyscy**: liczby kart, wierzchnia karta, obowiązujący przedmiot, kierunek, liczba kart w talii, faza, kto ma turę, numer tury i ostatnie zdarzenie
  (kto, co zrobił, zagrana karta, ile kart kto dobrał, para zamiany, kto stracił turę) i osoby poza grą.
- **Gracz** dodatkowo: własna ręka i własna dobrana karta w fazie `drawn`.
- **Obserwator** (`""`, także nieznane id): to samo bez ręki.
- Żaden widok nie niesie cudzych kart ani ich id, kolejności talii, kart spod wierzchu stosu ani cudzej dobranej karty. Po końcu widać pozostałe ręce wszystkich, którzy są w grze.
- Tura kończąca się sama po Terminie zerowym zdradza, że żadna karta nie pasowała; to świadomy koszt braku zbędnego dotknięcia.

### Ekran i odbiór

- Pion, 360×640. U góry stół: rywale dookoła z wachlarzami zakrytych kart, na środku talia i stos, wokół strzałki kierunku; pod nim obowiązujący przedmiot i jedna linia ostatniego zdarzenia; liczby kart także na kropkach w nagłówku.
- Pokaz ruchu (`poprawkaShow.ts`) bierze się tylko z jawnego zdarzenia, więc nie zdradza nic ponad widok. „Seria” liczy moje zagrania z rzędu bez dobierania; to ozdoba ekranu, nie wynik, i po odświeżeniu zaczyna się od nowa.
  Ręka w tacy na dole: 6 kolumn, 18 kart w 3 rzędach bez przewijania, każde pole min. 48 px, sortowanie po przedmiocie i symbolu.
- Przedmiot to ikona i litera, przyciemniony tusz tylko pomaga; w skali szarości karta musi być tak samo czytelna. Kolor na platformie oznacza gracza.
- Dotknięcie unosi kartę, drugi przycisk ją zagrywa („Zagraj”, „Dobierz”, „Zostaw”). Karty bez przedmiotu pytają o przedmiot, a Przepisywanie także o osobę.
- Odbiór w `/dev`: pełne partie 2 i 6 graczy, obserwator, odświeżenie w `drawn`, limit czasu, zamiana, tasowanie stosu, limit tur, rewanż i wyjście rywala.

## 17. Wyścig kurczaków (`wyscig-kurczakow`)

**Ktoś znika.** Serwer od razu kończy jej bieg i potwierdza przejście dalej, a kurczak znika z toru. Po powrocie biegnie od następnej gonitwy, a za opuszczone ma 0 punktów.

Wszyscy biegną naraz tym samym torem, każdy swoim kurczakiem. Kurczak biegnie sam, a palec skacze: trzymanie to przykuc i ładowanie skoku, puszczenie to wybicie.
Każda przeszkoda pyta o co innego, czyste lądowania dają coraz większy zryw, a na końcu wali się most.

### Partia

- 2-6 graczy, `HEATS = 5` gonitw, w Igrzyskach `SHORT_HEATS = 3` (tory jak w gonitwie 1, 3 i 5). Trybów (`modes`) i rekordu nie ma. Gra należy do Zawodów (§18).
- Fazy: `run` (bieg), `reveal` (tabela), `over`. Tabelę ma każda gonitwa, także ostatnia.
- **Bieg** trwa `RUN_SECONDS = 55` s: 3 s wspólnego odliczania, 45 s biegu i 7 s na dojście wyniku. Telefon liczy bieg sam i po mecie albo po 45 s oddaje zapis palca, a serwer go odtwarza.
- **Miejsca w gonitwie**: kto dobiegł, według czasu mety; za nimi reszta według odległości. Równy wynik to to samo miejsce.
- **Punkty**: po 1 za każdą osobę ze ściśle gorszym miejscem, w ostatniej gonitwie po 2. Zerwany bieg (limit czasu) ma odległość 0.
- **Koniec**: wygrywa najwięcej punktów, przy równych mniejsza suma czasów (bez mety liczy się 45 s). Dalej równo to wspólne miejsce, a na szczycie brak zwycięzcy.
- Przykład (3 osoby, ostatnia gonitwa): Ania 24 s, Bartek 26 s, Celina bez mety. Ania dostaje 4, Bartek 2, Celina 0.

| Ruch | Faza | Znaczenie |
|---|---|---|
| `{ type: "result", input }` | `run` | zapis palca; raz na gonitwę |
| `{ type: "pass" }` | `run` | bieg zerwany, odległość 0; tylko z zegara (`context.source === "timeout"`) |
| `{ type: "next" }` | `reveal` | gotowość do następnej gonitwy, po ostatniej do wyników; tabela czeka najwyżej `REVEAL_SECONDS = 12` s |

- Każdy ruch niesie `nonce` i numer gonitwy `heat` (od 1); ruch z innym odpada. Klucz `turn()`: `nonce:gonitwa:faza`, więc cudzy wynik terminu nie odnawia.
- Tor następnej gonitwy losuje się dopiero przy wejściu w nią, więc nic nie jest tajne i wszyscy, także obserwator, dostają ten sam widok. Zapisu palca w stanie nie ma, zostaje wynik.
- **Rywale na żywo** idą kanałem `live` (2 razy na sekundę): `(gonitwa − 1) × 2000 + położenie w połówkach jednostki`. To ozdoba: ekran pokazuje ich około 0,7 s później, a o miejscach decyduje tylko serwer.
- Górna granica czekania: 5 × (55 + 12) s, około 5,6 minuty; zwykła partia trwa około 3,5 minuty.

- Stałe biegu są w `wyscig-kurczakow.ts`, przeszkody w `wyscigTrack.ts` (w `index.ts` z przedrostkiem `WYSCIG_` albo `wyscig`).
- Kurczaki przenikają przez siebie, więc bieg zależy tylko od toru i własnego palca.

### Miary i ruch

- Położenie to **środek** kurczaka liczony od startu (0). W kodzie to liczby całkowite w **tysięcznych jednostki**, niżej są jednostki (j.).
  Czas biegnie w tyknięciach, 60 na sekundę. Gonitwa ma tyknięcia 0-2699 (`RUN_TICKS = 2700`, 45 s).
- Działania to `+ - * /` i zaokrąglenie w dół, po starcie nic nie jest losowe, więc telefon i serwer liczą to samo co do tyknięcia.
- **Bieg**: kurczak sam rozpędza się o `ACCEL = 40` tysięcznych na tyknięcie do swojego tempa. Tempo to `PACE = 650` (39 j./s) i `PACE_STEP = 40` więcej za każdy stopień serii.
- **Przykuc** (trzymanie na ziemi): prędkość spada o `CROUCH = 30` na tyknięcie, aż do zera, a ładunek rośnie o 1, najwyżej do `MAX_CHARGE = 40`. Z tempa 650 kurczak przejeżdża w przykucu jeszcze około 6,8 j.
- **Skok** (puszczenie): leci `HOP = 12` j. i `CHARGE_STEP = 0,55` j. za każdy punkt ładunku, czyli od 12,55 do 34 j., z prędkością swojego tempa. W powietrzu palec nic nie zmienia;
  kto trzyma przy lądowaniu, ten od razu ładuje następny skok.

Kolejność w tyknięciu `t`: palec → ogłuszenie, lot albo ziemia (kłoda wiezie, przykuc, wybicie albo bieg) → młoty → podłoże pod kurczakiem (tylko na ziemi) → most → meta.
Meta w tyknięciu `t` to czas `t + 1`. Po wybiciu pierwszy odcinek lotu jest w tym samym tyknięciu.

### Wpadka

Trafiony albo mokry kurczak wraca na miejsce powrotu tej przeszkody z prędkością 0, traci całą serię i jest ogłuszony przez `STUN = 45` tyknięć. Miejsca powrotu leżą zawsze na zwykłej ziemi.

### Przeszkody

Liczby liczone od początku odcinka (`SECTION = 130` j.), trzy poziomy trudności po ukośniku.

| Odcinek | `id` | O co pyta | Dane |
|---|---|---|---|
| Rzeka | `rzeka` | długość skoku | woda od 40 szeroka na 16/20/24 i od 90 szeroka na 18/22/26; ziarno na 88 |
| Kłody | `klody` | ruchomy cel | woda 35-105, kłody o połowie długości 8/7/6 wokół 54 i 82, pływają o 3/5/7 j. w obie strony w cyklu 240, druga przesunięta o 80 |
| Płotki | `plotki` | rytm | 3/4/5 płotków od 34 co 24/20/18 j., grube na 2; ziarno 9 j. za drugim |
| Młot | `mlot` | chwila | młoty 10 j. w cyklu 120: jeden na 70, na poziomie 2 i 3 dwa na 45 i 90 (drugi przesunięty o 60); zamknięte przez 60/70/78 tyknięć |
| Trampolina | `trampolina` | celność | trampolina wokół 46 o połowie długości 6/5/4, zaraz za nią woda do 108, za szeroka na zwykły skok |
| Finał: Walący się most | `most` | wszystko naraz, bez czekania | patrz niżej |

- **Woda**: wpada kurczak, którego środek jest nad nią na ziemi (z początkiem, bez końca). Powrót: Rzeka 24 i 76, Kłody 20, Trampolina 24.
- **Kłoda** trzyma kurczaka, którego środek jest najwyżej o połowę długości od jej środka. Na kłodzie się nie biega: kłoda wiezie, a skoczyć można w dowolnej chwili.
- **Płotek** trafia kurczaka na ziemi, którego środek jest bliżej niż 2 j. od płotka. W powietrzu nie trafia. Powrót 12 j. przed płotkiem.
- **Młot** jest zamknięty, gdy `(t + offset) mod cycle < closed`, i trafia także w locie: każdą część kurczaka (3 j. w przód i w tył od środka), samo zetknięcie nie. Powrót 15 j. przed młotem.
- **Trampolina** wybija każdego, kto jej dotknie na ziemi, także biegnącego i ładującego (ładunek przepada): leci `BOUNCE = 72` j. z prędkością `BOUNCE_SPEED = 1000`, zawsze za wodę.
  Serię daje tylko **lądowanie** blisko środka. Za mocny skok przelatuje nad trampoliną do wody.
- **Walący się most** (160 j. z metą na końcu): od 20 deski, przerwy 13, 17, 21 / 14, 19, 24 / 15, 21, 27, między nimi deski po 16 j. Gdy kurczak wejdzie na most,
  od 12 j. za jego początkiem rusza zawał i goni go z prędkością `COLLAPSE = 450`. Kto stoi na ziemi, gdy zawał go dogoni, albo wpadnie w przerwę, wraca na 10, przed most, a zawał zaczyna się od nowa.
  Każdy ma swój zawał, więc cudzy bieg nikomu nie szkodzi. Ziarno leży 2 j. przed ostatnią przerwą.

### Seria

- **Czyste lądowanie** daje stopień serii: najwyżej `CLEAN = 5` j. za przeskoczoną wodą, przerwą, płotkiem albo młotem, a na kłodzie i trampolinie najwyżej 2,5 j. od środka.
- **Ziarno** też daje stopień. Zbiera je tylko kurczak na ziemi, najwyżej 1,5 j. od niego, raz na gonitwę.
- Seria ma najwyżej `MAX_STREAK = 5` stopni (tempo 850) i trwa do wpadki. Długość skoku od niej nie zależy.

### Tor

- `START = 30` j. pustego startu, wszystkie pięć odcinków w losowej kolejności i most: 30 + 5 × 130 + 160 = **840 j.**
- Poziom rośnie z gonitwą: 1: sam pierwszy, 2: pierwszy albo drugi, 3: drugi, 4: drugi albo trzeci, 5: trzeci. Losowanie osobne dla każdego odcinka i mostu.
- Każdy odcinek ma `offset` wylosowany z jego cyklu. Wszystko losuje serwer z `rng` przed gonitwą. Tor w stanie to lista `{ id, level, offset }`.
- Każdy odcinek na każdym poziomie da się przejść bez wpadki w każdej chwili cyklu; sprawdza to test, który szuka takiego przejścia.

### Zapis palca

- Bieg opisuje rosnąca lista tyknięć, w których palec zmienił stan: pierwsze to naciśnięcie. Poprawna (`isRunInput`) ma najwyżej `MAX_CHANGES = 800` liczb całkowitych od 0 do 2699. Pusta też jest poprawna.
- Serwer odtwarza bieg i sam liczy `finish` (tyknięcia albo `null`), `x` na końcu i `hits`. Zmieniony klient mógłby policzyć idealny bieg; serwer pilnuje tylko tego, żeby wynik wynikał z zapisu.

### Przykłady

- **Skok**: trzymanie przez 10 tyknięć to 12 + 5,5 = 17,5 j. lotu, czyli przy tempie 650 27 tyknięć.
- **Rzeka 16 j. od 40**: wybicie na 39 z ładunkiem 10 kończy się na 56,5, więc 0,5 j. za wodą: czysto. Z ładunkiem 40 ląduje na 73: sucho, ale bez serii, a ładowanie kosztowało czas.
- **Trampolina**: lądowanie na 46 to czyste odbicie i lot na 118, za wodę kończącą się na 108.
- **Most**: zawał rusza 12 j. za wejściem i robi 27 j. na sekundę, a kurczak biegnie 39. Jeden pełny przykuc przed każdą przerwą jeszcze się mieści, czekanie już nie.
- **Koniec czasu**: tyknięcie 2699 jest ostatnie; kto nie minął mety, ma `finish: null` i miejsce, w którym stoi.

## 18. Zawody i Igrzyska (`igrzyska`)

**Ktoś znika.** Przy dwóch pozostałych zawodnikach zawody trwają dalej. Opuszczone gry nie dają punktów. W Igrzyskach można wrócić do ich końca z wcześniejszymi punktami, tak samo jak w Turnieju (§8).

**Zawody** to gry, w których wszyscy grają naraz i widzą się nawzajem, a liczy się pokonanie innych, nie rekord: Kapsle, Minigolf i Wyścig kurczaków (`ZAWODY_IDS` w `index.ts`).
Każda jest zwykłą grą główną dla 2-6 osób z własnymi zasadami; Zawody to grupa kafli w lobby. Nowa gra trafia do niej, gdy gra się w nią równocześnie i bez rekordu.

**Igrzyska** to wszystkie Zawody po kolei w skróconej wersji, 2-6 osób. Prowadzi je pokój tak samo jak Turniej (`turniej.ts`):

- Kolejność gier jest losowa. Skrócona wersja to tryb `CUP_ID = "igrzyska"` podany do `setup`, niewidoczny w lobby:
  Kapsle mają 4 rundy zamiast 8 (pierwsze cztery z wylosowanej kolejności układów), Minigolf 3 dołki (po jednym z każdej trudności), Wyścig kurczaków 3 gonitwy.
- Po każdej grze punkty jak w Turnieju: 1 za każdą osobę ze ściśle gorszym miejscem. Remis na szczycie po trzech grach dolosowuje jedną dogrywkę z tych samych gier.
- Ustawień nie ma. Gospodarz wybiera Igrzyska, goście potwierdzają gotowość. Między grami „Dalej” albo 15 s. Gdy zostanie jedna osoba i nikt nie wróci w przerwie, pokój wraca do lobby.
- Zwycięzca ma osobny ranking pod `igrzyska`; pojedyncze gry zapisują się jak zwykle, także do punktów wieczoru.
- Najdłużej trwają około 11 minut (Kapsle 2,3, Minigolf 3,6, Wyścig 3,4 i przerwy), zwykle 6-8.

## 19. Na ryby (`ryby`)

Gra solo z zapisem postępu: łowisz, płacisz monetami za lepszy sprzęt i zapełniasz album 24 gatunków z trzech łowisk.
Otwiera ją kafel na ekranie głównym. To nie jest `GameDefinition` ani pokój: nie ma partii, wspólnej rozgrywki ani limitu tury. Z innymi graczami porównują połów tygodnia i rekordy gatunków. Zasady są w `ryby.ts` (hol), `rybyGatunki.ts` (gatunki, sprzęt, losowanie)
i `rybyWyprawa.ts` (wyprawa, sklep, zapis). Wszystko losuje serwer, a hol odtwarza z zapisu dotknięć.

### Wyprawa

- Gracz wybiera otwarte łowisko i łowi, ile chce. Wyprawa nie ma limitu rzutów, jest darmowa, bez limitu dziennego i bez energii; kończy ją powrót na brzeg.
- W każdym rzucie pływają swobodnie trzy cienie: mały, średni i duży. Cień zdradza tylko wielkość i sposób pływania (temperament). Gatunek i długość widać dopiero po wyciągnięciu; echosonda dodaje tylko, że tego gatunku nie ma jeszcze w albumie.
- Dotknięcie cienia pokazuje, ile monet dają zwykle pospolite ryby tej wielkości i czy są za ciężkie na wędkę. Nie zdradza to rzadszych gatunków. „Zarzuć” wybiera ten cień. Po 1-3 s ryba bierze i zaczyna się hol. Dwa pozostałe cienie przepadają.
- Pierwsza wyprawa profilu uczy. W pierwszym rzucie jest jedna mała ryba, która nie szarpie, w drugim jedna mała, która szarpie, a od trzeciego zwykły wybór.
- Wyciągnięta ryba od razu daje monety i wpis w albumie. Nie ma siatki ani sprzedawania.
- Stracona ryba nic nie daje, a pozostałe cienie i tak przepadają. Odświeżenie strony w trakcie holu to strata ryby, ale hol skończony bez zasięgu
  czeka na urządzeniu i liczy się po powrocie połączenia.
- Ten sam wynik wysłany drugi raz (zerwane połączenie) dostaje pierwszą odpowiedź i nie płaci ponownie.
- Wynik przysłany szybciej, niż trwał hol (z tolerancją 1 s), jest odrzucany. Strata nie czeka na zegar, bo nic nie płaci.

### Kod postępu

- Postęp to **karta wędkarska**. Każde wejście do gry zaczyna się od niej: „Kontynuuj”, „Od nowa” albo „Mam kod”; nowy gracz ma „Zacznij łowić” i „Mam kod”.
- „Od nowa” niczego nie kasuje: odłącza to urządzenie, a stara karta zostaje pod swoim kodem, który gracz widzi przed decyzją.
- Postęp należy do urządzenia, a nie do nicku. Kod z 6 znaków („Postęp” w porcie) podłącza do niego kolejne urządzenie i ratuje go po wyczyszczeniu przeglądarki. Kto zna kod, gra tym postępem.
- Wczytanie cudzego kodu nie łączy postępów: urządzenie przechodzi na drugi profil, a pierwszy zostaje pod swoim kodem, który ekran pokazuje przed przełączeniem i przed odłączeniem.
- Kto zgubił i kod, i urządzenie z kartą, pisze do autora gry i podaje nick. Mówi o tym „Po co jest kod?”.
- „Nowy kod” unieważnia stary, a podłączone urządzenia zostają. „Wyloguj pozostałe urządzenia” zostawia tylko to i też zmienia kod. Odłączone urządzenie dowiaduje się o tym, zanim zacznie od nowa.

### Hol

- Liczy się krokami 1/60 s. Trzymanie palca napina żyłkę i przyciąga rybę, puszczenie luzuje żyłkę i pozwala rybie odpłynąć.
- Napięcie ma zakres 0-100 i zaczyna od 30. Pełne przez 36 kroków z rzędu (0,6 s) zrywa żyłkę, zerowe przez 120 kroków z rzędu (2 s) uwalnia rybę.
- Ryba co jakiś czas szarpie i wtedy napięcie rośnie dużo szybciej. Każde szarpnięcie jest zapowiedziane 24 kroki (0,4 s) wcześniej.
- Odległość 0 to ryba w podbieraku. Po 60 s nierozstrzygnięta ryba ucieka.
- Wielkość cienia daje odległość na start (40, 65, 90) i siłę (0,75, 1, 1,25). Temperament daje sposób walki:
  spokojna szarpie rzadko, nerwowa często i krótko, nurkująca rzadko, ale długo i odpływa, uparta mocno napina żyłkę cały czas.
- Długość zmienia siłę ryby najwyżej o 10%: najkrótsza w gatunku jest o tyle słabsza, najdłuższa o tyle silniejsza, a typowa ma siłę bez zmian (pięć stopni co 5%).
- Ryba o klasę cięższa niż wędka napina żyłkę 1,25 raza szybciej: hol jest trudny, ale możliwy. O dwie klasy cięższa napina ją 2,5 raza szybciej,
  o trzy 4 razy, i jest prawie nie do wyciągnięcia.
  Wędka mocniejsza, niż trzeba, niczego nie ułatwia.

### Gatunki

Każde łowisko ma 4 gatunki pospolite, 2 niepospolite, 1 rzadki i 1 legendarny. Same pospolite mają już wszystkie trzy wielkości i cztery temperamenty,
więc wybór cienia istnieje od pierwszej wyprawy. Legendarna ryba ma zawsze taki sam cień jak któraś pospolita z tego łowiska, więc bez echosondy nie da się jej rozpoznać przed holem.
Głębina to otwarte morze. `id` gatunku to klucz w bazie i nigdy się nie zmienia.

| Gatunek | `id` | Łowisko | Rzadkość | Cień | Temperament | Klasa | Długość (cm) | Monety |
|---|---|---|---|---|---|---|---|---|
| Płoć | `ploc` | Staw | pospolita | mały | nerwowa | 1 | 12-35 | 6-18 |
| Karaś | `karas` | Staw | pospolita | średni | spokojna | 1 | 15-45 | 14-34 |
| Lin | `lin` | Staw | pospolita | średni | nurkująca | 1 | 20-60 | 16-36 |
| Karp | `karp` | Staw | pospolita | duży | uparta | 2 | 35-110 | 40-90 |
| Wzdręga | `wzdrega` | Staw | niepospolita | mały | spokojna | 1 | 15-38 | 14-40 |
| Amur | `amur` | Staw | niepospolita | duży | spokojna | 2 | 50-120 | 55-130 |
| Węgorz | `wegorz` | Staw | rzadka | średni | uparta | 2 | 40-120 | 90-220 |
| Złota Rybka | `zlota-rybka` | Staw | legendarna | mały | nerwowa | 1 | 8-20 | 500-1200 |
| Okoń | `okon` | Jezioro | pospolita | mały | nerwowa | 2 | 15-50 | 12-36 |
| Leszcz | `leszcz` | Jezioro | pospolita | średni | spokojna | 2 | 25-75 | 28-68 |
| Sandacz | `sandacz` | Jezioro | pospolita | średni | uparta | 2 | 35-100 | 32-72 |
| Szczupak | `szczupak` | Jezioro | pospolita | duży | nurkująca | 3 | 45-130 | 95-215 |
| Sielawa | `sielawa` | Jezioro | niepospolita | mały | spokojna | 2 | 14-32 | 28-80 |
| Boleń | `bolen` | Jezioro | niepospolita | średni | nerwowa | 3 | 40-90 | 70-170 |
| Sum | `sum` | Jezioro | rzadka | duży | uparta | 4 | 90-250 | 260-620 |
| Szczupak Widmo | `szczupak-widmo` | Jezioro | legendarna | duży | nurkująca | 4 | 100-160 | 1200-2800 |
| Śledź | `sledz` | Głębina | pospolita | mały | spokojna | 3 | 15-40 | 22-64 |
| Makrela | `makrela` | Głębina | pospolita | średni | nerwowa | 3 | 25-60 | 60-145 |
| Flądra | `fladra` | Głębina | pospolita | średni | uparta | 3 | 20-50 | 60-145 |
| Dorsz | `dorsz` | Głębina | pospolita | duży | nurkująca | 4 | 40-150 | 180-410 |
| Belona | `belona` | Głębina | niepospolita | mały | nerwowa | 3 | 45-95 | 50-140 |
| Halibut | `halibut` | Głębina | niepospolita | duży | uparta | 4 | 70-250 | 290-670 |
| Miecznik | `miecznik` | Głębina | rzadka | duży | nerwowa | 4 | 150-450 | 700-1650 |
| Latimeria | `latimeria` | Głębina | legendarna | średni | uparta | 4 | 120-200 | 2200-5000 |

- **Długość** losuje się w milimetrach, tak samo przy każdym sprzęcie: ułamek zakresu to kwadrat losowej liczby z [0, 1), więc długie ryby są rzadkie.
- **Monety** rosną równo z długością, od najmniejszej do największej liczby gatunku.
- **Premie** są jednorazowe i doliczają się do ryby: za nowy gatunek i za pierwszy medal danego koloru w gatunku (od razu lepszy medal płaci też za pominięte). Liczy je album sprzed połowu, więc ryby złowione wcześniej premii nie dają.

  | Łowisko | Nowy gatunek | Brąz | Srebro | Złoto |
  |---|---|---|---|---|
  | Staw | 20 | 10 | 20 | 50 |
  | Jezioro | 100 | 50 | 100 | 250 |
  | Głębina | 300 | 150 | 300 | 750 |

- **Album** pokazuje 24 gatunki według łowisk: najdłuższą rybę, medal i liczbę złowionych. Brakujący gatunek ma sylwetkę i łowisko, bez nazwy i bez podpowiedzi, jak go złowić.
- **Medal** zależy od miejsca w zakresie długości gatunku: brązowy od 60%, srebrny od 80%, złoty od 95%. Złoto trafia się mniej więcej raz na 40 ryb.

### Sprzęt

Sprzęt otwiera, a nie wygrywa: nie zmienia losowania długości ani nie ułatwia holu ryby, do której wędka już pasuje. Kupuje się go po kolei, w porcie, poza wyprawą. Zakup podaje poziom, więc powtórzony po zerwanym połączeniu nie kupuje następnego.

| Poziom | Wędka | Cena | Spławik | Cena | Łódka | Cena | Echosonda | Cena |
|---|---|---|---|---|---|---|---|---|
| 1 | klasa 1 | na start | pospolite | na start | brzeg: Staw | na start | brak | na start |
| 2 | klasa 2 | 450 | i niepospolite | 400 | wiosłowa: i Jezioro | 1000 | Staw | 1600 |
| 3 | klasa 3 | 2600 | częściej niepospolite | 1300 | motorowa: i Głębina | 4800 | i Jezioro | 3600 |
| 4 | klasa 4 | 7500 | i rzadkie | 2100 | | | i Głębina | 8500 |
| 5 | | | częściej niepospolite i rzadkie | 4500 | | | | |
| 6 | | | i legendarne | 9500 | | | | |

**Echosonda** zaznacza na swoich łowiskach cienie gatunków, których gracz nie ma jeszcze w albumie. Nie mówi, co to za gatunek, jak rzadki i jak długi.
To jedyny sposób, żeby przed holem podejrzewać legendarną rybę.

Szansa, że w rzucie wśród cieni danej wielkości pływa konkretny gatunek (resztę dzielą po równo pospolite tej wielkości):

| Spławik | Niepospolity | Rzadki | Legendarny |
|---|---|---|---|
| 1 | 0 | 0 | 0 |
| 2 | 12% | 0 | 0 |
| 3 | 18% | 0 | 0 |
| 4 | 18% | 4% | 0 |
| 5 | 21% | 7% | 0 |
| 6 | 24% | 7% | 0,8% |

### Połów tygodnia

W kodzie `rybyZawody.ts` i `contest`; z grupą gier „Zawody” z §18 nie ma nic wspólnego. To osobny ranking wewnątrz „Na ryby”, na równych warunkach dla początkującego i dla gracza z całym sprzętem.

- **Tydzień** trwa od poniedziałku 00:00 do niedzieli 24:00 czasu polskiego, także przy zmianie czasu. Każdy tydzień to jeden połów na jednym łowisku, a łowiska zmieniają się po kolei: Staw, Jezioro, Głębina i od nowa.
- **Dostęp:** połów tygodnia otwiera się po powrocie z pierwszej zwykłej wyprawy, w której był choć jeden hol, bo ta wyprawa uczy holu. Łódka gracza nie ma znaczenia: łowi tu też na łowisku, którego jeszcze nie otworzył.
- **Podejście** to 10 rzutów. Gracz ma 3 podejścia w tygodniu, a liczy się najlepsze. Rozpoczęcie od razu zużywa podejście, a następne można zacząć dopiero po skończeniu poprzedniego.
- **Pożyczony sprzęt** jest taki sam dla wszystkich i zależy tylko od łowiska; własnego się nie używa, a sklepu w podejściu nie ma.:

  | Łowisko | Wędka | Spławik | Echosonda |
  |---|---|---|---|
  | Staw | 2 | 4 | brak |
  | Jezioro | 3 | 4 | brak |
  | Głębina | 3 | 4 | brak |

- **Te same ryby:** w danym podejściu i rzucie wszyscy mają te same trzy cienie, z tymi samymi gatunkami, długościami i szarpnięciami, bez względu na to, co wybrali i złowili wcześniej. Podejścia 1, 2 i 3 mają różne ryby.
  Losuje je serwer z tajnej liczby tygodnia, osobno dla każdego rzutu, więc z ryb już widzianych nie da się wyliczyć następnych.
- **Hol** ma te same zasady co na wyprawie, razem ze sprawdzaniem czasu i powtórzonym wynikiem, ale bez rzutów uczących.
- **Punkty:** wyciągnięta mała albo średnia ryba daje tyle punktów, ile normalnie monet, a duża połowę (zaokrągloną do pełnych punktów, pół w górę). Premii za gatunek i medal nie ma. Stracona ryba daje 0 i zużywa rzut.
- **Ryby wracają do wody:** nie dają monet, wpisu w albumie, medali ani rekordów gatunków. Ekran mówi o tym przed pierwszym rzutem. Połów tygodnia nie zmienia niczego w zwykłym postępie.
- **Przerwa:** wyjście zostawia podejście otwarte do końca tygodnia, a odświeżenie strony i restart serwera go nie kasują. Odświeżenie w trakcie holu to strata tej ryby i rzutu, jak na wyprawie;
  hol skończony bez zasięgu czeka na urządzeniu i liczy się, jeśli dotrze przed końcem tygodnia.
- **Koniec tygodnia:** podejście należy do tygodnia, w którym się zaczęło. Nieskończone zachowuje zdobyte punkty, ale nie można go dokończyć: hol, który trwa o północy albo dotrze po niej, już się nie liczy.
- **Ranking** pokazuje każdego, kto zaczął podejście w tym tygodniu, z nickiem i punktami najlepszego podejścia, także jeszcze otwartego. Równe punkty to to samo miejsce, a następne jest pominięte (1, 1, 3).
- **Nagrodą** jest samo miejsce, bez monet. Podium zeszłego tygodnia (miejsca 1-3, przy remisie więcej osób) stoi na ekranie połowu tygodnia przez cały następny tydzień.
- Graczem jest karta wędkarska, a nick to jej podpis: ranking pokazuje obecny nick, dwie karty o tym samym nicku to dwa wiersze, a nowa karta („Od nowa”) ma własne trzy podejścia.
- Za opuszczony tydzień nie ma żadnej kary, nie ma też serii tygodni.

### Rekordy gatunków

- Rekord gatunku to najdłuższa ryba złowiona przez kogokolwiek na zwykłej wyprawie, także przed wprowadzeniem rekordów. Ryby z połowu tygodnia się nie liczą.
- Rekord należy do tego, kto rybę złowił, a nie do tego, kto ją ma. Widać długość i obecny nick rekordzisty.
- Przy równej długości rekord zostaje przy rybie złowionej wcześniej.
- Rekord gatunku, którego gracz nie ma w albumie, pokazuje rekordzistę i długość, ale nie nazwę. Tak samo jest w wiadomościach.
- **Wiadomość** powstaje, gdy ktoś pobije rekord innego gracza: kto, komu, jaki gatunek oraz nowa i poprzednia długość. Pierwsza ryba gatunku, pobicie własnego rekordu i wyrównanie wiadomości nie dają, a powtórzony wynik nie dodaje drugiej.
- W porcie jest 10 ostatnich wiadomości, tych samych dla wszystkich. Nowe są oznaczone, dopóki gracz nie otworzy listy; jego własne sukcesy i wiadomości sprzed założenia karty nie są oznaczane.

### Balans

Symulacja botów na prawdziwych zasadach (faza 27, 30 graczy, około 8 s między holami, zawsze najtańszy następny sprzęt): przeciętny gracz kupuje pierwszy sprzęt po około 18 rybach (9 minut),
a między zakupami łowi najwyżej około 90 ryb (54 minuty). Cały sprzęt (13 zakupów) ma po około 6 godzinach, dobry po 5, słaby po 11. Album trwa dłużej.
Ryba odblokowana nową wędką płaci przeciętnemu graczowi za minutę mniej więcej tyle, co średnie ryby z tego łowiska, a dobremu wyraźnie więcej. Wyższa stawka kazałaby przeciętnemu tracić prawie połowę holi.

Połów tygodnia (faza 28, 900 tygodni na łowisko): w najlepszym z trzech podejść dobry gracz wygrywa z przeciętnym w około 82% tygodni, a przeciętny ze słabym w około 97%.
Za pełne monety i z wędką do każdej ryby dobry wygrywał w 89-99%, a na Jeziorze i w Głębinie największy cień był najlepszy także dla przeciętnego.

## 20. Impreza (`impreza`)

Wspólna punktacja wielu stołów. Impreza nie jest grą z rejestru `GAMES`; czym jest i jakie ma limity: `KONCEPT.md` §2.7. Zasady w `impreza.ts`.

### Punkty

- Liczą się tylko ukończone partie co najmniej dwóch osób. Walkower, partia przerwana i gra w pojedynkę nie dają nic.
- Każdy przy stole dostaje 1 punkt za grę, a pierwsze miejsce 3 punkty więcej, czyli razem 4. Wspólne pierwsze miejsce daje premię każdemu, kto je zajął, chyba że zajęli je wszyscy: wtedy premii nie ma.
- Od trzeciej partii tej samej gry w tym samym składzie jest tylko punkt za grę. Liczą się wszystkie partie imprezy, nie tylko kolejne; inny skład ma własny licznik, a kolejność osób nie ma znaczenia.
- Wszystkie pojedyncze mini-gry to dla tego licznika jedna gra (`mini`), bo trwają po minucie.
- Turniej, Szybka seria i Igrzyska to jedna partia, punktowana na końcu według tabeli serii. Gry w środku nie dają punktów imprezy. Turniej i Szybka seria mają wspólny licznik.

Przykład: Ala, Ola i Kuba grają trzy razy w Kapsle i za każdym razem wygrywa Ala. Ala ma 4 + 4 + 1 = 9 punktów, Ola i Kuba po 3. Gdy do czwartej partii dosiądzie się Igor, skład jest nowy i wygrana znowu daje 4.

### Tabela

- Kolejność: punkty, wygrane, mniej partii, wcześniejsze dołączenie. Równe punkty i wygrane to to samo miejsce; dalsze kryteria ustalają tylko kolejność wierszy.
- Wygrana to pierwsze miejsce, także wspólne, byle nie wszystkich. Liczy się też wtedy, gdy powtórka nie dała premii.
- W tabeli stoi każdy uczestnik, także bez partii.

### Kto z kim

- Serwer liczy pary, które grały ze sobą najczęściej, i ich bilans; ekran TV go nie pokazuje, a najczęstsza para dostaje tytuł w podsumowaniu. Bilans mówi, w ilu wspólnych partiach która osoba była wyżej. Liczą się tylko partie tej imprezy.
- Równe miejsce nikomu nie daje punktu bilansu, ale partia liczy się jako wspólna. Turniej, Szybka seria i Igrzyska to jedna partia.
- Kolejność par: najwięcej wspólnych partii, a przy remisie kolejność tabeli. W parze pierwsza stoi osoba z lepszym bilansem, przy równym ta wyżej w tabeli.

### Tytuły

Po co najmniej dwóch partiach: najwięcej wygranych, najwięcej partii, najwięcej różnych rywali, nierozłączna para (najwięcej wspólnych partii, co najmniej dwie) i gra imprezy (najczęściej grana).
Remis rozstrzyga kolejność tabeli, a przy grze ta, w którą zagrano wcześniej. Tytuł bez żadnej wygranej się nie pojawia.

## 21. Czółko (`czolko`)

Jedna osoba trzyma telefon przy czole i zgaduje hasło, którego nie widzi, a reszta podpowiada na głos. Gra toczy się przy stole, telefon tylko pokazuje hasła i liczy.

- 3-6 graczy, a przy dużym stole Imprezy 3-15, ale tam tylko w trybie „Kim jestem?” (`modesOf`): telefon przy czole nie ma sensu, gdy większość stołu tylko patrzy (`minPlayers` 3, bo przy dwóch osobach nie ma z kogo wybrać najlepszej podpowiedzi). Zgaduje się po kolei, od `players[0]`.
  Przy 3-5 osobach każdy zgaduje dwa razy, przy 6 i więcej raz, więc partia ma 6-10 tur. `setup` przyjmuje do `LOCAL_MAX = 10` osób, z myślą o grze na jednym telefonie.
- Stałe w `czolko.ts` (w `index.ts` z przedrostkiem `CZOLKO_`): `READY_SECONDS = 45`, `COUNTDOWN_SECONDS = 3`, `PLAY_SECONDS = 60`, `CHECK_SECONDS = 30`, `MAX_WORDS = 60`.
- Talie to tryby (`MODES`), listy są w `czolko-dane.ts`:

  | Tryb | Hasła | Podpowiadanie |
  |---|---|---|
  | `ogolne` (domyślny) | 600 | słowami, bez wypowiadania hasła ani jego części |
  | `pokaz` | 250 | tylko gestami, bez mówienia |
  | `dorosli` | 250 | słowami; ostre hasła: seks, wulgaryzmy, imprezy |

  Głosowanie „Inna gra” startuje w trybie domyślnym, więc nigdy nie włącza talii dla dorosłych.
- Czwarty tryb, `kim` „Kim jestem?”, ma własny przebieg i punkty: podsekcja „Kim jestem?” niżej. Reszta sekcji go nie dotyczy.
- Losowość: `setup` tasuje talię. W partii hasło nie wraca, także spasowane. Gdy talia się skończy, tasuje się od nowa, bez haseł z bieżącej tury.

### Tura

Fazy: `ready`, `play`, `check`, a po ostatniej turze `over`. Każdy ruch niesie `nonce` i numer tury (`turn`), więc spóźniony ruch nie trafi do następnej tury.

- **Przygotowanie (`ready`, 45 s)**: zgadujący wysyła `start`. Po limicie tura przepada z zerem.
- **Zgadywanie (`play`, 63 s)**: 3 s odliczania na ekranie i 60 s gry. `mark { index, hit }` zalicza (`hit: true`) albo pomija hasło; `index` to numer hasła w turze,
  więc powtórzony lub równoczesny ruch niczego nie zmienia. Oznacza tylko klikający (`clicker`), bo zgadujący nie widzi ekranu.
  Klikającym jest osoba, która zgaduje następna; reszta widzi, kto klika, i tylko podpowiada. Dzięki temu jeden rywal odpowiada za przyciski na oczach stołu, a dwie osoby nie klikną naraz.
  Klikający może cofnąć ostatnie oznaczenie (`undo { index }`, numer cofanego hasła): hasło wraca na ekran, a po nim to, które już się pokazało. Pokazane hasło nigdy nie wraca do talii. Gdy klikający straci połączenie, telefon kolejnej obecnej osoby przejmuje przyciski (`take`, dozwolone każdemu podpowiadającemu).
  Po zmianie hasła przyciski stoją 700 ms, żeby podwójne dotknięcie nie zaliczyło następnego. Pominięcie kosztuje tylko czas. W turze jest najwyżej `MAX_WORDS` haseł. Turę kończy wyłącznie zegar (`end`, tylko z kontekstem timeoutu).
- **Poprawki (`check`, 30 s)**: wszyscy widzą hasła tury. Hasło przerwane przez czas jest na liście jako niezgadnięte. Zgadujący może zmienić każde z nich
  (`fix { index, hit }`), a potem wskazuje osobę, która najlepiej podpowiadała (`best { player }`, nie siebie). Bez zgadniętego hasła wysyła `next`.
  Po limicie hasła zostają tak, jak są, i nikt nie dostaje premii (`next` z kontekstem timeoutu).

### Ktoś znika

- **Zablokowany telefon albo inna aplikacja**: miejsce, punkty i kolejność zostają do końca partii, bez limitu 10 minut. Tura takiej osoby przepada po 45 s z zerem, a premię za podpowiedzi dalej może dostać. Po powrocie gra na swoim miejscu.
- **Celowe wyjście** (`leave`): partia toczy się dalej, dopóki zostają dwie osoby. Tury tej osoby znikają, nie da się jej wskazać i nie ma jej w wynikach, a premie, które przyznała, zostają. Gdy wychodzi zgadujący, zaczyna się tura następnej osoby;
  gdy klikający, przyciski dostaje następna obecna osoba. Powrót kodem przywraca punkty, ale nie opuszczone tury: kto wraca w trakcie swojej dawnej tury, czeka na następną. Gdy zostaje jedna osoba, wygrywa walkowerem.

### Punkty

- Zgadujący: 1 pkt za każde zgadnięte hasło. Najlepiej podpowiadający: połowa zgadniętych haseł tej tury, w górę.
- Przykład: Ola zgadła 7 haseł i wskazała Bartka. Ola dostaje 7 pkt, Bartek 4 pkt.
- Wygrywa największa suma. Remis na szczycie nie ma zwycięzcy, równe sumy to wspólne miejsca.

### Widoki

| Faza | Zgadujący | Podpowiadający i obserwator |
|---|---|---|
| `ready` | bez haseł | bez haseł |
| `play` | hasła tej tury do bieżącego włącznie | to samo |
| `check`, `over` | wszystkie hasła tury | to samo |

Wcześniejsze tury są jawne. Talii nie widzi nikt.

**Świadome wyjątki od reguł wspólnych**
- Telefon zgadującego dostaje hasło, którego ta osoba nie powinna znać, bo to on pokazuje je innym.
- Dźwięk: krótkie sygnały (zgadnięte, pominięte, ostatnie 5 s, koniec) tylko na telefonie zgadującego, z wyłącznikiem. Zgadujący nie widzi ekranu, a przeglądarki na iPhonie nie wibrują.

### Kim jestem? (tryb `kim`)

Każdy gra na swoim telefonie i ma własne hasło, którego sam nie widzi. Pytacie po kolei na głos, a partia trwa, aż wszyscy skończą.

- `setup` losuje każdemu inne hasło z talii `ogolne` i osobę, która zaczyna. Dalej kolejność miejsc.
- Kolejka: jedno pytanie na głos, na które da się odpowiedzieć „tak” albo „nie”, albo strzał. Limit `KIM_SECONDS = 60`; po nim pyta następna osoba (`end` z kontekstem timeoutu).
- Kolejkę zamyka klikający, czyli pierwsza obecna osoba po pytającym, także taka, która już zgadła: `pass` („Dalej”) albo `hit` („Zgadnięte”). Gdy straci połączenie, przyciski przejmuje inna osoba (`take`), nigdy pytający.
- Ostatnie kliknięcie `pass` albo `hit` cofa ten, kto kliknął (`back`), dopóki nie zapadnie następne rozstrzygnięcie, nikt nie wyjdzie ani nie wróci. Kliknięcia, które kończy partię, nie da się cofnąć, więc ekran pyta o nie drugi raz.
- Poddanie się (`quit`): tylko we własnej kolejce, 0 pkt, bez cofania.
- Kto zgadł albo się poddał, nie ma już kolejek, ale dalej odpowiada i klika.
- Koniec: nikt obecny już nie zgaduje albo minęło `KIM_ROUNDS = 30` kolejek na osobę (`turns`). Bez tego limitu partia z uśpionym telefonem nie miałaby końca. Kto nie zgadł, ma 0 pkt.
- Punkty: pierwsza zgadnięta osoba dostaje tyle, ilu graczy zaczęło partię, każda następna o 1 mniej. Przykład dla 4 osób: 4, 3, 2, 1. Osoby, które się poddały, nie zmieniają tej kolejki. Remis możliwy jest tylko przy 0 pkt.
- `turn` rośnie przy każdej zmianie kolejki, także przy cofnięciu, więc spóźniony ruch odpada, a limit liczy się od nowa.
- Wyjście: osoba znika z kolejek i z wyników, a gdy pytała, pyta następna. Po powrocie ma to samo hasło i punkty.
- Widoki: hasła innych widzi każdy gracz. Własne dopiero po poddaniu się, po końcu partii albo po zgadnięciu, gdy nie da się go już cofnąć; do tego czasu widok ma `null`. Obserwator nie widzi haseł osób, które jeszcze zgadują, bo mógłby nim być gracz na drugim urządzeniu.
- W pokoju, przy stole imprezy (3-6 osób) i przy dużym stole (3-15 osób), gdzie to jedyny tryb Czółka. Na jednym telefonie trybu nie ma, bo każdy zobaczyłby swoje hasło.

`waitingFor`: pytający. Klucz limitu jak w pozostałych trybach.

### Na jednym telefonie

Tylko na imprezie, dla 3-10 jej uczestników. Zasady, tury i punkty są te same; różni się to, co wynika z jednego telefonu:

- Osoby wybiera się w kolejności siedzenia i w tej kolejności zgadują. Kto siedzi przy stole, na którym trwa partia, albo gra już na innym telefonie, tego nie da się wybrać. „Jeszcze raz” zostawia skład i zaczyna od następnej osoby.
- Klikający nie ma osobnego ekranu: dotyka „Zgadnięte”, „Pomiń” i „Cofnij” na telefonie przy czole, który i tak jest zwrócony do niego.
- Limit czasu ma tylko zgadywanie (63 s). Przygotowanie i poprawki czekają, bo telefon idzie z rąk do rąk. Turę kogoś, kto odszedł, pomija „Pomiń turę” (0 pkt).
- Hasła użyte na tej imprezie na tym telefonie trafiają na koniec talii, więc wracają dopiero, gdy innych zabraknie.
- Partię liczy telefon, a na serwer idą na końcu same liczby tur: zgadujący, liczba haseł i najlepsza podpowiedź. Serwer sprawdza skład, kolejność i zakres (0-`MAX_WORDS`), po czym sam liczy punkty (`scoreTurns`) i miejsca (`localPlaces`).
  To świadomy wyjątek od reguły „serwer jest jedynym źródłem prawdy”: cała grupa patrzy na ten jeden ekran.
- Wynik daje punkty imprezy jak partia przy stole (§20), raz, choćby telefon wysłał go kilka razy. Nie trafia do rankingu wygranych ani historii partii.

`waitingFor`: we wszystkich fazach zgadujący, po końcu nikt. Klucz limitu: `nonce:tura:faza`. Najdłuższa partia: 10 × (45 + 63 + 30) s = 23 min.

## 22. Tajniacy (`tajniacy`)

Wariant podstawowy według przesłanej instrukcji „Tajniacy”, bez wskazówek specjalnych. Jedna osoba gra na jednym telefonie.
W zwykłym pokoju i przy zwykłym stole gra 4-6 osób, przy dużym stole Imprezy 4-10.

### Składy i plansza

- W ciągu 120 s (`TEAM_SECONDS`) każdy wybiera stronę (`team`), może zostać szefem wywiadu lub zrezygnować (`captain`) i potwierdza skład (`ready`). Na początku miejsca trafiają naprzemiennie do czerwonych i niebieskich. Zmiana składu kasuje potwierdzenia. Przejście do innej drużyny zwalnia funkcję szefa.
- Po obu stronach musi być szef i przynajmniej jeden agent w terenie. Po zgodzie wszystkich serwer losuje 25 różnych słów na planszę 5×5 (`SIDE`), kolor rozpoczynający i układ klucza. Zaczynający mają 9 haseł, rywale 8 (`AGENTS`), do tego 7 neutralnych i jeden zabójca.
- Do końca partii układ i role są stałe. Obaj szefowie widzą ten sam klucz. Agenci i oglądający widzą te same słowa, ale przynależność tylko odsłoniętych kart. Dla wszystkich jawne są składy, liczniki pozostałych haseł, liczby z kolejnych wskazówek i kolejność odkryć. Sala i TV nie dostają planszy. Rewanż od nowa ustala składy i losuje planszę z nowym kluczem.

### Tura

1. Szef aktywnej drużyny mówi na głos jeden wyraz i liczbę haseł, których dotyczy. W telefonie wybiera i potwierdza tylko liczbę (`clue`), od 1 do liczby pozostałych własnych haseł, w ciągu 90 s (`CLUE_SECONDS`). Słowa się nie wpisuje: gra ma nie zastępować rozmowy. Gracze sami pilnują, by chodziło o znaczenie, bez podawania części wyrazu, liter, położenia, dodatkowych gestów i słów z nieodsłoniętych kart.
2. Agenci tej drużyny naradzają się na głos. Szef milczy. Dowolny z jej agentów wybiera jedną kartę, po czym potwierdza strzał (`guess`). Liczy się pierwsza zatwierdzona odpowiedź. Serwer odkrywa kartę wszystkim. Każdy ruch niesie `nonce` partii i numer decyzji `rev`, więc drugi równoczesny strzał nie odkryje kolejnej karty.
3. Zawsze trzeba spróbować choć raz. Po trafieniu własnego agenta można zgadywać dalej albo spasować (`pass`). Limit to liczba ze wskazówki plus jeden. Przy „morze 3” można strzelić do czterech razy, także w pierwszej turze. Można wracać do starszych skojarzeń.
4. Neutralny kończy turę. Agent przeciwnika zbliża go do zwycięstwa i kończy turę. Po błędzie, pasie albo wyczerpaniu prób wskazówkę podaje drugi szef.

### Koniec i punkty

- Zabójca natychmiast daje zwycięstwo drugiej drużynie. Odkrycie ostatniego agenta daje zwycięstwo jego drużynie, nawet gdy strzelali rywale. Koniec ma pierwszeństwo przed zmianą tury.
- Zwycięzcy, także szef, zajmują wspólnie pierwsze miejsce, pozostali miejsce po wszystkich zwycięzcach. Nie ma remisu ani punktów za pojedyncze hasła. Przy wyniku 2 na 3, jeśli wygra para, oboje są pierwsi i dostają po 3 punkty wieczoru, rywale są na trzecim miejscu. Na imprezie wygrani dostają po 4, reszta po 1, od trzeciej partii tej gry w tym samym składzie wszyscy po 1 (§20).

### Limity i wyjście

- Wybór karty lub pas ma 60 s (`GUESS_SECONDS`) na każdą decyzję. `waitingFor` obejmuje niepotwierdzonych podczas ustalania składów, potem aktywnego szefa albo agentów. Zegar zmienia się przy przejściu do nowej fazy, tury lub kolejnego strzału. Zmiana składu nie odnawia czasu.
- Tylko zegar może wykonać `timeout`. Brak wskazówki lub strzału oddaje turę bez losowego odkrycia karty. To wyjątek od obowiązku oddania strzału. Nieustalony skład po limicie lub 4 kolejne tury bez odkrycia (`IDLE_TURNS`) przerywają partię bez wyniku.
- **Ktoś znika.** Rozłączony zachowuje miejsce. Po wyjściu można wrócić na swoją pozycję do końca partii, jeśli jest miejsce. Pozostali agenci mogą zgadywać. Gdy brakuje szefa lub wszystkich agentów, zegar dalej działa. Nikt nie przejmuje klucza. Wychodzący bez powrotu nie dostaje miejsca ani punktów. Gdy zostaje jedna osoba, obowiązuje walkower.

## 23. Bez filtra (`bez-filtra`)

Gra główna dla 3-6 osób w pokoju i przy zwykłym stole Imprezy. Każdy gra na swoim telefonie, w pionie.
Przed dołączeniem lobby zapowiada czarny humor, niezręczne sytuacje i absurdy polskiej codzienności.
Gospodarz wybiera w lobby jedną z dwóch talii, które się nie mieszają. Nie ma własnych talii ani wpisywania tekstu.

| Talia | `id` trybu | Pytania | Odpowiedzi | Zawartość |
|---|---|---|---|---|
| Oryginalna (domyślna) | `oryginalna` | 40 | 120 | teksty wybrane z bezpłatnej wersji „Kart Dżentelmenów” i dopisane do nich |
| Talia AI | `ai` | 80, w tym 30 zdań z luką | 150 | nowe teksty napisane przez AI, ostrzejsze: seks i wulgaryzmy, 18+ |

Zdanie z luką (`____`, najwyżej jedna) działa jak pytanie, też na jedną kartę. Odpowiedź wchodzi w lukę w mianowniku, bez kropki i małą literą w środku zdania (`fillGap`). Gracz widzi całe zdanie po wybraniu karty, a sędzia po jej odkryciu.

### Rozdanie i kolejność

- Serwer tasuje przez `rng` osobno pytania i odpowiedzi wybranej talii (`DECKS`) oraz miejsca. Wyjątek od startu pierwszego gracza pozwala losowo przydzielić również rolę pierwszego sędziego, która wyklucza zdobycie punktu w rundzie.
- Każdy zaczyna z 0 punktów i 6 prywatnymi odpowiedziami (`HAND_SIZE`). Wylosowana kolejność sędziów obowiązuje przez 2 pełne obiegi (`ROTATIONS`). W każdej rundzie pada nowe pytanie. Karty dobieramy bez zwracania. Przy sześciu osobach potrzeba 12 pytań i 36 + 12 × 5 = 96 odpowiedzi.

### Runda

Każdy ruch zawiera bieżący numer rundy `round` od 1. Klucz zegara zmienia się tylko ze zmianą fazy lub rundy.

1. **Odpowiedź** (40 s, `SUBMIT_SECONDS`). Wszyscy poza sędzią równocześnie wybierają po jednej własnej karcie. Po podglądzie pary zatwierdzają ją raz (`submit` z `cardId`). Karta schodzi z ręki. Autor widzi swój wybór podczas oczekiwania. `waitingFor` obejmuje tylko osoby, które jeszcze nie zagrały. Po limicie serwer losuje przez `rng` po jednej karcie z ręki każdej z nich.
2. **Czytanie** (20 s na krok, `READ_SECONDS`). Ostatnie zgłoszenie uruchamia jednorazowe tasowanie odpowiedzi przez serwer. Sędzia czyta pytanie na głos, a potem odkrywa odpowiedzi po jednej na swoim telefonie i każdą czyta (`next` z numerem kroku `step`, równym liczbie już odkrytych, więc podwójne dotknięcie nie odkryje dwóch). `next` po ostatniej odkrytej karcie otwiera wybór. Każdy krok ma własny limit, po którym robi to serwer. Reszta słucha: jej telefony pokazują tylko, która karta jest czytana. Gra wymaga więc bycia w jednym miejscu albo rozmowy głosowej.
3. **Wybór** (30 s, `PICK_SECONDS`). Sędzia widzi wszystkie odpowiedzi i wybiera jedną (`pick` z numerem `slot` od 1 do liczby odpowiedzi). Autor dostaje 1 punkt. Po czasie tylko serwer może wykonać `miss`. Nikt wtedy nie punktuje, żeby los nie rozstrzygał werdyktu.
4. **Werdykt** (8 s, `REVEAL_SECONDS`). Wszyscy widzą pytanie, zwycięską odpowiedź, jej autora i nowy wynik albo informację o braku werdyktu. Sędzia może przejść dalej (`advance`), po czasie robi to serwer. Od czytania do werdyktu `waitingFor` wskazuje wyłącznie sędziego. Przy przejściu każdy, kto zagrał, dobiera do sześciu kart, także po braku werdyktu i po ostatniej rundzie.

### Prywatność i wynik

- Publiczne są kolejność miejsc, sędzia, punkty, runda, faza, pytanie, liczba zgłoszeń i liczba odkrytych kart. Teksty odpowiedzi serwer wysyła przed werdyktem tylko sędziemu, i to dopiero po odkryciu karty. Po werdykcie wszyscy dostają zwycięską odpowiedź, a przegrane nie trafiają do nikogo więcej. Przypisanie numerów do graczy, identyfikatory cudzych kart, talie i kolejność nadsyłania pozostają na serwerze. Przy trzech osobach odpowiadający rozpoznają autora drugiej karty przez eliminację. Sędzia poznaje tylko zwycięzcę rundy, dopiero przy werdykcie.
- Obserwator i TV dostają wyłącznie widok publiczny. Gracz widzi też swoją rękę, sędzia nie ma przycisków zagrywania kart. Powrót po rozłączeniu zachowuje rękę, wybór i kolejność odpowiedzi. Zegar biegnie dalej.
- **Ktoś znika.** Po wyjściu przy dwóch lub więcej pozostałych osobach serwer od razu wykonuje ruch zegara za nieobecnego.
- Dopiero po ostatniej odsłonie gra się kończy. Nikt już nie czeka na ruch. Wyniki pokazują ostatnią odsłonę i pełną tabelę punktów malejąco, bez ujawniania rąk rywali. Miejsce to 1 plus liczba osób z lepszym wynikiem. Remis na szczycie nie daje wygranej.
- Przykład dla kolejności Ala, Bartek, Celina. Sędziują kolejno A, B, C, A, B, C. Punkty zdobywają B, A, B, C, A, a w szóstej rundzie mija czas wyboru. Po odsłonie Ala i Bartek mają po 2 punkty i pierwsze miejsce, Celina 1 punkt i trzecie miejsce.

## 24. Mafia (`mafia`)

Ukryte role dla 7-15 osób, każda na swoim telefonie. Telefon zastępuje prowadzącego: rozdaje karty, prowadzi noc i liczy głosy, a rozmowa toczy się na głos.
Gra się wyłącznie przy osobnym stole Mafii na Imprezie. Nie ma jej w zwykłym pokoju, przy zwykłym stole, w głosowaniu, linku `/?gra=` ani w seriach. Oglądający też zajmują miejsca z 15.

### Role

| Osoby | Mafia | Detektyw | Lekarz | Mieszkańcy |
|---|---|---|---|---|
| 7-9 | 2 | 1 | 1 | reszta |
| 10-12 | 3 | 1 | 1 | reszta |
| 13-15 | 4 | 1 | 1 | reszta |

- Role losuje serwer w `setup`. Detektyw, lekarz i mieszkańcy to miasto. Liczby ról z początku partii są jawne.
- Mafia zna swoich wspólników. Poza tym każdy zna tylko własną rolę. Po czyimś odpadnięciu rola zostaje tajna, a przed końcem partii cudze poznają tylko detektyw i osoby grające kartami akcji.

### Przebieg

1. **Karty (`deal`, 30 s)**: każdy zagląda do swojej karty i potwierdza (`ready`). Po komplecie zaczyna się pierwsza noc. Gdy ktoś nie potwierdzi na czas albo wyjdzie, partia kończy się bez punktów. Do karty można zajrzeć później w każdej chwili.
2. **Noc (`night`, 30 s)**: wszyscy żywi naraz wskazują jedną osobę i raz potwierdzają (`pick`). Każdy wykonuje ten sam gest, więc nie widać, kto ma rolę.
   - Mafia wskazuje cel spoza mafii. Liczy się najwięcej wskazań, a przy remisie losuje serwer. Wspólnicy nie widzą swoich wskazań.
   - Lekarz chroni jedną osobę, może siebie, ale nigdy tej samej dwie noce z rzędu.
   - Detektyw sprawdza, czy inna osoba jest w mafii. Wynik trafia na jego kartę, jeśli przeżył noc.
   - Mieszkaniec typuje, kto jest w mafii. Typ nie wpływa na noc, a czy był trafny, wiadomo dopiero po partii.
   - Wszystko rozstrzyga się razem, gdy wybiorą wszyscy albo minie czas. Kto nie zdążył, nic nie robi.
3. **Rozmowa (`day`, 60 s + 10 s na każdą żywą osobę)**: telefon mówi, kto odpadł w nocy, albo że nikt, bez powodu. Każdy żywy może zgłosić, że chce już głosować (`ready`); gdy chcą wszyscy, głosowanie zaczyna się od razu.
4. **Głosowanie (`vote`, 30 s)**: każdy żywy tajnie wskazuje inną żywą osobę. Koniec czasu to wstrzymanie się. Jawne są tylko liczby głosów. Odpada osoba, która ma ich najwięcej.
5. **Dogrywka (`runoff`, 20 s)**: przy remisie na szczycie głosują ci sami, tylko na remisujących i nie na siebie. Kolejny remis albo brak głosów: nikt nie odpada.
6. **Werdykt (`verdict`, 10 s)**: wynik głosowania. „Dalej” od wszystkich żywych skraca go. Potem kolejna noc.

Kto odpadł, zostaje na miejscu, ogląda w ciszy i nic już nie robi.

Przykłady: mafia wskazuje Olę i lekarz chroni Olę, więc rano „Nikt nie odpadł”. Ola i Kuba mają po 5 głosów z 15, więc jest dogrywka między nimi, a przy ponownym remisie oboje zostają. Zostały 2 osoby z mafii i 2 z miasta: wygrywa mafia.

### Karty akcji

Około połowy osób dostaje przy rozdaniu po jednej losowej karcie akcji, niezależnie od roli: 4 karty przy 7-9 osobach, 6 przy 10-12 i 8 przy 13-15 (`cardCount`). Każda z dziesięciu jest w partii najwyżej raz.
Kartę widzi tylko właściciel. Gra się ją raz, podczas rozmowy (`play` z nazwą karty i osobami), za życia i będąc przy stole, także po zgłoszeniu gotowości do głosowania. Wszyscy widzą, kto, co i na kogo zagrał, a wynik zna tylko grający.

| Karta | `id` | Kogo dotyczy | Działanie |
|---|---|---|---|
| Wskrzeszenie | `revive` | osoba poza grą, obecna przy stole | wraca z tą samą rolą i od razu bierze udział w rozmowie |
| Podgląd | `peek` | inna żywa | jej dokładna rola |
| Ślad | `trace` | dowolna inna, także poza grą | kogo wskazała ostatniej nocy, albo że nikogo |
| Porównanie | `compare` | dwie inne żywe | czy są po tej samej stronie |
| Kradzież | `steal` | inna żywa | jej niezagrana karta przechodzi do grającego, który może ją zagrać; bez karty przepada tylko Kradzież. Udanej kradzieży nikt inny nie widzi, poza okradzioną osobą |
| Immunitet | `immunity` | grający | dziś nie można na niego głosować |
| Podwójny głos | `double` | grający | jego dzisiejszy głos, także w dogrywce, liczy się za dwa |
| Uciszenie | `silence` | inna żywa | dziś nie głosuje, także w dogrywce |
| Barykada | `barricade` | dowolna żywa, także grający | najbliższej nocy mafia jej nie usunie |
| Amnestia | `amnesty` | wszyscy | dziś nie ma głosowania, od razu zaczyna się noc |

- Kto odpada z niezagraną kartą, nie może jej zagrać, chyba że zostanie wskrzeszony.
- Zagranie karty liczy się jako wybór, więc zeruje licznik bezczynności.

### Koniec i punkty

- Sprawdzany po każdej nocy, każdym głosowaniu i wskrzeszeniu (powrót osoby z mafii może dać jej przewagę). Miasto wygrywa, gdy nie żyje nikt z mafii, a mafia, gdy jest jej co najmniej tylu co reszty żywych.
- Cała zwycięska strona, także osoby, które odpadły, zajmuje pierwsze miejsce, reszta miejsce po wszystkich zwycięzcach. Na Imprezie to 4 i 1 punkt, od trzeciej partii w tym samym składzie po 1 (§20).
- „Najlepszy nos” to mieszkaniec z największą liczbą nocnych trafień w mafię, przy równych ten, kto typował mniej razy; dalszy remis dzielą. Bez trafień i dla osób, które wyszły, tytułu nie ma. Nie daje punktów.
- Po zwykłym końcu uczestnicy widzą role wszystkich i trafienia mieszkańców. Oglądający, sala i TV ról nie dostają.
- Dwie kolejne doby, w których nikt niczego nie wybrał (`IDLE_DAYS`), przerywają partię bez punktów. Uratowana osoba i remis w głosowaniu nigdy jej nie przerywają.

### Limity, wyjście i widoki

- Stałe w `mafia.ts` (w `index.ts` z przedrostkiem `MAFIA_`): `DEAL_SECONDS = 30`, `NIGHT_SECONDS = 30`, `TALK_SECONDS = 60`, `TALK_PLAYER_SECONDS = 10`, `VOTE_SECONDS = 30`, `RUNOFF_SECONDS = 20`, `VERDICT_SECONDS = 10`, `IDLE_DAYS = 2`.
- `waitingFor` to żywi i obecni, którzy jeszcze nie potwierdzili, w nocy razem z mieszkańcami, więc lista nie zdradza ról. Ruch niesie `nonce` partii i numer fazy `rev`; spóźniony nie trafi do następnej fazy. `timeout`, tylko od zegara, rozstrzyga całą fazę naraz.
- **Ktoś znika.** Rozłączony zachowuje miejsce, a zegar idzie dalej. Po celowym wyjściu osoba dalej żyje w grze: można ją wskazać i liczy się do przewagi, więc wyjściem nie da się wymusić wygranej. Dom zachowuje nick i kolor oraz dostaje znak „poza stołem”. Jej potwierdzony wybór zostaje, a do kolejnych nikt na nią nie czeka.
  Do końca partii może wrócić na swoje miejsce z tą samą rolą. Kto nie wrócił, nie dostaje miejsca ani punktów. Gdy któraś strona nie ma już przy stole nikogo, partia kończy się bez punktów.
- `playerView`: własna rola; mafia także wspólnicy, detektyw swoje sprawdzenia, lekarz osobę chronioną ostatniej nocy. Każdy widzi swoją kartę akcji i wyniki kart, które sam zagrał. Poza Śladem wskazań z nocy nie dostaje nikt, a pojedynczych głosów nigdy. Widz (`""`) widzi tylko żywych, historię odpadnięć, liczby głosów i zagrane karty.
- Telefon pokazuje rolę tylko podczas przytrzymania karty. Poza nią ekrany wszystkich ról wyglądają tak samo, a wibracje są wspólne. Ekran nie gaśnie do końca partii, jeśli przeglądarka to umie.
- Skutek nocy i głosowania każdy telefon odsłania przez około 4 s, w czasie najbliższej fazy: imię pada u wszystkich naraz. Gdy to odpadnięcie kończy partię, zwycięską stronę i role widać dopiero po nim.
- Dźwięk (dzwon o zmroku i świcie, stuk głosu, imię, koniec) jest domyślnie wyłączony i włącza się osobno na każdym telefonie. Jest taki sam w każdej roli.

## 25. Pod przykrywką (`pod-przykrywka`)

Gra słowna dla 4-15 osób, każda na swoim telefonie. Większość dostaje jedno słowo, agenci drugie, inne, ale z czymś wspólnym. Nikt nie wie, po której jest stronie, chyba że gracie w trybie „Agent wie”. Telefon rozdaje słowa, pilnuje kolejki i liczy głosy, a skojarzenia i rozmowa idą na głos.
Gra się wyłącznie przy osobnym stole na Imprezie, tak jak w Mafię: nie ma jej w zwykłym pokoju, przy zwykłym stole, w głosowaniu, linku `/?gra=` ani w seriach. Oglądający też zajmują miejsca z 15.

### Składy i słowa

| Osoby | Agenci | W trybie „Z Pustym” |
|---|---|---|
| 4-6 | 1 | 1, bez Pustego |
| 7-10 | 2 | 1 i Pusty |
| 11-15 | 3 | 2 i Pusty |

- Tryby: `klasyczny` (domyślny), `swiadomy` („Agent wie”) i `pusty` („Z Pustym”).
- W trybie `swiadomy` każdy widzi na karcie także swoją stronę (`aware`), a agent, który odpadnie, ma strzał jak Pusty. Agent nie wie, kim są pozostali agenci. Skład jest klasyczny, bez Pustego.
- Pusty zastępuje jednego agenta i działa od 7 osób (`BLANK_FROM`); przy mniejszej liczbie partia toczy się jak klasyczna.
- Serwer losuje parę słów z `PAIRS` w `pod-przykrywka-dane.ts` (co najmniej 60). Słowa z pary to różne rzeczy z jedną lub dwiema wspólnymi cechami (np. Kawa i Piwo, Jeż i Kaktus), a nie dwie odmiany tego samego (Kawa i Herbata). Serwer losuje też, które z nich ma większość, oraz role. Rewanż losuje wszystko od nowa.
- W pozostałych trybach agent i osoba z większości widzą to samo: samo słowo, bez strony. Pusty widzi, że słowa nie ma, więc zna swoją rolę. Liczba agentów i obecność Pustego są jawne.

### Przebieg

Partia ma najwyżej 5 rund (`ROUNDS`).

1. **Słowo (`deal`, 30 s)**: każdy zagląda do karty i potwierdza (`ready`). Po czasie gra rusza, jeśli potwierdziła choć jedna osoba, bo do karty można zajrzeć w każdej chwili. Gdy nikt nie potwierdził albo ktoś wyszedł, partia kończy się bez punktów.
2. **Skojarzenia (`clues`, 30 s na osobę)**: żywi mówią po kolei na głos po jednym skojarzeniu ze swoim słowem, bez podawania samego słowa. Mówiący potwierdza (`ready`), po czasie kolejka idzie dalej. Nic się nie wpisuje.
   Pierwszą osobę losuje serwer, nigdy Pustego, bo nie miałby na czym się oprzeć. To wyjątek od startu od pierwszego gracza i reguła znana wszystkim. W następnej rundzie zaczyna kolejna żywa osoba z listy.
3. **Rozmowa (`talk`, 60 s + 5 s na każdą żywą osobę)**: szukacie, kto ma inne słowo. Gdy wszyscy zgłoszą gotowość (`ready`), głosowanie zaczyna się od razu.
4. **Głosowanie (`vote`, 30 s)**: każdy żywy tajnie wskazuje inną żywą osobę (`pick`). Koniec czasu to wstrzymanie się. Jawne są tylko liczby głosów. Odpada osoba, która ma ich najwięcej.
5. **Dogrywka (`runoff`, 20 s)**: przy remisie na szczycie głosują ci sami, tylko na remisujących i nie na siebie. Kolejny remis albo brak głosów: nikt nie odpada.
6. **Strzał (`guess`, 45 s)**: gdy odpada Pusty, a w trybie „Agent wie” agent, raz wpisuje słowo większości (`guess`, do 40 znaków). Wielkość liter, polskie znaki i spacje na brzegach nie mają znaczenia. Trafienie kończy grę samodzielną wygraną tej osoby, bez pozostałych agentów. Strzela także wtedy, gdy jej odpadnięcie i tak kończyłoby partię.
   Treść chybionego strzału zostaje tajna do końca, bo agent, który zobaczyłby w nim swoje słowo, poznałby swoją stronę. W trybie „Agent wie” pudło podpowiadałoby pozostałym agentom.
7. **Werdykt (`verdict`, 10 s)**: kto odpadł i po której był stronie, bez słów. „Dalej” od wszystkich żywych skraca go. Potem następna runda.

Kto odpadł, zostaje na miejscu, ogląda w ciszy i nie zdradza słowa.

Przykłady: przy 4 osobach agent wygrywa, gdy odpadną dwie osoby z większości i zostanie jeden na jednego. Przy 7 osobach z Pustym odpada Pusty i pisze „kawa”, a większość ma „Kawa”: wygrywa tylko on.

### Koniec i punkty

- Sprawdzany po każdym głosowaniu, a gdy ktoś ma strzał, po nim. Większość wygrywa, gdy nie żyje żaden agent ani Pusty. Mniejszość (agenci i Pusty razem) wygrywa, gdy jest jej co najmniej tylu co reszty żywych albo gdy ktoś z niej przetrwa 5. rundę.
- Cała zwycięska strona, także osoby, które odpadły, zajmuje pierwsze miejsce, reszta miejsce po wszystkich zwycięzcach. Kto chybił, wygrywa razem z mniejszością, jeśli ona wygra. Po trafieniu pierwsza jest tylko osoba, która trafiła, a reszta druga. Na Imprezie to 4 i 1 punkt, od trzeciej partii w tym samym składzie po 1 (§20).
- Po zwykłym końcu uczestnicy widzą oba słowa, role i strzały. Oglądający, sala i TV ich nie dostają; TV pokazuje sam wynik.
- Dwie kolejne rundy bez żadnego głosu (`IDLE_ROUNDS`) przerywają partię bez punktów, także gdy druga z nich jest ostatnia.

### Limity, wyjście i widoki

- Stałe w `pod-przykrywka.ts` (w `index.ts` z przedrostkiem `POD_PRZYKRYWKA_`, gdy używa ich ekran): `DEAL_SECONDS = 30`, `CLUE_SECONDS = 30`, `TALK_SECONDS = 60`, `TALK_PLAYER_SECONDS = 5`, `VOTE_SECONDS = 30`, `RUNOFF_SECONDS = 20`, `GUESS_SECONDS = 45`, `VERDICT_SECONDS = 10`, `ROUNDS = 5`, `BLANK_FROM = 7`, `IDLE_ROUNDS = 2`, `GUESS_MAX = 40`.
- `waitingFor`: w skojarzeniach mówiący, w strzale osoba, która odpadła, w pozostałych fazach obecni, którzy jeszcze nie potwierdzili. Ruch niesie `nonce` partii i numer kroku `rev`; spóźniony nie trafi do następnego. `timeout`, tylko od zegara, rozstrzyga całą fazę, a w skojarzeniach jedną osobę.
- **Ktoś znika.** Rozłączony zachowuje miejsce i słowo, a zegar idzie dalej. Po celowym wyjściu osoba dalej jest w grze: można na nią głosować i liczy się do przewagi, a jej kolejka i strzał przepadają od razu. Do końca partii może wrócić na swoje miejsce z tym samym słowem.
  Kto nie wrócił, nie dostaje miejsca ani punktów. Gdy na końcu któraś strona nie ma już przy stole nikogo, partia kończy się bez punktów.
- `playerView`: własne słowo (`null` u Pustego). Nikt przed końcem nie dostaje cudzego słowa, żywej osobie mówimy o jej stronie (`role`) tylko w trybie „Agent wie” i tylko o własnej, a pojedynczych głosów nie dostaje nikt nigdy. Widz (`""`) widzi kolejkę, żywych, liczby głosów i strony osób, które odpadły.
- Telefon pokazuje słowo tylko podczas przytrzymania karty. Zakryte ekrany większości, agentów i Pustego są takie same, a wibracje wspólne.

## 26. Kto z nas? (`kto-z-nas`)

Na sali Imprezy może trwać jedna taka gra. Każdy może zebrać chętnych. Dołącza się samodzielnie przed startem, poza trwającą partią przy stole lub w Czółko na jednym telefonie. Zajętych osób nie można zapraszać do stołów ani wybrać do Czółka.

### Zbiórka i pytania

- Prowadzący wybiera kategorię i zaczyna przy 4-30 osobach. Kategorie to Na rozgrzewkę, Absurdalne, Imprezowe, Bez cenzury (dla dorosłych) i Sylwestrowe. Mieszane czerpią ze wszystkich pięciu, także z Bez cenzury. W każdej puli najpierw padają nowe pytania, potem najdawniej użyte na tej imprezie.
- Każde z 8 pytań trwa do 30 sekund. Wskaż, kto najbardziej pasuje do pytania, i wytypuj, kto dostanie najwięcej głosów. Możesz wskazać siebie i wybrać tę samą osobę dwa razy.
- „Gotowe” wysyła oba wybory. Telefon ukrywa odpowiedź, ale można ją zmienić, dopóki trwa pytanie. Na 2 sekundy przed końcem telefon próbuje wysłać komplet wyborów automatycznie. Komplet odpowiedzi wszystkich osób od razu zamyka pytanie.

### Wynik i prywatność

- Przez 10 sekund telefony i TV pokazują wynik zbiorczy. Trafny typ daje 1 punkt. Przy remisie dwóch lub trzech osób na czele każda z nich jest trafnym typem. Przy większym remisie nikt nie punktuje. Przy mniej niż 3 ważnych głosach nie ma zwycięzcy ani punktów.
- W trakcie gry tylko ty widzisz swoją odpowiedź, trafienie i sumę punktów. Po zamknięciu pytania serwer usuwa indywidualne odpowiedzi. Wynik pokazuje liderów i liczbę głosów, bez listy głosujących.
- Wygrywa największa suma punktów, równe wyniki dają wspólne miejsce. Do tabeli trafiają osoby, które zostały do końca i odpowiedziały choć raz. Potrzeba przynajmniej dwóch takich osób. Impreza nalicza punkty raz za całą partię według §20. TV pokazuje finał przez 20 sekund. Rewanż zaczyna nową zbiórkę.

### Powrót i przerwanie

- Odświeżenie przywraca grę. Wyjście usuwa osobę i jej odpowiedź, a głosy na nią nie liczą się przy zamknięciu pytania. Prowadzenie przejmuje pierwsza pozostała osoba. Po starcie spadek poniżej 4 osób przerywa grę. Prowadzący lub administrator może ją przerwać. Przerwana gra nie daje punktów.
- Zbiórka wygasa po 10 minutach bez zmian. Jeśli przez ponad 10 minut od terminu nikt nie odczyta gry ani nie wykona ruchu, gra przepada, z wyjątkiem gotowego wyniku po ostatnim pytaniu. Wynik jest dostępny do następnej zbiórki, najwyżej 30 minut.

## 27. Tajna misja (`tajna-misja`)

Każdy gra na swoim telefonie, a zadania wykonuje wśród gości. Gra działa w tle. „Na salę” chowa zadanie i pozwala usiąść przy stole, przyjąć zaproszenie albo dołączyć do innej gry. Do zadania wraca się przez „Tajna misja” na sali.

### Start i zadania

- Dowolna osoba tworzy grę. Pozostali dołączają dobrowolnie. Dołączenie oznacza gotowość. Prowadzący lub administrator rozdaje zadania przy 5-30 osobach. Można dołączyć również w trakcie.
- Każdy dostaje trzy różne zadania, po jednym do wglądu. Najpierw serwer rozdaje te, które w tej grze padały najrzadziej. Przytrzymaj kartę, żeby przeczytać zadanie. Gdy je wykonasz, wybierz „Zgłoś wykonanie” i wskaż inną osobę z gry jako świadka.
- Świadek zobaczy zadanie i może je potwierdzić lub odrzucić. Potwierdzenie daje wykonawcy 2 punkty, odmowa lub brak odpowiedzi do finału daje 0. Od chwili zgłoszenia zadanie jest chronione i od razu dostajesz następne. Świadka można zmienić tylko wtedy, gdy opuścił grę przed odpowiedzią.

### Demaskowanie

- Masz trzy próby na partię. Wybierz inną osobę i wskaż jej bieżące zadanie spośród trzech. Wszyscy zgadujący widzą ten sam zestaw dla danego zadania. Po wybraniu osoby nie można jej zmienić, ale można odłożyć zgadywanie.
- Próba zużywa się przy wskazaniu zadania. Trafienie daje 1 punkt, pali zadanie i odsłania jego właścicielowi następne. Pudło pozostaje tajne. Nie można ponownie zgadywać tego samego zadania tej osoby.
- Liczy się kolejność ruchów na serwerze. Jeśli przed wyborem zadanie zostanie zgłoszone, spalone lub jego właściciel odejdzie, próba pozostaje do wykorzystania.

### Wyjście i finał

- W zbiórce można wyjść i dołączyć ponownie. Po starcie „Opuść grę” oznacza utratę własnych zadań i punktów bez powrotu do tej partii. To samo dzieje się po usunięciu z imprezy lub zwolnieniu nicku. Punkty innych osób zostają. Prowadzenie przejmuje pierwsza pozostała osoba.
- Prowadzący lub administrator może odwołać zbiórkę albo ogłosić finał. Gra kończy się również po spadku poniżej trzech osób lub przy zakończeniu imprezy. Aby obejrzeć zadania, ogłoście finał przed zakończeniem imprezy.
- Do tabeli wchodzą osoby nadal w grze, które zgłosiły zadanie lub wykorzystały próbę. Potrzeba przynajmniej dwóch takich osób. Wygrywa największa suma punktów, remis daje wspólne miejsce. Punkty Imprezy liczą się raz za partię według §20.
- W finale uczestnicy mogą sprawdzić zadania, które inni dostali do wykonania. Nie widać, kto odmówił potwierdzenia. Telewizor pokazuje przez 20 sekund do dziesięciu pierwszych wyników, bez treści zadań. „Jeszcze raz” zastępuje finał nową zbiórką.

## 28. Anonimowe wyznania (`anonimowe-wyznania`)

W pokoju i przy stole Imprezy. Gospodarz wybiera tryb: Normalne (domyślny, 24 pytania o drobne wpadki) albo 18+ (60 pytań o seks, związki i alkohol).
Pule się nie mieszają, a zasady i punkty są te same. Serwer tasuje pytania z wybranej puli bez powtórzeń w partii. W każdej z 6 rund wszyscy mają wspólne 30 s.
Wyślij razem „Tak” albo „Nie” i przewidywaną liczbę „Tak” od zera do liczby graczy, wliczając siebie. Możesz spasować. Brak ruchu to pas.
Przy co najmniej trzech odpowiedziach odsłaniamy tylko liczbę „Tak” i liczbę odpowiedzi. Dokładny typ daje 2 pkt, pomyłka o jeden daje 1 pkt.
Przy mniej niż trzech odpowiedziach nie pokazujemy wyniku i nikt nie punktuje. Pas zawsze daje zero.
Serwer usuwa odpowiedzi po podliczeniu. Tylko ty widzisz swój typ. Przy jednomyślności można domyślić się odpowiedzi.
Odsłona trwa 8 s lub do „Dalej” wszystkich. Po ostatniej zostaje wynik rundy i ranking. Najwięcej punktów wygrywa, równe sumy dają wspólne miejsce.
**Ktoś znika.** Na osobę, która wyszła, nikt nie czeka, a jej oddany głos zostaje. Po powrocie gra od następnej rundy z dawnymi punktami.
Gdy zostają dwie osoby, partia kończy się z dotychczasowymi punktami: od razu, gdy w rundzie nie zbiorą się już trzy odpowiedzi, a inaczej po jej odsłonie.
Obserwator widzi pytanie i publiczną odsłonę.

## 29. Ranking Znajomych (`ranking-znajomych`)

Tak jak w §28 obowiązują oba rodzaje stołów, 6 losowych pytań bez powtórzeń, wspólne 30 s, pas po czasie, 8 s odsłony z „Dalej”, wyjścia i ranking końcowy.
Gospodarz wybiera tryb: Normalne (domyślny, 60 pytań o charaktery i codzienne nawyki) albo 18+ (60 pytań o seks, randki i alkohol). Pule się nie mieszają, a zasady i punkty są te same.
Wskaż po kolei trzy różne osoby z początkowego składu, możesz wybrać siebie. To jednocześnie głos i prognoza.
Każde podium daje kolejno 3, 2 i 1 głos. Suma głosów ustala miejsca w pytaniu. Remisy zajmują wspólne miejsce, np. 1, 1, 3.
Dostajesz 1 pkt za każdą osobę na trafionym miejscu. Przy mniej niż dwóch oddanych podium nie ma punktów ani odsłony głosów.
Widać tylko wspólne zestawienie oraz własny wybór, obserwator widzi wyłącznie zestawienie.

## 30. 5 sekund (`piec-sekund`)

W pokoju i przy stole Imprezy serwer tasuje kolejkę i zadania bez powtórzeń. Każdy odpowiada trzy razy.
Gospodarz wybiera tryb: Normalne (domyślny, 48 zadań o codziennych rzeczach) albo 18+ (60 zadań o seksie, randkach i alkoholu). Pule się nie mieszają, a zasady i punkty są te same.
Mówiący uruchamia turę przyciskiem „Start” albo po 15 s zaczyna się ona sama. Dopiero wtedy wszyscy, także obserwator, widzą zadanie.
Przez 2 s jest czas na przeczytanie, potem odliczanie rusza samo i przez 5 s wymieniasz na głos trzy różne przykłady. Tylko zegar kończy odpowiedź. Następna osoba w kolejce ma 12 s na zaliczenie (1 pkt) lub odrzucenie (0 pkt).
Brak oceny oznacza zero. Po ocenie sędzia zostaje mówiącym, poza ostatnią turą. Po świadomym wyjściu pomijamy tury nieobecnego, a ocenę przejmuje kolejna obecna osoba i zatrzymuje ją do końca tury, także gdy nieobecny wróci. Przerwana odpowiedź przepada. Najwięcej punktów wygrywa, remisy mają wspólne miejsce.
Po partii widać ostatnie zadanie, werdykt i ranking.
