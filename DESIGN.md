# DESIGN.md: styl G „Ciepłe drewno”

Styl wizualny Kwadransa: jak ma wyglądać i dlaczego. Tokeny, klasy i animacje są w `apps/web/src/index.css`;
jedynym katalogiem tokenów, ich ról i skali promieni jest sekcja 2. Stałe kolory, które są treścią gry, a nie wyglądem,
są w `apps/web/src/games/colors.ts`; `style-guard.test.ts` pilnuje, żeby nigdzie indziej nie było stałych kolorów, promieni spoza skali, szkła i starych nazw.

Reguły odbioru gry (pola dotykowe, czasy animacji, wibracje) są w [ZASADY.md](ZASADY.md), sekcje 4 i 5; przy sprzeczności obowiązują ZASADY.
Ten plik jest wzorem, a nie limitem: gdy inny układ jest czytelniejszy, można wyjść poza opisane wzorce, a potem zaktualizować opis.
Twarde reguły z `AGENTS.md` i `ZASADY.md` zostają (pola dotykowe, ciemny motyw, teksty po polsku, kolor gracza dla jego akcji).

## 1. Charakter

Ciemny, ciepły i miękki, jak blat stołu w kawiarni wieczorem. Telefon leży obok, wokół są ludzie, więc ekran nie świeci
i nie miga, ale nie jest też zimny ani techniczny. Kształty są duże i zaokrąglone, liczby wielkie, a akcje zawsze w tym samym miejscu.
Dozwolone są krótkie, jednorazowe reakcje na zdarzenia (wejście gracza, odsłona kart, nowy rekord). Pętli i stroboskopów nie ma.

Cztery rzeczy budują cały styl:

1. **Ciepłe ciemne tło z jedną poświatą.** Brąz `#1a1411`, u góry nieruchoma poświata radialna (15% koloru).
   Domyślnie ma kolor akcentu, w partii kolor gracza, na którego wszyscy czekają, więc o turze mówi całe tło.
   Gdy czekamy na mnie, dochodzi wewnętrzna ramka 3 px w moim kolorze dookoła ekranu.
2. **Taca na dole.** Każdy ekran kończy się stałą tacą (`surface`, górne rogi 28 px), w której leżą akcje.
   Kciuk zawsze wie, gdzie szukać; treść nad tacą przewija się, taca nie.
3. **Warstwy tonem, nie obrysem.** Głębię robią trzy stopnie brązu (`bg`, `surface`, `raised`), a nie ramki ani cienie.
   Obrys ma tylko to, co jest drugorzędne albo puste (przycisk z obrysem, wolne miejsce, znalezione pole).
4. **Dwa kroje o dwóch rolach.** Bricolage Grotesque mówi (nazwy, zdania, przyciski, tytuły), Martian Mono liczy (kody, wyniki, czasy, punkty).

Akcent to brzoskwinia `#ff9e80`, daleko od sześciu kolorów graczy, więc nigdy nie myli się z czyimś kolorem.

## 2. Tokeny

### Kolory

Kontrast podany względem tła, na którym kolor występuje najczęściej.

| Token | Wartość | Rola |
|---|---|---|
| `bg` | `#1a1411` | tło ekranu, tekst na kolorze gracza i na akcencie |
| `surface` | `#261d18` | taca, kafle, pola kodu, statystyki, chipy graczy, okna, panel rekordu |
| `raised` | `#33271f` | to, co się wybiera albo na czym się gra: wyzwanie dnia, karty „Dla was teraz”, pola Schultego, ikony w kwadracie, wypełnione pole kodu |
| `line` | `#43352b` | separatory wierszy, obrys znalezionego pola, obrys przycisku ikony |
| `line-2` | `#5a4738` | obrys przycisku drugorzędnego |
| `fg` | `#f5ece2` | tekst (14,1:1 na `surface`) |
| `fg-muted` | `#bfae9e` | opisy, podpisy, ikony pomocnicze (7,7:1 na `surface`, 6,7:1 na `raised`) |
| `fg-subtle` | `#8a7766` | obrys pustego pola tekstowego i kodu; poza tym tylko nieistotne detale: separatory „·”, znalezione liczby (3,9:1, poniżej progu tekstu) |
| `accent` | `#ff9e80` | główna akcja platformy, focus, znak aplikacji, linki, seria dni, odliczanie 3-2-1 (8,2:1 na `surface`) |
| `accent-ink` | `#2b120a` | tekst na akcencie (8,8:1) |
| `accent-soft` | akcent 12% | tło serii dni, ikony gry na ekranie gry, podświetlenie w podglądzie |
| `warning` | `#ff4d6d` | pasek i ramka ostrzeżenia (ostatnie sekundy), zawsze z ikoną albo tekstem |
| `warning-text` | `#ff8399` | tekst i ikona ostrzeżenia, pomyłka, „znoszą się” (7,0:1 na `surface`) |
| `warning-soft` | `warning` 14% | tło pigułki czasu w ostatnich sekundach i błędnie dotkniętego pola |
| `success` | `#7ee0c3` | gotowość, „Rekord gry!” (10,5:1) |
| `gold` | `#f2c14e` | korona lidera (tylko korona, nie tekst ani tła) |
| `grass` | `#2c4433` | murawa toru w Minigolfie i Wyścigu kurczaków, tylko tło planszy |
| `felt` | `#213a31` | sukno stołu w Poprawce, tylko tło planszy |
| `water` | `#24506e` | woda w Minigolfie i Wyścigu kurczaków, tylko pole planszy |
| `sand` | `#574a2c` | piasek w Minigolfie, tylko pole planszy |

Owocowy słoik rysuje się na Canvas 2D; kolory owoców i szkła są w `games/colors.ts` (`SLOIK_*`), a tekst i linie biorą tokeny z CSS.
„Na ryby”: 24 gatunki opisuje `rybyLook.ts` (obrys, płetwy, wzór), kolory `RYBY_LOOKS` w `games/colors.ts`; ten sam model rysuje canvas i SVG (`RybyRyba.tsx`). Ryby z jednego łowiska mają różnić się także bez barw, a cień w wodzie jest wspólny. Wzornik: `/dev/ryby/gatunki` w `pnpm dev`.
Album: trzy malowane łowiska z portu w przekroju, jedno pod drugim, od krawędzi do krawędzi; ryby pływają na różnych głębokościach, a nie w kratce. Złowiona jest w kolorze i ma tabliczkę z nazwą, najdłuższą długością i medalem, brakująca to cień i „?”, bez nazwy i rzadkości. Woda jaśnieje z każdym gatunkiem, komplet ma złote światło, a nowy gatunek zapala się przy pierwszym wejściu do albumu. Dotknięcie otwiera podgląd na cały ekran: przesunięcie zmienia rybę, pod nią stoją skala medali i jedyny wypełniony przycisk „Łów w …”.
Port: scena łowiska wypełnia cały ekran pod panelami (`Backdrop`) i niesie klimat (staw o zachodzie, jezioro o świcie, morze w nocy, kolory `RYBY_SCENES`), z moim sprzętem i rybami, które gracz już tu złowił. Napisy na scenie stoją na tabliczkach `bg`.
Klimat łowiska zostaje w wyborze, holu i odsłonie: u góry pasek nieba, niżej jaśniejsza woda (`play` w `RYBY_SCENES`), żeby ciemny cień i żyłka były czytelne. Teksty na wodzie stoją na tabliczce `bg` albo na przyciemnieniu.
Łowiska to przełącznik pod sceną; zamknięte można obejrzeć przyciemnione, a wypełniony przycisk mówi wtedy, ile brakuje do łodzi. Poza tym jedyny wypełniony przycisk to „Wypłyń”. 
Karta wędkarska (`RybyKarta.tsx`, kolory `RYBY_CARD`) to mój postęp: z przodu nick, najrzadsza ryba na zdjęciu, monety, gatunki i sprzęt, z tyłu kod. Leży na ekranie startowym nad żywym łowiskiem (jedyny wypełniony przycisk to „Kontynuuj”) i na ekranie „Przenieś postęp”, gdzie sama odwraca się na kod, a kopiowanie wbija pieczątkę. Kod kręci się na bębnach, dopóki nie przyjdzie z serwera. Wczytana karta wjeżdża z góry, a jej liczby dobiegają od zera.
W trakcie wyprawy stoi jeden niski rząd desek (`RybyPasek.tsx`) z materiału rolety sklepu, bez tytułu, a monety wpadają do niego dopiero po odsłonie ryby. Strata (`RybyStrata.tsx`) ma dla każdej przyczyny inną scenę i jedną radę; ta sama zerwana żyłka mówi o nieudanym wczytaniu. Wczytywanie to ekran startowy z pustą kartą.
Koniec wyprawy (`RybyKoniec.tsx`, `rybyPomost.ts`): na tle łowiska ryby wpadają na żerdź, najcenniejsza na końcu i na środku, monety sypią się do wiadra, a pasek pokazuje, ile zarobek przybliżył następny sprzęt. Pusta wyprawa ma na żerdzi stary but. Przyciski działają od początku, dotknięcie sceny pomija pokaz.
„Połów tygodnia” to tablica na przystani (`RybyTablica.tsx`) nad wodą łowiska z tego tygodnia: ogłoszenie i kartki z podejść na papierze `RYBY_CARD`, ranking na deskach `RYBY_SHOP`, moja deska jasna, korona lidera w kółku `bg`. Puste miejsca mają przerywany obrys, więc pusty tydzień też wygląda jak tablica. Przy wielu graczach tablica się wydłuża i przewija.
Koniec podejścia to waga portowa (`RybyWaga.tsx`, `rybyWaga.ts`): każda ryba popycha wskazówkę, miniony rywal zapala się na `success`, a czerwony klin to moje wcześniejsze najlepsze. Bliskie wyniki stoją na dwóch torach, a gdy i tam nie ma miejsca, zostaje sama kreska. Miejsce w rankingu pojawia się dopiero, gdy wskazówka stanie.
Sklep to buda wędkarska (`rybyBuda.ts`, kolory `RYBY_SHOP`): wchodzi się i wychodzi pod drewnianą roletą, a jeden przedmiot leży na ladzie w świetle lampy. Pod ladą stoi cała drabinka: moje poziomy z „✓”, następny w kolorze, dalsze jako sam kształt z ceną, bez nazwy. Każdy następny poziom pokazuje zmianę „przed → po” z liczb gry.
Kupuje się przytrzymaniem przycisku (monety spadają na ladę, puszczenie je oddaje); klawiatura i czytnik kupują jednym naciśnięciem. Potem cały ekran zajmuje odsłona: paczka, sprzęt w promieniach, a na końcu wskakuje na swoje miejsce w moim zestawie. Im droższy, tym dłużej i mocniej.
Sprzęt rysuje `rybySprzet.ts` (kolory `RYBY_KIT`), ten sam w holu, porcie i sklepie; każdy poziom ma inny kształt, nie tylko kolor.
Medale mają własne kolory (`RYBY_MEDALS`) i zawsze nazwę słowem albo dla czytnika; `gold` zostaje dla korony lidera.
Tak samo Wyścig kurczaków: drewno, żelazo, trampolina i ziarno w `WYSCIG`, kurczak w kolorze gracza.

Papier (tylko gry karciane, patrz 3.4, oraz Czółko i Tajniacy, bo hasła są kartami z talii, patrz 3.4a i 3.4b):

| Token | Wartość | Rola |
|---|---|---|
| `paper` | `#efe2c8` + delikatny szum | lico karty: nagroda, karty w ręce, odsłonięte karty |
| `paper-edge` | `#b49c74` | grubość karty (cień 3 px pod spodem) i wewnętrzna ramka karty nagrody |
| `paper-ink` | `#26180f` | tekst na karcie (13,4:1) |
| `censor` | `#0b0705` | czarna karta pytania i pasek cenzury w Bez filtra, tekst na nim w `paper` (3.4c) |
| `paper-matma`, `paper-fizyka`, `paper-chemia`, `paper-polski` | `#123a78`, `#5b1f73`, `#0f4a2c`, `#74300c` | tusz przedmiotu na karcie Poprawki (co najmniej 7:1), tylko pomoc obok ikony i litery |
| `paper-penalty` | `#b3203f` | wartość i ramka ujemnej nagrody (5,1:1), zawsze z ikoną i słowem „Kara” |

Kolory graczy to dane, nie dekoracja (`PLAYER_COLORS` w `lobby.ts`, bez zmian): `#3b9eff`, `#ffc53d`, `#46a758`, `#8e7cff`, `#0ac5b3`, `#f76fbe`.
Tylko duży stół Imprezy uzupełnia je o cztery kolory z `TABLE_COLORS` (liliowy, limonkowy, błękitny i piaskowy). Powyżej sześciu osób są dwa rzędy po pięć miejsc, a w nagłówku gry mniejsze kropki w jednym wspólnym polu dotykowym.
W Tajniakach kolory drużyn są treścią klucza (`games/colors.ts`): `TAJNIACY_TEAMS` to jasny tekst i znaki na ciemnym tle, `TAJNIACY_COVERS` to karty agentów z tekstem `fg`. Trójkąt oznacza czerwonych, koło niebieskich, romb neutralnego, czaszka zabójcę (wygląd: 3.4b).
Tekst na kolorze gracza to `bg` (od 5,6:1 na fiolecie do 11,5:1 na żółtym). Wszystko, co jest „moje” albo „czyjeś”
(awatar, kropka, pasek czasu, wybrana karta, zwycięzca, mistrz wieczoru, przycisk akcji w partii), ma kolor gracza.

### Typografia

| Rola | Krój i rozmiar |
|---|---|
| znak „kwadrans” | Bricolage 22 px, 800, małe litery, odstęp −0,03em |
| tytuł ekranu („Wyniki”, „Rekordy”) | Bricolage 28 px, 800, −0,03em, do lewej |
| nagłówek sekcji („Ze znajomymi”, „Gry”) | Bricolage 22 px, 800, −0,02em |
| tytuł w nagłówku ekranu | Bricolage 18 px, 700, wyśrodkowany |
| imię mistrza wieczoru | Bricolage 40 px, 800, kolor gracza |
| tekst, wiersz listy | Bricolage 15 px, 400; nazwa w kaflu 14-17 px, 700 |
| przycisk główny / drugorzędny | Bricolage 17 px 700 / 15 px 600 |
| podpis `.lbl` | Bricolage 13 px, 600, `fg-muted` |
| kod pokoju w lobby | Martian Mono 46 px, 700, odstęp 0,06em |
| liczba w statystykach, punkty gracza | Martian Mono 18 px, 700 |
| wynik zwycięzcy | Martian Mono 22 px |
| wartość karty nagrody | Martian Mono 38 px, 700 |
| liczby w zdaniu, meta kafla | Martian Mono 11-14 px |

Martian Mono jest szeroki: w linii z tekstem idzie o 1-2 px mniejszy niż otaczający Bricolage i zawsze z `tabular-nums` i odstępem −0,02em.
Hierarchię robią waga i rozmiar nagłówków; większość ekranu to 13-17 px, duże są tylko tytuł, kod pokoju, karta i zwycięzca.

### Kształt i odstępy

- Promienie: 28 px (taca, okna), 24 px (podgląd na instrukcji), 20 px (kafle, panel rekordu, wiersz zwycięzcy), 18 px (przyciski, pola kodu, duże awatary, małe kafle),
  16 px (przyciski ikon, emotki, toast), 14 px (chipy graczy, statystyki, pola Schultego, ikony w kwadracie), 10 px (karty papierowe, komórki podglądu), 6 px (najmniejsze elementy: miniatura w Statkach), 999 px (seria dni, kropki, plakietki).
- Awatary w lobby to zaokrąglone kwadraty 56 px w kolorze gracza zmieszanym w 30% z `bg`, a na nich jego postać (`Bust`). W głosowaniu zostaje kwadrat 22 px z inicjałem. Koło tylko dla własnego awatara w nagłówku startu i dla kropek.
- Góra ekranu to `--top`: 24 px, a w aplikacji z ekranu głównego 12 px pod paskiem stanu. Obraz od krawędzi cofa się o `--top`, plansze liczą wysokość od `--view-h`, nie od `100dvh`.
- Jedna kolumna, margines boczny 16 px, odstęp między blokami 14 px, między kaflami 8 px, wnętrze kafla 12-16 px.
- Przyciski mają 54 px, każde pole dotykowe co najmniej 48 px; akcje leżą w tacy, w zasięgu kciuka.
- Cieni nie ma, z dwoma wyjątkami: papierowe karty (grubość karty i miękki cień) oraz wybrana karta w ręce, która się unosi.
- Ikony Phosphor: `regular` domyślnie, `fill` dla korony, serii dni, trofeum i gotowości; 20-22 px w przyciskach i kaflach.

## 3. Wzorcowe sekcje

Te ekrany najlepiej oddają styl. Nowy ekran powinien wyglądać jak ich rodzeństwo.

### 3.1 Ekran główny i taca

Nagłówek: znak (kwadrat 24 px w `raised` z ćwiartką akcentu w prawym górnym rogu) i „kwadrans” małymi literami, po prawej własna postać w szarościach w kółku 40 px.
Na górze kafle „Wróć do …” (`raised`, ikona historii w akcencie, kod mono i gra 700, pod spodem osoby i czas), gdy są żywe pokoje; obok komunikatu nad nimi podpis „Dostępne pokoje”. Potem „Ze znajomymi”, w tej samej linii podpis „Masz kod od znajomych?”, i cztery pola kodu 56 px:
puste w `surface` z obrysem 1,5 px `fg-subtle` (granicę pola widać przed dotknięciem), wypełnione w `raised`, zaznaczone w `accent-soft`, aktywne z wewnętrznym obrysem 2 px w akcencie. Ostatni znak dołącza od razu. Błąd znika przy pierwszej zmianie, a obok niego stoi „Wyczyść”. Pod nimi „Sam”.
Stopki z wersją nie ma: „Wersja … · Co nowego” stoi pod historią na własnym profilu.
„Sam”: wyzwanie dnia to największy kafel ekranu (`raised`): nieruchoma klatka podglądu gry (96 px, jak na kaflach mini-gier), obok podpis z pigułką serii (`accent` na `accent-soft`), nazwa 20 px z trójkątem „Zagraj” w akcencie i jedna linia stanu.
Cele pod kaflem: wiersz z ikoną gry, nazwą 600 i „ty 18 traf.” w pierwszej linii, zdaniem „Prowadzi Kuba · 22 traf.” albo „Goni cię Igor · 95,9%” w drugiej (ucina się najwyżej nick), chevron. Bez strzałki między wynikami: przy obronie wyglądała jak pogorszenie.
Pod nimi małe kafle `surface` w dwóch kolumnach i dwóch rzędach: „Na ryby” (karp na `bg`, pod nazwą jedna linia do około 14 znaków, a przy nowości kropka `accent` obok nazwy), obok „Wszystkie mini-gry 30” z wąskim „Losowa” (ikona nad napisem), niżej Owocowy słoik i Klocki. U stałego gracza całość mieści się nad tacą na 360×640.
Taca: „Rekordy” i „Impreza” jako wąskie przyciski z obrysem (ikona nad napisem) i wypełnione „Utwórz pokój” na resztę szerokości. Przy pełnym kodzie „Impreza” znika, „Utwórz pokój” traci wypełnienie, a wypełnione jest „Dołącz”.
„Impreza” otwiera okno „Zrób imprezę” od dołu z jednym polem (nazwa do pominięcia); fokus dostaje przycisk, nie pole, żeby klawiatura nie wyskakiwała sama. Wiersz „Wróć do imprezy” wygląda jak „Wróć do …” i stoi nad pokojami, a po końcu nazywa się „Wyniki imprezy”.

Do skopiowania: jedna wypełniona akcja i zawsze w tacy; kafel tylko dla tego, co ma się wyróżniać.

### 3.2 Lobby

Kod pokoju jest plakatem: mono 46 px na środku nagłówka, nad nim mały podpis, po bokach „Wróć” i „Udostępnij”.
Gracze to rząd zaokrąglonych kwadratów 56 px (pięć kolumn, ostatnia to przerywane „Zaproś”). Gospodarz ma koronę `gold` w kółku `bg` w rogu awatara.
Własny awatar ma pierścień w swoim kolorze; dotknięcie rozwija pod rzędem próbki wolnych kolorów (48 px, wybrana z pierścieniem `fg`) i „Zmień postać”.
Nowy gracz wskakuje (`stone-pop`). Bilans pojedynku stoi pod awatarem rywala (mono 11 px), pod rzędem podpis „Pojedynki · ty pierwszy”.
Mini-gry i Turniej to dwa niskie kafle 56 px w jednym rzędzie.
Gry to siatka kafli `surface` po trzy w rzędzie: scenka (`GameScene`), nazwa i zakres osób mono na dole, bez koloru na grę. Scenka dotkniętego kafla leci na swoje miejsce na ekranie gry.
Taca gospodarza: sam ma wypełnione „Zaproś znajomych” i serię z obrysem, od dwóch osób wypełnione „Rozpocznij serię · 5 gier” z dopiskiem „Wszyscy od razu”.
Nad nim, gdy są życzenia, jeden przewijany rząd „Goście chcą zagrać” (chipy `raised` 48 px z inicjałami i liczbą): w tacy, bo widać go z każdego miejsca listy i nie przesuwa kafli pod palcem.
Głosowanie „Inna gra” (`Vote.tsx`): tytuł „Głosuj na grę”, pigułka i pasek czasu, trzy karty `raised` na całą szerokość ze scenką 112 px, inicjałami głosujących i liczbą; mój głos ma obrys, ptaszka i zdanie „Twój głos · …”.
Lista mini-gier: „Dla was teraz” to jeden rząd trzech kafli z powodem (11 px, do dwóch linii), najwyżej jedna trzecia ekranu; trójka zmienia się dopiero po partii albo ze składem. Pod nim przyklejone skróty kategorii (48 px, bieżąca na `raised`).
Kafle `raised` po trzy w rzędzie z nieruchomą klatką podglądu (rysunek z `art.tsx`: to, co widać w grze, w kolorze gracza, na liście solo niebieskim), w dolnej linii miejsce gracza (pierwsze z koroną `gold`) albo „Bez wyniku”; wybrany ma wewnętrzny obrys 2 px i ptaszka w moim kolorze i jako jedyny się animuje.
Wybrana gra u gospodarza siedzi w tacy nad „Zagraj”: podgląd 96 px, na który leci miniatura z kafla, nazwa 18 px, zadanie w kilku słowach (`TASKS`, bez ucięcia), rekord stołu albo gry i „Losuj” obok „Zagraj”.
„Losuj” to krótka ruletka: obrys `fg` 3 px skacze po widocznych kaflach, reszta ma krycie 50%, taca mówi „Losuję…”.
Gość widzi kartę wybranej gry: nazwa, podgląd 192 px z podpisem „Podgląd”, opis i pod nią rekordy, z pierwszym wynikiem nad tacą.
Taca rośnie po wyborze, więc dotknięty kafel, który by przykryła, przewija się nad nią.
Ekran gry głównej (`Setup.tsx`): karta ze scenką gry (`GameScene`, 80×50, nieruchomy kadr w kolorach graczy), nazwą, opisem w jednym zdaniu 14 px i przyciskiem „Jak grać” (ikona nad podpisem), pod nią gracze
tym samym rzędem awatarów co w lobby, niżej tryby jednym rzędem nazw (przy czterech dwa na dwa, bez trybu zapisanego zaznaczony domyślny); opis tylko wybranego stoi w wierszu „Tryb”, nad przyciskami.
Bilans pojedynku w tej grze stoi pod awatarem rywala (mono 11 px, „5:1”), wszystkie na jednym poziomie, z podpisem „Pojedynki · ty pierwszy” w wierszu „Gracze”.
Znak gotowości i „Zagraj” po ostatnim potwierdzeniu wskakują (`stone-pop`), zastane stoją od razu. Tryby mieszczą się nad tacą także w Statkach (`baza.mjs`, świat „ustawienia”).
Turniej: gracze, liczba gier, zwinięty „Zestaw gier” z podsumowaniem; w środku listy „Na pewno” i „Wykluczone” (nick autora, X zdejmuje) i kafle jak na liście mini-gier. Same losowe gry to zdanie „Wylosujemy 5 gier”, bez pasków.
Igrzyska: konkurencje na jednej powierzchni z kreskami, bo niczego się tu nie wybiera.
Całość z „Start” mieści się nad tacą przy 6 osobach.

Do skopiowania: gdy ekran ma jedną informację do przekazania (kod), powiększ ją; reszta zostaje w ciszy brązu.

### 3.3 Nagłówek partii, statystyki i pasek czasu

Nagłówek: „Przerwij” (X), nazwa gry, po prawej pigułka czasu mono w `surface`. W ostatnich 10 s pigułka dostaje ikonę ostrzeżenia, tło `warning-soft`,
obrys `warning` i tekst `warning-text`.
W partii gry głównej nagłówek mówi jedno: „Twój ruch” w moim kolorze, „Ruch: Ola”, a gdy wszyscy działają naraz, u mnie „Twój wybór” albo nazwę fazy
(„Ustaw statki”, „Głosowanie”, „Odsłona”), a po moim wyborze krótko „Jeszcze 5 osób”; kto, mówią kropki. Ikony („?”, wyjście, reakcje) zawsze stoją w pierwszej linii, status zawija się obok nich.
Pod planszą nie ma zdania o tym, kto ma ruch („Ola się zastanawia…”); w tym miejscu najwyżej ostatni ruch rywala.
Gra z wynikiem liczonym w trakcie (Kropki i kreski, Licytacja, Poprawka) pokazuje go na odznace kropki gracza zamiast osobnego rzędu wyników.
Statystyki to trzy osobne kafle `surface` 14 px (podpis 11 px `fg-muted`, liczba mono 18 px), błędy z ikoną X w `warning-text`.
Postęp rywali to jedna wyciszona linia nad polem gry (kropki w kolorach, liczby mono), postęp gracza to pasek 8 px w jego kolorze pod polem gry.
Pola Schultego są płaskie (`raised`, 56 px); znalezione stają się puste z obrysem `line` i liczbą `fg-subtle`, pomyłka to krótkie drżenie i `warning-soft`.

Do skopiowania: kolor gracza niesie postęp i czas, interfejs wokół zostaje brązowy; liczby zawsze z podpisem i `tabular-nums`.

### 3.4 Gra karciana: papierowe karty

Jedyne miejsce z fizyczną materią. Karty mają lico `paper` z szumem, grubość 3 px w `paper-edge` i miękki cień, tekst `paper-ink`.
Karta nagrody (96×124 px) jest lekko przekręcona (−2°), ma ramkę z papieru i wewnętrzną linię `paper-edge`; kara ma tę samą kartę z czerwoną linią, ikoną i słowem „Kara”.
Ręka to siatka 5×3 kart 52 px. Wybrana karta unosi się o 6 px z pierścieniem w kolorze gracza; zagrana zostawia wgłębienie w stole; po „Gotowe” reszta ręki ciemnieje.
Punkty i gotowość graczy stoją przy kropkach nagłówka (odznaka z wynikiem, ujemny z typograficznym minusem, ptaszek `success` u gotowych), bez osobnego rzędu chipów nad ręką.
Odsłona: cztery karty z paskiem 8 px w kolorze właściciela odwracają się kolejno co 90 ms; zniesione pary są przyciemnione i przekrzywione z podpisem „znoszą się”,
wygrana karta ma pierścień i poświatę w kolorze zwycięzcy.
„Gotowe” i „Dalej” między rundami są wypełnione kolorem gracza (akcja w partii). Po zatwierdzeniu karty taca mówi tylko „Zatwierdzone: 11” (na kogo czekamy, mówi nagłówek),
a po własnym „Dalej” notka `WaitingNote`: „Czekamy na: Zuza” albo przy kilku osobach „Czekamy na 5 osób”, w jednej linii i bez wypełnienia.

Poprawka: na karcie u góry stoi przedmiot, zawsze ikona i litera (M, F, C, P), pod nim ocena albo ikona efektu; karta bez przedmiotu ma gwiazdkę. Tusz przedmiotu jest ciemny i tylko pomaga,
bo kolor na platformie znaczy gracza, więc karta musi być tak samo czytelna w skali szarości. Ręka to 6 kolumn po 52 px, do trzech rzędów; niepasujące karty są przyciemnione.
Stół to owalne sukno (`felt`) z rantem `line`: rywale siedzą dookoła od mojej lewej zgodnie z zegarem, każdy z wachlarzem zakrytych kart w swoim kolorze, nickiem i liczbą.
Na środku talia i rozrzucony stos, wokół strzałki kierunku w kolorze osoby z turą. Stół bierze całe wolne miejsce nad tacą, od 136 px (ręka w trzech rzędach) wzwyż.
Siła efektu rośnie z kartą: ocena tylko uderza w stos, karta z efektem daje pieczątkę, loty i drgnięcie trafionego miejsca, a ostatnia karta wypełnia ekran. Pasujące karty w ręce wystają o 4 px.
Moje zagrania z rzędu bez dobierania liczy pigułka „Seria” (od 3).
Nad ręką jedna linia mówi, co zrobi uniesiona karta, a wybór przedmiotu i osoby zastępuje rząd przycisków w tym samym miejscu, z krokiem wstecz.

Do skopiowania: papier tylko tam, gdzie gra naprawdę dotyczy kart (Licytacja, Memory, Poprawka, Czółko, Tajniacy, Bez filtra); plansze i gry na czas zostają płaskie.

### 3.4a Czółko: karta na czole

Bohaterem każdego ekranu jest osoba, która zgaduje: jej własna postać (`Bust`) bez czapki i okularów, z ciemną opaską i oczami patrzącymi w górę na papierową kartę (`Stage` w `CzolkoPostac.tsx`). Mina zależy od fazy: zamyślona przed turą, z otwartymi ustami w trakcie, uśmiechnięta u zwycięzcy.
Scena bierze wysokość z wolnego miejsca nad tacą, karta kończy się zawsze tuż nad oczami, a popiersie wychodzi zza kafla albo tacy. Przed turą karta jest przekrzywiona (−2°) i ma „?”, na jednym telefonie imię następnej osoby; w trakcie zajmuje całą szerokość i niesie hasło.
Talia ma znak w dwóch rogach karty i na rewersie: dymek (Ogólne), dłoń (Pokaż to), płomień (Dla dorosłych). Po bokach postaci rosną dwa stosy z liczbą: ciemny „pominięte” i papierowy „zgadnięte”.
Telefon przy czole: tło w kolorze zgadującego, opaska `bg` od brzegu do brzegu, na niej karta bez szumu, żeby była jak najjaśniejsza. „Dobrze!” to pieczątka w `paper-chemia`, pominięcie to rewers. Przyciski gry na jednym telefonie są jasny (`fg`) i ciemny (`bg`), bo tło jest w akcencie.
Po turze hasła leżą jak karty: zgadnięte z papieru, reszta na `raised`, każde z ikoną. Najlepszą podpowiedź wybiera się dymkiem w kolorze osoby, zaznaczony ma obrys `fg` i ptaszka; na jednym telefonie, gdzie osoby nie mają kolorów, niewybrane są na `raised`.

### 3.4b Tajniacy: karty na stole

Hasło to papierowa karta bez szumu (małych haseł jest 25, więc mają być jak najjaśniejsze), przekręcona o ułamek stopnia, zawsze tak samo. Odkryte przykrywa karta agenta (`CoverCard` w `TajniacyArt.tsx`), która spada na nie raz (`spy-cover`); słowo zostaje na dole.
Drużyny różni sylwetka, nie tylko kolor: czerwony agent w kapeluszu z rondem, niebieska agentka z włosami do ramion, przechodzień bez nakrycia głowy, zabójca jako czaszka na czarnej karcie.
Szef widzi klucz jako zabarwiony papier ze znakiem u góry, a zabójcę od razu jako czarną kartę. Zabarwiony papier znaczy „jeszcze zakryte”, pełny kolor z postacią „już odkryte”.
Nad planszą dwie karty drużyn: ta z turą jest w pełnym kolorze, druga na `surface`; kreski pokazują, ile haseł zostało. Próby to kropki przy wskazówce. Wybrane hasło unosi się jak karta w ręce (`paper-lift`).
Składy to dwie teczki: nagłówek z postacią, puste miejsce szefa z przerywanym obrysem, pod nim agenci. Potwierdzenie leży w tacy.
Siła ruchu rośnie z wagą zdarzenia: wybór karty tylko ją unosi, trafienie odsuwa sąsiednie karty, agent rywala trzęsie planszą, a koniec partii ma własną odsłonę (hasło, karta agenta, zalanie kolorem, tytuł; około 1,1 s, taca działa od początku).
Wynik zaczyna karta w kolorze zwycięskiej drużyny z postacią, powodem i hasłem, które rozstrzygnęło; pod nią dwa składy, szef z koroną pierwszy.

### 3.4c Bez filtra: cenzura

Znak gry to czarny pasek cenzury (`censor`, `#0b0705`), a odsłona to jego zdjęcie. Pytanie jest białym tekstem na czarnej karcie, odpowiedzi czarnym na papierze.
W zdaniu z luką na czarnej karcie stoi pusta kreska, a na papierowej całe zdanie z podkreśloną odpowiedzią.
Żart jest największy na ekranie: 24-36 px zależnie od długości, na karcie przekręconej o 1°. Gdy pod pytaniem leży ręka albo lista do wyboru, pytanie ma 20 px.
Do werdyktu teksty widzi tylko sędzia. Reszta ma w wielkim napisie, co robi sędzia („Ola czyta 2 z 5”), i ocenzurowaną kartę, żeby patrzeć na ludzi, a nie w telefon. Paski są zawsze takie same, więc nie zdradzają długości tekstu, a własnej karty nie widać, żeby nie zdradzić się przed sąsiadem.
Zakryte karty na stole to małe papierowe karty z trzema paskami: przerywany obrys czeka na zgłoszenie, czytana wystaje, przeczytane ciemnieją.
Werdykt idzie w dwóch krokach: najpierw odpowiedź, po 1,3 s nick autora. Do tej chwili kropki trzymają punkty sprzed werdyktu. Telefon autora zalewa jego kolor.

### 3.4d Mafia: miasteczko

Telefon leży na stole, więc ekran ma dwie odległości. Z daleka widać porę dnia (całe tło: granatowa noc, amber dnia, ciemna czerwień głosowania, `MAFIA_SKY`), imię osoby, która odpadła (do 56 px), i w rozmowie zegar 72 px.
Z bliska, tylko dla mnie: wskazana osoba ma kreskę i kropkę przy nicku, bez koloru i obwódki, a przycisk mówi samo „Potwierdź”. Rola to drobny, przygaszony tekst na ciemnej karcie tuż nad kciukiem, którą da się osłonić drugą dłonią.
Każda osoba to kamienica w swoim kolorze (`MafiaTown.tsx`, trzy kształty dachu), do 8 osób po cztery w rzędzie, wyżej po pięć. Światło w oknach znaczy „gra”; po odpadnięciu okna są ciemne, drzwi zabite deskami, a nick przekreślony. Nocą fasady ciemnieją w stronę nieba.
Kto odpadł, ma całe miasteczko w szarości. Świt i werdykt mają odsłonę na cały ekran: ciemne okna, pauza, imię. W wyniku role wchodzą grupami, mafia ostatnia i największa.
Dom reaguje tylko na to, co widzi cały stół (światło, głos, gotowość, karta); mój wybór go nie rusza. Potwierdzenie to ptaszek `success` w tacy.
Dzwonek przy tytule włącza dźwięk (domyślnie wyłączony); na stole wystarczy jeden telefon.

### 3.4e Pod przykrywką: wszyscy w okularach

Każda osoba to jej własna postać w ciemnych okularach gry (`Spy` w `PodPrzykrywkaPostac.tsx`). Własna czapka i okulary są zawsze schowane, bo kapelusz i ciemne okulary znaczą agenta. Okulary mają wszyscy, więc rysunek nie zdradza strony. Schodzą dopiero po odpadnięciu: większość ma zwykłe oczy, agent zostaje w okularach i dostaje kapelusz, Pusty ma „?” zamiast twarzy.
Telefony leżą na stole, więc w skojarzeniach kolejność widać z daleka. Telefon mówiącego świeci cały jego kolorem i ma „Mówisz” 72 px. Pozostałe mają tło zabarwione tym kolorem (20%) i dymek z imieniem do 56 px, obok kafel „Potem”, a pod kreską resztę kolejki od najbliższej osoby, z numerem; kto już mówił, stoi na końcu, przygaszony i z ptaszkiem.
U następnej osoby kafel „Potem ty” świeci jej kolorem. Taca mówi każdemu, za ile osób mówi.
Rozmowa ma zegar 72 px (`Clock` z Mafii, bez dźwięku). W rozmowie i głosowaniu wszyscy stoją jak na okazaniu, na ścianie z miarką (`pp-wall`). Wskazana przeze mnie osoba ma tylko neutralny pasek pod imieniem, żeby sąsiad nie poznał głosu; przycisk mówi samo „Potwierdź”.
Werdykt: duża postać i światło w kolorze osoby, która odpadła; po 0,8 s zsuwają się okulary i pada strona.
Słowo widać tylko pod palcem na odcisku, na ciemnej karcie. Agent i większość mają na niej ten sam opis (w trybie „Agent wie” stoi tam strona, w tym samym układzie i kolorach), a zakryty ekran jest identyczny u wszystkich.
Wynik zaczynają dwa słowa obok siebie, potem role grupami: agenci na górze i najwięksi, ale odsłaniani na końcu.

### 3.4f Anonimowe wyznania: okienko z kratką

Pytanie stoi w okienku z łukiem i kratką jak w konfesjonale (`wyz-window`), w kolorze gracza. Kratka gaśnie pod tekstem. Pytanie ma 24 px, a powyżej 50 znaków 20 px, żeby ekran mieścił się na 360×640 także w 6 osób.
Tło całej rundy ma 14% koloru gracza i nie zmienia się po odpowiedzi, więc niczego nie zdradza.
„Tak” i „Nie” to wypukłe klawisze (`wyz-key`): wybrany zostaje wciśnięty i ma tylko krótką neutralną kreskę, bez koloru i ptaszka, żeby sąsiad nie podejrzał odpowiedzi. Postać z ręką w górze znaczy „Tak”, tak samo jak w odsłonie.
Typ wybiera się na postaciach: dotknięcie trzeciej podnosi trzy ręce. Zero to osobny klawisz „Nikt”. Nieczynny przycisk w tacy mówi, czego brakuje.
Postacie bez twarzy i zawsze liczone od lewej, bo rysunek niesie tylko liczbę.

### 3.4g Ranking Znajomych: gala

Ekran partii to scena w kolorze gracza (`.rz-stage`). Runda i pytanie stoją na zasłonie z falbaną, pod nią podium między zebranymi połami kurtyny, a pod sceną reszta stołu.
Fałdy są ledwo widoczne, bo patrzy się na nie całą rundę: łagodne przejścia i mała różnica jasności, bez ostrych pasów.
Snop reflektora zawsze mówi, gdzie patrzeć: przy wyborze świeci na miejsce do obsadzenia, w odsłonie na wchodzącą osobę w jej kolorze, a przy remisie pierwszych miejsc na każdą z nich.
Osoba z pierwszego miejsca ma otwarte usta i koronę `gold`. Kto stoi już na podium, w rzędzie do wyboru zostaje przygaszonym cieniem z numerem miejsca.
Do końca odsłony nic nie zdradza wyniku: osoby spod podium, trafienia, punkty, konfetti i kolor tła pojawiają się dopiero po wskoczeniu zwycięzcy. Konfetti co rundę to świadomy wyjątek od §3.5, bo odsłona jest tu całą zabawą.

### 3.4h 5 sekund: wieżyczka z kulkami

Zegarem jest wieżyczka ze spiralą i stalowymi kulkami (`PiecSekundWiezyczka.tsx`, plastik i stal w `WIEZYCZKA` w `games/colors.ts`, nakładki w kolorze mówiącego), a obok stoi cyfra 112 px.
Trzyma ją postać mówiącego (`Holder`). Przed startem kulki leżą na dole. Po „Start” przez 2 s widać zadanie i „Czytaj” w miejscu cyfry, potem wieżyczka się obraca, a ostatnia kulka ląduje równo z końcem czasu.
W ostatnich 2 s postać mówiącego panikuje (`panic` w `Bust`): wytrzeszcza oczy, krzyczy, poci się i trzęsie.
Podczas odpowiedzi i oceny reszta stołu zagląda od dołu ekranu. Na świecącym telefonie mówiącego wszystkie postacie są ciemniejszym odcieniem jego koloru.
Każda postać to wspólny `Bust`, więc wygląd zmienia się w jednym miejscu dla wszystkich gier imprezowych.

### 3.5 Wynik po partii

Zwycięzca to wielki wiersz 64 px wypełniony jego kolorem (nick 20 px 800, wynik mono 22 px, tekst `bg`), pozostali to zwykłe wiersze 44 px
(miejsce mono `fg-muted`, kropka, nick, wynik); mój wiersz ma wewnętrzny obrys w moim kolorze. Nick jest w jednej linii (ucięty, pełny w `title`), „(ty)” nie znika,
a w wierszu zwycięzcy, który to ja, „(ty)” nie ma, bo tytuł mówi „Wygrywasz!”.
Kolejność od góry: bohater, panel rekordu, dodatki pokoju, taca. Po partii z bohaterem pigułek graczy w nagłówku nie ma: wynik gry (pary, pionki w domu, kwadraty, punkty) stoi tylko w wierszu bohatera.
Druga linia mojego wiersza, 12 px: oznaczenie rekordu z ikoną iskry po lewej (`success`, na wierszu zwycięzcy `bg`) i „Do miejsca wyżej · 50 ms” po prawej; u innych pod wynikiem sama strzałka z liczbą.
Odsłona: miejsca stoją od razu jako puste pola `surface` z numerem, w miejscu tytułu „Wyniki · 2 z 6” w `fg-muted`; wiersz wchodzi co 0,6 s, ale całość trwa najwyżej około 2 s, więc przy 6 osobach zwycięzcę widać szybko.
Finał Turnieju i Igrzysk ma ten sam wygląd: w wierszach punkty serii, pod nimi liczba wygranych gier.
Wieczór: jedna karta, w niej nad tabelą linia o mnie 14 px, 600 od drugiej partii („Prowadzisz w wieczorze o 2 pkt”, „Do lidera wieczoru: 3 pkt”, „Remis na prowadzeniu wieczoru”).
Zwycięzca, który widział koniec partii, dostaje po odsłonie chwilę nagrody: wynik w jego wierszu podbija się (`record-pop`) z wibracją `[30, 50, 30]`, raz; odświeżenie jej nie powtarza. Solo nie ma bohatera z wierszy: jest ekran końcowy gry pod jej nazwą (zamiast „Koniec”), a każda liczba pada raz, w jednostce rekordu.
Panel rekordu (`surface`, 16 px): podpis „Rekordy wszech czasów”, w solo po prawej plakietka „Rekord gry!”, „Twój rekord” albo „Pierwszy wynik” obrysowana `success` (w pokoju stoi przy moim wierszu, więc panel jej nie powtarza). Pod nim jedna linia celu 18 px, 600:
„Awans z 4. miejsca” (na prowadzenie: „Awans na 1. miejsce, przed: Ola”), „Przed twoim rekordem: Ola, 1,4 s różnicy” ze strzałką, „Twój rekord prowadzi, … przewagi” z koroną `gold`, „Do twojego rekordu zabrakło …”; własny postęp w moim kolorze.
Liczba nie odrywa się od jednostki (twarda spacja, `keepUnits`). Pod linią krótki ranking: ja, osoba tuż wyżej i lider (najwyżej trzy wiersze; lider widzi siebie i osobę tuż za sobą), mój wiersz mówi „ten wynik”, gdy to ta partia. Pełna lista jest na ekranie „Rekordy”.
Nagroda za nowy rekord, awans i pierwszy wynik obok innych: linia celu i mój wynik podbijają się raz (`record-pop`, 0,6 s, poświata w moim kolorze) z wibracją `[30, 50, 30]`; bez dźwięku i konfetti.
Odsłona w 3+ osoby: przed zwycięzcą 0,3 s ciszy, potem jego wiersz wpada z większym rozmachem (`winner-in`). Konfetti jest tylko na końcu Turnieju, Igrzysk i wieczoru, żeby finał był większy niż jedna partia.
Dodatki pokoju: rekord stołu i przy dwóch osobach „Pojedynki w tej grze”, pod nimi karta wieczoru; przy większej liczbie osób pojedynki są w „Szczegółach”. Emotki otwiera przycisk w nagłówku, nie stoją nad tacą. Oglądający gość nie ma akcji, więc taca ma notkę „Oglądasz. Gracze decydują, co dalej”.
Taca: „Inna gra” z obrysem i wypełniony „Rewanż” obok siebie, pod nimi małe „Do lobby” bez obrysu (48 px). Prośba rywala stoi w „Rewanżu” („Ola chce”), więc taca nie rośnie. Małe „Zakończ turniej” pyta o potwierdzenie. Solo: „Wyjdź” i „Jeszcze raz”.

Do skopiowania: wynik ma jednego bohatera w kolorze zwycięzcy; reszta ekranu nie konkuruje z nim kolorem.

### 3.6 Podsumowanie wieczoru

Ekran do udostępnienia. Medal: kwadrat 56 px w kolorze mistrza z trofeum, podpis „Mistrz wieczoru”, imię 40 px w kolorze mistrza, linia mono „9 partii · 2 h 14 min”.
Tabela to podium: słupki w kolorach graczy rosnące od dołu, punkty mono nad słupkiem, nick pod nim, a pod całością podpis „Dotknij słupka, żeby zobaczyć profil”. Od siedmiu osób (ktoś wyszedł, ktoś doszedł) to lista wierszy 48 px z poziomym słupkiem.
Odsłona: słupki rosną od ostatniego miejsca co 120 ms, słupek mistrza sprężynuje, medal wbija się z błyskiem i jednym konfetti w jego kolorze, a imię wskakuje (medal i imię stoją do 1,6 s, potem opada konfetti). To samo CSS, więc niczego nie blokuje; po powrocie z profilu się nie powtarza.
Tytuły wieczoru są po osobie, jeden kafel `surface` na zdobywcę: ikona w kwadracie 44 px w jego kolorze, podpis z tytułem i nickiem, najciekawszy wyczyn 700 („Strata 3 pkt odrobiona”), a pozostałe tytuły jedną linią 12 px. Kolejność: powrót, seria, zwycięstwa.
Długi nick mistrza łamie się w środku słowa; przy ponad trzech współliderach imiona mają 28 px.
Taca: „Na start” z obrysem i wypełnione „Udostępnij”.

### 3.7 Rekordy

Pod tytułem dwie zakładki w pasku `surface` (wybrana na `raised`, 48 px): „Najlepsze wyniki” i „Wygrane partie”.
Najlepsze wyniki: jedna linia liczb („Zagrane gry 25 z 32”, „Prowadzisz w 7”), potem „W zasięgu”: do trzech większych kart `surface` z podglądem 80 px, nazwą 18 px, liderem z koroną, „Twoja strata …”,
przyciskiem gry z obrysem i „Ranking” obok. Nowy gracz ma tam „Dobre na początek”. Reszta to gęste listy, jeden kafel `surface` na sekcję z separatorami `line`: „Twoje rekordy”, „Dalej do pobicia”, „Bez twojego wyniku”, a na końcu małe kafle „Nikt jeszcze nie grał”.
Wiersz: ikona bez tła, w pierwszej linii pełna nazwa gry i moje miejsce, w drugiej lider z wynikiem mono i moja liczba zawsze z podpisem („strata 123 ms”, „przewaga 14 ms”). Otwarty jest jeden naraz.
Rozwinięty: najpierw przycisk gry, potem do dziesięciu wierszy (mój w moim kolorze) i „Pokaż rekordową partię” jako link. Przycisk mówi, co zrobi: „Zagraj solo” ze strony głównej, „Wybierz dla pokoju” u gospodarza.
Wygrane partie: te same wiersze, gra zwinięta do lidera i mojego bilansu („ty 1 z 3”), rozwinięta pokazuje cały ranking.

### 3.8 Profil i Co nowego

Profil: awatar 64 px na `raised`, własny z postacią w szarościach (kolor należy do pokoju) i przyciskiem „Zmień postać”, cudzy z inicjałem, nick 28 px, „Gra od …” i ołówek 48 px („Zmień nick”) na własnym. Pod nim kafel `raised` z koroną i jedną najmocniejszą rzeczą 22 px, 800:
„Prowadzisz w 7 grach” z nazwami trzech, bez rekordów wygrane wieczory, potem seria. Dopiero dalej trzy liczby („Partie”, „Wygrane wieczory”, „Seria 1. miejsc”) i listy po pięć pozycji z „Pokaż wszystkie” (`ShowAll`, też w Rekordach).
Wygrane w grach głównych mają pucharek, a nad listą stoi objaśnienie „wygrane z partii”. Pusty własny profil ma „Wróć do wyboru gry”.
Co nowego: najnowsza wersja rozwinięta w kaflu, z tytułem 22 px nazywającym temat; numer i data to druga linia. Starsze wersje to gęsta lista „Wcześniej”, zwinięta do tytułu, numeru i daty. Historia zaczyna się od 2.0.0; dopóki to jedyny wpis, sekcji „Wcześniej” nie ma.

### 3.9 Sala imprezy

Sala ma wyglądać jak impreza, a nie jak lista. U góry wisi girlanda z żarówkami w kolorach graczy, a na ścianie są trzy nieruchome plamy światła (`PartyLights`: fiolet, róż, niebieski, do 46%), które gasną pod gośćmi. Nic nie miga w pętli: żarówki zapalają się od nowa tylko wtedy, gdy ktoś wejdzie albo skończy się partia. To jedyny ekran platformy z takim tłem.
Nagłówek to szyld: w pierwszym rzędzie wyjście i kod mono z udostępnianiem, pod nim na środku nazwa imprezy 40 px, a od pierwszej partii moje miejsce jednym zdaniem 14 px („7. miejsce · 0 pkt · do podium 1 pkt”). Pierwsza osoba, dopóki jest sama, ma nazwę 28 px i kod 46 px na środku; z pierwszym gościem kod przelatuje do rogu.
Goście na sali to postacie 56 px (`Crowd`), po pięć w rzędzie, ja pierwszy z jasną tabliczką „ty”, lider z koroną `gold`. Przy więcej niż dziesięciu osobach ostatnie miejsce to „+12”, które rozwija „Wszyscy”. Kolor postaci jest tu strojem, bo kolor gracza dostaje się dopiero przy stole; dlatego nick stoi zawsze.
Duży stół (`BigTableTile`) to owalny drewniany blat (`PARTY_TABLE`), a dookoła piętnaście stałych miejsc: zajęte to postać 44 px w kolorze z pokoju z nickiem 11 px, wolne to okrągły stołek 28 px. Ekipa zaczyna od środka tylnego rzędu i siada na przemian w obie strony, a dosiadanie nikogo nie przesuwa. Na blacie nazwa 24 px (z wybraną grą jej nazwa), „3 z 15 osób” i jasna pigułka z akcją (`fg`, bo akcent ma przycisk w tacy). Obrazków gier tu nie ma, bo udawały przyciski. Pusty stół zaprasza „Zajmij miejsce”; gdy ktoś go otworzy, telefony na sali drgną raz.
Przy dużym stole (`BigTable.tsx`): gracze po pięć w rzędzie, „W co gramy?” i trzy kafle `raised` z obrazkiem 96 px. Kafel mówi, ilu osób brakuje („Brakuje 2 osób”, obrazek przygaszony) albo ile będzie oglądać („10 gra, 2 oglądają”).
Małe stoły stoją niżej w dwóch grupach. „Możesz usiąść”: stół widziany z góry, czyli blat `raised` z obrazkiem gry 80 px (`GameScene`), nazwą, liczbą wolnych miejsc i „Dosiądź się”, a nad nim i pod nim po trzy krzesła 28 px. Zajęte krzesło ma kolor gracza z pokoju i nick 12 px 700 w `bg` (rozłączony sam obrys w swoim kolorze), wolne ma przerywany obrys `line-2`; siada się naprzeciw siebie, od środka.
„Grają”: niższe wiersze `surface` z obrazkiem 64 px, nickami z kropką w kolorze gracza (rozłączony ma sam obrys kropki) i czasem w akcencie; obok tytułu stoi, ile partii trwa. Stoły bez miejsca są na końcu, bez tła, z obrysem `line` („Pełne stoły”, gdy żadna partia nie trwa). Cały stół jest przyciskiem. Pierwsza osoba na pustej sali widzi mały stół z sześcioma wolnymi krzesłami i „Zajmij pierwsze miejsce”.
„Bez stołu”: „Kto z nas?”, „Tajna misja” i Czółko na jednym telefonie jako trzy równe kafle `surface` z rysunkiem. Rozpoczęta gra całej sali przechodzi z kafla do wiersza nad stołami.
Po partii przy stole nagroda to kafel z „+4” 28 px w kwadracie 64 px (premia za wygraną na `accent`, sam punkt za grę na `raised`), obok suma 20 px i awans w akcencie ze strzałką; wskakuje (`stone-pop`) po odsłonie wyniku.
„Punkty” od pierwszej partii: podium trzech (`Podium` z `live`: słupki `raised` i `surface`, lider z koroną `gold`), pod nim mój wiersz, gdy mam punkty, a na podium nie stoję.
Reszta jest zwinięta pod „Wszyscy · 30” (od dwóch osób): te same kafle z szarą postacią 40 px i stanem osoby; nieobecna jest przygaszona, administrator klucz (korona znaczy tylko lidera).
Kolor gracza ma tylko osoba przy stole, gdzie się nie powtarza; lista osób go nie ma (osób jest do 30, a kolorów sześć). Sala odświeża się co 3 s, więc kolejność osób i stołów w grupie jest stała. Pod palcem nic się nie rusza; po puszczeniu stół albo osoba przejeżdża na nowe miejsce w 260 ms razem z nagłówkami, podium i resztą kolumny (krzesło kogoś, kto właśnie usiadł, dosuwa się od zewnątrz, `chair-in`, a nowy stół wchodzi od dołu, `row-in`), a dotknięcie w ciągu 300 ms od przestawienia się nie liczy.
Dotknięcie osoby otwiera okno z punktami, wygranymi i partiami; administrator ma tam też rolę, zwolnienie nicku i usunięcie, z potwierdzeniem w tym samym oknie. Odmowa serwera staje w oknie, bo toast byłby pod nim.
Taca: jedno wypełnione „Nowy stół do 6 osób” (sama pierwsza osoba: „Nowy stół”). „Zakończ imprezę” to podkreślony tekst na końcu listy, tylko u administratora.
Zaproszenie to pasek `raised` nad stołami: kto, w co, „Nie teraz” z obrysem i wypełnione „Dosiądź się”; wskakuje (`stone-pop`) z jedną wibracją.

„Kto z nas?” od zbiórki do końca gry ma wiersz nad stołami. Na telefonie pod pytaniem są dwa pola wyboru i jedna alfabetyczna lista osób. Po wysłaniu wybory znikają. Telefon osoby z największą liczbą głosów rozświetla się kolorem akcentu, również przy remisie do trzech osób. Na TV pytanie stoi na górze, a wskazane osoby świecą jak zwycięzca partii: po pasie koloru, z postacią w świetle reflektora i liczbą głosów pod spodem, bez konfetti. Bez zwycięzcy zostają pytanie i zdanie na tle świateł. Koniec gry to podium z postaciami i miejscami do dziesiątego.

„Tajna misja” po założeniu ma wiersz nad stołami, z postacią w kapeluszu. Liczba próśb do świadka zastępuje zwykły opis. Na telefonie przytrzymanie odsłania tekst zamiast postaci, puszczenie chowa zadanie. Przy wyborze świadka i podejrzanego widać portrety, a wybraną osobę wyróżnia obrys i pełny nick w tacy. W finale gracze zdejmują okulary, zwycięzcy dostają kapelusze. Na TV finał to takie samo podium jak w „Kto z nas?”, a zwycięzca ma na nim kapelusz i ciemne okulary. Zadania są w rozwijanych wierszach na telefonach uczestników.

### 3.10 Ekran TV i podsumowanie imprezy

TV (`ImprezaTv.tsx`) jest poziome i czytelne z 3 m: całość skaluje się z ekranem (`rem` z szerokości i wysokości), najmniejszy tekst to 1/40 wysokości, nic się nie przewija.
Tło to światła i girlanda z sali na całą ścianę (`PartyLights` z `wide`); żarówki zapalają się od nowa, gdy ktoś dojdzie albo skończy się partia. Poza zdarzeniami nic się nie rusza.
U góry nazwa, adres, kod w akcencie 72 px i kod QR 104 px (`bg` na `fg`, z marginesem czterech pól, z linkiem `/?kod=`). Niżej po lewej scena z ludźmi, po prawej stoły, a na dole pasek trzech ostatnich partii ze zwycięzcą (`TvScene.tsx`).
Scena: podium trzech najlepszych (postać do 144 px, słupek lidera w akcencie, korona `gold` obok głowy), pod nim reszta gości z miejscem i punktami, po dwanaście osób na stronę co 12 s. Postać na scenie ma kolor stroju z sali, przy stole kolor z pokoju.
Stół jest widziany z przodu: ludzie siedzą za drewnianym blatem (`PARTY_TABLE`), przed nimi tabliczki z nickami, a na blacie obrazek, gra i czas. Trwająca partia ma jasne drewno, zbiórka ciemne; rozłączona osoba jest przygaszona.
Wszystkie stoły są w kadrze, do dwunastu (`tvLayout` w `tv.ts`): do trzech w jednej kolumnie z tabliczkami, od czterech do sześciu w dwóch kolumnach z nickami pod blatem (tak samo stół z więcej niż sześcioma osobami), od siedmiu sam blat i nicki. Przy najwyżej dwóch stołach pod nimi stoją osoby „Bez stołu”.
Przed pierwszą partią na scenie są wszyscy goście bez punktów, a zaproszenie z kodem QR stoi pod stołami (do dwóch stołów) albo zamiast nich; nagłówek nie powtarza wtedy kodu.
Nowy wynik zajmuje cały ekran na 4,5 s: tło w kolorze zwycięzcy, a jego postać 400 px wskakuje w światło reflektora (`tv-jump`), pod nią ciemny pas z wynikiem, grą i ewentualnym nowym liderem, do tego konfetti. Dwóch lub trzech zwycięzców dostaje po własnym pasie koloru, większa drużyna stoi razem na `raised`; remis nie ma konfetti.
Kilka wyników idzie po kolei, kolor przechodzi w kolor, a ostatni gaśnie w 400 ms. Punkty i pasek partii czekają pod spodem ze starym stanem i ruszają dopiero wtedy: osoby przejeżdżają na nowe miejsca w 600 ms, a kto awansował, podskakuje (`tv-hop`) i ma strzałkę `success` (po pierwszej partii od razu, bo zmienia się cały układ). Przy ciszy serwera zostają ostatnie dane z „Łączenie ponownie…”.
Podsumowanie w telefonie: medal, mistrz 34 px, podium trzech pierwszych (pierwszy w środku i w akcencie, bo osoby nie mają kolorów; remis ma równe słupki), „Twój wynik”, tytuły i cała tabela. Impreza bez partii to jedno zdanie. Najpierw rosną słupki, potem wpada medal z nazwiskiem i konfetti; pokaz jest raz na imprezę w danym telefonie.
Na TV to samo podium na pół ekranu, z postaciami w kolorach ze sceny i na tle tych samych świateł, obok tytuły; nazwisko mistrza wpada z konfetti, gdy podium już stoi.

### Postać gracza

Popiersie `Bust` (`screens/Bust.tsx`, układ 120×120) ma dziewięć wybieranych części, a całe jest w odcieniach jednego koloru: gracza z pokoju, a poza pokojem `fg-muted`. Własnych kolorów części nie mają.
Każda część ma warianty zwykłe i kilka komicznie przesadzonych (siwa czupryna naukowca, kaczka na głowie, maska z rurką, dmuchane koło). Domyślna postać z nicku bierze tylko zwykłe.
Najcieńsza kreska ma 3 jednostki, żeby rysunek był czytelny przy 36 px. Czapka przycina włosy na swojej linii, więc każda fryzura pasuje do każdej czapki.
Edytor (`LookSheet.tsx`) to okno od dołu z lustrem w garderobie: osiem żarówek po bokach i cała postać, która podskakuje po każdym wyborze (`dot-hop`). W rogu lustra stoi „Losuj”, a po losowaniu po drugiej stronie „Cofnij”.
Pod lustrem przewijany pasek dziewięciu części, każda z miniaturą tego, co mam teraz; wybrana jest wypełniona `fg`. Niżej nazwa wybranego wariantu i kafle 4 w rzędzie na tle `bg`.
Kafel to zbliżenie samej części (`CLOSE`), bez rzeczy, które ją zasłaniają (`OVER`). Wybrany ma obrys `fg` i ptaszka. Przewijają się same kafle. Każde zamknięcie zapisuje wybór.
Na podium osoby stoją na słupkach, pierwsza w akcencie. Na TV stoją na scenie, przy stołach i na ekranie wygranej.
Rekwizyt, który coś znaczy w grze, wygrywa z własnym (`bare`). Gdzie rysunek nie może wskazać osoby (odsłona Anonimowych wyznań), postacie są jednakowe.

## 4. Stany

| Stan | Wygląd | Przykład |
|---|---|---|
| focus (klawiatura) | obrys 2 px `accent` | przyciski, pola |
| pole w edycji | wewnętrzny obrys 2 px `accent` | pole kodu |
| przycisk nieaktywny | krycie 40%, bez reakcji na dotyk, podpis mówi dlaczego | „Gotowe” bez wybranej karty |
| naciśnięcie | skala 0,96 (przycisk `.btn`, kafel `.press`), 0,9 (emotka); sama ikona i przycisk bez tła („Wróć”, wiersz listy, awatar) dostają tło `raised` | każdy przycisk i kafel |
| czekamy na mnie | poświata i ramka 3 px w moim kolorze dookoła ekranu | wybór karty w Licytacji |
| czekam na innych | notka w tacy (`raised`, ikona klepsydry w akcencie, nicki pogrubione; przy kilku osobach sama liczba) | „Czekasz na: Bartek i Zuza” (rewanż), „Czekamy na 5 osób” |
| czyta zasady, rozłączony | puste kółko `bg` z inicjałem w kolorze gracza, bez przejścia koloru; rozłączony ma też przerywany obrys, a kto wyszedł z partii („poza grą”), jest dodatkowo przygaszony do połowy i stoi na końcu, bez wyniku | kropki nagłówka |
| za mało osób na grę | przygaszona sama scenka, nazwa w `fg-muted`, tekst zawsze w pełnym kryciu | kafle gier w lobby |
| życzenie gościa | kółko 20 px w kolorze gracza z inicjałem jak na jego awatarze w rogu kafla; od czterech osób dwa kółka i „+N” | lobby, lista mini-gier |
| gracz gotowy | ptaszek `success` i obrys chipa w jego kolorze | kropki nagłówka w Licytacji, lista na ekranie gry |
| wybrany element gracza | wypełnienie albo pierścień w kolorze gracza | wybrana karta, własny głos, własny awatar |
| wybrana opcja głosowania | obrys 2 px w kolorze gracza i ptaszek; wygrana karta podjeżdża na górę ekranu nowej gry i gaśnie | „Inna gra” |
| ostatnie sekundy | `warning-soft`, obrys `warning`, ikona i tekst `warning-text`; pasek czasu w `warning` | pigułka czasu, pasek wyboru karty |
| pomyłka | krótkie drżenie, tło `warning-soft`, licznik błędów z ikoną X | pole Schultego |
| znalezione / zużyte | puste pole z obrysem `line` i liczbą `fg-subtle`; zagrana karta jako wgłębienie | Schulte, ręka Licytacji |
| nowy rekord | ikona iskry i „Rekord gry!” albo „Twój rekord” w `success`; w panelu solo plakietka z obrysem | mój wiersz bohatera, panel rekordu |
| lider | korona `fill` w `gold` | rekordy, lista mini-gier, instrukcja |
| wolne miejsce | przerywany obrys `line-2`, ikona `fg-muted` | „Zaproś” |
| komunikat | toast `raised` u góry ekranu, 2 s, jeden naraz | „Skopiowano link do pokoju” |
| potwierdzenie | okno od dołu (`surface`, rogi 28 px), tło przyciemnione; bezpieczna akcja wypełniona | „Wyjść z gry?” |

Każdy stan, który coś blokuje, tłumaczy się podpisem; samo przygaszenie nie wystarcza.

## 5. Zasady, które z tego wynikają

- **Akcje w tacy.** Ekran kończy się tacą; akcja ekranu nigdy nie pływa w treści. Gdy akcji nie ma, taca mówi, na co czekamy.
- **Akcent jest rzadki.** Jeden wypełniony przycisk platformy na ekran. Znak aplikacji i link mogą mieć akcent, bo nie proponują drugiej czynności.
- **Akcent należy do platformy, kolor gracza do partii.** Akcent wypełnia przycisk, który prowadzi przez aplikację („Utwórz pokój”, „Start”, „Rewanż”, „Jeszcze raz”).
  Akcja w trakcie partii („Gotowe”, „Dalej” między rundami, „Rzuć”) jest wypełniona kolorem gracza z tekstem `bg` (`.btn-player`).
- **Ton przed obrysem.** Warstwy robią `bg`, `surface` i `raised`. Obrys dostaje przycisk drugorzędny, puste miejsce i rzecz zużyta.
- **Kolor nigdy nie jest jedynym sygnałem.** Ostrzeżenie ma ikonę i tekst, kara ma słowo „Kara”, gotowość ma ptaszek.
- **Liczby są mono.** Kod, wynik, czas, punkty i miejsce idą Martian Mono z `tabular-nums`, o 1-2 px mniejszym niż tekst obok.
- **Papier tylko dla kart.** Fizyczna materia (szum, grubość, cień) jest zarezerwowana dla gier karcianych i kart z hasłami w Czółku, żeby karta była czymś szczególnym.
- **Ruch tłumaczy, nie zdobi.** Animacja pokazuje tylko to, co się właśnie stało, i trwa najwyżej 0,6 s (wejście gracza, odwrócenie kart, wzrost słupków podium).
  Poświata jest nieruchoma; `prefers-reduced-motion` wyłącza animacje.
- **Tylko ciemny motyw, teksty po polsku, bez em-dashy, z przecinkiem dziesiętnym.**

## 6. Wyjątki

**Listy poza partią** (np. ekran główny, wybór gry, ustawienia i rekordy) mogą przewijać się pionowo.
Nie muszą w całości mieścić się w 640 px; dolna akcja pozostaje dostępna w tacy (`StickyBar`), a edytowane pole nie znika
pod klawiaturą. Wymóg 360×640 dotyczy ekranu partii. Nie znosi to zakazu poziomego przewijania ani wymogów pól dotykowych
z [ZASADY.md §4](ZASADY.md#4-spójność-wyglądu); lokalne wyjątki formularzy i wyników w partii są rozliczane osobno.

Świadome wyjątki od zasad z sekcji 5:

- **Gęste plansze** mają pola poniżej 48 px tylko z wyborem i potwierdzeniem (ZASADY §4). Pierwsze dotknięcie wybiera,
  przycisk min. 48 px w kolorze gracza nazywa wybór i wysyła ruch, drugie dotknięcie tego samego pola też wysyła.
  Gomoku (15×15, pole ~22 px): „Postaw na H8”. Statki (do 12×12, ~23 px): „Strzel w G3”.
  Chińczyk (11×11, ~29 px): kostka obok „Wyjdź na start” / „Rusz o 4 pola” / „Wejdź do domku”, przy biciu „… i zbij”.
  Labirynt (do 9×9, ~34 px, plansza równo z kafelkiem nagłówka): pasek akcji to jeden rząd, przełącznik rodzaju ruchu jako dwie ikony 48 px (pionek, ściana z liczbą zostałych ścian),
  obok duch pionka i „Idź w górę” / „Przeskocz w lewo”; ścianka: ikona „Obróć”, podgląd i „Postaw”.
  Kropki i kreski (do 7×7 kwadratów, romby między kropkami ~41 px, bez przewijania): wybrana kreska jako podgląd w kolorze gracza i „Postaw kreskę A1-B1”.
  Pomiar 360×640 (P4-036): każdy przycisk potwierdzenia ma 56 px, obserwator nie ma aktywnych pól.
  Memory, pola Kampus Tour i gry na czas tego wyjątku nie dostają.
- **Klocki**: pola planszy około 37 px, bo klocek się przeciąga, a nie dotyka pola (ZASADY §4). Wszystkie klocki mają jeden kolor drewna z ciemniejszą dolną krawędzią (`KLOCKI_WOOD`);
  trzymany klocek jest pełny w kolorze gracza, cień to jaśniejszy kolor z przerywanym obrysem, a linia do zamknięcia ma obrys ciągły. Klocek, który nigdzie się nie mieści, jest przygaszony i ma ikonę zakazu.
  Pola linii, którą trzymany klocek zamknie, mieszają się z kolorem gracza już przed puszczeniem. Gwiazdki są w kolorze gracza, bo `gold` ma tylko korona lidera.
  Punkty z gwiazdkami, „Odrzuć klocek” i liczba klocków stoją w jednym rzędzie między planszą a tacą i rozdzielają je na tyle, że dotknięcie klocka na tacy nie daje cienia na planszy.
- **Kolory i kształty będące treścią gry** nie są interfejsem i nie muszą pochodzić z tokenów ani skali: pola Sekwencji, napisy Koloru liter,
  figury Innego elementu, figury Obrotu, próbki Odcienia, grupy i rogi pól w Kampus Tour (`KAMPUS_GROUPS`, `KAMPUS_CORNERS`),
  gradient oceny odcinków w Kole (zielony → czerwony), pędzle Kalamburów. Stałe wartości mieszkają w `games/colors.ts`. Wyjątek dotyczy tylko tej treści, nie dowolnych ozdób wokół niej.
- **Suwaki Odcienia i Roku**: uchwyt suwaka ma promień 6 px, obwódkę `fg` i obrys `bg`, żeby był widoczny na każdej barwie toru.
- **Promienie spoza skali**: 4 px (`rounded-sm`) dla odznaki turnieju przy kropce gracza, próbek koloru w lobby, pól planszy Kampus Tour (32 pola w małej skali) i Klocków i kwadracika grupy; 2 px (`rounded-xs`) dla kratek zabudowy Kampus Tour i komórek siatki godzin w raporcie; `--radius-oval` (50%) dla balonu. Reszta bierze promień z roli w sekcji 2.
- **Statki**: trafienie (płomień w `warning-text`) i zatopiony statek (kształt w `warning`, przekreślony w pasku floty) są w kolorze ostrzeżenia, zawsze z kształtem, nie samym kolorem. Akcent (brzoskwinia) w Statkach nie występuje.
- **Kalambury** mają własny nagłówek: duże hasło, pod nim rząd kropek z inicjałami i punktami (ja pierwszy, 6 osób w jednej linii) zamiast paska `Stats`, a czas tuż nad płótnem.
  Kropki mają stałą szerokość, a ołówek i fajka są odznakami poza układem, więc trafienie nie zmienia rozmiaru płótna. Przy otwartej klawiaturze zostają hasło i czas w jednym wierszu.
- **Państwa-miasta** mają własny nagłówek: litera 64 px, runda, czas, w partii rząd kropek z inicjałami (ja pierwszy, fajka przy gotowych, 6 osób w jednej linii).
  Punkty są dopiero w wynikach rundy. Przy pisaniu tytuł fazy jest tylko dla czytników, a jego miejsce po STOP zajmuje komunikat, kto oddał kartkę. Przy otwartej klawiaturze zostają litera i czas.
- **Kampus Tour** ma własny układ poziomy, planszę 2.5D (krawędź i cień „stołu”, `.kampus-table`; grubość pola od spodu), poświatę pola gracza na turze oraz cień pod pionkami (`.kampus-pawn`); okna są bez cienia, jak w reszcie aplikacji. Kolory grup i rogów są treścią w `games/colors.ts` i mają co najmniej 3:1 na swoim polu (`raised`, rogi `line`); wolne pole ma obrys `fg-subtle` (3,9:1 na podstawie planszy `surface`), zajęte obrys w kolorze właściciela. Przyciski decyzji i zamknięcia mają minimum 48 px po skalowaniu sceny; dawne 44 px budowy nie jest już wyjątkiem.

Zwykłe kontrolki nie korzystają z wyjątku gęstych plansz: suwaki Odcienia i Roku, wyjście z Lobby i wiersze graczy
w Lobby/Setup mają cele minimum 48 px. Sześć próbek koloru ma osobne cele 48×48 px przy widocznych kropkach 28 px;
cele nie nachodzą na siebie i nie ma przewijania poziomego. Dotyk działa również poza widoczną kropką i przy krawędziach toru;
suwaki zachowują natywną klawiaturę i focus.

W aktywnej partii wspólny nagłówek pokazuje status oraz jeden wiersz kropek graczy i limitu czasu.
Dotknięcie kropek rozwija pełne nicki, wygrane i statystyki gry; rozłączenie pozostaje oznaczone także w zwiniętym widoku.
Przy kilku oczekujących zwinięty status podaje ich liczbę, rozwinięty pełne nicki. Własne nagłówki pozostają bez zmian.
Zmniejszenie nagłówka nie zastępuje osobnego odbioru geometrii plansz.

**Raport gier** (`/statystyki`) jako jedyny ekran ma szeroki układ do 1400 px; na telefonie tabele przewijają się poziomo w swoim panelu.
Kolory wykresów to `--color-series-1..3`, sprawdzone walidatorem palety na `surface` i `bg` (CVD i kontrast 3:1); liczby w tabeli gier są 13 px z odstępem między kolumnami, bo Martian Mono jest szeroki.

Układy ekranów, które trzeba zachować (pomiary z odbiorów P4-006 do P4-037 są w historii gita):

- **Statki**: w rozstawianiu podpowiedź z mniejszym rzędem „Obróć” i „Losuj” stoi nad tacą, a w tacy sama „Zgłaszam gotowość” na całą szerokość.
  W bitwie aktywna plansza jest duża razem z akcją (obrońca i obserwator: ostrzeliwana plansza). Nad nią jeden wiersz: miniatura drugiej floty
  (76 px, SVG bez opisów osi, ramka w kolorze właściciela), tytuł dużej planszy i komunikat o ostatnim strzale rywala; całość z przyciskiem strzału mieści się na 360×640.
  Plansze zamieniają się bez przelotu, po pudle dopiero po `SWAP_MS`.
- **Chińczyk**: „Rzuć” albo kostka z „Rusz…” pod planszą; jeden możliwy pionek (albo same pionki w bazie) jest wybrany od razu, więc przycisk od razu nazywa ruch.
  Kafelek pokazuje najwyżej linię rzutu bez czasu teraźniejszego („Twój rzut: 4”, „Ola: rzut 4”) i komunikat;
  „X rzuca kostką…” tylko bez komunikatu, bo kto ma ruch, mówi nagłówek.
- **Gomoku**: po końcu cała plansza zostaje nad „Rewanż”, a wyniki przewijają się jak w ZASADY §4.
- **Memory**: wszystkie rozmiary mieszczą planszę i instrukcję na 360×640 przy zwiniętym nagłówku, także u obserwatora i z długimi nickami.
- **Kalambury**: w fazie rysowania rozmiar kwadratowego płótna wynika z rzeczywistego miejsca pod własnym nagłówkiem i listą graczy,
  z zachowaniem miejsca na kontrolki danej roli i dolny margines. Zmiany wysokości nagłówka, czatu i widocznego obszaru aktualizują pomiar.
  Strzały widzą wszyscy, także rysujący (na ekranie niższym niż 720 px jeden, żeby nie zabierać płótna); ich blok ma stałą wysokość. Pole, wysyłka i „Pasuję” (drugie dotknięcie: „Na pewno?”) są w jednym wierszu.
  Przy otwartej klawiaturze zgadujący widzi hasło, czas, rysunek, ostatni strzał, pole i wysyłkę, a „Pasuję” chowa się do zamknięcia klawiatury; minimalny bok płótna to 48 px.
  Odsłona rundy mieści się bez przewijania: duże hasło z podpisem „to było” i liczbą trafień, płótno w miejscu, które zostaje po tabeli, jedna tabela (suma i punkty tej rundy, bez zer), bez kropek w nagłówku. Pusty rysunek to wiersz „Bez rysunku”. Pasek czasu odsłony jest neutralny, bez ostrzegania.
- **Narysuj koło**: aktywne płótno pozostaje kwadratowe i mieści się w wysokości pozostałej po nagłówku, statystykach, komunikacie i dolnym marginesie.
  Miejsce na zakończenie prób jest zarezerwowane od startu, dzięki czemu pierwsza oceniona próba nie zmienia rozmiaru pola.
  Współrzędne i ocena rysunku pozostają niezależne od rozmiaru.
- **Państwa-miasta** (fizyczny odbiór U02 otwarty, lokalny wyjątek przewijania z ZASADY §4): formularz to jedna kartka z liniami: etykieta obok pola (wiersz 56 px), bez ramek pól, aktywny wiersz z belką w kolorze gracza. Na 360×640 bez klawiatury mieści się bez przewijania, przy klawiaturze przewija się wewnątrz listy,
  a dolne STOP/Dalej pozostają poza tą listą. Wypełnione jest tylko STOP przy komplecie poprawnych odpowiedzi; STOP przy niepełnej kartce wymaga drugiego dotknięcia w 3 s („Na pewno? Brakuje N”), bo ucina czas wszystkim. Po cudzym STOP przycisk to od razu „Gotowe”. Po zmianie widocznej wysokości aktywne pole jest przewijane po przeliczeniu układu.
  Głosowanie i podsumowanie mają osobną tabelę na kategorię przy 4+ osobach, z graczami w wierszach; przy 2/3 zachowują zwartą tabelę.
  Pełne nicki i odpowiedzi mogą łamać się w wierszach; brak poziomego przewijania, cele głosu minimum 48 px.
- **Wyniki**: wspólny ekran końcowy umieszcza OverActions/NextActions w tacy (`StickyBar`). Rysunki, rekordy i tabela turnieju mogą przewijać się pionowo
  w naturalnych rozmiarach; przyciski są dostępne od razu, a na końcu przewijania ostatni wiersz leży nad paskiem.
  Solo ma Jeszcze raz/Wyjdź; między grami turnieju Dalej/Zakończ turniej (dla gospodarza), a finał Rewanż/Do lobby. Własny poziomy układ Kampus Tour pozostaje osobny.
- **Kampus Tour, środek planszy**: stały wiersz rundy i limitu, status, akcje oraz ostatni wpis logu; dłuższy opis może przewijać się w pozostałym miejscu.
  „Rozbuduj pole” otwiera szczegóły bieżącego pola z poziomami w dwóch kolumnach, żeby decyzje miały 48 px na ekranie po zoom sceny.
  Podsumowanie ma ograniczoną wysokość, przewijaną treść i stałe akcje; po jego otwarciu akcje planszy nie są renderowane drugi raz.
  Narożne kafle graczy w partii nie pokazują wygranych (jak kropki w innych grach). Podsumowanie ma tytuł zwycięzcy z `title-pop` u zwycięzcy, wiersze miejsc z podbiciem jego wyniku, linię wieczoru, a pasek reakcji jest zwinięty do przycisku przy prawej krawędzi; obserwator ma „Oglądasz”. Pełne nicki wykresu pozostają w legendzie i tytułach etykiet; krótkie etykiety przy końcach linii nie nachodzą na statystyki.
- **Kampus Tour, pokaz ruchu**: turlanie rozpoczyna rzeczywisty rzut rozpoznany w istniejącym widoku, łącznie z kolejnym dubletem o identycznych oczkach
  i rzutem w Kolokwium bez przesunięcia. MPK i karta przestawiają pionek bez turlania. Dotknięcie w trakcie pokazu kończy go bez wysyłania ruchu (bez napisu o tym);
  okno decyzji otwiera się od razu po zatrzymaniu pionka, a decyzję wybiera dopiero następne dotknięcie. Budowa ma nazwę pola w jednej linii, uwaga o komplecie stoi przy zablokowanym poziomie.
  Czekający widzi „Decyzja o zakupie” bez nicku gracza z ruchem (mówi go nagłówek), a przy rzucie nic. Nowa wiadomość zastępuje poprzedni pokaz; refresh i reduced motion pokazują od razu stan serwera.

Do decyzji (nie jest wzorem dla nowych ekranów): mini-gry wymagają osobnego odbioru na 360×640; nie zakładamy, że każda mieści się w 640 px.
