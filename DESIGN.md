# DESIGN.md

Styl wizualny Kwadransa: jak strona wygląda i dlaczego. Opis powstał z przeglądu ekranów na 360×640
(ekran główny, lobby, lista mini-gier, rekordy, ekran instrukcji, partia).

Jedynym katalogiem tokenów, ich ról i skali promieni w dokumentacji jest sekcja 2 tego pliku.
Ich implementacja to `apps/web/src/index.css`, a wspólne komponenty są w `apps/web/src/screens/ui.tsx`.
Reguły odbioru nowej gry (pola dotykowe, czasy animacji, wibracje) są w [ZASADY.md](ZASADY.md), sekcje 4 i 5;
przy sprzeczności obowiązują ZASADY.

Ten plik jest wzorem, a nie limitem: gdy inny układ jest czytelniejszy albo ładniejszy, można wyjść poza opisane tu wzorce, a potem zaktualizować ten opis.
Twardymi regułami pozostają te z `AGENTS.md` i `ZASADY.md` (m.in. pola dotykowe, ciemny motyw, teksty po polsku).

## 1. Charakter

Ciemny, cichy, techniczny. Telefon często leży obok, a wokół są inni ludzie, więc ekran nie świeci, nie miga i nie gra.
Dozwolone są krótkie, jednorazowe reakcje na zdarzenia (np. `Moment`: nieklikalny komunikat u góry ekranu, około 1,2 s, najwyżej jeden na 3 s, w kolorze gracza, którego dotyczy). Pętli i stroboskopów nadal nie ma.
Wygląd jest przedłużeniem figielak.dev: te same tokeny tła, tekstu i akcentu (z `../figielak.dev/src/styles/tokens.css`), ten sam krój, te same przyciski w kształcie pigułki.
Powierzchnie i obrys są tu jaśniejsze niż na figielak.dev (`surface`, `raised`, `line`), bo plansze i kafle gier na prawie czarnym tle zlewały się w jedną płaszczyznę.

Trzy rzeczy budują cały styl:

1. **Prawie czarne tło z jedną poświatą.** W prawym górnym rogu leży nieruchomy gradient radialny (16% koloru, 60vmax).
   Domyślnie ma kolor akcentu, a w partii kolor gracza, na którego wszyscy czekają (`--ambient`), więc o turze mówi całe tło.
   W Kalamburach to zawsze kolor rysującego.
2. **Jedna główna akcja na ekran.** Akcent dostaje jeden wypełniony przycisk, czyli najważniejsza akcja platformy. Reszta to obrysy.
   Akcent w znaku aplikacji identyfikuje markę i nie jest drugą akcją.
3. **Dwa kroje o dwóch rolach.** Satoshi mówi (nazwy, zdania, przyciski, podpisy sekcji), Geist Mono liczy (kody, wyniki, czasy).

## 2. Tokeny

### Kolory

| Token | Wartość | Rola |
|---|---|---|
| `bg` | `#0e0e10` | tło strony, wnętrze podglądu na ekranie instrukcji |
| `surface` | `#1c1c1f` | pełne powierzchnie: pasek statystyk, karty rekordów (`fg-muted` 5,0:1) |
| `raised` | `#33271f` | kafle gier, plansze i karty „Dla was teraz”, czyli to, co się wybiera albo na czym się gra (`fg-muted` 6,7:1) |
| `surface-inset` | `#111113` | pola formularza |
| `surface-glass` | `rgb(28 28 31 / 0.7)` + blur 16 px | kafel `.tile`, przez który przebija poświata |
| `line` | biel 12% | każdy obrys i separator |
| `line-hover` | biel 16% | obrys pola formularza i przycisku pod kursorem |
| `fg` | `#ededef` | tekst |
| `fg-muted` | `#8b8b92` | opisy, podpisy, ikony pomocnicze |
| `fg-subtle` | `#5c5c63` | tylko nieistotne detale (kontrast poniżej 4,5:1) |
| `accent` | `#ff2445` | główna akcja platformy, focus, zaznaczony kafel, znak aplikacji |
| `accent-hover` | `#ff4560` | akcent pod kursorem, tylko `.btn-primary` |
| `accent-soft` | akcent 12% | tło ikony wyzwania dnia, pasek „Łączenie ponownie…” |
| `accent-ink` | `#2b120a` | tekst na akcencie (8,8:1) |
| `warning` | `#ff6369` | ostatnie 10 s limitu, pomyłka, kara, błąd formularza, bodziec „nie wolno” w Stój!, ostrzeżenie przed skutkiem ruchu (strefa zakazana i zły duch w Statkach, cel zbicia w Chińczyku z „i zbij”); zawsze z ikoną albo tekstem |
| `success` | `#3dd68c` | trafienie, bodziec „dotknij” (Refleks, Stój!) |
| `gold` | `#f2c14e` | korona lidera rekordu (tylko korona, nie tekst ani tła) |

Kolory graczy to dane, nie dekoracja (`PLAYER_COLORS` w `lobby.ts`): `#3b9eff`, `#ffc53d`, `#46a758`, `#8e7cff`, `#0ac5b3`, `#f76fbe`.
Żaden nie przypomina czerwieni akcentu. Wszystko, co jest „moje” albo „czyjeś” (tytuł gry w partii, pasek limitu, pionki,
„1. miejsce” na kaflu mini-gry), ma kolor gracza.

Głębię robią obrys 1 px i przezroczystość, nie cienie. Cień mają tylko rzeczy, które naprawdę leżą nad planszą
(okna i pionki w Kampus Tour, plansza 2.5D i poświata tury tamże, patrz §6) oraz animacja `set-glow` (także zwycięska linia Gomoku).
Kamienie Gomoku i karty Memory nie mają cienia ani poświaty: wystarcza obrys.

### Typografia

| Rola | Krój i rozmiar |
|---|---|
| tytuł ekranu („Kwadrans”, „Rekordy”) | Satoshi 30 px, 600, `tracking-tight` |
| kod pokoju w lobby | Geist Mono 60 px, 500, odstęp liter 0,12em |
| nazwa, zdanie, przycisk | Satoshi 16 px, przycisk 500, wyróżnienie 600 |
| opis pod nazwą | Satoshi 14 px, `fg-muted` |
| liczba w pasku statystyk | Geist Mono 18 px, 600, `tabular-nums` |
| podpis sekcji `.label` | Satoshi 13 px, 500, zwykła wielkość liter, `fg-muted` |
| wynik na kaflu gry („2. miejsce”) | Geist Mono 12 px, `fg-muted` |

Hierarchię robi kontrast kroju i jasności, nie rozmiar: większość ekranu to 14-16 px, a duże są tylko tytuł i kod pokoju.

### Kształt i odstępy

- Zaokrąglenia: 20 px (kafel), 10 px (wszystko w kaflu i małe kafle gier), 999 px (przyciski, kropki graczy).
- Jedna kolumna `max-w-md`, margines boczny 16 px, odstęp między blokami 12 px, wnętrze kafla 20 px (gęste listy 12-16 px).
- Każde pole dotykowe ma co najmniej 48 px wysokości; akcje leżą przy dolnej krawędzi, w zasięgu kciuka.
- Ikony Phosphor: `regular` domyślnie, `fill` dla wyróżnionej (wyzwanie dnia, korona), `bold` w małych akcjach (16-18 px).

## 3. Wzorcowe sekcje

Te fragmenty najlepiej oddają styl. Nowy ekran powinien wyglądać jak ich rodzeństwo.

### 3.1 Karta „Ze znajomymi” na ekranie głównym (`Home.tsx`)

Najlepszy przykład hierarchii. Sekcja stoi na górze, bo najwięcej radości daje gra z innymi, i nie ma kafla, więc czerwień leży wprost na tle z poświatą.
Od góry: wiersze „Wróć do …” (tylko gdy pokój jeszcze istnieje), jedyny wypełniony przycisk ekranu („Utwórz pokój”) na pełną szerokość, pod nim „Albo wpisz kod” i cztery komórki kodu.
Komórki to jedno prawdziwe, niewidoczne pole nad nimi, a aktywna ma ramkę i obrys `accent`; pusta ma nieruchomą kropkę `fg-subtle` (bez migającego kursora, bo pętli nie ma). Ostatni znak dołącza od razu; „Dołącz” pojawia się wypełniony tylko przy pełnym kodzie (kod z linku, ponowna próba, łączenie), a „Utwórz pokój” ma wtedy obrys.
Nick to kółko z inicjałem w nagłówku (tło `line`), obok pucharu; zaraz po zapisaniu nicku jedno zdanie `fg-muted` pod nagłówkiem mówi, jak go zmienić. W sekcji „Sam” kaflem jest tylko wyzwanie dnia, w całości przycisk: ikona gry w kwadracie `accent-soft`, `.label`, nazwa pogrubiona, jedna linia stanu i ikona „Zagraj” w kółku z obrysem.
Podpowiedzi rekordów leżą pod nim bez ramki: nazwa, powód („Do pobicia · masz 6,0%”, „Do obrony”) i rekord mono po prawej.

Do skopiowania: jedna akcja wypełniona, kafel tylko dla tego, co ma się wyróżniać, a nie dla każdej grupy; podpis sekcji z małą ikoną leży nad treścią, nie w niej.

### 3.2 Kod pokoju w lobby (`Code` w `Lobby.tsx`)

Jedyny naprawdę duży element aplikacji: cztery znaki mono 60 px bez kafla, rozłożone na całą szerokość jak komórki pola kodu na ekranie głównym, nad nimi `.label` i „Wyjdź”.
Kod jest tu treścią ekranu, więc dostaje rozmiar plakatu, a instrukcja pod nim zostaje w 14 px `fg-muted`. Udostępnia „Zaproś” w rzędzie awatarów, więc osobnego przycisku nie ma.

Do skopiowania: gdy ekran ma jedną informację do przekazania, powiększ ją i wycisz resztę, zamiast dodawać ramki i kolory.

Ten rozmiar kod ma tylko, gdy gracz jest sam w pokoju i musi go przekazać; gry główne mają wtedy zakres osób i jedno zdanie nad listą („Te gry ruszą, gdy ktoś dołączy.”) zamiast „brakuje” na każdym kaflu. Od dwóch osób kod zwija się do `TopBar` (kod mono 18 px z udostępnianiem). Gracze bez wybranej gry to zawsze, także przy jednej osobie, rząd awatarów bez kafla:
kółko 44 px w kolorze gracza z inicjałem (`initials`), pod nim skracany nick, korona w rogu kółka. Kolumny dzielą całą szerokość, przy wolnym miejscu ostatnia to przerywane kółko „Zaproś” (udostępnia link).
Kolory są zwinięte: rozwija je dotknięcie własnego awatara (podpis „ty” z ołówkiem, obrys `fg` w trakcie), a wybór koloru zwija je z powrotem.
Gospodarz dotyka cudzego awatara, żeby go wyrzucić: w tym samym miejscu pojawia się „Wyrzucić …?” z „Anuluj” i „Wyrzuć” (obrys, tekst `warning`). Rozłączony ma u gospodarza znaczek X w rogu kółka.
Zestawy i gry mają kafle z pełnym tłem `raised` i ikoną w neutralnym kwadracie 36 px (tło `line`, bez koloru na grę). Gry dzielą się na „Planszowe” i „Towarzyskie”, w każdej grupie te, do których brakuje osób, stoją na końcu.
Gry, które nie zmieszczą tylu osób, nie mają kafli: to jedno zdanie pod listą („Nie dla 3 osób: Gomoku, Statki (tylko 2 os.)”).
Na dole leży `StickyBar`, w tym samym miejscu co „Zagraj” na ekranie gry: u gospodarza wypełniona „Szybka seria”, jedyna główna akcja lobby, u gościa podpowiedź, kto wybiera grę.
Ekran wybranej gry nie ma kafli: nazwa gry to tytuł `text-3xl` jak w Turnieju, a lista graczy leży wprost na tle. Nagłówek listy liczy gotowość gości („Gotowość 2/3”, sam gospodarz bez licznika), bo gospodarz niczego nie zgłasza i ma tylko koronę.
Tło w kolorze gracza i znak ✓ dostaje wiersz po zgłoszeniu gotowości; wiersz gościa, który jeszcze nie zgłosił, ma cienki obrys `line` i słowo „czeka” (przerywany obrys zostaje dla rozłączonych). Kolory są zwinięte jak w lobby: własna kropka z ołówkiem to osobny przycisk 48 px, który rozwija je pod wierszem, a wybór koloru zwija.
Gość po zgłoszeniu ma w `StickyBar` status „Zgłoszone, czekamy na start” bez nicku i osobne „Cofnij” z obrysem. Podpowiedź o przenoszeniu graczy widać u gospodarza tylko wtedy, gdy ktoś ogląda.
Życzenia gości to kropki ich kolorów w rogu kafla gry (`WishMarks`), z nickami dla czytników ekranu; własny wybór gościa jest zaznaczony jak wybrana gra.

### 3.3 Ekran instrukcji mini-gry (`Intro` w `ui.tsx`)

Kafel wyśrodkowany w pionie: animowany podgląd 128 px na tle `bg`, trzy punkty z ikonami (czas, zadanie, punktacja),
przycisk i wyciszona linia odliczania. Gracz rozumie grę w 3 sekundy, bo podgląd pokazuje ją w ruchu, a tekst ma trzy linie.

Przy 2+ grających przycisk to „Gotowy” (po kliknięciu znika, zostaje „Czekamy na pozostałych”), a lista pod spodem pokazuje „gotowy” albo „czyta zasady” przy każdym graczu.
Gdy wszyscy są gotowi albo minie czas, na podglądzie pojawia się duże 3-2-1 (`intro-count`, `stone-pop` co sekundę), a gra rusza u wszystkich razem.
Solo ma „Start” i nie odlicza; obserwator widzi listę i odliczanie bez przycisku.

Do skopiowania: stały szkielet zamiast dowolnego opisu; ikony `fg-muted` w roli wypunktowania.

### 3.4 Nagłówek partii i pasek statystyk (`Game.tsx`, `Stats` w `ui.tsx`)

Status gry w kolorze gracza, pod nim kropki graczy, cienki pasek limitu (6 px, pigułka) i sekundy mono;
tło strony przyjmuje ten sam odcień przez `--ambient`. Niżej `Stats`: trzy liczby mono 18 px, każda pod własnym `.label`,
skrajne wyrównane do krawędzi. Pole gry zajmuje całą resztę ekranu i jest jedyną dużą plamą koloru.
W zwiniętym nagłówku (w partii) pasek limitu stoi w jednym wierszu z kropkami, dopóki ma co najmniej 128 px (`min-w-32`); przy 5-6 kropkach na 360 px
przechodzi do własnego wiersza pod nimi, zamiast kurczyć się do kropki.

Do skopiowania: kolor gracza niesie stan (czyja tura, ile czasu), interfejs wokół zostaje szary; liczby zawsze z etykietą i `tabular-nums`.

### 3.5 Siatka mini-gier (`MiniGameGrid` w `MiniGames.tsx`)

Trzy kolumny małych kafli (10 px, min. 80 px wysokości, tło `raised` bez obrysu, bo 30 ramek rysowało szkielet zamiast listy; obrys pojawia się dopiero pod kursorem i przy zaznaczeniu): nieruchoma pierwsza klatka podglądu gry (klasa `.still`; gra z nieczytelną klatką ma ikonę), nazwa 14 px, a linia mono na dole tylko przy rozegranej grze („2. miejsce”). Animuje się tylko podgląd wybranego kafla. Pięć grup po sześć gier to dwa pełne rzędy, bez kafla samego w rzędzie.
W pokoju z 2+ osobami nad grupami stoją do trzech większych kart „Dla was teraz” (podgląd, nazwa, powód jedną linią `fg-muted`); nie mają własnego koloru, wybrana dostaje obrys jak kafel.
Grupy rozdziela zwykły wyciszony nagłówek (Satoshi 14 px, `fg-muted`), bez ramek. Pierwsze miejsce gracza świeci jego kolorem i jest jedynym kolorem w całej siatce.

Do skopiowania: przy dużej liczbie elementów kolor zostaje dla wyjątków, a porządek robi siatka i stała pozycja podpisu.

### 3.6 Wynik po partii (`ResultHero` w `ui.tsx`, układ w `Game.tsx`)

Po partii z ludźmi największy tekst ekranu to tytuł wyniku (Satoshi 30 px, kolor zwycięzcy; „Remis” neutralny). Pod nim kafel z miejscami: numer mono, kropka koloru, nick,
po prawej jedna liczba mono i niżej, mniejszą szarą linią, różnica do osoby wyżej („o 179 ms”). Pod wierszami jedna szara linia najlepszej chwili („Najlepsza runda: Ola, Gdańsk, 4 km”).
Panel rekordów pod spodem składa się do jednej linii, a pełny wraca tylko przy rekordzie, awansie albo pierwszym wyniku; jego „N. miejsce” jest wtedy mniejsze (24 px), żeby nie przebijało tytułu.
Akcje po partii: „Rewanż” i „Inna gra” obok siebie, pod nimi mała akcja „Do lobby” tylko u gospodarza (trzy przyciski w jednym rzędzie ucinały napisy na 360 px). „Inna gra” zastępuje je kartami głosowania (`VoteCards`: trzy w rzędzie, ikona gry, nazwa, kropki głosujących w ich kolorach, własny wybór z obrysem w kolorze gracza, pola min. 48 px); obserwator widzi karty bez dotyku z napisem „Głosują gracze”.
Własny ekran końcowy gry leży pod „Szczegóły” (przycisk 48 px, zwinięty), a akcje „Rewanż” i „Do lobby” zostają w przyklejonym pasku. Solo bohatera nie ma.
Przy 3+ graczach wiersze odsłaniają się od ostatniego co 0,6 s, tytuł na końcu; w tym czasie rząd kropek i pigułki graczy są niewidoczne, żeby nie zdradzały zwycięzcy.
Sprawdzone na 360×640 przy 2 i 6 graczach, z obserwatorem i długim nickiem (zawija się, „(ty)” schodzi do drugiej linii). Kampus Tour ma własny tytuł, a wiersze stoją pod nim w podsumowaniu.

## 4. Stany

Stan pokazują obrys, przezroczystość i waga ikony, nie nowy kolor. Opis odpowiada temu, co jest w kodzie.
Natywne kontrolki są ciemne (`color-scheme: dark` w `html` i w `index.html`). Liczba albo ikona z opisem dla czytnika to `span`
z `role="img"` i `aria-label`; ozdoby mają `aria-hidden`; pole gry bez tekstu (Balon, Za zasłoną, siatki) to przycisk z nazwą.
Podpowiedź wykresu zostaje po dotknięciu, mysz chowa ją po zjechaniu z wykresu.

| Stan | Wygląd | Przykład |
|---|---|---|
| focus (klawiatura) | obrys 2 px `accent`, odsunięty o 2 px | `.btn`, `.field`, suwak koloru |
| pole w edycji | ramka `accent` zamiast `line-hover` | kod pokoju, nick |
| przycisk nieaktywny | krycie 40%, bez reakcji na dotyk | akcje ekranu głównego w trakcie „Łączenie…” |
| kafel zaznaczony | ramka `accent`, tło `accent-soft`, ikona `fill`, `aria-pressed` | wybrana gra w lobby |
| kafel przygaszony, ale do wybrania | krycie 60%, podpis mówi dlaczego („brakuje 1 gracza”) | gra, do której jest za mało osób |
| turniej: losowo | zwykły kafel `surface`, min. 72 px | stan domyślny każdej gry |
| turniej: na pewno | obrys 2 px i tło 12% w kolorze autora, ikona `fill`, znaczek i kropka autora w rogu | dotknięcie przy przełączniku „Na pewno” |
| turniej: bez | krycie 60%, znak zakazu i kropka autora w rogu, nazwa przekreślona | dotknięcie przy przełączniku „Wyklucz” |
| wybrany kolor gracza | obrys 2 px `fg`, odsunięty o 2 px | próbki koloru w lobby |
| ładowanie | tekst przycisku zmienia się na czasownik z wielokropkiem, wszystkie akcje ekranu nieaktywne; bez spinnera. Ekran bez przycisku pokazuje sam czasownik w `fg-muted` (`role="status"`) | „Łączenie…”, „Tworzenie…”, „Uruchamianie…”, „Wczytywanie…” |
| brak odpowiedzi serwera | jedno zdanie `fg-muted` zamiast listy; nigdy pusta lista ani „nie grane” | „Nie udało się wczytać rekordów.” |
| pokój zamknięty | kafel z ikoną `Info` nad sekcjami ekranu głównego (`role="status"`), nie błąd pola kodu; znika przy następnej próbie | „Połączenie z pokojem zostało zamknięte.” |
| stan pusty | jedno zdanie `fg-muted` w miejscu treści, bez ilustracji | „Zdobądź pierwszy wynik dnia”, „nie grane” |
| błąd formularza | ikona i tekst 14 px w `warning` pod polem (`role="alert"`); ramka i obrys focusu pola też w `warning`, zamiast akcentu | zły kod pokoju (`Problem` w `Home.tsx`) |
| lider rankingu | korona `fill`: w `gold` przy cudzym rekordzie (i własnym bez koloru gracza), w kolorze gracza przy własnym | ekran „Rekordy”, rankingi wygranych |
| karta gry w „Rekordach” | ikona w kafelku (u lidera w kolorze gracza), nazwa i lider po lewej, rekord dużą liczbą mono po prawej, pod nim przewaga, strata („brakuje …”) albo chip „łatwy łup” / „nie grane”; „Do pobicia” od najbliższych rekordów, nad listą karta „Najbliżej rekordu” z „Zagraj” | ekran „Rekordy” |
| bodziec w grze na refleks | przed sygnałem pole `surface` z szarym napisem, sygnał to `success` z ciemnym napisem, bez przejścia | „Czekaj…” i „Teraz!” w Refleksie |
| utrata połączenia (ja) | pasek `accent-soft` z ikoną na górze ekranu | „Łączenie ponownie…” |
| gracz rozłączony | kropka z kryciem 40% i słowo „rozłączony”; w partii przerywany obrys zamiast pierścienia (pigułka gracza: przerywana ramka); nick zostaje w pełnym kolorze | `PlayerDots`, `GameDots`, lista graczy w lobby |
| gracz czyta zasady | kropka z kryciem 40%, pierścień zostaje | `GameDots` na ekranie instrukcji |
| gracz gotowy | znaczek w kropce | `PlayerDots` w górnym pasku |
| postęp gracza | pierścień wokół kropki w jego kolorze, pełny po oddaniu wyniku | `GameDots` w partii |
| to ja | kreska pod kropką, „(ty)” przy nicku | `GameDots`, tabele wyników |
| koniec czasu | sekundy w `warning` przez ostatnie 10 s | pasek limitu |

Każdy stan, który coś blokuje, tłumaczy się podpisem; samo przygaszenie nie wystarcza. Przykłady: „Tryb wybiera gospodarz.” u gościa,
„Najmniej 3 gry w turnieju.” przy granicy liczby gier, „Najwyżej 180°” pod polem odpowiedzi (`aria-invalid`), „Wybierz puste pole” nad nieaktywną
klawiaturą Sudoku, powód braku ruchu po dotknięciu pionka w Chińczyku, „Swoich nie oceniasz.” przy własnych odpowiedziach w Państwach-miastach (krycie 60%).
Stan pusty mówi, czemu jest pusto: „Za krótka partia na ciekawostki.”, w turnieju solo „Rozegrane gry: N/M” zamiast tabeli punktów.

## 5. Zasady, które z tego wynikają

- **Akcent jest rzadki.** Jeden wypełniony przycisk platformy na ekranie; znak aplikacji może zachować akcent,
  bo identyfikuje markę, nie proponuje kolejnej czynności. Link w tekście to `fg-muted` z podkreśleniem.
- **Akcent należy do platformy, kolor gracza do partii.** Wypełniony akcentem jest przycisk, który prowadzi przez aplikację
  („Zagraj”, „Start”, gotowość, „Rewanż”, „Dalej” między grami turnieju, „Jeszcze raz”). Akcja w trakcie partii („Zatwierdź”, „Gotowe”,
  „Rzuć”, „Zgarnij”, „Dalej” między rundami partii, gotowość rozstawienia w Statkach) jest wypełniona kolorem gracza z tekstem `bg`.
  Wspólny kontrakt to `.btn` + `.btn-player`: kolor gracza przekazany przez komponent stanowi tło,
  tekst korzysta z `bg`, a rozmiar, focus, stan nieaktywny i reakcja na dotyk pochodzą z `.btn`.
  Klasa współdzieli wygląd, nie zmienia znaczenia akcji ani ról tokenów.
- **Kolor nigdy nie jest jedynym sygnałem.** Błąd ma ikonę i tekst, bodziec ma napis i skok jasności, stan nieaktywny ma podpis.
- **Kolor znaczy.** Role tokenów określa tabela w §2; kolor gracza wskazuje właściciela lub jego akcję.
- **Obrys przed wypełnieniem.** Karty, przyciski drugorzędne i pola mają obrys 1 px w `line`; pełne tło dostaje tylko to, co ma przyciągać.
- **Liczby są mono.** Kod, wynik, czas, miejsce i licznik idą Geist Mono z `tabular-nums`, żeby nie skakały przy zmianie.
  Wyjątek: liczba w zdaniu narracji może zostać Satoshi (ZASADY §4). Jednostka wspólna dla kolumny idzie do nagłówka („pkt” w tabeli turnieju).
  Liczby nad polem gry to zawsze pasek `Stats`, tabela rund po partii to `RoundTable`, wyniki z kolumnami to `ScoreTable` (wszystkie w `ui.tsx`; Odcień z parami próbek to wyjątek).
- **Podpis to `.label`.** Nagłówek nad blokiem (kaflem, sekcją ekranu) i etykieta liczby to `.label`: Satoshi 13 px `fg-muted` w zwykłej wielkości liter,
  bez wersalików i rozstrzelenia, nigdy pogrubiony Satoshi 16 px. Mono zostaje wyłącznie dla kodów, czasów i wyników.
  Grupy wewnątrz jednej listy (kategorie w siatce mini-gier, sekcje ekranu „Rekordy”) mają zwykły Satoshi 14 px `fg-muted`.
- **Zasady są pod ręką, nie na wierzchu.** „Jak grać” to zwinięte `<details>` w kaflu gry, pod opisem (`summary` min. 48 px, kreska `line` nad nim) i ikona „?” 48 px w nagłówku partii,
  która otwiera natywny `<dialog>` (tytuł z nazwą gry, X, tło zamyka, treść przewija się w środku). Nigdy nie otwiera się sama; sekcje `.label`, kolory z tokenów.
- **Ruch tłumaczy, nie zdobi.** Poświata jest nieruchoma, animacja pokazuje tylko to, co się właśnie stało (szczegóły: `ZASADY.md`, sekcja 5).
- **Tylko ciemny motyw, teksty po polsku, bez em-dashy, z przecinkiem dziesiętnym.**

## 6. Wyjątki i rozbieżności

**Listy poza partią** (np. ekran główny, wybór gry, ustawienia i rekordy) mogą przewijać się pionowo.
Nie muszą w całości mieścić się w 640 px; dolna akcja pozostaje dostępna w `StickyBar`, a edytowane pole nie znika
pod klawiaturą. Wymóg 360×640 dotyczy ekranu partii. Nie znosi to zakazu poziomego przewijania ani wymogów pól dotykowych
z [ZASADY.md §4](ZASADY.md#4-spójność-wyglądu); lokalne wyjątki formularzy i wyników w partii są rozliczane osobno.

Świadome wyjątki od zasad z sekcji 5:

- **Gęste plansze** mają pola poniżej 48 px tylko z wyborem i potwierdzeniem (ZASADY §4). Pierwsze dotknięcie wybiera,
  przycisk min. 48 px w kolorze gracza nazywa wybór i wysyła ruch, drugie dotknięcie tego samego pola też wysyła.
  Gomoku (15×15, pole ~22 px): „Postaw na H8”. Statki (do 12×12, ~23 px): „Strzel w G3”.
  Chińczyk (11×11, ~29 px): kostka obok „Wyjdź na start” / „Rusz o 4 pola” / „Wejdź do domku”, przy biciu „… i zbij”.
  Labirynt (do 9×9, ~34 px, plansza równo z kafelkiem nagłówka, żeby dwurzędowy pasek akcji zmieścił się w 640 px):
  duch pionka i „Idź w górę” / „Przeskocz w lewo”; ścianka: podgląd i „Postaw”.
  Kropki i kreski (do 7×7 kwadratów, romby między kropkami ~41 px, bez przewijania): wybrana kreska jako podgląd w kolorze gracza i „Postaw kreskę A1-B1”.
  Pomiar 360×640 (P4-036): każdy przycisk potwierdzenia ma 56 px, obserwator nie ma aktywnych pól.
  Memory, pola Kampus Tour i gry na czas tego wyjątku nie dostają.
- **Kolory i kształty będące treścią gry** nie są interfejsem i nie muszą pochodzić z tokenów ani skali: pola Sekwencji, napisy Koloru liter,
  figury Innego elementu, figury Obrotu, próbki Odcienia, grupy i rogi pól w Kampus Tour (`CORNERS`, jedno źródło kolorów rogów),
  gradient oceny odcinków w Kole (zielony → czerwony). Wyjątek dotyczy tylko tej treści, nie dowolnych ozdób wokół niej.
- **Suwaki Odcienia i Roku**: uchwyt suwaka ma promień 6 px, obwódkę `fg` i obrys `bg`, żeby był widoczny na każdej barwie toru.
- **Promień 4 px**: odznaka turnieju przy kropce gracza, pola planszy Kampus Tour (32 pola w małej skali) i małe karty Sabotażu; poza tym tylko 20 / 10 / 999 px.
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

Układy ekranów, które trzeba zachować (pomiary z odbiorów P4-006 do P4-037 są w historii gita):

- **Statki**: rozstawianie ma „Obróć”, „Losuj” i „Zgłaszam gotowość” w jednym wierszu. W bitwie aktywna plansza jest duża u góry
  razem z akcją (obrońca i obserwator: ostrzeliwana plansza). Mała plansza drugiej floty (3/5 szerokości) może leżeć poniżej 640 px
  i dochodzi się do niej przewinięciem, bo przy obu planszach naraz miałaby pole około 6 px; pasek bitwy nie jest przyklejony, więc nic jej nie zasłania.
- **Chińczyk**: „Rzuć” albo kostka z „Rusz…” pod planszą. Kafelek pokazuje najwyżej linię rzutu i komunikat;
  „X rzuca kostką…” tylko bez komunikatu, bo kto ma ruch, mówi nagłówek.
- **Gomoku**: po końcu cała plansza zostaje nad „Rewanż”, a wyniki przewijają się jak w ZASADY §4.
- **Memory**: wszystkie rozmiary mieszczą planszę i instrukcję na 360×640 przy zwiniętym nagłówku, także u obserwatora i z długimi nickami.
- **Kalambury**: w fazie rysowania rozmiar kwadratowego płótna wynika z rzeczywistego miejsca pod własnym nagłówkiem i listą graczy,
  z zachowaniem miejsca na kontrolki danej roli i dolny margines. Zmiany wysokości nagłówka, czatu i widocznego obszaru aktualizują pomiar.
  Strzały widzą wszyscy, także rysujący (na ekranie niższym niż 720 px jeden, żeby nie zabierać płótna); ich blok ma stałą wysokość. Pole, wysyłka i „Pasuję” (drugie dotknięcie: „Na pewno?”) są w jednym wierszu.
  Przy otwartej klawiaturze zgadujący widzi hasło, czas, rysunek, ostatni strzał, pole i wysyłkę, a „Pasuję” chowa się do zamknięcia klawiatury; minimalny bok płótna to 48 px.
  Odsłona rundy mieści się bez przewijania: duże hasło z podpisem „to było” i liczbą trafień, płótno w miejscu, które zostaje po tabeli, jedna tabela (suma i punkty tej rundy, bez zer), bez kropek w nagłówku. Pusty rysunek to wiersz „Bez rysunku”. Pasek czasu odsłony jest neutralny, bez ostrzegania.
- **Sabotaż**: rywale stoją w jednym rzędzie w kolejności tury od gracza (własnego kafla nie ma), stosy to koszulki kart, a na środku jest stół: wachlarz zakrytych kart w kolorach właścicieli z liczbą na odznace (nie trzeba liczyć), deklaracja i odkryte karty.
  Przejście i Pułapka w ręce mają ten sam neutralny wygląd, żeby sąsiad nie rozpoznał ich kątem oka. Ręki nie ma po zamknięciu dokładania, a bez wyboru miejsce na zatwierdzenie stoi puste, zamiast nieaktywnego przycisku.
  Świeżo rozstrzygnięta runda pokazuje nowe karty po kolei (`stone-pop`, odstęp 350 ms, razem najwyżej 1,5 s), potem werdykt; dotknięcie stawia całość od razu. Kończąca Pułapka jest wypełniona kolorem właściciela.
- **Narysuj koło**: aktywne płótno pozostaje kwadratowe i mieści się w wysokości pozostałej po nagłówku, statystykach, komunikacie i dolnym marginesie.
  Miejsce na zakończenie prób jest zarezerwowane od startu, dzięki czemu pierwsza oceniona próba nie zmienia rozmiaru pola.
  Współrzędne i ocena rysunku pozostają niezależne od rozmiaru.
- **Państwa-miasta** (fizyczny odbiór U02 otwarty, lokalny wyjątek przewijania z ZASADY §4): formularz to jedna kartka z liniami: etykieta obok pola (wiersz 56 px), bez ramek pól, aktywny wiersz z belką w kolorze gracza. Na 360×640 bez klawiatury mieści się bez przewijania, przy klawiaturze przewija się wewnątrz listy,
  a dolne STOP/Dalej pozostają poza tą listą. Wypełnione jest tylko STOP przy komplecie poprawnych odpowiedzi; STOP przy niepełnej kartce wymaga drugiego dotknięcia w 3 s („Na pewno? Brakuje N”), bo ucina czas wszystkim. Po cudzym STOP przycisk to od razu „Gotowe”. Po zmianie widocznej wysokości aktywne pole jest przewijane po przeliczeniu układu.
  Głosowanie i podsumowanie mają osobną tabelę na kategorię przy 4+ osobach, z graczami w wierszach; przy 2/3 zachowują zwartą tabelę.
  Pełne nicki i odpowiedzi mogą łamać się w wierszach; brak poziomego przewijania, cele głosu minimum 48 px.
- **Wyniki**: wspólny ekran końcowy umieszcza OverActions/NextActions w StickyBar. Rysunki, rekordy i tabela turnieju mogą przewijać się pionowo
  w naturalnych rozmiarach; przyciski są dostępne od razu, a na końcu przewijania ostatni wiersz leży nad paskiem.
  Solo ma Jeszcze raz/Wyjdź; między grami turnieju Dalej/Zakończ turniej (dla gospodarza), a finał Rewanż/Do lobby. Własny poziomy układ Kampus Tour pozostaje osobny.
- **Kampus Tour, środek planszy**: stały wiersz rundy i limitu, status, akcje oraz ostatni wpis logu; dłuższy opis może przewijać się w pozostałym miejscu.
  „Rozbuduj pole” otwiera szczegóły bieżącego pola z poziomami w dwóch kolumnach, żeby decyzje miały 48 px na ekranie po zoom sceny.
  Podsumowanie ma ograniczoną wysokość, przewijaną treść i stałe akcje; po jego otwarciu akcje planszy nie są renderowane drugi raz.
  Panele pokazują wygrane, obserwator ma „Oglądasz”. Pełne nicki wykresu pozostają w legendzie i tytułach etykiet; krótkie etykiety przy końcach linii nie nachodzą na statystyki.
- **Kampus Tour, pokaz ruchu**: turlanie rozpoczyna rzeczywisty rzut rozpoznany w istniejącym widoku, łącznie z kolejnym dubletem o identycznych oczkach
  i rzutem w Kolokwium bez przesunięcia. MPK i karta przestawiają pionek bez turlania. Nakładka „Dotknij, aby przejść do decyzji” kończy pokaz
  jednym dotknięciem, bez wysyłania ruchu; decyzję wybiera dopiero następne. Nowa wiadomość zastępuje poprzedni pokaz; refresh i reduced motion pokazują od razu stan serwera.

Do decyzji (nie jest wzorem dla nowych ekranów): mini-gry wymagają osobnego odbioru na 360×640; nie zakładamy, że każda mieści się w 640 px.
