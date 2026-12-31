# Kwadrans (games.figielak.dev)

Prywatna platforma z grami multiplayer w przeglądarce, do grania ze znajomymi.
Jedna strona, kod pokoju, każdy gra na swoim telefonie.

Ten plik opisuje platformę: założenia, katalog gier, architekturę i reguły wspólne dla wszystkich gier.
Dokładne zasady każdej gry: `ZASADY-GIER.md`. Proces nowej gry i spójność: `ZASADY.md`. Wygląd: `DESIGN.md`.
Dev i deploy: `README.md`. Stan prac i plan: `.telos/ROADMAP.md`.

## 1. Założenia

- **Do 6 graczy naraz** w zwykłym pokoju, kilka pokoi równolegle; większą grupę łączy Impreza (sekcja 2.7), która ma też stoły do 10 osób do Tajniaków i do 15 do Mafii, Pod przykrywką oraz Czółka w trybie „Kim jestem?”. Limit miejsc zależy od gry
  (Kampus Tour, Chińczyk, Labirynt i Kropki i kreski 2-4, Gomoku i Statki 2, Podróbka, Czółko, Bez filtra, Anonimowe wyznania i Ranking Znajomych 3-6, Tajniacy i Pod przykrywką od 4, Mafia od 7, nie wystartują z mniejszą liczbą); reszta ogląda.
- **Mobile-first**: telefon w pionie, bez instalacji (PWA z ikoną na ekranie głównym).
- **Bez kont** (wyjątkiem od pamięci po nicku jest „Na ryby”: jej postęp należy do urządzenia, a na inne przenosi go 6-znakowy kod, sekcja 2.6): gracz wpisuje nick i kod pokoju. Token sesji w `localStorage` pozwala wrócić do gry po odświeżeniu strony.
  Nick jest zapamiętany po pierwszym wpisaniu (ekran główny pokazuje kółko z własną postacią w nagłówku, jego dotknięcie otwiera profil gracza, a w nim zmianę nicku), tak samo trzy ostatnie pokoje z ostatniej doby do szybkiego powrotu
  (wiersze „Wróć do …” na samej górze ekranu głównego: tylko pokoje, w których było co najmniej 2 graczy, które jeszcze istnieją i mają wolne miejsce, sprawdza to `/api/rooms`).
- **Ekran główny**: kolejność to wiersze „Wróć do …” (gdy są żywe pokoje), sekcja „Ze znajomymi” z podpisem „Masz kod od znajomych?” i czterema polami kodu, a pod nią „Sam”
  (żywy pokój jest najpilniejszy, a pola kodu na górze są wygodniejsze; „Utwórz pokój” i „Impreza” stoją w tacy). Wpisany kod sprawdzamy najpierw jako kod imprezy, potem pokoju. Nad pokojami stoi wiersz „Wróć do imprezy”, a przez dobę od ostatniego wejścia także „Wyniki imprezy” po jej końcu. Link `/?kod=` dalej dołącza i ustawia kursor w polach kodu. Link `/?gra=<id>` od razu tworzy pokój z wybraną grą (bez nicku najpierw o niego prosi) i wygrywa z powrotem do poprzedniego pokoju; nieznane `id` otwiera zwykły ekran główny, a gdy w adresie jest też kod, liczy się kod.
  Zdanie z objaśnieniem („Grasz jako …, kółko u góry otwiera profil”) pokazuje się raz na urządzenie, przy pierwszym zapisie nicku (flaga w `localStorage`, `hintOnce`); gracz, który wraca, go nie widzi. „Sam” to wyzwanie dnia (największy kafel: nieruchoma klatka podglądu gry, nazwa i jedna linia stanu, bez wyniku „Liczy się pierwsza próba”, po grze „Dziś 3. z 12 · Zagraj trening”), do dwóch celów
  pod rekordy (cudzy rekord, do którego graczowi najbliżej, i własny do obrony; wiersz to gra, mój wynik i zdanie „Prowadzi Kuba · 22 traf.” albo „Goni cię Igor · 95,9%”, `homeGoals` w `home.ts`), a pod nimi małe kafle: „Na ryby”, „Wszystkie mini-gry”, „Losowa”, Owocowy słoik i Klocki.
  **Własna postać** (`look.ts`: dziewięć części, dziewięć znaków) jest zapisana w telefonie jak nick i idzie z nim do pokoju i na imprezę; zmienia się ją w profilu, w lobby albo na sali, nigdy w trakcie partii. Kto nie wybrał, ma stałą postać wyliczoną z nicku.
  Widać ją w lobby, w grach z postaciami, na sali, w podsumowaniu imprezy i na TV. Nie jest częścią stanu gry i nie zdradza roli ani autora odpowiedzi.
  Akcja wybrana bez nicku (gra, pokój, dołączenie) pokazuje pole „Wpisz nick, żeby …” i rusza sama po jego wpisaniu.
  Wypełniony przycisk ekranu jest jeden: „Utwórz pokój”, a przy pełnym kodzie „Dołącz” („Utwórz pokój” przechodzi wtedy na obrys; „Dołącz” bez pełnego kodu nie istnieje, bo ostatni wpisany znak dołącza od razu). Wyzwanie dnia to w całości klikalny kafel bez wypełnienia.
  Podpowiedzi rekordów pomijają zerowe wyniki w grach, w których wyższy wynik jest lepszy, bo nie ma czego bić ani bronić.
  Rankingi wygranych gier głównych i turnieju są w zakładce „Wygrane partie” ekranu „Rekordy” (puchar w nagłówku); równe wygrane i partie to to samo miejsce.
- **Profil gracza**: publiczny, bez logowania, rozpoznawany po `nickKey` jak rankingi (`Profile.tsx`). Otwiera go kółko na ekranie głównym (własny, z „Zmień nick”),
  nick w rankingach na ekranie „Rekordy” i wiersz tabeli w podsumowaniu wieczoru; z listy „Z kim gra” przechodzi się do profilu rywala, „Wróć” cofa o jeden.
  Na górze stoi jedna najmocniejsza rzecz (`highlight`: w ilu grach prowadzi, bez rekordów wygrane wieczory, potem seria).
  Pokazuje: od kiedy gra i ile dni, ukończone partie, wygrane wieczory (pokoje z co najmniej dwiema ukończonymi partiami z innymi, mistrz po punktach jak w pokoju, remis na szczycie też),
  najlepszą serię pierwszych miejsc, serię dni wyzwania i łączną liczbę dni z wyzwaniem, partie i wygrane per gra, miejsca w rekordach mini-gier, bilans z innymi (kto był wyżej w ukończonych partiach 2+ osób, do 10 osób)
  i historię partii stronami po 20, od najnowszej. Wyniki sprzed historii są zaimportowane jako partie bez czasu trwania (gry główne: zwycięzca pierwszy, reszta druga).
- **Raport gier** (`/statystyki`): ukryta strona właściciela, bez linku z aplikacji i bez indeksowania. Jako jedyny ekran ma szeroki układ na laptopa (do 1400 px; na telefonie tabele przewijają się w panelu).
  Okres 7/30/90 dni albo całość. Liczby zbiorcze (partie, ukończone, gracze, nowi, wracający, dni, wieczory, czas gry), partie dzień po dniu (gry główne, mini-gry w pokoju, solo),
  siatka dzień tygodnia × godzina, źródła partii, rodzaje, liczba osób przy stole i mediany wieczorów. Strony gier: wejścia na każdą stronę `/gry…` i partie z niej. Tabela gier z sortowaniem, filtrem główne/mini, trendem 12 tygodni i rozwijanymi szczegółami
  (tryby, źródła, sposób zakończenia, mediana czasu wg liczby osób, kto gra najczęściej) oraz tabela graczy. Krótkie uwagi („często przerywana”, „przegrywa głosowania”) dopiero przy kilku próbach.
  Kolory wykresów to trzy tokeny `--color-series-*` sprawdzone walidatorem palety.
  Wersję strony i ekran „Co nowego” z opisem zmian w kolejnych wersjach (`CHANGELOG` w `Changelog.tsx`) otwiera stopka własnego profilu, pod historią; ekran główny jej nie ma.
- **Gra solo**: mini-gra z ekranu głównego to po cichu pokój na jedną osobę (`solo` w opcjach tworzenia i w `RoomView`), który od razu startuje grę:
  bez lobby, kodu, wyboru koloru i wpisu w ostatnich pokojach. Po partii „Jeszcze raz” albo „Wyjdź”; wyniki trafiają do tych samych rekordów.
  Pierwsza partia pokazuje instrukcję bez odliczania, a „Jeszcze raz” od razu uruchamia grę bez instrukcji, zawsze po decyzji gracza.
- **Wyzwanie dnia**: jedna mini-gra dziennie, ta sama dla wszystkich (`dailyGame` w core.ts: lista tasowana raz na cykl, więc każda gra wypada raz na tyle dni, ile jest gier;
  dzień zmienia się o polskiej północy, `TZ` w stacku repo `homelab`). Pierwsza rozpoczęta (po instrukcji) próba z kafla wyzwania danego `nickKey`
  ma wspólny układ dnia: `setup` dostaje `createRng(dailySeed(dzień, gra))`, więc wszyscy grają to samo; ziarno dotyczy tylko `setup`.
  Tylko ta próba trafia do rankingu dnia (`/api/daily`, wiersze `matches.daily = 1` od północy, porządek jak w rekordach). Próba porzucona po starcie
  zużywa dzień bez wyniku, żeby nie dało się podejrzeć układu i zacząć od nowa. Kolejne próby tego dnia, także „Jeszcze raz”, to trening z losowym układem:
  liczą się do rekordów wszech czasów, nie do rankingu dnia. Partie tej gry w pokoju i turnieju też nie wchodzą do rankingu dnia.
  **Seria dni**: dni z rozpoczętą próbą z kafla wyzwania (dane od historii partii). Idąc wstecz od dziś (albo od wczoraj, gdy dziś jeszcze nie grał),
  jeden brakujący dzień jest wybaczony, jeśli w poprzednich 7 dniach nie było innego braku; drugi brak w 7 dniach kończy serię (`dailyStreak` w core.ts).
  Kafel wyzwania pokazuje serię od 2 dni, a po przerwie łączną liczbę dni z wyzwaniem; bez komunikatów o stracie serii.
  W rankingach gracza rozpoznaje `nickKey` (bez wielkości liter, polskich znaków i nadmiarowych spacji: „Ala” i „ala” to jedna osoba), pokazywana jest ostatnia pisownia.
- **Koniec wieczoru**: własne wyjście z pokoju po co najmniej dwóch partiach (poza solo) pokazuje zamiast ekranu głównego podsumowanie (`Evening.tsx`): mistrz (przy remisie na szczycie współliderzy),
  tabela (podium, od 7 osób lista), 2-3 tytuły zebrane po osobie i „Udostępnij” z krótkim tekstem (`shareText`, bez kodu pokoju i grafiki; `navigator.share`, bez niego kopiowanie, a gdy i to się nie uda, okno z tekstem do ręcznego skopiowania), potem „Na start”.
  Zerwane połączenie nie ma podsumowania, tylko dotychczasowy komunikat. Ostatni widok pokoju trzyma `App`, serwer bez zmian.
- **Strony gier** (`/gry` i `/gry/<id>`, `apps/web/src/gry/`): publiczne strony dla kogoś z linku albo wyszukiwarki, gotowy HTML bez JavaScriptu, składany przy budowaniu frontendu (`vite.gry.ts`). Zasady, tryby i liczba osób pochodzą z `HOW_TO_PLAY` i `GAMES`,
  w `pages.ts` są tylko opisy, zrzuty, podobne gry i działy katalogu. `/gry` to katalog wszystkiego, w co da się zagrać: gry główne w działach, mini-gry z animowanym podglądem, „Na ryby” oraz gry na sali Imprezy. Filtr „Ile was jest?” działa na samym CSS (`.katalog`).
  Własną stronę ma każda gra główna (pilnuje tego test). „Zagraj” prowadzi pod `/?gra=<id>`, a przy grach tylko na Imprezę (Mafia, Pod przykrywką) pod `/?nowa=impreza`, które otwiera okno nowej imprezy.
  Zrzuty powstają z prawdziwego ekranu gry pod `/dev/kadr?gra=<id>&nr=<n>` (tylko w dev): partia liczy się w przeglądarce na zasadach z `packages/games`, a chwile do pokazania opisuje `kadry.ts`.
  **Demo** (`/demo/<id>`, `Demo.tsx`): prawdziwy ekran gry z botami, liczony w całości w przeglądarce, bez nicka, pokoju, rekordów i historii. Mają je mini-gry, Klocki, Owocowy słoik oraz gry z listy `DEMOS` (`demo.ts`).
  Boty (`boty.ts`) dostają tylko `playerView`, a ich ruchy sprawdza `validateMove`. Na telefonie „Spróbuj” otwiera demo na całym ekranie, na szerokim ekranie gra wchodzi w ramkę na stronie i pobiera się dopiero po otwarciu.
  Prowadzi do nich link „Poznaj wszystkie gry” w nagłówku ekranu głównego oraz `sitemap.xml`, składany przy budowaniu z tej samej listy stron (`PATHS`) i podany w `robots.txt` (na produkcji Cloudflare dokłada do niego własną część).
- **Dostęp**: strona publiczna, ale do gry trzeba znać kod pokoju. Brak publicznej listy pokoi; stoły imprezy widzą jej uczestnicy oraz każdy, kto zna jej kod (ekran TV).
- **Odporność na słabe Wi-Fi**: automatyczne ponowne łączenie, stan gry zawsze po stronie serwera.
- **Odporność na restart serwera**: pokoje są zapisywane w SQLite i wracają po deployu, restarcie i awarii; gracze sami wracają na swoje miejsca (sekcja 3, „Zapis pokoi”).
- **Tryb cichy**: domyślnie bez dźwięku (wyjątki: klik metronomu w Rytmie i sygnały w Czółku na telefonie zgadującego, który nie widzi ekranu; w Czółku można je wyłączyć; Mafia ma dzwon miasteczka, domyślnie wyłączony i włączany ikoną dzwonka na jednym telefonie), ciemny motyw, wibracje zamiast powiadomień, limit czasu na turę.

## 2. Gry

Katalog. Zasady, stałe i limity każdej gry są w `ZASADY-GIER.md` (tabela na początku i sekcja gry); tu tylko to, czym gra jest.

### 2.1 Kampus Tour (klon Business Tour)

Główna gra platformy, 2-4 graczy. Zachowuje rdzeń mechaniki oryginału, ale ma własny motyw i dodatki.
Mechanik można się inspirować, natomiast nazwy, grafiki i logo oryginału nie są kopiowane.

**Motyw:** Politechnika Rzeszowska i Rzeszów. Pola to budynki kampusu, wydziały i znane miejsca w mieście
(np. Rynek, Zamek Lubomirskich, Bulwary nad Wisłokiem, Millenium Hall). Lista pól: `GROUP_DEFS` i `SPECIAL` w `kampus-tour.ts`.

**Rdzeń (jak w oryginale):** plansza 32 pól, dwie kości z dubletem, kupno pól i czynsz, 8 grup kolorów (pory dnia studenta),
rozbudowa do landmarku, wykupienie pola rywala za 2× wartość, wygrana przez bankructwo przeciwników albo monopol.

**Własne dodatki:**
| Oryginał | Kampus Tour |
|---|---|
| Start | **Początek**: premia za przejście |
| Więzienie | **Kolokwium**: tracisz turę albo zdajesz rzutem dubletu |
| Mistrzostwa świata | **Juwenalia**: wybrane własne pole ma czynsz ×2, kolejne Juwenalia ×3, ×4… (jedno pole naraz) |
| Podróż | **Bilet MPK**: przeskok na dowolne pole w następnej turze |
| Karty szansy | **Karty Dziekanatu**: stypendium, warunek, Zaliczenie w pierwszym terminie itp. |

**Długość partii:** maksymalnie około 45 minut; po 20 rundach wygrywa największy majątek. Po partii ekran podsumowania (`KampusSummary.tsx`).

### 2.2 Pozostałe gry główne

| Gra | `id` | Gracze | W skrócie |
|---|---|---|---|
| Gomoku | `piec-w-rzedzie` | 2 | 15×15, pięć w linii; pierwsza gra end-to-end |
| Statki | `statki` | 2 | ukryta plansza rywala, cztery tryby floty, losowe ustawienie z przenoszeniem i obracaniem |
| Chińczyk | `chinczyk` | 2-4 | tryby Klasyczny (pełny ranking) i Szybki |
| Memory | `memory` | 2-6 | wspólna plansza par, układ zna tylko serwer, trzy rozmiary |
| Kalambury | `kalambury` | 2-6 | rysowanie palcem i zgadywanie, limit per faza |
| Labirynt | `labirynt` | 2-4 | Quoridor: krok albo ścianka, tryby 9×9 i 7×7 |
| Kropki i kreski | `kropki-i-kreski` | 2-4 | zamykanie kwadratów, kto zamknie, rusza jeszcze raz; tryby 3×3, 5×5 i 7×7 kwadratów |
| Podróbka | `podrobka` | 3-6 | prywatne pytania, jedna tajna osoba z innym, podobnym; tajne głosowanie i odsłona, 6 rund, punkty 2/3 |
| Anonimowe wyznania | `anonimowe-wyznania` | 3-6 | ile osób przyzna się do drobnego grzeszku? Typuj liczbę odpowiedzi „tak”; tryby Normalne i 18+ |
| Ranking Znajomych | `ranking-znajomych` | 3-6 | układacie podium do pytania o was i porównujecie je z wyborem stołu; tryby Normalne i 18+ |
| 5 sekund | `piec-sekund` | 2-6 | wymień trzy przykłady na głos, następna osoba ocenia odpowiedź; tryby Normalne i 18+ |
| Bez filtra | `bez-filtra` | 3-6 | czarny humor na głos: sędzia odkrywa i czyta anonimowe odpowiedzi, które widzi tylko on, i wybiera najlepszą; reszta słucha |
| Tajniacy | `tajniacy` | 4-6, do 10 na dużym stole | dwie drużyny, szefowie znają klucz do 25 słów, agenci odgadują swoje hasła i unikają zabójcy |
| Mafia | `mafia` | 7-15, tylko na Imprezie | ukryte role: mafia w nocy wybiera ofiarę, miasto w dzień rozmawia i głosuje, a część osób ma jednorazową kartę akcji; telefon zastępuje prowadzącego |
| Pod przykrywką | `pod-przykrywka` | 4-15, tylko na Imprezie | większość ma jedno słowo, agenci inne, ale z czymś wspólnym, i nikt nie zna swojej strony (poza trybem „Agent wie”, w którym agent po odpadnięciu zgaduje słowo większości): skojarzenia i rozmowa na głos, tajne głosowanie, do 5 rund; od 7 osób opcjonalny Pusty bez słowa |
| Czółko | `czolko` | 3-6, do 15 na dużym stole („Kim jestem?”) | telefon przy czole, reszta podpowiada na głos albo gestami; hasła zalicza jedna klikająca osoba, trzy talie, punkty także za najlepsze podpowiedzi; tryb „Kim jestem?”: każdy ma swoje hasło i pyta o nie po kolei |
| Licytacja na ślepo | `licytacja` | 2-6 | odkryta nagroda, wszyscy naraz kładą zakrytą kartę 1-15, równe karty się znoszą, pula przechodzi dalej, 15 rund |
| Kapsle | `kapsle` | 2-6 | 8 rund równoczesnych strzałów, kapsle zderzają się i zostają na stole do następnej rundy, a układ pól z punktami (tarcza, pierścień, wyspy) co rundę się zmienia |
| Minigolf | `minigolf` | 2-6 | wszyscy naraz ten sam dołek własną piłką i we własnym tempie, piłki rywali widać na żywo; 9 dołków z 12, wygrywa najmniej uderzeń |
| Wyścig kurczaków | `wyscig-kurczakow` | 2-6 | wszyscy biegną naraz tym samym torem i widzą się na żywo; przytrzymanie ładuje skok, puszczenie skacze, na końcu wali się most; 5 gonitw, ostatnia ×2 |
| Państwa-miasta | `panstwa-miasta` | 2-6 | wszyscy piszą naraz, STOP, głosowanie; limit per faza (`turn()`) |
| Owocowy słoik | `sloik` | 1-6 | te same 120 owoców, dwa jednakowe łączą się w większy, przepełniony słoik kończy grę; do 5 minut, także solo |
| Klocki | `klocki` | 1-6 | układanka 7×7 na tych samych 48 klockach, pełne rzędy i kolumny znikają, kilka linii naraz daje dużo więcej; do 4 minut, także solo |
| Poprawka | `poprawka` | 2-6 | studencka karcianka z ukrytymi rękami: dokładasz kartę pasującą przedmiotem albo symbolem, siedem kart z efektem, wygrywa pierwsza pusta ręka |

### 2.3 Mini-gry

30 krótkich wyzwań (lista: tabela w `ZASADY-GIER.md`, w kodzie `MINI_GAME_IDS`). 1-6 graczy naraz, każdy gra u siebie to samo wyzwanie
(wylosowane na serwerze), na końcu ranking. Wspólne reguły mini-gier są w sekcji 3 (Mini-gry i rekordy).

**Dłuższa gra solo** (`long: true`, dziś Klocki i Owocowy słoik) ma instrukcję, wspólny start, rekordy i podgląd rywali jak mini-gra, ale trwa kilka minut, więc nią nie jest:
stoi wśród gier głównych w lobby (z ekranem przed partią i kartą „Jak grać”) i jako osobny wiersz „Sam” na ekranie głównym, a nie wchodzi do listy mini-gier, Turnieju, Szybkiej serii,
wyzwania dnia ani „Losowej gry”. Wszystko poniżej o mini-grach i rekordach poza tymi wyjątkami dotyczy też jej (`SOLO_GAME_IDS` w kodzie).

### 2.4 Turniej

Seria mini-gier puszczana po kolei w jednym pokoju, 1-6 graczy. To nie jest gra z rejestru `GAMES`: pokój odpala kolejne mini-gry
zwykłym `startMatch` i sumuje punkty (zasady w `turniej.ts` i `ZASADY-GIER.md`). Zwycięzca trafia do rankingu pod `id` `turniej`;
pojedyncze gry zapisują się jak zwykle. W Turnieju, Szybkiej serii i Igrzyskach po wyjściu jednej osoby pozostałe dwie lub więcej kończą bieżącą grę. Za opuszczone gry nie ma punktów.
Kto wyszedł, może wrócić do końca serii i zachowuje wcześniejsze punkty. W tej samej grze wraca od razu na swoje miejsce. W przerwie dostaje miejsce od razu, a w trakcie gry, która ruszyła bez niego, ogląda ją i gra od następnej.
Nie blokuje „Dalej”, a w tabeli stoją tylko obecni. Zwycięzcę i dogrywkę wyłaniają obecni na końcu serii, także ktoś, kto wrócił w trakcie ostatniej gry.

**Szybka seria** (`quickSeries`, przycisk „Rozpocznij serię · 5 gier” w tacy, tylko gospodarz w lobby; główny od dwóch osób, bo sam w pokoju ma tam „Zaproś znajomych”) to ten sam turniej o stałej długości `QUICK_SERIES_LENGTH = 5`:
bez ekranu ustawień i bez gotowości gości, grają wszyscy w pokoju (do 6). Pełny Turniej z ustawieniami zostaje.

### 2.5 Zawody i Igrzyska

**Zawody** (`ZAWODY_IDS`: Kapsle, Minigolf, Wyścig kurczaków) to gry główne, w których wszyscy grają naraz i liczy się pokonanie innych w tej jednej partii, a nie rekord.
Mają własną grupę na początku lobby. Nie mają rekordów i nie wchodzą do Turnieju, Szybkiej serii ani wyzwania dnia.

**Igrzyska** (`pickCup`, gospodarz) to turniej ze wszystkich Zawodów po kolei, 2-6 graczy: losowa kolejność, bez ustawień, każda gra w krótszej wersji (`setup` z trybem `igrzyska`),
punkty, dogrywka i „Dalej” jak w Turnieju. Goście potwierdzają gotowość na osobnym ekranie (`CupSetup`). Zwycięzca trafia do rankingu pod `id` `igrzyska`, a partie w historii mają rodzaj `cup`.
Zasady: `ZASADY-GIER.md` §18.

### 2.6 Na ryby

Gra solo z zapisem postępu na miesiące (`ryby`): łowisz, zapełniasz album 24 gatunków z trzech łowisk i kupujesz lepszy sprzęt. Zasady: `ZASADY-GIER.md` §19.

To **gra bez pokoju**: nie jest `GameDefinition`, nie ma jej w `GAMES`, lobby, turnieju, wyzwaniu dnia, rekordach, historii partii ani raporcie.
Otwiera ją kafel „Na ryby” na ekranie głównym (bez nicku najpierw o niego prosi; jego mała linia mówi, co nowego: pobity mój rekord, nowy połów tygodnia, moje miejsce w nim, a bez tego stan albumu), a „Wróć” z karty wędkarskiej i z portu prowadzi z powrotem.
Otwarta gra ma w adresie `/#ryby`, więc odświeżenie wraca do niej. Jej ekrany to osobny plik, pobierany dopiero przy wejściu.

**Co widzą inni:** nick, punkty z połowu tygodnia i rekordy gatunków (długość ryby, kto ją złowił i czyj rekord pobił). Monety, sprzęt, album i kod postępu widzi tylko właściciel.
Połów tygodnia to jedno łowisko i pożyczony sprzęt, taki sam dla wszystkich, więc postęp nie daje przewagi, a nagrodą jest miejsce. To ranking samej gry: nie należy do „Zawodów” (2.5) ani do ekranu „Rekordy”.

### 2.7 Impreza

Warstwa nad zwykłymi pokojami dla grupy do 30 osób: jeden kod, wspólna sala, kilka stołów naraz i jedna tabela punktów. To nie jest gra ani duży pokój.
Punktacja, tabela i tytuły: `ZASADY-GIER.md` §20.

- **Sala** pokazuje osoby, stoły i punkty. **Stół** to zwykły pokój (`LobbyRoom`, do 6 osób) przypisany do imprezy. **Duży stół** stoi na górze sali i ma do 15 miejsc: najpierw się siada, potem gospodarz wybiera Tajniaków (4-10 osób), Mafię (7-15), Pod przykrywką (4-15) albo Czółko w trybie „Kim jestem?” (3-15), a goście wskazują życzenia. Po partii gospodarz ma „Inna gra”, która zabiera wszystkich do wyboru bez wracania na salę. Dopóki jeden duży stół czeka na ludzi, drugiego nie da się otworzyć; gdy gra albo jest pełny, na sali jest „Drugi duży stół”. Obserwatorzy również zajmują miejsca. Miejsca są wolne: każdy uczestnik siada przy dowolnym stole bez pytania, a w trakcie partii ogląda.
- **Limity**: 30 osób, 12 stołów, 3 nowe imprezy z jednego IP na godzinę. Stoły imprezy nie wchodzą do limitu pokoi na IP, bo cała impreza ma jedno Wi-Fi; liczą się do limitu całego serwera (sekcja 3).
- **Gry przy stole** (`PARTY_GAME_IDS`, pilnuje serwer): Statki, Kalambury, Podróbka, Czółko, Tajniacy, Anonimowe wyznania, Ranking Znajomych, 5 sekund, Bez filtra, Kapsle, Minigolf, Wyścig kurczaków, Państwa-miasta i wszystkie mini-gry, a do tego Turniej, Szybka seria i Igrzyska. Bez Kampus Tour, pozostałych długich gier i dłuższych gier solo. Mafia i Pod przykrywką działają tylko przy dużym stole i nie da się ich wybrać nigdzie indziej, także w zwykłym pokoju i linkiem (`LARGE_GAME_IDS`, `canPick`).
- **Tajna misja** (`tajna-misja`, §27 zasad) działa w tle całej Imprezy dla 5-30 osób, również przy innych stołach. Jedna gra na imprezę w danej chwili. Prywatny widok i ruchy obsługuje `/api/impreza/:code/tajna-misja`. Serwer przechowuje stan w SQLite w `party_missions`, po finale dopisuje wynik do tabeli, a przy końcu imprezy rozlicza trwającą grę i usuwa zapis zadań. Sala podaje liczbę próśb do danego świadka. TV widzi tylko tabelę finału.
- **Kto z nas?** (`kto-z-nas`, §26 zasad) to jedna dobrowolna gra dla 4-30 osób na sali, bez stołu. Telefony wysyłają głosy i typy przez `/api/impreza/:code/kto-z-nas`. Serwer zapisuje stan i historię pytań w `party_kto_z_nas` w SQLite. Odczyty i ruchy przesuwają zegar gry. Po pytaniu serwer usuwa głosy i typy ze stanu. TV dostaje przez osobną trasę `/tv` tylko wyniki.
- **Na jednym telefonie**: Czółko dla 3-10 osób z sali, bez pokoju. Jeden telefon krąży, sam prowadzi partię (`CzolkoLocal.tsx`, także po odświeżeniu i bez internetu) i na końcu wysyła liczby tur, a serwer liczy z nich punkty.
  Trwająca partia stoi na sali i na TV jako stół bez wolnych miejsc: gra, osoby i czas, nigdy hasło. Serwer pamięta ją do godziny, tylko w pamięci, ale wynik przyjmie też później i po restarcie, dopóki impreza trwa. Zasady: `ZASADY-GIER.md` §21.
- **Kto jest kim**: urządzenie ma losowy klucz imprezy w `localStorage`, serwer trzyma tylko jego skrót. Nick jest w imprezie jeden (`nickKey`) i nie zmienia się po dołączeniu; przy stole obowiązuje nick z imprezy.
  Postać osoby trzyma `party_members.look`, bo sala i TV rysują ją także bez stołu (`POST /api/impreza/:code/look`, tylko własną).
  Administrator może zwolnić nick: następne urządzenie, które go poda, przejmuje osobę razem z punktami.
- **Przy stole** lobby pokazuje kod imprezy (nie stołu) i „Na salę” zamiast „Wyjdź”, a po partii zamiast tabeli wieczoru stoi linia z punktami za tę partię, sumą i miejscem na imprezie.
- **Zaproszenia**: „Zagraj razem” w oknie osoby otwiera stół i ją zaprasza, a „Zaproś” w lobby stołu pokazuje listę osób. Zaprosić można tylko kogoś, kto jest na sali. Zaproszenie widać na sali jako pasek z „Dosiądź się” i „Nie teraz”,
  z jedną wibracją; żyje 2 minuty, jest jedno na parę osób, tylko w pamięci serwera (restart je gubi), i znika, gdy stół się zapełni albo zapraszający od niego odejdzie.
- **Administrator** to osoba, która założyła imprezę. Może nadać tę rolę innym, usunąć osobę i zakończyć imprezę. Impreza nie zależy od żadnego telefonu, także jego.
- **Kod** ma ten sam format co kod pokoju i nigdy się z żadnym nie pokrywa, więc te same cztery pola na ekranie głównym służą obu.
- **Ekran TV** (`/impreza/KOD`): strona tylko do odczytu, bez klucza, indeksowania i ukrytych informacji z gier. Pokazuje kod, także jako QR z linkiem do imprezy, gości jako postacie z punktami (podium i reszta), wszystkie stoły z siedzącymi przy nich osobami i trzy ostatnie partie; każdy nowy wynik ogłasza na całym ekranie w kolorze zwycięzcy, razem ze zmianą lidera (wynik Mafii dopiero po odsłonie na telefonach), a po końcu podsumowanie. Jej adres stoi na sali („Tabela na telewizorze”).
- **Podsumowanie**: podium, mój wynik i z kim grałem najczęściej, tytuły, cała tabela i „Udostępnij” (tekst bez kodu). Otwiera się samo po końcu, a przez dobę także z ekranu głównego.
- **Koniec**: kończy administrator albo impreza sama, po 12 godzinach bez dołączenia i bez wyniku, gdy żaden stół nie działa. Koniec zamyka stoły, a trwające partie się nie liczą (potwierdzenie mówi, ile ich jest). Potem zostaje podsumowanie.
- Partie przy stołach trafiają też do zwykłych rankingów, rekordów i historii.

## 3. Architektura

```
Telefon (PWA, React)  ⇄  WebSocket  ⇄  Serwer Colyseus (Node)
                                          │
                                          ├─ logika gier (czyste funkcje TS)
                                          └─ SQLite (ranking wygranych i rekordy mini-gier po nicku; zapis pokoi na czas restartu)
```

**Zasada:** serwer jest jedynym źródłem prawdy. Klient wysyła intencje („rzucam kośćmi”),
serwer je waliduje, losuje, liczy nowy stan i rozsyła każdemu graczowi jego widok.
Jawny wyjątek: kanał `live` przenosi dekoracyjną liczbę zgłaszaną przez klienta. Nie trafia do `validateMove`,
nie zmienia stanu zasad, wyników ani rekordów; serwer sprawdza tylko dostęp, format i limit wysyłki. Drugi wyjątek to Czółko na jednym telefonie (sekcja 2.7).

**Gra bez pokoju** („Na ryby”): zasady to też czyste funkcje w `packages/games`, ale klient wysyła akcje przez HTTP (`/api/ryby`), a serwer trzyma zapis w SQLite
(`ryby_profiles`, `ryby_keys`, `ryby_fish`, połów tygodnia w `ryby_weeks` i `ryby_attempts`, a pobite rekordy w `ryby_news`). Serwer losuje ryby i odtwarza hol z zapisu dotknięć, a klient poznaje gatunek dopiero po złowieniu.
Gracza rozpoznaje losowy klucz w ciasteczku HttpOnly (w bazie tylko jego skrót), a nie nick. Każda akcja to jedna transakcja, a powtórka po zerwanym połączeniu jest bezpieczna.

**Impreza** to dane w SQLite i API HTTP (`/api/impreza`) obok pokoi: `parties`, `party_members`, `party_results`, `party_points`. Sala i TV odpytują serwer co 3 s zamiast trzymać drugi socket,
więc uśpiony telefon i restart serwera niczego nie psują. Stół zapisuje wynik po ukończonej partii; błąd tego zapisu nie zmienia końca partii. Punkty liczą czyste funkcje z `impreza.ts` w `packages/games`.

### Interfejs gry

Każda gra to moduł niezależny od sieci i UI:

```ts
// packages/games/src/core.ts
type MoveContext = { source: "client" | "timeout" };

interface GameDefinition<State, Move> {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  long?: true;                          // dłuższa gra solo: rekordy jak mini-gra, ale poza turniejem, wyzwaniem dnia i losowaniem
  stateVersion?: number;                // wersja kształtu stanu (brak = 0); podbita, gdy stara partia nie może toczyć się dalej
  moveSchema: z.ZodType<Move>;          // kształt ruchu z sieci; reguły sprawdza validateMove
  modes?: { id: string; name: string; hint: string; default?: boolean }[]; // tryby do wyboru w lobby
  setup(players: PlayerId[], rng: Rng, mode?: string): State;
  validateMove(state: State, player: PlayerId, move: Move, context?: MoveContext): boolean;
  applyMove(state: State, player: PlayerId, move: Move, rng: Rng): State;
  playerView(state: State, player: PlayerId): unknown; // ukrywanie informacji; obserwator dostaje ""
  isOver(state: State): { winner?: PlayerId; winners?: PlayerId[]; stopped?: true; ranking?: PlayerId[]; places?: Record<PlayerId, number> } | null; // places: równe dalsze miejsca (Szybki Chińczyk)
  places?(state: State): Record<PlayerId, number>; // mini-gry i gry główne z remisami: miejsca po końcu (od 1, remis = to samo); punkty turnieju
  leave?(state: State, player: PlayerId, rng: Rng): State; // ktoś wyszedł w trakcie, reszta (2+) gra dalej; bez tego pola serwer wykonuje timeoutMove
  rejoin?(state: State, player: PlayerId): State; // powrót na miejsce po świadomym wyjściu
  waitingFor(state: State): PlayerId[]; // jedna osoba albo kilka w fazie równoczesnej; [] po końcu
  turnSeconds?: number;                 // limit tury
  turn?(state: State): { key: string; seconds: number }; // limit zależny od fazy, licznik od nowa przy zmianie key
  timeoutMove?(state: State, player: PlayerId, rng: Rng): Move;  // ruch za gracza po limicie
  live?: { kind: "score" | "round" | "survival" | "position"; total?: number }; // dekoracyjny podgląd rywali, total dla round
  record?: { lower: boolean; score(state, player): number; tie?: { lower: boolean; score(state, player): number } }; // mini-gry: wynik do rankingu rekordów i drugie kryterium
}
```

Rejestr gier: `GAMES` w `packages/games/src/index.ts`; `MINI_GAME_IDS` (gry z `minPlayers: 1` bez `long`) to jedyna lista mini-gier, z której biorą lobby, turniej i wyzwanie dnia, a `SOLO_GAME_IDS` (z `long`) służy grze solo, rekordom i ekranowi gry. Wiadomości pokoju: `ROOM_MESSAGES` w `lobby.ts`.
Kontekst `validateMove` pochodzi z miejsca wywołania w serwerze: wiadomość gracza ma `source: "client"`,
ruch zegara `source: "timeout"`. Brak kontekstu oznacza klienta, więc wywołania z trzema argumentami pozostają poprawne.
Kontekst nie jest częścią ruchu ani JSON klienta; pole `source` przesłane przez klienta nie daje uprawnień timeoutu.
Każdy ruch po limicie nadal przechodzi przez `validateMove`. Podpowiedź `hint` Kalamburów jest dozwolona tylko z kontekstem timeoutu.
Gra drużynowa zwraca `winners` ze wszystkimi zwycięzcami, pełny `ranking` i wspólne miejsca `places`.
Każdy zwycięzca dostaje wygraną w pokoju, historii, profilu i rankingu. Sam remis na szczycie bez `winners` nadal nie daje wygranej.
Wynik `stopped` po bezczynności przerywa grę bez punktów. Opcjonalne `rejoin` przywraca aktywność w zasadach gry po przepisaniu id. Gra z `leave` bez `rejoin` nie oddaje miejsca po wyjściu, a gra bez obu pól oddaje je sama.
Serwer przekazuje gotowe miejsca po partii w `RoomView.game.places`: przy wyniku z `ranking` bierze najpierw `result.places`,
potem `def.places(state)`, a gdy obu brak, zwraca `null`. W trakcie partii i po zakończeniu bez rankingu (np. walkowerze)
również zwraca `null`. Miejsca uwzględniają remisy, nie zmieniają zwycięzcy ani punktacji. Z gier głównych `places` nie mają tylko
Statki, Labirynt, Chińczyk i gry drużynowe (Tajniacy, Mafia, Pod przykrywką). W Gomoku pełna plansza bez wygranej daje obu pierwsze miejsce.
Wspólne pomocnicze w `core.ts`: `createRng` (mulberry32), `roomCode`, `resultWinners`, `withoutLeft` (wynik bez osób, które wyszły), `nextSeat` (następna obecna osoba), `rankResults`, `rankPlaces`, `ranked`, `byCompletion` (ukończenie przed timeoutem), `shuffle`, `average`, `byHitsThenAverage`, `byScoreThenAverage`,
`normalize`, `nickKey`, `initials` (inicjały na kropkach graczy), `standing`, `compareRecords`, `tableRecord`, `soloState`, `dailyGame`, `dailySeed`, `dailyStreak`, `renameId` (przepisanie id gracza w stanie JSON), `withSum` (losowanie o stałej sumie, żeby każda partia miała tyle samo do zdobycia).

### Reguły platformy (obowiązują każdą grę)

- **Pamięć wieczoru** żyje w pokoju do jego zamknięcia, bez zapisu do SQLite. Każda ukończona partia z co najmniej dwoma
  grającymi, także pojedyncza gra turnieju, daje punkty przez `gamePoints`: po jednym za każdego ze ściśle gorszym miejscem.
  Remisujący dostają tyle samo; partia przerwana, walkower, solo i jeden grający nie dają wpisu.
  Miejsca bierzemy z miejsc wyniku lub definicji gry, potem z kolejności rankingu; przy samym zwycięzcy reszta dzieli drugie miejsce.
  Osoby rozpoznaje `nickKey`, więc wyjście i powrót zachowują punkty; pokazywana jest ostatnia pisownia nicku.
  Tabela zachowuje także osoby, które wyszły, i sortuje po punktach, potem samodzielnych wygranych, jak turniej.
  Po co najmniej dwóch partiach wyliczamy najwyżej trzy tytuły: najwięcej samodzielnych zwycięstw, najlepsza seria kolejnych
  pierwszych miejsc (także remisowych; nieobecność przerywa serię), największy powrót. Powrót to największa strata punktowa
  do ówczesnego lidera, odrobiona przez końcowego lidera tabeli; przy remisie w tabeli bierzemy wszystkich współliderów.
  Brak zwycięstw, pierwszych miejsc albo straty pomija odpowiedni tytuł. Remis o tytuł rozstrzyga kolejność tabeli.
  Punkty wieczoru widać przy wynikach po drugiej partii (`EveningTable`, jedna karta z linią o mnie, nie większa od bohatera), a w trakcie partii po dotknięciu kropek;
  odznaka na kropce to właśnie te punkty (w turnieju dalej punkty turnieju), `scores` bez zmian.
  `RoomView.evening` niesie tylko liczbę partii, unikalne id rozegranych gier, gotową tabelę i tytuły; historia nie idzie przez sieć.
  Liczba wpisów widoku nie rośnie od kolejnych partii tych samych osób i gier. Dotychczasowe `scores` i ranking wygranych pozostają.
- **Historia partii** (`history.ts`, tabele `matches` i `match_players`, trzymane bezterminowo): każda partia, także solo, przerwana i walkower, w chwili końca:
  gra, tryb, rodzaj (solo, pokój, turniej, szybka seria, Igrzyska), źródło (gospodarz, głosowanie, rewanż, turniej; solo: lista, losowa, wyzwanie dnia, rekordy, podane przez klienta jako etykieta),
  początek i koniec, czy minęła instrukcja, obserwatorzy, wynik partii (`completed`, `walkover`, `aborted`, `stopped` po „Przerwij”), liczba reakcji, czy to próba wyzwania dnia
  ze wspólnym układem (`daily`), a dla każdego, kto siedział przy stole na starcie: nick, miejsce (wychodzący bez miejsca), wygrana (tylko przy 2+ osobach),
  wynik rekordu mini-gry z drugim kryterium (`tie`) i liczba ruchów zegara. Starsze wiersze mają `daily = 0` i `tie` puste. Zamknięcie pokoju przez serwer partii nie zapisuje.
  Obok anonimowe liczniki per gra i dzień (`game_signals`): wybór gry w lobby, porzucenie wyboru bez startu, pokazanie i wygrana w głosowaniu, otwarcie „Jak grać”
  (wiadomość `howTo`, raz na osobę i grę w pokoju). Błąd zapisu nie zmienia końca partii. `room_games` (pomiar bez nicków) zostaje osobno.
  Strony gier mają własny anonimowy licznik (`page_entries`: strona, dzień, liczba): wejście liczy serwer, gdy wysyła stronę, bez robotów i podglądów linku (`entries.ts`),
  a partię pokój założony jako pierwszy po wejściu ze strony (opcja `entry` z `document.referrer`, przeżywa restart), gdy naprawdę ruszy (mini-gra: po instrukcji).
- **Zapis pokoi**: stan pokoju żyje w pamięci, a jego kopia w tabeli `rooms` (jeden wiersz JSON na pokój, `snapshot` w `LobbyRoom.ts`).
  Wraz z partią zapisują się kolejność początkowa i osoby po świadomym wyjściu (`match.left`, w tym indeks pierwotnego miejsca, nick, kolor i identyfikator uczestnika imprezy).
  Osoby poza trwającą serią zapisują się osobno (`away`), bo czekają na nie jej kolejne gry; lista znika po końcu serii i po powrocie do lobby. Zapis bez tego pola odtwarza się jak dotąd.
  Zapis następuje najpóźniej 5 s po zmianie (punkt kontrolny, jeden na serię zmian) oraz przy zamykaniu serwera (SIGTERM i nieobsłużony wyjątek, `saveRooms`).
  Przy starcie, zanim serwer przyjmie połączenia, `restoreRooms` odtwarza pokoje zapisane w ostatniej godzinie: ten sam kod, te same id graczy,
  partia, turniej, głosowanie, punkty wieczoru i licznik pokoi na IP. Wszyscy są wtedy rozłączeni i mają zwykłe 10 minut na powrót tokenem Colyseusa
  (zapisanym razem z pokojem); kto nie wróci, jest rozliczany jak przy zerwanym połączeniu. Serwer zamyka połączenia kodem `MAY_TRY_RECONNECT`,
  więc otwarta strona wraca sama (do 40 prób, około 3 minut, potem dalej tą samą drogą co odświeżona, bez kasowania tokenu), a odświeżona czeka na serwer do 2 minut i nie wyrzuca tokenu (`resume.ts`).
  Zegary są zapisane jako pozostały czas, więc przestój nie zjada tury; po odtworzeniu każdy ma co najmniej 10 s.
  Nie zapisujemy liczników limitu wiadomości ani `rng` (partia dostaje nowe ziarno). Awaria traci najwyżej ostatnie 5 s zmian.
  Gra, której kształt stanu zmienił się we wdrożeniu, podbija `stateVersion`: pokój z taką partią wraca do lobby (ludzie i punkty wieczoru zostają),
  tak samo gdy gra nie umie odczytać zapisanego stanu. Zepsuty zapis jednego pokoju nie blokuje pozostałych. Pokój zamknięty zwyczajnie kasuje swój zapis.
- Po limicie tury serwer wykonuje `timeoutMove` (losowy ruch), nie przegraną. Limit odnawia się tylko,
  gdy zmienia się `waitingFor` (albo `key` z `turn`) lub ten sam gracz ma kolejny ruch.
- Gracze bez miejsca oglądają partię. Nowy gracz dostaje miejsce sam, jeśli gra wybrana i jest wolne. Po powrocie do lobby wolne miejsca dostają też obecni, którzy weszli w trakcie partii lub po niej albo byli rozłączeni przy rewanżu; kogo gospodarz posadził wśród oglądających, ten ogląda dalej.
- Rewanż po zgodzie wszystkich obecnych grających, kolejność miejsc rotuje (poza mini-grami, gdzie wszyscy grają naraz); do lobby zabiera wszystkich tylko gospodarz.
  Rozłączony nie blokuje rewanżu: gdy obecnych starcza na grę, rewanż rusza bez niego, a on zostaje w pokoju jako obserwator. Gdy obecnych jest za mało na start gry, zamiast „Rewanżu” stoi notka, ilu osób brakuje. W turnieju „Dalej” też liczy tylko obecnych, ale miejsce rozłączonego zostaje.
- **Powrót kodem**: kto wchodzi do pokoju kodem pod nickiem rozłączonego gracza (ten sam `nickKey`), przejmuje jego miejsce zamiast wejść jako druga osoba: kolor, rola gospodarza,
  miejsce w partii, punkty i głosy przechodzą na nową sesję (`takeOver` w `LobbyRoom.ts` przepisuje id przez `renameId` z core.ts), a stary token przestaje działać.
  Po świadomym wyjściu powrót wymaga wolnego miejsca w pokoju i tego samego nicku, na Imprezie tego samego uczestnika. Gracz odzyskuje miejsce, karty i punkty, a zajęty kolor zastępuje wolny. Opuszczone tury przepadają, zegar biegnie dalej, a rola gospodarza nie wraca. W zwykłej partii miejsce czeka do jej końca, a w serii do końca serii (sekcja 2.4).
  Można wrócić wiele razy, także po restarcie serwera, ale tylko do końca partii; potem wchodzi się jako nowa osoba. Na Imprezie można w międzyczasie siedzieć przy innym stole, byle przed powrotem od niego odejść.
  Obecnego gracza o tym samym nicku nikt nie zastąpi. Wygraną w rankingu dostaje jeden wpis na nick, także gdy w partii grają dwie osoby o tym samym nicku.
- **Zastępca gospodarza**: gospodarz rozłączony dłużej niż 15 s (`HOST_WAIT_MS`, liczone od chwili, gdy w pokoju jest ktoś obecny) oddaje rolę pierwszemu obecnemu i po powrocie jej nie odzyskuje.
- **Głosowanie „Inna gra”**: po partii każdy grający może je rozpocząć (`otherGame`), poza pokojem solo i trwającym turniejem. Serwer losuje do 3 gier (`voteOptions`): bez bieżącej,
  pasujące do liczby `seats`, co najmniej dwie niegrane w tym pokoju (`evening.played`), gdy takie są. Głosują i grają obecne `seats` (`vote: { id }`, liczy się ostatni głos), obserwatorzy tylko oglądają;
  `RoomView.vote` niesie opcje, głosy i `msLeft`. Komplet głosów albo `VOTE_SECONDS = 10` rozstrzyga (`voteWinner`: najwięcej głosów, remis i brak głosów przez `rng`), a wybrana gra rusza w trybie domyślnym
  zwykłym startem z pełną instrukcją; skończony turniej jest wtedy czyszczony. Rewanż w trakcie głosowania jest ignorowany. Wyjście gracza kasuje jego głos i opcje, na które jest już za mało osób;
  gdy nie zostaje żadna, wszyscy wracają do lobby. Gospodarz może zgasić głosowanie przez „Do lobby”.
  Karty zajmują cały ekran zamiast wyniku (`VoteStage`), poza Kampus Tour, gdzie zostają w poziomym oknie podsumowania. Zwycięska karta przechodzi nad ekran nowej gry, która już biegnie.
- W mini-grach (`minPlayers: 1`) przy co najmniej dwóch grających „Start” oznacza gotowość. Komplet gotowości albo upływ 15 s instrukcji
  rozpoczyna wspólne odliczanie 3-2-1; dopiero po nim rusza pełny limit gry. Rewanż skraca instrukcję do 5 s; kolejna gra turnieju ma 15 s.
  Jeden grający czeka bez limitu instrukcji i po „Start” rusza od razu, bez odliczania (także w zwykłym pokoju i turnieju); po godzinie bezczynności pokój jest zamykany.
  Ruchy podczas instrukcji i odliczania są odrzucane. Limit to jeden termin dla całej partii: wynik, `progress` ani próba rywala go nie odnawiają; rewanż i kolejna gra turnieju liczą go od nowa.
- Limit tury: 60 s w większości gier; limity pozostałych w tabeli `ZASADY-GIER.md`. Państwa-miasta i Kalambury mają limit per faza.
- **Ktoś znika**. W partii rozpoczętej przez co najmniej trzy osoby rozłączony zachowuje miejsce i udział w wynikach do końca partii, dopóki choć jeden grający jest połączony. Zegar biegnie normalnie. Bez połączonych grających, w lobby i w pojedynku obowiązuje 10 minut na powrót.
  Świadome wyjście zwalnia miejsce i kolor w pokoju. Przy co najmniej dwóch pozostałych osobach gra trwa dalej (Podróbka i Anonimowe wyznania przy dwóch kończą się dotychczasowymi punktami). Serwer wywołuje `leave` albo natychmiast wykonuje zweryfikowany ruch zegara za nieobecnego, gdy gra na niego czeka. Po czterech takich ruchach na osobę w jednym przebiegu kolejny wymagany ruch oznacza błąd gry i przerwanie partii.
  `game.left` przekazuje id, nick i kolor. Osoby, które wyszły i nie wróciły, nie dostają miejsca, punktów ani rekordu. Historia oznacza je `left`. Miejsca pozostałych przesuwają się z zachowaniem remisów. Wygrywa samodzielny lider albo zwycięska drużyna według zasad gry.
  Jedna pozostała osoba wygrywa walkowerem. W serii taka gra przepada bez punktów. Wyjście obserwatora nie zmienia partii.
- Lobby: gospodarz wybiera grę i daje start, goście potwierdzają gotowość albo wskazują, w co chcą grać (`wish`, tylko w lobby, `null` kasuje, jedno życzenie na osobę;
  widać je jako kółko z inicjałem przy grze, a u gospodarza także w tacy („Goście chcą zagrać”, dotknięcie wybiera grę); gość ma w tacy swoje życzenie i „Cofnij”; `RoomView.wishes`; start, wybór gry i Szybka seria je czyszczą, wyjście gracza też). Sam w pokoju gracz widzi duży kod; od dwóch osób kod
  zwija się do paska u góry. Gracze to zawsze rząd awatarów (kolory rozwija dotknięcie własnego, przy wolnym miejscu „Zaproś”); każdy może zmienić swój kolor i postać
  (`pickColor`, `pickLook`, poza partią); link `/?kod=ABCD` z przyciskiem udostępniania. Lista w lobby to gry główne oraz kafle „Turniej” i „Mini-gry”.
- **Przerwanie partii**: w trakcie partii (poza solo) ikona wyjścia w nagłówku otwiera potwierdzenie. Gospodarz może przerwać grę dla wszystkich (`stopGame`): pokój wraca do lobby bez zwycięzcy, punktów i rekordów, a w turnieju przepada cały turniej; ustawienia zostają. Każdy może też wyjść z pokoju, co rozlicza zwykłe wyjście.
- **Wyrzucanie**: gospodarz w lobby może usunąć gościa (`kick: { id }`, dotknięcie awatara i potwierdzenie), także rozłączonego, co anuluje czekanie na jego powrót i zwalnia miejsce. Wyrzucony dostaje komunikat na ekranie głównym (`KICKED_CLOSE_CODE`) i może wrócić tym samym kodem; punkty wieczoru zostają jak przy zwykłym wyjściu. W trakcie partii wyrzucać nie można.
- Gra główna (`isMainGame`: `minPlayers > 1` albo `long`) po wybraniu otwiera u wszystkich ekran gry (`Setup.tsx`): opis, tryb (jeśli gra ma `modes`;
  zmiana trybu kasuje gotowość gości), gracze i start; gospodarz wraca do listy gier przez `pickGame` z `null`.
  Każda gra główna ma kartę „Jak grać” (`howToPlay.ts`, cel, przebieg, punktacja, „Uważaj”): przycisk „Jak grać” przy opisie na tym ekranie (rozwijany wiersz spychał tryby pod tacę)
  i ikonę „?” w nagłówku partii (także dla obserwatora), która otwiera okienko; karta nie otwiera się sama, a czas tury biegnie dalej. Kart nie mają mini-gry (mają `Intro`) ani Turniej.
- Mini-gry mają osobny ekran z listą (`MiniGames.tsx`); otwiera go kafel u gospodarza (lokalnie, bez stanu w pokoju), a goście widzą go,
  gdy gospodarz wybierze grę. Mini-gry mają zasady narzucone z góry, bez trybów.
  Kafel mini-gry pokazuje nieruchomą pierwszą klatkę jej podglądu (`Preview`, ta sama co na ekranie instrukcji), animuje się tylko wybrany; gra z nieczytelną klatką zostaje przy ikonie.
  Tożsamości gry nie niesie kolor (kolor znaczy gracza). W pokoju z 2+ osobami nad listą stoi „Dla was teraz”: do 3 gier z powodem, w kolejności
  „Ola · bez wyniku” (ktoś obecny nie ma w niej wyniku), „Ola prowadzi · 1 para” (mała różnica między dwiema obecnymi osobami), „Dziś nie grane” (spoza `evening.played`);
  bez gry sprzed chwili i bez powtórek, liczone u klienta. Trójka zmienia się dopiero po partii albo ze składem pokoju. Nad siatką stoją skróty do kategorii. Dotknięcie działa jak kafel. Gość widzi kartę wybranej gry: duży animowany podgląd, opis, rekord stołu i pojedynek w tej grze.
  U gospodarza wybrana gra trafia do tacy nad „Zagraj”, krótko, bo taca przykrywa listę: podgląd, na który leci miniatura z kafla, nazwa, zadanie w kilku słowach i rekord stołu (albo gry);
  dotknięty kafel, który taca by zasłoniła, przewija się tak, żeby stał nad nią (wylosowany przez „Losuj” idzie na środek ekranu). „Losuj” wysyła wybór od razu, a u gospodarza obrys przez około sekundę skacze po kaflach; dotknięcie kończy pokaz.
- **Rekord stołu**: najlepszy wynik wszech czasów spośród osób obecnych w pokoju (po `nickKey`), z wierszy `/api/records`, liczony u klienta (`tableRecord` w core.ts).
  Po partii stoi pod panelem rekordów, przy dwóch osobach w jednym wierszu z pojedynkiem; poza tym na ekranie instrukcji, w tacy gospodarza i na karcie wybranej gry, tylko gdy różni się od lidera; solo go nie ma.
- **Pojedynki**: bilans dwóch osób (`nickKey`) w ukończonych partiach 2+ osób, kto był wyżej, na tych samych regułach co bilans w profilu
  (remis miejsc bez punktu, bez solo i partii nieukończonych; wyniki sprzed historii też się liczą), opcjonalnie zawężony do jednej gry (`/api/duels?n=…&n=…&game=…`, do 6 nicków).
  Lobby pokazuje bilans „7:4” pod awatarem każdego obecnego, z którym gracz ma historię, z podpisem „Pojedynki · ty pierwszy”; po partii (przy 3+ osobach w „Szczegółach”) i na ekranie gry
  głównej bilans w tej grze; w pokoju to sam tekst (profil otwiera się z rankingów i podsumowania wieczoru).
- Turniej ma ekran ustawień (`TournamentSetup` w `Setup.tsx`): `pickTournament` (gospodarz) ustawia liczbę gier, `markGame` (każdy) zaznacza jedną grę; obie kasują gotowość gości.
  Dobór gier jest zwinięty („Zestaw gier”), po rozwinięciu widać listy „Na pewno” i „Wykluczone” z autorami. Gość, któremu zmiana gry, trybu albo zestawu skasowała gotowość, dostaje w tacy „Wybór się zmienił, potwierdź jeszcze raz”.
  W trakcie turnieju `gameId` to bieżąca gra, a `tournament` w `RoomView` niesie listę gier i punkty; „Dalej” między grami to wiadomość `rematch`.
- **Reakcje**: sześć emotek (`REACTIONS`, wiadomość `react: { index }`) od każdego w pokoju, także obserwatora, w trakcie partii i po niej; serwer rozsyła `react: { id, index }` wszystkim, także nadawcy.
  Osobny limit 3/s, poza limitem 10 wiadomości/s, więc emotki nie zjadają ruchów; bez pełnego `update()`. Emotka pokazuje się duża nad planszą, z nickiem nadawcy. Ta sama od co najmniej dwóch osób w 3 s to wspólny śmiech: wybucha na całym ekranie z krótką wibracją.
  Pasek otwiera przycisk w nagłówku (w Kampus Tour u góry planszy), w trakcie partii i po niej (po partii nie stoi nad tacą, żeby wynik mieścił się na ekranie); zostaje otwarty na serię, zamyka go dotknięcie obok albo 4 s bezczynności.
  Po ważnej chwili (`Moment`, wypadnięcie kapsla, upadek na moście w Wyścigu kurczaków, zniesione karty albo ujemna pula w Licytacji, odsłona rundy Podróbki, zamiana rąk w Poprawce, dołek trafiony od razu albo wcale w Minigolfie) przycisk sam podsuwa na 3 s trzy pasujące emotki. Grający w mini-grze ma go dopiero po oddaniu wyniku, a cudze reakcje widzi po końcu swojego pomiaru.
- Limit 80 pokoi naraz na całym serwerze (razem z solo i stołami imprezy, zmierzone na Raspberry Pi skryptem `tools/load`; następny dostaje „Serwer jest teraz pełny”, a dołączanie, powroty i odtwarzanie po restarcie działają dalej) i 6 pokoi na IP (bez stołów imprezy, sekcja 2.7; pokoje gry solo liczone osobno, do 20: wszyscy na jednym Wi-Fi mają jedno IP), rate limit 10 wiadomości/s na klienta. IP pochodzi z `cf-connecting-ip`, a `maxPayload` WebSocket to 32 KB (rysunek Koła do 1000 punktów).

**Platforma (skorupa)** jest wspólna dla wszystkich gier: pokoje z 4-znakowym kodem
(bez mylących znaków typu O/0, I/1), lobby z wyborem gry, nicki i kolory graczy,
reconnect, tablica wyników, rewanż, sprzątanie pokoi po godzinie bezczynności.

### Mini-gry i rekordy

- 1-6 graczy naraz, każdy gra u siebie to samo wyzwanie (wylosowane na serwerze), na końcu ranking.
  Partia toczy się na kliencie (opóźnienie Wi-Fi zepsułoby pomiar), serwer dostaje tylko wynik i odrzuca nierealne wartości.
- Każda mini-gra zaczyna od ekranu instrukcji (`Intro` w ui.tsx: animowany podgląd, trzy punkty z ikonami, „Start”). W pokoju z 2+ grającymi „Start” zgłasza gotowość (`begin`);
  gdy gotowi są wszyscy albo minie 15 s (`INTRO_SECONDS`), serwer uruchamia wspólne 3-2-1 (`COUNTDOWN_SECONDS = 3`).
  Rewanż ma 5 s instrukcji (`REMATCH_INTRO_SECONDS`), kolejna gra turnieju 15 s. W `RoomView.game` podczas odliczania `intro` i `countdown` są `true`,
  a `msLeft` to czas do wspólnego startu. Po odliczaniu oba pola są `false` i rusza pełny limit platformy.
  Jeden grający czeka na „Start” bez limitu instrukcji i rusza od razu bez odliczania.
  Tylko rewanż w pokoju `solo` pomija instrukcję: `RoomView.game.skipIntro` jest `true` do `begin`, potem `false`.
  Klient wysyła wtedy `begin` raz i rozpoczyna partię. Odświeżenie przed `begin` zachowuje ten zamiar, a po `begin` nie uruchamia gry samo i nie odnawia jej limitu: gracz ma wtedy „Start”, także w pokoju, i gra od nowa w czasie, który został.
- Każda mini-gra ma jeden typ ruchu `result` (Narysuj koło wysyła go po każdej próbie, Tabela Schultego, Sudoku, Policz kropki, Kąt, Który rok?, Wieża, Balon, Sekwencja, W pamięci, Trzy kubki, Śledzenie, Mapa, Odcień, Środek, Tort i Nożyczki mają jeszcze `progress`; poza Tabelą Schultego i Sudoku powstaje z niego wynik po limicie czasu); ranking liczy wspólne `rankResults` (core.ts), zwycięzca tylko przy 2+ graczach bez remisu;
  `places` podaje miejsca z remisami (oba z jednego komparatora przez `ranked`), z których turniej liczy punkty.
  Kolor liter, Inny element, Obrót i Literówka dzielą `quiz.ts` i `Quiz.tsx` (Liczenie i Dziesiątki mają własny ekran, a biorą z nich walidację i tabelę wyników), a Policz kropki i Kąt ekran `Szacowanie.tsx`. Pasek statystyk w trakcie partii to wspólne `Stats` (ui.tsx). Odświeżenie w trakcie = partia od nowa.

- **Podgląd rywali (`live`)**: mini-gra albo Wyścig kurczaków deklaruje rodzaj w `GameDefinition.live`; brak pola oznacza ciszę podczas pomiaru.
  Klient wysyła `live: { value }` (liczba całkowita 0–9999), a serwer osobnym kanałem przekazuje `live: { id, value }` wszystkim pozostałym w pokoju,
  także obserwatorom. Nadawca nie dostaje własnej wiadomości, nie ma pełnego `update()` ani wiadomości `room` po `live`.
  Własny limit wynosi 2/s na gracza, niezależnie od limitu 10/s dla ruchów; nadmiar przepada. Kanał działa tylko podczas partii z co najmniej dwoma grającymi,
  po instrukcji i odliczaniu, od gracza z miejscem i w grze z polem `live`. Obserwator nie nadaje.
  `RoomView.game.live` zawiera ostatnie wartości dla reconnectu; nowa partia, także rewanż i kolejna gra turnieju, czyści wartości.
  Istniejący `progress` zostaje: Sekwencja, Wieża, Policz kropki, Kąt, Który rok?, Schulte, Sudoku i Balon korzystają z niego,
  bez równoległego wysyłania tej samej rundy kanałem `live`. W W pamięci, Trzech kubkach, Śledzeniu, Mapie, Odcieniu, Środku, Torcie i Nożyczkach `progress` niesie odpowiedzi na wypadek limitu, a kropki rywali dalej karmi `live`. Wyniki i rekordy nadal pochodzą wyłącznie z normalnych ruchów gry.

  | Rodzaj | Gry | Wartość i liczba etapów (`total`) |
  |---|---|---|
  | `score` (8) | Liczenie, Kolor liter, Inny element, Obrót, Literówka, Dziesiątki, Owocowy słoik, Klocki | trafienia / punkty, bez `total` |
  | `survival` (5) | Sekwencja, W pamięci, Śledzenie, Trzy kubki, Wieża | ukończona runda / poziom, bez `total` |
  | `round` (13) | Policz kropki, Kąt, Który rok?, Balon, Środek, Mapa, Narysuj koło, Zakupy | etap, po 10 |
  | `round` | Tabela Schultego | znaleziona liczba, 25 |
  | `round` | Sudoku | uzupełnione pole, 10 |
  | `round` | Tort, Nożyczki, Odcień | etap, po 5 |
  | `position` | Wyścig kurczaków (gra główna) | numer gonitwy i położenie na torze w jednej liczbie; rysuje je sama gra |
  | brak (6) | Refleks, Stój!, Stoper, Przytrzymaj, Za zasłoną, Rytm | cisza podczas pomiaru |

- **Rekordy**: po każdej skończonej mini-grze (także solo i w turnieju) serwer zapisuje wynik każdego gracza jako jedną liczbę
  (`record` w `GameDefinition`: `score` i kierunek `lower`) oraz, jeśli gra rozstrzyga remisy drugim kryterium, także je (`tie`: średnia reakcji
  w grach na trafienia i punkty, trafione cele w Śledzeniu, szerokość klocka w Wieży, pęknięte balony w Balonie, pola zostałe na planszy w Klockach, czas zaznaczania w Zakupach, odchyłka w rundzie z pomyłką w W pamięci). Ranking gry to najlepszy wynik każdego nicku: główny wynik,
  potem drugie kryterium („12 traf. · 256 ms”; średnia zaokrąglona do ms jak w miejscach partii, brak drugiego kryterium za znanym), a przy całkiem równych wyżej wcześniejszy. Widać go w trzech miejscach: panel po partii (`RecordPanel` z modelu `resultModel` w `results.ts`: oznaczenie „Rekord gry!”, „Twój rekord” albo „Pierwszy wynik” raz, w pokoju przy moim wierszu wyniku,
  jedna linia celu wybrana w kolejności nowy rekord lub pierwszy wynik, awans, ile brakuje do osoby wyżej (lider: przewaga), ile zabrakło do własnego rekordu, wyrównany rekord,
  i krótki ranking: ja, osoba tuż wyżej i lider, a lider widzi siebie i osobę tuż za sobą (awans na prowadzenie mówi, kogo wyprzedził); pełna lista jest na ekranie „Rekordy”. Liczba z bohatera wyniku nie powtarza się w celu, a wynik partii ma jedną jednostkę, tę z `FORMAT`;
  nowy rekord, awans i pierwszy wynik obok innych to chwila nagrody: `record-pop` i `VIBRATE.record`, raz na partię), lista po wybraniu gry i linia „Rekord: …” na ekranie instrukcji, oraz ekran „Rekordy” (`Records.tsx`, z ekranu głównego i z listy mini-gier):
  zakładka „Najlepsze wyniki” ma do trzech rekordów „W zasięgu” jako większe karty, a dalej „Twoje rekordy” (gry, w których gracz prowadzi), „Dalej do pobicia” (mam wynik, prowadzi ktoś inny),
  „Bez twojego wyniku” (grali tylko inni) i „Nikt jeszcze nie grał”; każda gra stoi w jednym miejscu (`recordSections` w `records.ts`). Rozwinięta jest jedna naraz; „Zagraj solo” ze strony głównej od razu startuje grę, a gospodarz w pokoju ma „Wybierz dla pokoju”, które wybiera ją na liście mini-gier. Gość tylko ogląda. Miejsca liczy wspólne `standing` (core.ts), jednostki wyniku trzyma `FORMAT` w `screens/format.ts`.
  Lider każdej listy ma własny kafel z koroną. Serwer trzyma też **rekordową partię** każdej gry: stan lidera przycięty do jednego gracza (`soloState` w core.ts,
  gracz pod id `SOLO`, bez id sesji; kolumna `detail`, jedna partia na grę). Ekran „Rekordy” po dotknięciu „Pokaż rekordową partię” pobiera ją z `/api/records/:gameId/top`
  i pokazuje zwykłym ekranem końcowym tej gry (`MiniGame.tsx`), np. koło narysowane przez lidera albo jego tabelę rund. Rekordy sprzed tej zmiany partii nie mają.

**Synchronizacja:** stan gry to zwykły obiekt TS. Po każdym ruchu serwer wysyła wiadomość
z `playerView` osobno do każdego gracza, zamiast pełnej synchronizacji Schema z Colyseus.
Prościej i bezpiecznie dla gier z ukrytymi informacjami.

## 4. Stack

| Warstwa | Technologia |
|---|---|
| Język | TypeScript (wszędzie) |
| Monorepo | pnpm workspaces |
| Serwer / pokoje | Colyseus (Node.js) + Express (statyczny frontend, `/api/stats`, `/api/records`, `/api/records/:gameId/top`, `/api/daily`, `/api/duels`, `/api/rooms`, `/api/profile/:nick`, `/api/profile/:nick/history`, `/api/report`, `/api/impreza`, `/api/ryby` z `/action`, `/contest`, `/contest/action`, `/records`, `/news/seen`, `/tile`, `/code`, `/link`, `/unlink` i `/unlink-others`) |
| Walidacja wiadomości | zod (tylko w `packages/games`) |
| Frontend | Vite + React, Tailwind, animacje w CSS (`index.css`) |
| Ikony | Phosphor Icons |
| Plansza | SVG / CSS Grid |
| PWA | manifest + ikony, bez service workera (gra i tak wymaga serwera) |
| Trwałość stanu | SQLite (wbudowany `node:sqlite`) |
| Testy | Vitest |
| CI/CD | GitHub Actions → obraz Dockera |

## 5. Struktura repozytorium

- `packages/games/src/`: `core.ts` (kontrakt, RNG, utilsy), `lobby.ts`, `turniej.ts`, `index.ts` (`GAMES`), płasko `<gra>.ts` + `<gra>.test.ts`.
- `apps/server/src/`: `index.ts`, `LobbyRoom.ts` (pokój Colyseus, zapis i odtwarzanie pokoi), `stats.ts` (SQLite: wyniki, rekordy, tabela `rooms`).
- `apps/web/src/`: `net.ts` (połączenie, reconnect), `resume.ts` (powrót po odświeżeniu strony), `Dev.tsx` (tryb `/dev?n=4`: ramki `/?dev=N` z własnym tokenem i nickiem, tylko w dev), `screens/`, `games/<Gra>.tsx`, `index.css`.

Szczegółowa mapa kodu: `.telos/MAP.md`.

## 6. Hosting

Raspberry Pi w homelabie (stack w repo `homelab`), kontener Docker (`mem_limit: 256m`) serwuje frontend i WebSockety; `games.figielak.dev` wystawia
Cloudflare Tunnel bez otwierania portów. SQLite w katalogu na hoście z kopią co 6 h. Plan B: ten sam obraz na Cloud Run
(`max-instances=1`, timeout 60 min, SQLite → Firestore). Szczegóły: `README.md`.

## 7. Bezpieczeństwo i fair play

- Rzuty kośćmi i tasowanie kart tylko na serwerze.
- Walidacja każdego ruchu (czy to tura gracza, czy ruch jest dozwolony, czy stać go na zakup).
- Rate limiting wiadomości i limit liczby pokoi na IP.
- Brak danych osobowych: tylko nick, losowy token sesji oraz losowe klucze „Na ryby” i imprezy. Kod postępu działa jak hasło: nie trafia do adresów ani logów. Nick jest publiczny: trafia do rankingów i historii partii, bez IP, tokenów i id sesji.
- **Wulgarne nicki** odrzucają serwer i ekran główny (`rudeNick` w `nick.ts`, z niewinnymi wyjątkami w testach). Właściciel może ukryć nick poleceniem na serwerze (`nicki.ts`, użycie w `README.md`): znika z wygranych, rekordów, rankingu dnia, profili i rankingów „Na ryby”,
  a w historii innych osób stoi „Ukryty gracz”. Partie zostają w bazie i w raporcie właściciela, a nick można przywrócić. Tabele wieczoru, pojedynki w pokoju i imprezy ukrywania nie używają.
