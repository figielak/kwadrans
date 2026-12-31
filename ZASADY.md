# Jak wprowadzać nową grę

Kolejność jest stała: **ustalenia → testy zasad → kod zasad → ekran → podpięcie**. Każdy krok to osobny commit.
Ten plik opisuje proces i to, co ma być wspólne dla wszystkich gier. Zasady konkretnych gier są w `ZASADY-GIER.md`,
architektura i reguły platformy w `KONCEPT.md` (sekcja 3).

## 1. Co ustalić, zanim powstanie jakikolwiek plik

Wynikiem tego kroku jest nowa sekcja w `ZASADY-GIER.md` i wiersz w jej tabeli. Dopóki któryś punkt jest niejasny,
nie piszemy testów.

**Tożsamość**
- `id` (małe litery, myślniki). Jest kluczem rankingu w SQLite, więc **nie zmienia się nigdy**, nawet gdy zmieni się nazwa w UI.
- Nazwa w UI: krótka, jedno lub dwa słowa, mieści się na kaflu w lobby.
- Liczba graczy (`minPlayers`, `maxPlayers`). `minPlayers: 1` oznacza mini-grę, a z `long: true` dłuższą grę solo (kilka minut): poza turniejem, wyzwaniem dnia i losowaniem, za to z kaflem wśród gier głównych i kartą „Jak grać”.
- Tryby (opcjonalnie, tylko gry główne; mini-gra ma zasady narzucone z góry): lista `modes` z `id`, nazwą i jednolinijkowym opisem, w kolejności wyświetlania; domyślny ma `default: true`. Tryb zmienia liczby
  (plansza, flota, flagi zasad), nie mechanikę; wszystkie tryby liczą się do jednego rankingu (wzór: `statki.ts`).

**Typ gry** (decyduje o całej reszcie)

| Typ | Kto rusza | Gdzie toczy się partia | Wzorzec do skopiowania |
|---|---|---|---|
| po kolei | jedna osoba w `waitingFor` | serwer | `piec-w-rzedzie.ts`, `chinczyk.ts` |
| ukryty stan | jedna lub obie | serwer, `playerView` filtruje | `statki.ts` |
| równoczesna z fazami | kilka osób naraz | serwer, `turn()` z kluczem fazy | `panstwa-miasta.ts` |
| mini-gra | wszyscy naraz, każdy u siebie | klient, serwer dostaje jeden `result` | `stoper.ts` |

**Zasady**
- Przebieg tury i wszystkie ruchy (lista wariantów `Move`).
- Koniec gry: kiedy następuje, kto wygrywa, co przy remisie, czy jest pełny ranking, czy tylko zwycięzca.
- Co jest losowe i kiedy jest losowane (zawsze na serwerze, z `rng`).
- Co jest ukryte przed kim, i co widzi obserwator.
- Limit tury w sekundach oraz co dokładnie robi `timeoutMove` w każdej fazie.
- Dla mini-gry: jednostka wyniku, kierunek (mniej czy więcej lepiej), rozstrzyganie remisu,
  zakres wartości możliwych do uzyskania (serwer odrzuca resztę) i najgorszy wynik po limicie czasu.
- Wszystkie liczby (rozmiar planszy, liczba rund, czasy, kary) jako nazwane stałe, bez „około”.

**Ekran**
- Pion czy poziom. Poziom tylko wtedy, gdy plansza naprawdę nie mieści się w pionie (Kampus Tour, a w Czółku sam telefon zgadującego w trakcie tury; klasa `.landscape`).
- Co gracz widzi, gdy czeka na innych, i co widzi obserwator.
- Co pokazuje ekran końcowy poza rankingiem.

## 2. Testy przed kodem

Plik `packages/games/src/<id>.test.ts` powstaje i jest commitowany **przed** `<id>.ts`
(commit `test(<id>): add rules tests`, potem `feat(<id>): implement rules`, potem ekran; format w `AGENTS.md`). W chwili commitu testy nie przechodzą
i tak ma być. Kod zasad jest gotowy, gdy przechodzą wszystkie, bez zmieniania testów pod implementację.
Jeśli w trakcie okaże się, że zasada była źle pomyślana, najpierw zmienia się test i `ZASADY-GIER.md`, potem kod.

Nagłówek pliku to komentarz z listą zasad, które testy ustalają (wzór: `stoper.test.ts`).

### Testy obowiązkowe w każdej grze

- W grach na co najmniej trzy osoby sprawdź rozłączenie i świadome wyjście w każdej fazie, dalszą grę bez czekania na tę osobę, powrót do zachowanych kart i punktów, wynik bez osoby, która nie wróciła, oraz walkower po wyjściu przedostatniej osoby.

- **Definicja**: `minPlayers`, `maxPlayers`, `turnSeconds` albo `turn()`; świeża gra nie jest skończona.
- **Setup**: stan początkowy, kto zaczyna (`waitingFor`), dwa różne seedy dają różne losowania, ten sam seed to samo.
- **Walidacja**, każdy przypadek osobno:
  - gracz spoza gry,
  - ruch poza swoją turą albo w złej fazie,
  - ruch poprawny w kształcie, ale niedozwolony (zajęte pole, za mało pieniędzy, drugi wynik),
  - ruch po końcu gry,
  - wartości brzegowe: pierwsza i ostatnia dozwolona przechodzą, sąsiednie nie.
- **Schemat**: `moveSchema` odrzuca śmieci z sieci (zły typ, brak pola, za długi tekst, liczba niecałkowita).
- **Każda zasada z sekcji w `ZASADY-GIER.md`** ma co najmniej jeden test nazwany tak, jak brzmi zasada.
- **Koniec gry**: wygrana każdego gracza (nie tylko pierwszego), remis, ranking w dobrej kolejności, `waitingFor` puste po końcu.
- **Limit czasu**: `timeoutMove` w każdej fazie zwraca ruch, który przechodzi `validateMove`.
- **Stan**: `applyMove` nie zmienia poprzedniego obiektu; stan przeżywa `JSON.parse(JSON.stringify(...))`.
  Pilnuje tego wspólny `zapis.test.ts` (partia zapisywana po każdym ruchu toczy się tak samo), bo pokoje są zapisywane w SQLite.

### Testy zależne od typu

- **Ukryty stan**: `playerView` dla gracza nie zawiera danych przeciwnika, w każdej fazie; widok obserwatora (`""`)
  nie zawiera danych żadnej strony; po odsłonięciu widać dokładnie to, co odsłonięte.
- **Fazy równoczesne**: `waitingFor` kurczy się po kolei, `turn().key` zmienia się tylko przy zmianie fazy,
  minimalna i maksymalna liczba graczy (progi głosowań, większość przy 2 osobach).
- **Mini-gra**: wynik poza zakresem i wynik niecałkowity odpadają, drugi wynik odpada, remis nie daje zwycięzcy,
  gra solo kończy się rankingiem bez zwycięzcy, rewanż daje inne wyzwanie. Jeśli wynik liczy serwer z surowych danych
  (`kolo`, `kolor`, `kropki`), testowana jest funkcja licząca, także na danych zepsutych.

### Jak pisać

- Gracze to stałe `A`, `B`, `C` z imionami, RNG to `createRng(seed)`.
- Pomocnik `send(state, player, move)` sprawdza `validateMove`, potem woła `applyMove` (wzór w każdym pliku testów).
- Nazwy testów po polsku, opisują zasadę, nie funkcję („trafienie daje kolejny strzał”).
- Stan do testu buduje się ruchami albo małym pomocnikiem, nie ręcznie wpisanym obiektem, żeby test nie zależał od kształtu `State`.

## 3. Spójność zasad między grami

Te rzeczy działają tak samo w każdej grze. Odstępstwo wymaga wpisu w `ZASADY-GIER.md` z powodem.

- **Po limicie tury jest ruch, nie przegrana.** `timeoutMove` wybiera ruch neutralny albo losowy dozwolony;
  w mini-grze jest to najgorszy możliwy wynik. Schulte i Sudoku oznaczają nowe nieukończenie przez `completed: false`:
  każde ukończenie jest wyżej, nieukończeni remisują. Taki wynik powstaje wyłącznie w zaufanej ścieżce timeoutu serwera.
- **Remis nie ma zwycięzcy.** `isOver` zwraca wtedy samo `ranking`. Mini-gry używają `ranked` (czyli `rankResults` i `places` z jednego komparatora) i nie liczą remisu ani gry solo do wygranych (rekord zapisuje się także solo, z wyjątkiem nowych timeoutów Schultego/Sudoku);
  te timeouty zwracają niefinitywny `record.score` jako sygnał „brak rekordu”, filtrowany przed zapisem.
  Nieskończoność nie trafia do stanu JSON ani bazy. Stare detail bez `completed` zachowujemy bez przypisywania statusu;
  bez `places` mini-gra nie przejdzie testu kontraktu, bo turniej liczy z niego punkty.
  Świadomy remis po osiągnięciu kompletu jest dopuszczalny: zasady gry opisują powód, a wspólny komparator zachowuje
  ten sam remis w wyniku i miejscach. Sam osiągalny sufit nie wymusza nowego `tie`, pomiaru szybkości ani dodatkowych rund.
- **Kto zaczyna**: pierwszy z `players`. Kolejność miejsc rotuje platforma przy rewanżu, gra nie losuje startu sama. W Tajniakach zaczyna drużyna z dziewięcioma hasłami, którą wyznacza klucz, a w Pod przykrywką losowa osoba, ale nigdy Pusty (`ZASADY-GIER.md` §25).
- **Losowość tylko z `rng`** przekazanego do `setup` i `applyMove`. Żadnego `Math.random` ani `Date.now` w zasadach.
  Losowość czysto klienckiej dekoracji lub wyboru gry nie ustala wyzwania, punktacji ani stanu zasad i nie podlega tej regule.
- **Stan to zwykły obiekt** dający się zapisać do JSON, a `applyMove` zwraca nowy.
  Zmiana kształtu stanu istniejącej gry, po której partia sprzed wdrożenia nie może toczyć się dalej (nowe wymagane pole, inne znaczenie pola),
  podbija `stateVersion` tej gry: serwer odtwarza po restarcie zapisane pokoje, a taką partię zamienia na lobby.
- **`validateMove` jest jedynym strażnikiem.** Ekran może blokować przyciski, ale serwer niczego nie zakłada.
  Mini-gry zachowują model zaufania opisany w `ZASADY-GIER.md` §1: czas i reakcje mierzy klient, aby opóźnienie sieci
  nie wpływało na pomiar; serwer waliduje dane i liczy wynik tam, gdzie ma dane surowe (np. Koło z punktów rysunku).
  Walidacja nie jest dowodem prawdziwości pomiaru klienta.
- **Mini-gra ma jeden ruch `result`** i pole odróżniające partie (wyzwanie albo `nonce`), po którym ekran montuje się od nowa przy rewanżu.
- **Ekran końcowy mini-gry rysuje się z samego stanu.** Rekordowa partia w rankingu to stan z `soloState` pokazany komponentem gry z `me=""`,
  więc dane gracza leżą w mapach z id gracza w kluczach (`results`, `taps`…), a wyniki nie zależą od stanu lokalnego komponentu. Nową mini-grę dopisz w `MiniGame.tsx`.
- **Losowanie nie zmienia sufitu wyniku.** Rekordy porównują różne partie, więc każda musi dawać tyle samo do zdobycia:
  cele, od których zależy wynik, mają stałą sumę (`withSum` z `core.ts`), a gra na reakcję ma stałą liczbę bodźców (Refleks), nie stały czas z losowymi przerwami.
  Rodzaje plansz o różnej trudności idą potasowanymi kompletami, nie osobnym losowaniem na planszę (Kolor liter, Inny element, Liczenie, Obrót).
  Gdy gracz decyduje, kiedy przestać i zachować zdobycz (decyzja stop), obowiązuje stały komplet celów tasowany między partiami (Balon: 4, 7, …, 31);
  równa suma różnych rozkładów nie zapewnia tego samego ryzyka. Sama stała suma wystarcza dopiero po uzasadnieniu
  w zasadach gry wpływu rozkładu na decyzje i wynik, nie jako dowód jednakowej trudności dla ludzi.
  Przytrzymaj i Za zasłoną zachowują losowe cele o stałej sumie: odtwarzanie różnych czasów jest treścią zadania,
  a gracz nie wybiera chwili zgarnięcia punktów kosztem ryzyka ich utraty. Nie przenosimy do nich kompletu gry ryzyka.
- **Kara za pomyłkę w grach na czas** to blokada 1 s albo doliczony czas, nigdy koniec partii (inaczej losowe klepanie wygrywa albo jedna pomyłka psuje zabawę).
- **Wspólne funkcje z `core.ts`** zamiast własnych: `shuffle`, `rankResults`, `ranked`, `average`, `byHitsThenAverage`.
  Dwie gry o tej samej mechanice dzielą moduł (jak `quiz.ts` dla Kolorów i Liczenia).
- **Limity tury**: 60 s na ruch w grach po kolei (wyjątek: Poprawka, 25 s na całą turę, bo przy 6 osobach czeka się na pięć innych; Szybki Chińczyk 20 s); w mini-grze limit `L >= max(1,2 * T, T + 10 s)`.
  Mini-gra ma jeden termin od końca instrukcji (ostatni „Start” albo 15 s); żaden ruch, także rywala, go nie odnawia.
  Zapas wynosi więc co najmniej 20% czasu `T` i co najmniej 10 s. Model `T` zapisujemy jawnie:
  suma czasów stałych (wstęp po starcie, pokazy, odsłony, pauzy) + czas decyzji wolnego, uczciwego gracza + czas sieci.
  Każdy składnik ma źródło: stała kodu, założenie albo pomiar. Czasy ludzkie, np. 5 s na celowanie,
  oraz budżet sieci są założeniami, dopóki nie zostaną zmierzone; model nie jest pomiarem ani gwarancją wystarczającego czasu.
  Decyzji objętych twardym limitem wewnętrznym nie doliczamy drugi raz ponad ten limit. Uwzględniamy wymagane kliknięcia
  po odsłonach; oceniamy przypadek solo lub ostatniego gracza klikającego „Start”, bez czasu zyskanego od rywali.
  Zapas podajemy w sekundach i procentach. Gdy długość zależy od osiąganej serii, opisujemy `T(N)` oraz zachowanie po limicie,
  zamiast deklarować nieograniczoną partię mieszczącą się w stałym czasie.
- **Obserwator** dostaje widok dla `""` i zawsze widzi coś sensownego.

**Wyjątki od zapasu i stan wdrożenia normy (2026-10-26)**

- Środek pozostaje przy 60 s, a Tort przy 120 s. Są to świadome wyjątki na ten etap, mimo wątpliwości modelowych;
  brak pomiaru ludzi nie potwierdza wystarczalności czasu. Ewentualne zwiększenie po pomiarach wymaga osobnej decyzji.
- Dla Który rok? zatwierdzono 270 s przy `T = 228 s`: 42 s zapasu, około 18,4%, zamiast 273,6 s wymaganych przez pełne 20%.
  To nazwany wyjątek od progu 20% (P4-021).
- Przyjęcie normy nie zmienia automatycznie stałych, losowania ani punktacji istniejących gier. Aktualne liczby pozostają
  w `ZASADY-GIER.md`; ich dostosowanie wymaga testu i dokumentacji przed kodem w odpowiednim pakiecie.
  Nie wszystkie obecne gry spełniają już powyższe normy.

## 4. Spójność wyglądu

Ekran gry to jeden plik `apps/web/src/games/<Gra>.tsx`. Dostaje `view`, `me`, `players`, `onMove`
(oraz `canMove` albo `ranking`) i nie wie nic o sieci.

**Czego gra nie rysuje sama**
- Nagłówek ze statusem („Twój ruch”, „Ruch: <nick>” z nickiem w kolorze gracza, „Wygrywasz!”; w fazie, w której wszyscy działają naraz, u mnie „Twój wybór” albo nazwa fazy z `myPhaseTitle` w `screens/header.ts`, np. „Ustaw statki”, „Głosowanie”, „Odsłona”;
  czekając na kilka osób w zwiniętym nagłówku krótko „Jeszcze 5 osób” z `waitingTitle`, a kto, mówią kropki; ikony zostają w pierwszej linii), pasek czasu w kolorze gracza z ruchem, lista graczy z liczbą wygranych partii (puchar i podpis „wygrane” przed liczbą; po partii z bohaterem pigułek nie ma, bo powtarzałyby jego wiersze),
  w aktywnej partii zamiast pigułek rząd kropek przy liczniku (`GameDots` w ui.tsx): inicjał z `initials`,
  w mini-grach pierścień postępu z ruchu `progress` (pełny po oddaniu wyniku), w grach po kolei pełny pierścień u gracza z ruchem,
  przygaszenie u czytającego zasady, przerywany obrys u rozłączonego, u osoby, która wyszła z partii, ten sam obrys z przygaszeniem na końcu rzędu („poza grą”), kreska pod własną kropką (zawsze pierwszą), odznaka z wygranymi (w turnieju prostokątna, z punktami; zera nie widać; w Kropkach i kreskach, Kapslach, Licytacji i Poprawce (liczba kart) w trakcie partii wynik gry zamiast osobnego rzędu wyników, `SCORE_ON_DOTS`);
  dotknięcie kropek rozwija pigułki z nickami i dokładnym postępem. W grze solo kropek nie ma.
  Nick i kolor gracza plansza bierze z `players` przekazanego przez `Game.tsx` (`peopleOf` w `left.ts`): są tam też osoby, które wyszły. Wyjście i powrót ogłasza krótki komunikat, raz i nigdy po odświeżeniu.
  „Oglądasz”, komunikat o rozłączeniu, przyciski „Inna gra” i wypełniony „Rewanż” obok siebie (prośba rywala stoi w „Rewanżu”) oraz małe „Do lobby” pod nimi (tylko gospodarz); oglądający gość ma w tacy notkę „Oglądasz. Gracze decydują, co dalej”. To wszystko daje `screens/Game.tsx`.
- Wynik po partii z ludźmi: `ResultHero` (ui.tsx) z `heroResult` (`screens/results.ts`), liczony wyłącznie ze stanu. Tytuł to największy tekst ekranu, pod nim miejsca, nicki,
  jedna liczba z `record` i różnica do osoby wyżej (bez liczby w grach bez `record`, po wyniku nieskończonym i w walkowerze; bez różnicy przy remisie). Wynik gry (pary, pionki w domu, kwadraty, punkty) stoi tylko w wierszu bohatera. U mnie różnica jest nazwana („Do miejsca wyżej · 1 pkt”), u innych to strzałka. Od drugiej partii jedna karta „Wieczór”: linia o mnie (`eveningLine` w `results.ts`: „Prowadzisz w wieczorze o 2 pkt”, „Do lidera wieczoru: 3 pkt”) i tabela.
  Solo bohatera nie ma. Po ostatniej grze Turnieju i Igrzysk bohaterem jest tabela całej serii (`seriesHero`: punkty i wygrane gry), a wynik ostatniej gry stoi zwinięty pod „Ostatnia gra: …”; panel rekordu zostaje na wierzchu tylko, gdy jest co świętować.
  Między grami serii pod bohaterem jedna linia o zmianie w tabeli (`seriesLine`: „Turniej: +2 pkt, awans na 1. miejsce”). Kropek graczy po partii nie ma.
  Własny ekran końcowy gry trafia pod „Szczegóły” (`ResultDetails`, zwinięte), gra pozostaje zamontowana od początku partii. Kampus Tour: własny tytuł, pod nim powód końca (`kampusReason`) i same wiersze, bez odsłony; majątek w wierszach tylko, gdy to on rozstrzygnął, a akcje stoją w kolumnie z boku.
- Wynik mini-gry pokazuje każdą liczbę raz i w jednej jednostce, tej z rekordu (`FORMAT` w `screens/format.ts`): Stoper i Rytm mają w kaflu odchyłkę w ms, a próby albo tempo to mała linia szczegółu;
  tabela rund nie powtarza wyniku z `Scores`, a w solo znika własny wiersz pod kaflem. Kolejność ekranu: bohater (w solo ekran końcowy gry pod jej nazwą zamiast „Koniec”),
  panel rekordu z `resultModel` (jedna linia celu i najwyżej trzy wiersze: ja, osoba tuż wyżej, lider; lider widzi siebie i osobę tuż za sobą), rekord stołu z pojedynkiem w jednym wierszu (podpis „Pojedynki w tej grze”; przy 3+ osobach pojedynki są w „Szczegółach”), karta wieczoru, taca.
  Rekord oznacza się raz: `BADGE_TEXT` „Rekord gry!” tylko dla najlepszego wyniku wszystkich, „Twój rekord” dla własnego, „Pierwszy wynik”; w pokoju przy moim wierszu bohatera, w solo w panelu. `ScoreTable` z jednym graczem to jedna duża liczba bez miejsca, a wykres i objaśnienie są zwinięte.
  Solo z jednym wynikiem mieści się w 360×640 bez przewijania, a „Jeszcze raz” jest jedyną wypełnioną akcją. Zdanie objaśniające pokazuje się raz na urządzenie (`hintOnce`), nie przy każdej wizycie.
- Własny nagłówek ma tylko gra, której wspólny nie wystarcza (Państwa-miasta, Kampus Tour), i wtedy przejmuje cały jego zakres.

**Z czego gra się składa**
- Układ: `Screen` (jedna kolumna, `max-w-md`, poświata u góry), akcje w tacy na dole (`StickyBar`), treść nad nią przewija się.
- Klasy z `index.css`: `.tile` (karta), `.label` (podpis), `.btn` + `.btn-primary` / `.btn-ghost` / `.btn-player`, `.field`,
  `.tray` (taca na dole, przez `StickyBar`), `.glow` i `.my-turn-frame` (poświata i ramka tury, przez `Screen` albo `Glow`), `.paper-card` (tylko gry karciane),
  `.sheet` (okno potwierdzenia od dołu, przez `Sheet`). Wspólne komponenty w `ui.tsx`: `TimePill` (czas z ostrzeżeniem), `Toast` z `useToast`, `Stats` (kafel na liczbę).
  Nowa klasa wspólna powstaje dopiero, gdy potrzebuje jej druga gra.
  Kontrakt wspólnej `.btn-player` dla akcji gracza opisuje [DESIGN.md §5](DESIGN.md#5-zasady-które-z-tego-wynikają).
- Wyniki mini-gry: komponent `Scores`, wiersz na gracza, „gra…” dopóki nie oddał.
  Gdy jedna liczba nie wystarcza (trafienia, średni czas, błędy), drugi wspólny wzorzec `ScoreTable` w ui.tsx (quizy, Dziesiątki, Stój!, Refleks):
  te same zasady „gra…”, „(ty)”, pucharu, miejsc z remisami i cyfr mono, szczegół (ślad rund Refleksu) pod tabelą, a w solo w osobnym kaflu.
- Rundy po partii: `RoundTable` z rundami w kolumnach i graczami w wierszach; nad rundami może stać wiersz celów (prawdziwe wartości: cel, wytrzymałość).
  Komórka może mieć własny zapis (znak kierunku) i własny kolor bez wyróżniania najlepszego (Balon). Używają go Mapa, Środek, Tort, Nożyczki,
  Przytrzymaj, Balon, Policz kropki i Kąt. Odcień to nazwany wyjątek: pary próbek kolorów obok siebie.
  Drugi wyjątek to Który rok?: lista wydarzeń z rokiem i pomyłką każdego gracza, bo lata nie mieszczą się w kolumnach, a pomyłka bez wydarzenia nic nie mówi.
- Kolory tylko z tokenów, zaokrąglenia według wspólnej skali: pełna tabela tokenów, ich ról i skala promieni
  mają jedno źródło w [DESIGN.md §2](DESIGN.md#2-tokeny).
- Akcja gracza (przycisk w jego kolorze) to klasa `btn-player` obok `btn` (tekst grafitowy, tło `backgroundColor` z koloru gracza);
  `btn-primary` zostaje dla akcji platformy w akcencie. Własny wybór (tryb, liczba gier, „na pewno”, pola do sprzedaży) jest w kolorze tego,
  kto wybiera, nigdy w akcencie, i ma drugi znak (ikona `Check`, `aria-pressed`). Właściciel elementu planszy ma oprócz koloru inicjał
  (`initials`) albo ikonę postaci, a nick w etykiecie.
- Liczby, czasy i kody czcionką mono z `tabular-nums` (odczyty, liczniki, tabele, wyniki). Liczba w zwykłym zdaniu
  („Start automatycznie za 12 s”, opis turnieju) może zostać w Bricolage Grotesque. Ułamki przez `decimal`/`tenth` z `ui.tsx`
  (przecinek, typograficzny minus, bez „−0,0”); brak wartości to „brak”. Podpis bloku to `.label` (Bricolage 13 px 600, zwykła wielkość liter;
  mono tylko dla kodów, czasów i wyników), mała akcja ma ikonę `bold`. Kafle gier w lobby leżą na `surface`, wybierane karty („Dla was teraz”, wyzwanie dnia) na `raised`; plansza to kafel `surface` bez obrysu, a jej pola są `raised`.
  Własne progi kolorów Stopera i Przytrzymaj (100/500 ms) zostają: to bezwzględne ms odtwarzania czasu, a `grade` służy
  tabelom rund z progami w jednostkach danej gry.
- Ikony z `@phosphor-icons/react`; ikony kafli „Mini-gry” i „Turniej” w lobby mają wagę `regular`; gra główna ma na kaflu scenkę z `screens/scenes.tsx`.

**Reguły**
- **Kolor gracza, nie czerwień**, dla wszystkiego, co jest „moje” lub „czyjeś”: pionki, kamienie, podświetlenie mojej tury.
  `accent` służy akcji platformy i pozostałym rolom z DESIGN §2, w tym znakowi aplikacji; ostrzeżenia używają `warning`.
  W odsłonie rundy moja odpowiedź jest w kolorze gracza, znacznik prawdy neutralny (`fg`), a ocenę (`grade`) niesie linia błędu i liczba.
- Mini-gra zaczyna od ekranu instrukcji: komponent `Intro` (ui.tsx) z animowanym podglądem gry (mały komponent `Preview` w pliku gry,
  sama animacja CSS w pętli; ten sam rysunek to kafel gry na listach, więc rysuje się go w ramce 160 × 100 z `art.tsx`, w kolorze gracza, z napisami od 15 jednostek,
  a pierwsza klatka sama mówi, o co chodzi; po zmianie wyglądu gry zmienia się też podgląd), trzema krótkimi punktami (`time`: długość partii, czyli czas albo liczba rund z limitem całej partii („10 odcinków, razem do minuty”), `task`: co zrobić, `score`: jak liczone są punkty) i przyciskiem „Start”.
  Limit gry jeszcze wtedy nie tyka; przy co najmniej dwóch grających po `INTRO_SECONDS` (15 s) gra rusza sama.
  Przy 2+ grających przycisk to „Gotowy”, a gra rusza u wszystkich po wspólnym 3-2-1 (klient nie woła `onStart` po własnym kliknięciu, pomiar zaczyna się po `intro: false`).
  Jeden grający czeka na „Start” bez odliczania. Tylko „Jeszcze raz” w pokoju `solo` pomija instrukcję i zaczyna grę od razu po decyzji gracza.
  Przycisk stoi w tacy; po „Gotowy” w jego miejscu jest notka tej samej wysokości, a pod nią dalej „Start najpóźniej za 12 s”. Pod punktami w pokoju stoją dwie grupy z nickami: „Gotowi” i „Czytają”.
- Pola dotykowe co najmniej 48 px (tyle ma `.btn`), a pola gry na czas mają `touch-none select-none` i reagują na `onPointerDown`.
  Wyjątek mają tylko gęste plansze gier turowych (DESIGN §6): pole mniejsze niż 48 px wolno dotknąć, jeśli dotknięcie
  jedynie wybiera pole lub pionek, wybór jest widoczny na planszy, a ruch wysyła osobny przycisk co najmniej 48 px
  z nazwą wyboru (drugie dotknięcie tego samego pola może go zastąpić). Dotknięcie, które od razu wykonuje akcję, nie dostaje wyjątku.
  Drugi wyjątek: Klocki mają pola planszy około 37 px, bo pola się nie dotyka. Łapie się całe miejsce na tacy (co najmniej 72 px),
  cień pokazuje wynik przed puszczeniem palca, przyskakuje do najbliższego dozwolonego położenia, a klocek puszczony gdzie indziej wraca na tacę bez kary.
- Ekran partii mieści się na 360×640 bez poziomego przewijania; plansza skaluje się do szerokości, nie ma stałych pikseli.
  Listy poza partią mogą przewijać się pionowo; dolna akcja pozostaje dostępna w tacy (`StickyBar`), a edytowane pole
  nie znika pod klawiaturą. Nie jest to ogólny wyjątek dla plansz ani formularzy w trakcie partii.
  Państwa-miasta mają lokalny wyjątek: przy otwartej klawiaturze lista kategorii przewija się pionowo z dolną akcją,
  a głosowanie i podsumowanie przewijają odpowiedzi pionowo. Przy 4+ osobach każda kategoria ma graczy
  w wierszach. Bez przewijania w bok, z pełną treścią i celami głosu minimum 48 px.
  Odbiór formularza wymaga fizycznego Androida z klawiaturą (U02); sama symulacja viewportu nie wystarcza.
  Wyniki partii i odsłony rund mogą przewijać się pionowo. Rewanż/Inna gra/Do lobby, akcje solo i przejście
  turnieju pozostają w tacy (`StickyBar`); ostatni wiersz treści musi dać się przewinąć ponad tacę.
  Kampus Tour zachowuje własny układ poziomy: decyzje, poziomy budowy i zamknięcie okna mają
  minimum 48 px mierzone po skalowaniu sceny. Podsumowanie może przewijać treść ze stałymi akcjami;
  otwarty dialog nie dubluje tych samych akcji na planszy.
- Teksty po polsku, krótkie, bez em-dashy, przecinek dziesiętny („10,00 s”), te same słowa co w innych grach
  („Start”, „Dalej”, „Rewanż”, „Do lobby”, „(ty)”). Słownik ról:
  - „Dalej”: przejście po odsłonie do następnej rundy, koloru albo kroku (nie „OK”, „Następna runda”); „Wyniki” tylko do końcowego podsumowania;
  - „Gotowe”: oddanie odpowiedzi albo kartki (Zakupy, Państwa-miasta po STOP); gotowość to „Zgłaszam gotowość” (lobby, ekran gry, Statki);
  - po własnym „Dalej”: notka w tacy `WaitingNote` (ui.tsx), „Czekamy na: {nick}” przy jednej osobie, „Czekamy na 5 osób” przy kilku, bez wypełnienia; nagłówek tury: „Twój ruch”, „Ruch: {nick}”, „Remis”, „Koniec”;
  - wynik bez błędu: „Idealnie!”; „Rekord gry!” tylko dla najlepszego wyniku wszystkich (lepsza próba w partii to „Najlepsza próba!”);
  - czynność gry zostaje własnym słowem („Pokrój”, „Zgarnij”, „Rzuć”), nie mechanicznym „Dalej”.
- Elementy ozdobne mają `aria-hidden`, a przyciski bez tekstu `aria-label`.
- Tylko ciemny motyw.

## 5. Spójność animacji i wibracji

Animacja ma pokazać, **co się właśnie stało**, a nie ozdabiać. Stan zawsze przychodzi z serwera od razu,
animacja tylko go dogania na ekranie.

- **Mechanizm**: keyframes w `index.css` z komentarzem, do czego służą, użyte przez `animate-[nazwa_czas_easing]`.
  Wyjątek: Owocowy słoik rysuje na Canvas 2D (`sloikDraw.ts`), więc jego efekty (ściśnięcie, krople soku, „+N”, drgnięcie słoika) liczy pętla klatek
  z czasami na górze `Sloik.tsx`; przy `prefers-reduced-motion` zostają tylko spadanie owoców i liczby.
  Tak samo „Na ryby” (cienie przy wyborze: `rybySwim.ts` i pętla klatek w `RybyWoda.tsx`, przy ograniczonym ruchu stoją; hol: `rybyDraw.ts`, wygląd i falowanie gatunków: `rybyLook.ts`, czasy na górze `RybyHol.tsx`; sklep: `rybyBuda.ts`, odsłona zakupu z czasami na górze `RybyZakup.tsx`, roleta `RybyRoleta.tsx`, której przy ograniczonym ruchu nie ma): plusk, drgnięcie sceny, zatrzymanie klatki na końcu holu i lot ryby liczy pętla klatek i nigdy nie zmieniają one symulacji;
  przy `prefers-reduced-motion` zostają ruch ryby, zapowiedź i napisy. Odsłona złowionej ryby (`RybyOdslona.tsx`, czasy na górze pliku): zwykłe od razu, rzadka 1,4 s, legendarna 2,9 s (cień, błysk, kolory);
  pierwsze dotknięcie kończy pokaz (`useShow`), a przy `prefers-reduced-motion` pokazu nie ma i ryba stoi.
  Port (`RybyWidok.tsx`, krajobrazy w `rybyKrajobraz.ts`) ma tło w pętli, mały plusk po dotknięciu wody i wyskok złowionej już ryby co około 5 s; obraz nigdy tu nie drga. „Wypłyń” to sam spokojny najazd kamery, bez plusku.
  Port, wybór cienia, hol i odsłona mają wspólną kamerę (`rybyKamera.ts`) i obraz na cały ekran pod panelami: następna scena zaczyna od okna, linii wody i zbliżenia, na których skończyła poprzednia (dojazd 0,9 s), panele wjeżdżają i zjeżdżają (`PANEL`, 0,3 s), a wybrany cień płynie do spławika z miejsca wyboru.
  Zarobek z wyprawy dobiega po powrocie raz. Przy `prefers-reduced-motion` port to nieruchomy obraz, a „Wypłyń” działa od razu.
  Koniec podejścia w „Połowie tygodnia” (`RybyWaga.tsx`, czasy na górze pliku, najwyżej 5 s): dotknięcie pomija pokaz, a „Dalej” działa od początku. Potem moja deska na tablicy przesuwa się na nowe miejsce (`element.animate`, 0,55 s, bo droga zależy od rankingu). Przy `prefers-reduced-motion` wszystko od razu stoi.
  Tak samo Wyścig kurczaków (`wyscigDraw.ts`, czasy na górze `WyscigKurczakow.tsx`): pióra, plusk, napisy, drgnięcie sceny i krótkie zatrzymanie obrazu po wpadce liczy pętla klatek i nigdy nie zmieniają one biegu;
  przy `prefers-reduced-motion` zostają ruch kurczaków i przeszkód oraz napisy. Napisy interfejsu nad torem biorą keyframes z katalogu.
  Drugi wyjątek: piłka Minigolfa toczy się przez `element.animate` z próbek serwera (`minigolfShow.ts`), bo tor jest inny przy każdym uderzeniu;
  przy `prefers-reduced-motion` i w ukrytej karcie od razu stoi na miejscu. Tak samo liczone jest drgnięcie toru (raz na własne uderzenie, od 80 j./s). Wiatrak kręci się z `requestAnimationFrame` także wtedy, bo jest częścią zadania.
  Tak samo uderzenie karty w Tajniakach (`jolt` w `Tajniacy.tsx`, 0,18 s): po trafieniu odskakuje do ośmiu sąsiednich kart (3 px), po agencie rywala drga cała plansza (4 px), po przechodniu nic; bez niego przy `prefers-reduced-motion`.
  Trzeci: drgnięcie planszy Klocków (`element.animate`, 2, 5 albo 8 px przy jednej, dwóch i trzech liniach naraz, 0,22 s, bez niego przy `prefers-reduced-motion`).
  Odsłona czasu w Stoperze (`stoperShow.ts`, licznik i wskazówka, 1,1 s) i w Przytrzymaj (`przytrzymajShow.ts`, licznik i pasek, 0,9 s) oraz podniesienie zasłony w Za zasłoną (0,35 s, kulka stoi już na miejscu) idzie z `requestAnimationFrame`, bo ma stanąć na zmierzonym czasie; czasy na górze ekranu gry, dotknięcie ją kończy, a przy `prefers-reduced-motion` czas stoi od razu.
  Czwarty: lot miniatury na ekranach platformy (`useFlight` w `screens/motion.ts`), bo tor zależy od tego, który kafel ktoś dotknął;
  tak samo podbicie kafla wylosowanego przez „Losuj” (0,32 s), lot scenki z lobby na ekran gry (`carry` i `arrive`, a u gościa, za którego wybrał gospodarz, `keepScenes`) i zwycięska karta głosowania nad nową grą (`showWinner`), a na sali imprezy kod, który po wejściu pierwszego gościa zwija się ze środka do rogu (`useCodeFlight` w `Hall.tsx`, 260 ms, `--ease-travel`);
  bez lotu przy `prefers-reduced-motion`, także włączonym w trakcie; kopia znika razem z celem. Pokaz, który dotknięcie kończy bez wybierania tego, co było pod palcem, to `useShow` z tego samego pliku:
  zegary pokazu oddaje się w `start`, więc przerwany albo odmontowany pokaz niczego już nie zmienia.
  Zmiany stanu (kolor, obwódka) przez `transition-colors`. Nowej biblioteki nie dodajemy.
- **Krzywe**: trzy tokeny w `index.css`: `--ease-settle` (wejście i powrót), `--ease-travel` (przelot po ekranie), `--ease-spring` (powrót kafla po puszczeniu). Innych krzywych na ekranach platformy nie dodajemy. Animacje z JS czytają te same tokeny przez `ease` (`screens/motion.ts`).
- **Naciśnięcie** na ekranach platformy ma `.btn` albo `.press` (kafel); kafel nie wpisuje własnej skali. Przycisk bez tła dostaje pod palcem tło `raised` sam z siebie, a na ekranie partii przez `.tap`.
  Ugięcie nie zmniejsza pola dotyku.
- **Powrót**: element, który otwiera następny ekran (kafel gry, nick, stopka), ma `data-spot` z kluczem niepowtarzalnym na ekranie; „Wróć” oddaje mu fokus (`useTrail`). Pola tekstowe go nie dostają, żeby powrót nie otwierał klawiatury.
- **Strzałki** w trybach i kolorach tylko przenoszą fokus, wybiera Enter albo spacja: zmiana trybu kasuje gotowość gości, więc samo przeglądanie nie może jej wysyłać.
- **Najpierw istniejące**: ta sama sytuacja w nowej grze używa tej samej animacji z katalogu. Katalog to wszystkie keyframes z `index.css`;
  test `apps/web/src/animations.test.ts` pilnuje, żeby każda nazwa miała definicję, komentarz i wiersz tutaj, a każdy użyty czas był w kolumnie „Czasy”.

  | Keyframes | Rola | Czasy |
  |---|---|---|
  | `bf-uncensor` | Bez filtra: czarny pasek cofa się z odpowiedzi wiersz po wierszu (opóźnienia 100, 230 i 360 ms), u sędziego przy każdej karcie, u wszystkich przy werdykcie; karta zastana po odświeżeniu stoi odkryta | `0.32s` |
  | `bf-deal` | Bez filtra: zagrana karta kładzie się na stole, u słuchających podchodzi następna ocenzurowana karta | `0.35s` |
  | `bf-flood` | Bez filtra: kolor autora zalewa jego telefon, gdy z nicku schodzi cenzura (1,3 s po werdykcie; „Dalej” sędziego czeka tyle samo, żeby cały stół zobaczył autora); Pod przykrywką i 5 sekund: kolor mówiącego zalewa jego telefon | `0.5s` |
  | `pp-unmask` | Pod przykrywką, werdykt: okulary zsuwają się z twarzy osoby, która odpadła, 0,8 s po jej imieniu; agent zamiast tego dostaje kapelusz (`mafia-name`); po odświeżeniu i przy `prefers-reduced-motion` widać od razu twarz | `0.4s` |
  | `wyz-hand` | Anonimowe wyznania: jednakowa postać podnosi rękę, od razu przy typowaniu, a w odsłonie po 0,6 s ciszy co 0,16 s, zawsze od lewej, na końcu liczba (`row-in`); „Dalej” działa od początku, każdy telefon drga tak samo (`place`) na każdą rękę; po odświeżeniu i przy `prefers-reduced-motion` wynik stoi od razu | `0.35s` |
  | `rz-hop` | Ranking Znajomych: postać wskakuje na stopień podium i ugina się przy lądowaniu; przy wyborze od razu po dotknięciu, w odsłonie od najniższego stopnia do pierwszego co 0,45 s, razem ze stopniem (`bar-grow`), a przed pierwszym miejscem 0,7 s przerwy (`rz-seek`). Na końcu korona (`rz-crown`), konfetti samodzielnego zwycięzcy, reszta stołu, trafienia i punkty (`row-in`); wszystkie telefony barwią się jego kolorem (`bf-flood`, 14%), a jego własny mocniej (30%). „Dalej” działa od początku; po odświeżeniu i przy `prefers-reduced-motion` podium stoi od razu | `0.45s` |
  | `rz-curtain` | Ranking Znajomych: kurtyna rozsuwa się tylko na początku odsłony, nie co rundę (męczyła wzrok); „Dalej” działa od razu | `0.6s` |
  | `rz-seek` | Ranking Znajomych: reflektor waha się i szuka zwycięzcy tuż przed pierwszym miejscem; przy wyborze snop przejeżdża na następne wolne miejsce (`transition`, 0,32 s) | `0.7s` |
  | `rz-crown` | Ranking Znajomych: korona spada na głowę każdej osoby z pierwszego miejsca | `0.4s` |
  | `ps-panic` | 5 sekund: w ostatnich 2 s mówiąca postać trzęsie się, ma wytrzeszczone oczy i krople potu; wieżyczka i cyfra stoją | `0.2s` |
  | `ps-flip` | 5 sekund: 2 s po „Start”, po przeczytaniu zadania, wieżyczka obraca się do góry dnem, a kulki ruszają w dół; tylko na żywo | `0.45s` |
  | `ps-droop` | 5 sekund, werdykt na ekranie następnej tury: postać bez punktu opuszcza głowę i wraca, zaliczona podskakuje (`rz-hop`), obie po 0,2 s; podczas odpowiedzi do ostatnich 2 s rusza się tylko zegar (wieżyczka z kulkami, `PiecSekundWiezyczka.tsx`: pętla klatek z czasu serwera, ostatnia kulka ląduje z końcem czasu, przy `prefers-reduced-motion` kulki przeskakują z góry na dół bez toczenia), a cyfra tyka (`mafia-tick`) w ostatnich 3 s; po odświeżeniu stoi od razu | `0.9s` |
  | `stone-pop` | gość wchodzi na salę imprezy, a żarówki girlandy zapalają się raz od lewej (co 12 ms, razem 0,6 s), gdy ktoś dojdzie albo skończy się partia; coś pojawia się na planszy (kamień, strzał, nowe pola w Kapslach, położony klocek, ścianka, karta Memory, znacznik, nowa wygrana), kółko nowego życzenia przy grze, korona nowego gospodarza, ptaszek przy „Zaproszono”, znak gotowości gościa i „Zagraj” po ostatnim potwierdzeniu na ekranie przed partią, premia za podpowiedzi w Czółku, liczba 3-2-1 na ekranie instrukcji | `0.35s` standard; `180ms` działanie W pamięci (wyjątek: pokaz co 1,5 s) |
  | `row-in` | odsłona wyników: wiersz wchodzi od dołu w puste pole ze swoim miejscem; sala imprezy: nowy stół, razem z krzesłami; Czółko: hasła po turze (co 40 ms, razem do 0,6 s, dotknięcie działa od razu), poprzednia tura i „Podaj telefon”; Pod przykrywką: nagłówek nowego kroku, strona osoby, która odpadła (po 0,9 s), w wyniku słowa i role co 0,3 s; przy `prefers-reduced-motion` odsłony nie ma, wszystko stoi od razu | `0.22s` |
  | `chair-in` | sala imprezy: zajęte krzesło dosuwa się do stołu od zewnątrz, gdy ktoś właśnie usiadł; zastani goście i przesiadka po czyimś wyjściu bez animacji | `0.22s` |
  | `klocki-clear` | Klocki: pole pełnego rzędu albo kolumny błyska i znika, falą od klocka (do 0,2 s opóźnienia); następny klocek można łapać od razu | `0.4s` |
  | `simon-tap` | Sekwencja: znak na dotkniętym polu odbija się pod palcem, od nowa przy każdym dotknięciu; tak samo przedmiot na półce w Zakupach (pierścień zaznaczenia jest od razu) | `0.2s` |
  | `simon-wave` | Sekwencja: po powtórzonej serii pola jaśnieją falą od ostatnio dotkniętego (co 80 ms), mocniej co 5 kroków; mieści się w przerwie przed pokazem | `0.4s` |
  | `simon-badge` | Sekwencja: co 5 kroków długość serii wskakuje na środek planszy i gaśnie przed następnym pokazem; przy `prefers-reduced-motion` jej nie ma, liczba stoi w „Serii” | `0.9s` |
  | `pamiec-lock` | W pamięci: moja dobra odpowiedź z fajką rośnie na kaflu i rozbłyska, mocniej od 5. rundy; mieści się w przerwie przed następnym ciągiem | `0.5s` |
  | `kubki-pop` | Trzy kubki: kulka wyskakuje spod trafionego kubka i ląduje, wyżej co 5 rund | `0.45s` |
  | `zakupy-scan` | Zakupy: przy kasie dobry przedmiot podskakuje, gdy jest podliczany; zły ma `tile-miss` | `0.35s` |
  | `mapa-ping` | Mapa: nagroda za strzał do 50 km, fala od prawdziwego miejsca; do 20 km dwie, druga po 0,15 s. Samo miejsce, linia i liczba stoją od razu. Tak samo Który rok? do 3 lat, dwie fale przy trafieniu co do roku, gdy pierścień już stoi | `0.6s` |
  | `rok-travel` | Który rok?: pierścień jedzie od ustawionego roku do prawdziwego; dalsza pomyłka trwa dłużej (0,25-0,7 s), potem ocena i suma | `0.7s` |
  | `rok-trail` | Który rok?: ślad pomyłki w kolorze gracza rośnie razem z pierścieniem | `0.7s` |
  | `rok-count` | Który rok?: duży rok przewija się od ustawionego do prawdziwego razem z pierścieniem | `0.7s` |
  | `klocki-splinter` | Klocki: odłamki zamkniętej linii, więcej przy kilku naraz, najwyżej 60; strzępy pękniętego Balonu, do 20, więcej z większego; odłamki trafionej pary w Dziesiątkach, do 20, więcej przy dłuższej serii; przy `prefers-reduced-motion` ich nie ma | `0.6s` |
  | `balon-tap` | Balon: ugięcie i drżenie po stuknięciu, tym mocniejsze, im więcej stuknięć; zależy tylko od ich liczby, więc nie zdradza wytrzymałości | `0.2s` |
  | `balon-away` | Balon: zgarnięty balon odlatuje w górę i gaśnie | `0.5s` |
  | `klocki-lift` | Klocki: podniesiony klocek rośnie z rozmiaru na tacy | `0.14s` |
  | `klocki-shout` | Klocki: napis nagrody („Podwójna!”, „Czysta plansza!”, „Seria 3!”, „Gwiazdka!”) z punktami; Dziesiątki: „Seria 10!” i „Błyskawica!”, pod planszą; przy `prefers-reduced-motion` stoi i gaśnie | `1.2s` |
  | `ring-pulse` | to można wybrać (pionek, karta, „Jeszcze raz” po prośbie innych), w pętli | `1.2s` |
  | `kapsle-x` | ruch kapsla w poziomie według próbek serwera | prawdziwy czas ruchu, najwyżej 3 s, jak `kapsle-y` |
  | `kapsle-y` | ruch kapsla w pionie według próbek serwera | prawdziwy czas ruchu, najwyżej 3 s, jak `kapsle-x` |
  | `kapsle-aim` | strzałki wszystkich graczy stoją przed ruchem kapsli i gasną | `0.4s` |
  | `mafia-name` | Mafia, odsłona świtu i werdyktu: imię osoby, która odpadła, albo „Wszyscy przeżyli” uderza po pauzie, u wszystkich naraz; w wyniku zwycięska strona i na końcu mafia; odświeżenie jej nie powtarza; Pod przykrywką: kapelusz agenta | `0.5s` |
  | `mafia-smoke` | Mafia: dym z komina domu, w którym na oczach stołu zgasło światło; trzy obłoki co 130 ms, zastany pusty dom nie dymi | `1.2s` |
  | `mafia-tick` | Mafia: ostatnie 10 s rozmowy, każda sekunda uderza na wielkim zegarze | `0.3s` |
  | `mafia-peek` | Mafia: karta z rolą wysuwa się spod kciuka, w każdej roli tak samo; w Pod przykrywką karta ze słowem | `0.16s` |
  | `spy-cover` | Tajniacy: karta agenta spada na właśnie odkryte hasło, u wszystkich naraz; zastane odkrycia leżą od razu. W wyniku tak samo na hasło, które rozstrzygnęło, po 0,45 s ciszy | `0.4s` |
  | `spy-flood` | Tajniacy, wynik na moich oczach: kolor zwycięzców rozlewa się od karty, która rozstrzygnęła, po jej uderzeniu; po odświeżeniu i przy `prefers-reduced-motion` stoi od razu | `0.45s` |
  | `poprawka-land` | Poprawka: zagrana karta leci z miejsca grającego, uderza w stos i osiada | `0.4s` |
  | `poprawka-wave` | Poprawka: uderzenie karty rozchodzi się po suknie kołem w kolorze grającego, przy karcie z efektem dalej | `0.5s` |
  | `poprawka-deal` | Poprawka: zakryta karta leci z talii do osoby, która dobiera, albo między zamienianymi rękami, i znika u celu | `0.45s` |
  | `poprawka-draw` | Poprawka: nowa karta wpada do mojej ręki znad stołu | `0.45s` |
  | `poprawka-stamp` | Poprawka: pieczątka skutku („+2”, pauza, zamiana, „×2”) wbija się i gaśnie | `1.4s` |
  | `ryby-stamp` | Na ryby: pieczątka „Skopiowano” wbija się w kartę wędkarską i zostaje; tak samo kartka z nowym wynikiem na tablicy „Połowu tygodnia” | `0.3s` |
  | `poprawka-hit` | Poprawka: miejsce osoby trafionej cudzą kartą drga, nie ekran | `0.4s` |
  | `poprawka-last` | Poprawka: ostatnia karta w czyjejś ręce spokojnie rośnie i maleje, w pętli; mówi o niej też napis | `1.2s` |
  | `poprawka-finale` | Poprawka: chwila oddechu po ostatniej karcie zasłania wynik, nie blokuje dotyku i gaśnie | `1.8s` |
  | `poprawka-slam` | Poprawka: ostatnia karta spada na środek ekranu | `0.45s` |
  | `poprawka-confetti` | konfetti w kolorze zwycięzcy, raz: Poprawka spod ostatniej karty, mistrz Turnieju i Igrzysk przy tytule, mistrz wieczoru i imprezy spod medalu, a na TV spod nazwiska, większe (`Confetti.tsx`, `spread`); przy `prefers-reduced-motion` na ekranach platformy go nie ma | `1.2s` |
  | `golf-splash` | Minigolf: plusk wody i pył piasku, koło rośnie i gaśnie | `0.5s` |
  | `golf-drop` | Minigolf: piłka wpada do dołka i maleje | `0.25s` |
  | `golf-confetti` | Minigolf: konfetti z dołka w kolorze gracza, najwięcej za pierwszym razem, małe u rywala | `0.8s` |
  | `golf-shout` | Minigolf: słowo o moim uderzeniu przy dołku („W dołku!”, „O włos!”, „Za mocno!”) | `1.2s` |
  | `golf-flag` | Minigolf: chorągiewka podskakuje, gdy piłka wpada do dołka | `0.5s` |
  | `kapsle-hit` | pierścień w miejscu zderzenia kapsli (większy przy mocniejszym) i wokół kapsla za 5 pkt; w Minigolfie odbicie od ściany, wpadnięcie do dołka i minięcie go o włos; huk pękniętego Balonu; w Śledzeniu trafiona kulka po rundzie i miejsce mijanki w powtórce; szukany symbol Innego elementu po czasie; w Trzech kubkach trafienie, większy co 5 rund | `0.35s` |
  | `kapsle-squash` | kapsel ściska się wzdłuż linii uderzenia, tylko przy swoim najmocniejszym w rundzie; piłka Minigolfa przy uderzeniu; wskazana kulka Śledzenia | `0.2s` |
  | `kapsle-jolt` | stół (sam SVG, nie ekran) drga o około 2,5 px: najmocniejsze zderzenie rundy powyżej progu i pierwsze wypadnięcie, razem najwyżej dwa razy; pole Balonu, gdy balon pęka | `0.18s` |
  | `kapsle-out` | kapsel wylatuje przez lukę i gaśnie | `0.35s` |
  | `dice-tumble` | rzut kośćmi, pętla na czas pokazu rzutu | `0.3s` |
  | `card-in` | karta lub okno na środku ekranu (Karta Dziekanatu, oferty, podsumowanie), karta gry u gościa, gdy gospodarz wybierze w trakcie przeglądania albo grę, której kafla gość nie widział, w Pod przykrywką werdykt i nowa osoba mówiąca | `0.35s` |
  | `float-up` | zmiana liczby (kwota, „+1”, punkty Balonu) | `1.6s` |
  | `float-still` | zamiennik `float-up` przy `prefers-reduced-motion`: bez ruchu, gaśnie | `1.6s` |
  | `set-glow` | świeże osiągnięcie: komplet wielu różnych pól (grupa w Kampus Tour), „Rekord gry!”; para Memory to `stone-pop`, 4 powtórzenia | `0.9s` |
  | `preview-half` | podgląd na ekranie instrukcji: element widać przez pół cyklu; kolejność z ujemnego `animation-delay` | `2.4s`, `3s`, `4.8s` |
  | `preview-quarter` | podgląd na ekranie instrukcji: element widać przez ćwierć cyklu (cztery kroki) | `2.4s` |
  | `line-draw` | linia rysuje się od początku do końca (zwycięska piątka; kolor oceny biegnie po narysowanym kole razem z dobiegającym procentem; trafienie w Środku biegnie od połowy do obu końców; pętla w podglądzie koła) | `0.5s` Gomoku, ocena w Narysuj koło i trafienie w Środku; `2.5s` podgląd Narysuj koło |
  | `record-pop` | chwila nagrody po mini-grze (nowy rekord, awans, pierwszy wynik obok innych): linia celu w panelu rekordów i mój wynik (wiersz bohatera w pokoju, kafel gry w solo) podbijają się z poświatą w moim kolorze, raz; wygrana gry głównej: wynik zwycięzcy w jego wierszu bohatera, po odsłonie, tak samo punkty mistrza Turnieju i Igrzysk (Kampus Tour w wierszach podsumowania); przy `prefers-reduced-motion` bez ruchu | `0.6s` |
  | `title-pop` | „Wygrywasz!” w nagłówku gry (też Kampus Tour), tylko u zwycięzcy; przegrany i remis bez animacji, jedyny tytuł z animacją | `0.5s` |
  | `rytm-swing` | Rytm: wahadło metronomu, skrajne położenie to chwila uderzenia; gaśnie w 0,3 s, gdy gracz przejmuje tempo (czas w grze to odstęp metronomu, ze stylu); przy `prefers-reduced-motion` stoi, a uderzenie widać po błysku i cyfrze | `0.6s` podgląd i takt bazowy |
  | `stoper-gone` | Stoper: licznik rozpływa się po 3 s, gdy trzeba zacząć liczyć w głowie | `0.5s` |
  | `refleks-wave` | Refleks po trafieniu, Stoper po dotknięciu, Przytrzymaj przy złapaniu i puszczeniu, Za zasłoną po dotknięciu, Rytm przy każdym stuknięciu (mała, gdy dotknięcie się nie liczy), Stój! po trafieniu: fala w kolorze gracza rozchodzi się spod palca, w Refleksie i Stój! większa przy szybszej reakcji; gaśnie przed następnym bodźcem, przy `prefers-reduced-motion` jej nie ma | `0.5s` |
  | `tile-hit` | trafienie: zielony błysk kafelka | `0.35s` |
  | `tile-miss` | pomyłka: potrząśnięcie z tłem `warning-soft`, obrysem `warning` i tekstem `warning-text` | `0.35s` |
  | `quiz-point` | quizy z żywszymi reakcjami (Kolor liter, Inny element, Obrót, Literówka): „+1”, w siatce razem ze znalezionym symbolem albo słowem w poprawnej pisowni, leci po trafieniu od krawędzi pytania do licznika, nigdy przez pytanie | `0.3s`; `0.6s` ze słowem |
  | `spell-out` | Literówka po pomyłce: błędna pisownia stoi chwilę i gaśnie | `0.35s` |
  | `spell-in` | Literówka po pomyłce: poprawna pisownia wskakuje na miejsce błędnej (para do `spell-out`) | `0.35s` |
  | `fit-over` | podgląd Obrotu na ekranie instrukcji: druga figura obraca się i nakłada na pierwszą, a po dojściu zmienia kolor (pasuje albo nie) | `4.8s` |
  | `schulte-wave` | Tabela Schultego: po ostatniej liczbie pola zapalają się kolorem gracza i znikają, falą od ostatniego pola (do 0,24 s opóźnienia), w Sudoku blok po bloku, w Dziesiątkach i na odpowiedziach Liczenia po skosie; przy `prefers-reduced-motion` jej nie ma | `0.4s` |
  | `schulte-veil` | Tabela Schultego, Sudoku, Dziesiątki i Liczenie: nieruchomy ekran gry na czas fali przechodzi płynnie w gotowy pod spodem wynik; dotknięcie skraca pokaz | `0.95s` tło, `0.65s` stary ekran, `0.2s` po dotknięciu |
  | `sudoku-line` | Sudoku: pola domkniętego wiersza, kolumny lub bloku błyskają kolorem gracza, od wpisanego pola na zewnątrz (do 0,12 s opóźnienia); cyfry cały czas czytelne; tak samo fala przez planszę Dziesiątek co 5 par z rzędu | `0.45s` |
  | `dziesiatki-tap` | Dziesiątki: zaznaczony kafel podskakuje pod palcem, pierścień i tło w kolorze gracza są od razu | `0.3s` |
  | `dziesiatki-in` | Dziesiątki: nowa liczba wskakuje w miejsce trafionej, czytelna od pierwszej klatki (skala bez przezroczystości) | `0.3s` |
  | `dziesiatki-ring` | Dziesiątki: obwódka w kolorze gracza rozchodzi się z dotkniętego pola; przy `prefers-reduced-motion` jej nie ma | `0.4s` |
  | `dziesiatki-count` | Dziesiątki: licznik par podskakuje po każdej parze | `0.4s` |
  | `dziesiatki-pulse` | Dziesiątki: ramka planszy uderza raz na sekundę w ostatnich 5 s | `0.6s` |
  | `kropki-count` | Policz kropki: policzona kropka zapala się kolorem gracza, po kolei przez 0,6 s | `0.25s` |
  | `wieza-land` | Wieża: położony klocek osiada, a poszerzony rozchodzi się z poprzedniej szerokości | `0.18s` |
  | `wieza-wave` | Wieża: błysk idealnego trafienia schodzi po piętrach serii (40 ms na piętro, najwyżej 8) | `0.4s` |
  | `wieza-note` | Wieża: ocena obok położonego piętra, nigdy na torze następnego klocka; przy `prefers-reduced-motion` stoi i gaśnie | `1.2s` |
  | `tort-apart` | Tort po „Pokrój” i Nożyczki po cięciu: kawałki rozsuwają się, wszystkie naraz | `0.3s` |
  | `tort-shine` | Tort i Nożyczki: idealne cięcie raz rozbłyska; Narysuj koło: nowa najlepsza próba; Odcień: kolor nie do odróżnienia | `0.5s` |
  | `nozyczki-spark` | Nożyczki: iskra biegnie wzdłuż cięcia w kierunku ruchu palca, razem z rozsunięciem części | `0.25s` |
  | `kolor-gap` | Odcień: na każdym suwaku pasek pomyłki rośnie od gałki gracza do znaku wzoru, wszystkie naraz | `0.4s` |
  | `piece-fall` | Wieża: ucięty kawałek odpada na zewnątrz; klocek z pudła najpierw 0,35 s stoi obok wieży, żeby było widać lukę | `0.5s` |
  | `moment-in` | wspólny komunikat `Moment` o ważnej chwili (para, zatopienie, zbicie, komplet, odpadnięcie, wypadnięcie kapsla, zmiana prowadzenia); przy `prefers-reduced-motion` stoi bez ruchu | `1.2s` |
  | `reaction-float` | duża emotka (64 px) z nickiem nadawcy wskakuje nad dołem planszy, unosi się i gaśnie, bez dotyku; przy `prefers-reduced-motion` stoi bez ruchu | `2.5s` |
  | `reaction-burst` | wspólny śmiech: ta sama emotka od co najmniej dwóch osób w 3 s wybucha raz na całym ekranie; przy `prefers-reduced-motion` stoi bez ruchu | `1.3s` |
  | `dot-hop` | kropka gracza podskakuje, gdy wysyła reakcję; liczba „Szukaj” w Tabeli Schultego po pomyłce; awatar gościa, gdy zgłasza gotowość; postać w lustrze edytora po zmianie | `0.35s` |
  | `shake` | ruch zignorowany bez kary: potrząśnięcie bez koloru (Środek, Nożyczki, muśnięcie w Przytrzymaj); pola kodu pokoju i kodu karty wędkarskiej po błędzie; plansza Dziesiątek razem z `tile-miss` | `0.3s` |
  | `bar-grow` | wykres pomyłek po Policz kropki i Kącie rośnie runda po rundzie (co 50 ms), a wykres tempa po Dziesiątkach para po parze i po Liczeniu działanie po działaniu; w Refleksie nowy słupek rundy po trafieniu; słupek podium w podsumowaniu wieczoru rośnie od dołu, kolejno od ostatniego miejsca co 120 ms, raz przy wejściu; na końcu imię mistrza wskakuje przez `stone-pop` | `0.6s` |
  | `bar-crown` | słupek mistrza wieczoru i imprezy dorasta ostatni, przerasta o włos i osiada | `0.6s` |
  | `medal-slam` | medal mistrza wieczoru i imprezy wbija się z góry z błyskiem jego koloru, gdy jego słupek dorasta; przy uderzeniu konfetti i u mistrza wibracja nagrody. Finał imprezy gra raz na telefon, przy ponownym otwarciu wszystko stoi | `0.6s` |
  | `winner-in` | odsłona wyników w 3+ osoby: wiersz zwycięzcy wpada ostatni, po 0,3 s dodatkowej ciszy; mistrz imprezy w podsumowaniu na TV, gdy jego słupek już stoi; zwycięzca Czółka na jednym telefonie; „Dobrze!” po zgadniętym haśle w Czółku (krócej) | `0.45s`, `0.2s` |
  | `tv-jump` | ekran TV imprezy: zwycięzca partii wskakuje spod dolnej krawędzi w światło reflektora, kilku po kolei co 90 ms | `0.7s` |
  | `tv-hop` | ekran TV imprezy: postać po awansie podskakuje, gdy dojedzie już na nowe miejsce | `0.6s` |
  | `sheet-rise` | okno potwierdzenia wjeżdża od dołu (`Sheet`, klasa `.sheet`) | `0.24s` |
  | `toast-in` | toast u góry ekranu (`Toast`): wjeżdża, stoi i gaśnie; przy `prefers-reduced-motion` stoi bez ruchu | `2s` |

  `card-in` (okno) i `stone-pop` (element planszy) to różne sytuacje; „showtime” nie jest nazwą animacji.
- **Czasy**:

  | Co | Czas |
  |---|---|
  | reakcja na dotyk (kolor, podświetlenie) | 100 ms |
  | przycisk, przejście stanu | 180 ms |
  | naciśnięcie przycisku i kafla: skala 0,96 w dół i powrót (kafel z lekkim odbiciem) | 100 ms i 180 ms |
  | lot miniatury z kafla do miejsca wyboru (`useFlight`), nowy wybór go przerywa | 260 ms i 180 ms osiadania |
  | krok pionka po planszy | 180-220 ms na pole |
  | „Losuj”: dziewięć skoków obrysu po widocznych kaflach, coraz wolniej; wybór idzie do serwera od razu, dotknięcie kończy pokaz, przy ograniczonym ruchu go nie ma | około 1,1 s |
  | zwycięska karta głosowania nad ekranem nowej gry; niczego nie wstrzymuje i nie łapie dotyku | 900 ms, `--ease-settle` |
  | pojawienie się elementu lub karty | 350 ms, `ease-out` |
  | rzut kośćmi | 700 ms |
  | pływająca liczba | 1,6 s |
  | świeże osiągnięcie (`set-glow`) | 0,9 s × 4 |
  | chwila nagrody (`record-pop`), raz na partię | 600 ms |
  | reakcja (`reaction-float`), od jednej osoby najwyżej trzy na sekundę, na ekranie najwyżej 12 | 2,5 s |
  | wspólny śmiech (`reaction-burst`), najwyżej jeden na 5 s, nigdy podczas pomiaru | 1,6 s z opóźnieniami |
  | trzy podsunięte emotki po ważnej chwili, najwyżej raz na 8 s | 3 s od pokazania albo ostatniego dotknięcia |
  | komunikat `Moment` (`moment-in`), najwyżej jeden na 3 s, nigdy w grach ciszy pomiaru | 1,2 s |
  | pętla „to można wybrać” (`ring-pulse`) | 1,2 s |
  | odsłona wyników: kolejny wiersz, od ostatniego miejsca, przy 3+ wierszach; puste pola z numerami i podpis „Wyniki · 2 z 6” widać od razu | 600 ms na wiersz, cała odsłona najwyżej około 2 s (`revealStep`) |
  | pasek czasu | przejście szerokości `linear` równe krokowi odświeżania (`TICK_MS` 250 ms), z zegara, nie jednym długim przejściem |
  | pojawienie w pokazie na czas (W pamięci) | 180 ms (wyjątek: działanie co 1,5 s) |
  | Szybki Chińczyk: krok pionka i rzut | 110 ms na pole, 400 ms (wyjątek: tryb na 20 s tury) |

  Czekanie na rywala jest spokojne: nieruchoma kropka w kolorze gracza i tekst, bez `animate-pulse`/`animate-ping` z Tailwinda
  (ekran nie miga, DESIGN §1). Ostatnie 10 s limitu pokazuje sam kolor `warning`. Każde przejście Tailwinda ma jawny czas
  (`duration-180` dla stanu, `duration-100` dla reakcji na dotyk); test `animations.test.ts` to sprawdza.

- **Animacja nie blokuje gry.** Przyciski działają w trakcie, kolejny stan z serwera przerywa poprzednią animację,
  a przy dużym skoku (odświeżenie, powrót do karty) element od razu ląduje na miejscu.
  Kampus Tour: pierwsze dotknięcie podczas turlania lub marszu kończy pokaz do pozycji serwera,
  bez wysyłania ruchu. Kolejne dotknięcie wybiera decyzję. Nowa wiadomość przerywa stary pokaz,
  limit tury biegnie niezależnie. Karta i MPK przestawiają pionek bez udawanego rzutu kośćmi.
  Chińczyk tak samo: pierwsze dotknięcie planszy albo dolnego paska w trakcie turlania lub marszu kończy pokaz
  (bez ruchu i bez wyboru pionka spod palca), kolejne wybiera pionek. Nowy rzut albo ruch zaczyna pokaz od poprzedniego
  widoku serwera, bez zaległej kolejki; wibracja zbicia przychodzi raz, gdy pokaz dojdzie do końca albo zostanie zastąpiony.
  Kapsle: obie osie interpoluje CSS `linear()` w chwilach z powtórki serwera. Zegar pokazuje wypadnięcia i kończy powtórkę.
  Zderzenia, ich siłę i drgnięcia stołu liczy z tej samej powtórki `kapsleShow.ts`, a w czasie ustawia je `animation-delay`. Wybity przez rywala dostaje raz `harm`.
  „Pomiń powtórkę” pokazuje ostatnią klatkę bez wysyłania „Dalej”. Po powrocie lub przy ograniczonym ruchu od razu widać wynik rundy.
  Poprawka: loty, pieczątki i serię liczy `poprawkaShow.ts` z ostatniego jawnego zdarzenia; następne zdarzenie zastępuje pokaz, a przyciski działają od razu.
  Odsłona wyników tak samo: dotknięcie gdziekolwiek stawia od razu wszystkie wiersze i tytuł, przyciski działają od początku, a odświeżenie w `over` pokazuje całość bez pokazu.
  Wyjątek: Statki po pudle trzymają stary układ plansz przez 1,2 s (`SWAP_MS`), zanim plansze się zamienią i pojawi się
  przycisk strzału; bez tego broniący nie widział, gdzie padł strzał.
- **Kroki sekwencyjne** (pionek idzie pole po polu) to stan „pokazywany” goniący stan „docelowy” w `setTimeout`,
  ze stałymi `STEP_MS` i `ROLL_MS` na górze pliku (wzór: `useShow` w `Chinczyk.tsx`).
- **`prefers-reduced-motion`**: reguła globalna w `index.css` wyłącza animacje CSS, a każda animacja sterowana z JS
  sprawdza `reducedMotion` i przeskakuje do stanu końcowego. Wyjątki:
  - **ruch będący zadaniem** (Kubki, Śledzenie, Wieża, Za zasłoną, Owocowy słoik) zostaje: idzie z `requestAnimationFrame` wprost w DOM,
    z tym samym czasem i torem, bo bez niego nie ma czego śledzić ani mierzyć; dekoracje wokół niego znikają
    (powtórka zgubionej kulki w Śledzeniu to wtedy nieruchomy obraz mijanki ze śladami przez 2,5 s),
  - **pływająca liczba** (`float-up`, kończy na `opacity: 0`) zamienia się w `float-still`: stoi i gaśnie w tym samym 1,6 s,
    więc werdykt Wieży, punkty Balonu i kwoty są czytelne bez ruchu,
  - **podgląd na ekranie instrukcji**: zostaje klatka bazowa, czyli pierwsza klatka jest bazowo widoczna, a kolejne mają
    `opacity-0` i pojawiają się tylko przez `animation-delay`, więc bez animacji podgląd pokazuje czytelny pierwszy krok.
- **Pomiar czasu nigdy nie zależy od animacji.** W grach na refleks bodziec pojawia się bez przejścia.
- **Reakcja od pierwszej klatki z bodźcem** (Refleks, Stój!): odniesieniem jest znacznik `requestAnimationFrame` pierwszej klatki z bodźcem,
  a dotyk to `e.timeStamp` zdarzenia (`markFrame` i `reaction` w `stimulus.ts`). To ujednolica zegar, ale nie usuwa opóźnienia ekranu ani dotyku telefonu.
  Stoper i Wieża liczą od własnego startu, który jest też odniesieniem ich obrazu, więc zostają przy `performance.now()` (różnica obsługi dotyku poniżej 1 ms).
  Pomiar obu metod obok siebie: `?zegar` (`clock.ts`).
- **Odsłona prawdy od razu, bez animacji** (Mapa, Odcień, Policz kropki, Kąt, Środek, Tort, Nożyczki): cały czas odsłony z zasad
  jest na odczyt, nic nie wskakuje. W Torcie i Nożyczkach kawałki rozsuwają się przez 0,3 s, ale ich oznaczenia i liczby widać od pierwszej klatki. W Odcieniu wzór i jego znaki na suwakach widać od razu, a dobiega tylko procent i pasek pomyłki. Tak samo odsłonięta litera Kalamburów pojawia się bez animacji (wyjątek od `stone-pop` dla nowego elementu).
  Wyjątek: w Policz kropki i Kącie prawda dobiega przez 0,6 s, bo liczenie kropek i obrót ramienia od odpowiedzi do prawdy są treścią odsłony; nie ma tam limitu na odczyt, a „Dalej” działa od razu.
  Drugi wyjątek: w grze Który rok? pierścień i rok jadą od odpowiedzi do prawdy (najwyżej 0,7 s z 2,5 s odsłony), bo droga pokazuje, jak daleko było; przy `prefers-reduced-motion` stoją od razu.
- **Zastany stan pokazujemy od razu**: po wejściu, odświeżeniu albo reconnect kamienie, strzały, ścianki i pary stoją bez animacji
  (`useFresh` w ui.tsx); pojawienie (`stone-pop`) dostaje tylko element nowy od pierwszego otrzymanego stanu, a szkoda od rywala nie wibruje ponownie.
- **Werdykt rundy żyje dłużej niż przerwa**: pływająca liczba Balonu gra pełne 1,6 s, choć następny balon pojawia się po 0,8 s.
  Zaliczona runda w grze do pomyłki (W pamięci) to krótki `tile-hit` kafla, bez wibracji i bez wydłużania przerwy.
- **Zaznaczenie w polu gry na czas** (Dziesiątki, Sudoku, Zakupy) pojawia się od razu, bez przejścia, jak bodziec:
  pierścień 2 px w kolorze gracza i `aria-pressed`.
- **Okno otwierane dotknięciem** (szczegóły pola w Kampus Tour) pojawia się od razu; `card-in` jest tylko dla okna albo karty, które otwiera stan gry.
- **Błysk trafienia** (`tile-hit`) w quizach błyska na liczniku trafień (albo punktów), bo po trafieniu od razu jest nowe pytanie
  i błysk trafiłby w przypadkowy przycisk. W Dziesiątkach reszta planszy zostaje, więc reakcja jest na polach pary, a nowe liczby są czytelne od pierwszej klatki. Poza tym błysk dotyczy miejsca dokonanej odpowiedzi; błysk pomyłki zostaje na dotkniętym przycisku, bo pytanie stoi przez blokadę.
- **Czółko, telefon przy czole**: po oznaczeniu cały ekran przyjmuje kolor `success` (pieczątka „Dobrze!” na karcie wpada krótkim `winner-in` 200 ms, całość 350 ms) albo `line-2` (karta pokazuje rewers bez słowa, bo mignięcie napisu wyglądało jak kolejne hasło, 200 ms, bez ruchu), potem następne hasło stoi od razu. Błysków jest najwyżej jeden na 700 ms.
  To telefon, którego gracz nie widzi, więc dostaje też krótkie sygnały dźwiękowe (wyjątek od trybu cichego, z wyłącznikiem; `czolkoSound.ts`).
- **Mafia, odsłona świtu i werdyktu** (`mafiaShow.ts`, czasy na górze pliku, 4,4 s): zakrywa cały ekran, bo stan pod spodem zna już wynik, a dotknięcie jej nie pomija, żeby cały stół dowiedział się naraz.
  Okna zapalają się po kolei, do końca ciemne są zawsze trzy domy, więc spokojna noc nie wskazuje uratowanej osoby; głosy dochodzą po jednym. Wibracja tury i `harm` czekają na imię. Przy `prefers-reduced-motion` odsłony nie ma.
  Kamienice ruszają się przez `element.animate` (`budge`, `quake`): dom podskakuje, gdy zapala się w nim światło, dostaje głos (mocniej z każdym), zgłasza gotowość albo dotyczy go zagrana karta, osuwa się, gdy gaśnie, a po spokojnej nocy przez miasto idzie fala.
  Imię raz trzęsie sceną (7 px, 0,36 s). Mój wybór nigdy nie rusza domem, bo zobaczyłby to sąsiad. Bez tych ruchów przy `prefers-reduced-motion`.
  Dzwon (`mafiaSound.ts`, wspólna fabryka `sound.ts`) jest domyślnie wyłączony i gra to samo niezależnie od roli.
- **Wibracje zamiast dźwięku**, zawsze `navigator.vibrate?.(...)`:

  | Zdarzenie | Wzór |
  |---|---|
  | wybór gry: dotknięcie kafla w lobby i na liście mini-gier, także życzenie gościa i głos na grę | 12 |
  | „Losuj” na liście mini-gier: każdy skok obrysu i wylosowana gra | 8 i 30 |
  | gotowość: moje zgłoszenie (gość na ekranie gry, „Gotowy” w instrukcji) i komplet gotowych u gospodarza | 20 |
  | wspólne odliczanie mini-gry u grających: 3, 2, 1 i start | 10 i 40 |
  | moja nowa decyzja: tura albo nowa faza, w której gram (robi to `Game.tsx` z `decisionKey`, gra tego nie powtarza) | 40 |
  | pomyłka: rzeczywisty błąd, także falstart w Refleksie, złe pole w Sekwencji, własna woda w Minigolfie i wpadka w Wyścigu kurczaków | 60 |
  | coś złego dla mnie od innego gracza: zbity pionek, wybity kapsel, trafienie mojej floty, wykupienie mojego pola, Kolokwium, Sesja i zamiana rąk w Poprawce, STOP w Państwach-miastach | [60, 40, 60] |
  | moja karta z efektem trafia w rywala (Poprawka), bo uderzenie kogoś to najmocniejsza chwila tej gry | 25 |
  | moja piłka w dołku Minigolfa, bo dołek to finał kilku prób; czyste lądowanie w Wyścigu kurczaków, bo to ono buduje zryw | 30 |
  | Klocki: klocek siada na planszy, znika linia, kilka linii naraz, nowa gwiazdka | 8, 25, [30, 40, 60], [30, 50, 30, 50, 60] |
  | Dziesiątki: dotknięcie liczby, trafiona para (szukanie par to cała gra) i co piąta z rzędu | 8; 25; [30, 40, 60] |
  | Tort: „Pokrój”, i Nożyczki: cięcie, bo to finał celowania (tak samo przy dobrym i złym) | 25 |
  | Narysuj koło: nowa najlepsza próba, po odsłonie oceny | 25 |
  | Środek: trafienie do 2% | 25 |
  | Odcień: kolor nie do odróżnienia (od 96%), po dobiegnięciu procentu | 25 |
  | Wieża: klocek siada na wieży, bo układanie jest całą grą (pudło to 60) | 8 |
  | Na ryby: zapowiedź szarpnięcia; branie to 40, złowiona ryba i „Wypłyń” 30, strata 60 | 25 |
  | Na ryby: znak kodu wskakuje w swoje pole | 8 |
  | Na ryby: pieczątka na karcie wędkarskiej, wczytana karta, kartka z nowym wynikiem na tablicy | 30 |
  | Na ryby: koniec wyprawy albo podejścia, ryba wpada na żerdź lub wagę; najcenniejsza | 12; 30 |
  | Na ryby: roleta sklepu opada na ladę | 20 |
  | Na ryby: moneta spada na ladę przy przytrzymaniu „Kup” | 8 |
  | Na ryby: kupiony sprzęt; od 2 000 monet | 30; [30, 50, 60] |
  | Na ryby: rzadka albo legendarna ryba rozbłyska w odsłonie, odsłona najlepszego poziomu sprzętu | [30, 50, 30, 50, 60] |
  | Na ryby: nowy gatunek pojawia się w albumie, raz na gatunek | 25 |
  | Tajna misja, dołączenie lub start oraz prośba o potwierdzenie na sali | 20 i 40 |
  | Kto z nas?, początek pytania i odsłona na telefonie osoby wskazanej przez grupę | 40 i [30, 40, 60] |
  | Czółko, telefon zgadującego: zgadnięte hasło, pominięte, koniec czasu; gracz nie widzi ekranu | 40; 15; 400 |
  | Bez filtra: wybrana karta, odkryta albo wybrana odpowiedź u sędziego; u autora, gdy z jego nicku schodzi cenzura | 8; [30, 40, 60] |
  | Tajniacy: wybrane hasło albo liczba; agent mojej drużyny odkryty, gdy sam nie mam ruchu (głównie szef) | 8; 25 |
  | Tajniacy, przegrana: karta agenta albo zabójcy uderza w hasło, które rozstrzygnęło (wygrani mają nagrodę po odsłonie) | [60, 40, 60] |
  | Mafia, wszystkie telefony naraz: każdy głos i ostatnie 5 s rozmowy; dwa uderzenia serca przed imieniem, także gdy nikt nie odpadł; imię w werdykcie | 10; [18, 130, 30]; 40 |
  | Anonimowe wyznania, wszystkie telefony naraz: każda podniesiona ręka w odsłonie; liczba drgnięć to pokazana suma | 8 |
  | Ranking Znajomych: wskazanie i zdjęcie osoby z podium; w odsłonie, na wszystkich telefonach naraz, kolejny stopień i na końcu pierwsze miejsce | 8; 8 i 25 |
  | 5 sekund: start odpowiedzi i ostatnie 3 s, na wszystkich telefonach naraz; koniec czasu u mówiącego; jego werdykt: zaliczone, bez punktu | 40 i 10; 120; 40, 15 |
  | Mafia i Pod przykrywką: mój potwierdzony wybór, gotowość, zagrana karta i strzał, w każdej roli tak samo; samo wskazanie osoby to 8 | 20 |
  | uderzenie metronomu w Rytmie (część bodźca, nie informacja zwrotna) | 30 |
  | nowy rekord albo awans po mini-grze, także pierwszy wynik w grze, w którą grał już ktoś inny, oraz wygrana gry głównej, całej serii albo wieczoru u zwycięzcy, po odsłonie (robi to `Game.tsx`, raz na partię; odświeżenie nie powtarza) | [30, 50, 30] |
  | wspólny śmiech: ta sama emotka od co najmniej dwóch osób (robi to `ReactionLayer`) | [20, 40, 20] |
  | ruch zignorowany bez kary (Środek, Nożyczki, Koło, muśnięcie w Przytrzymaj): `shake` 300 ms i krótki powód | bez wibracji |
  | legalne pudło w grze turowej (Statki, Memory, Kalambury) | bez wibracji |

  Poprawne trafienie nie wibruje (wyjątki: odkryty agent własnej drużyny w Tajniakach, dołek w Minigolfie, czyste lądowanie w Wyścigu kurczaków, karta z efektem w Poprawce „Pokrój” w Torcie, cięcie w Nożyczkach, nowa najlepsza próba w Narysuj koło, trafienie w Środku, kolor nie do odróżnienia w Odcieniu oraz Klocki, Wieża i Dziesiątki, gdzie układanie albo szukanie par jest całą grą). Wzory są w `VIBRATE` (`apps/web/src/vibrate.ts`), gry nie wpisują własnych liczb.
  Szkoda od rywala wibruje raz na zdarzenie u poszkodowanego (`useHarm`); zdarzenie zastane po wejściu albo odświeżeniu nie wibruje.
  Gdy szkoda przychodzi razem z moją turą, wibruje tylko szkoda (`harmedNow`), bo nowy wzór przerwałby poprzedni.
  Kalambury: połowa rysowania nie jest nową decyzją (nie wolno jej zdradzić), rysujący decyduje od wyboru hasła, zgadujący od wejścia w rysowanie.
  Podróbka: każda nowa faza (odpowiedź, głos, odsłona) to jedna zwykła wibracja `turn`; nietrafiony głos i wykrycie Podróbki nie mają `mistake` ani `harm`.
  Za zasłoną: dotknięcie przed zniknięciem kulki albo w 0,3 s po nim jest po prostu ignorowane, bez shake i tekstu (zasady gry, nie pomyłka).

## 6. Podpięcie i odbiór

Podpięcie, w tej kolejności:
1. sekcja i wiersz tabeli w `ZASADY-GIER.md` (krok 1),
2. `packages/games/src/<id>.test.ts` (krok 2),
3. `packages/games/src/<id>.ts`, wpis w `GAMES` i eksport typu `View` oraz stałych w `index.ts` (stałe z przedrostkiem gry, np. `SLEDZENIE_ROUNDS`),
4. `apps/web/src/games/<Gra>.tsx`; gra imprezowa rysuje osoby ich własną postacią (`Bust` i `looksOf` z `screens/Bust.tsx`), a tam, gdzie rysunek mógłby zdradzić rolę albo autora, przebraniem (`bare`) lub jednakowymi postaciami,
5. gałąź w `screens/Game.tsx` (mini-gra: `key` z wyzwania albo `nonce`; listę mini-gier daje sam rejestr przez `MINI_GAME_IDS`, gra główna z własną tabelą po partii pokazuje ją przez `ResultDetails`), ikona w `ICONS` w `screens/Lobby.tsx`, a dla gry głównej scenka w `SCENES` (`screens/scenes.tsx`),
   mini-gra: `record` w definicji (trzeci argument `ranked`; z `tie`, jeśli komparator ma drugie kryterium), przypadek w `RECORDS` w `index.test.ts` i jednostka w `FORMAT` w `screens/format.ts`,
6. wiersz w katalogu gier w `KONCEPT.md` (sekcja 2),
7. gra główna (`minPlayers > 1`): karta „Jak grać” w `apps/web/src/screens/howToPlay.ts` pod `id` gry (cel, przebieg, punktacja, „Uważaj”; do 900 znaków, Kampus Tour 1800; liczby ze stałych gry, gdy je eksportuje). Bez niej test w `howToPlay.test.ts` jest czerwony. Do tego strona gry w `apps/web/src/gry/pages.ts` (opis, karta w dziale katalogu, zrzut z `/dev/kadr`); pilnuje jej `gry.test.ts`.

Po zmianie w `packages/games` serwer deweloperski restartuje się sam (`node --watch`), a trwające partie przepadają.

Gra jest gotowa, gdy w `/dev` (`/dev?n=...` dla większej liczby graczy) przeszło wszystko poniżej:
- [ ] `pnpm test` i `pnpm typecheck` bez błędów,
- [ ] pełna partia przy minimalnej i maksymalnej liczbie graczy, plus jeden obserwator,
  (limit zwykłego pokoju to 6 osób, dużego stołu 15, z czego w Tajniaków gra 10. Gdy liczba graczy osiąga limit, obserwatora przy komplecie sprawdza test `playerView(state, "")` i `viewFor`, bez dodatkowego połączenia; obserwatora na żywo przy minimum),
- [ ] odświeżenie strony w każdej fazie,
- [ ] dobiegnięcie limitu tury w każdej fazie,
- [ ] rozłączenie, wyjście i powrót w trakcie gry, dalsza gra przy dwóch pozostałych osobach oraz walkower przy jednej,
- [ ] remis, rewanż i powrót do lobby,
- [ ] wynik w rankingu na stronie głównej (mini-gra: na ekranie „Rekordy” i w panelu po partii),
- [ ] ekran 360×640, w wiadomościach WebSocket nie ma ukrytych danych,
- [ ] punkty z sekcji 3, 4 i 5 tego pliku.
