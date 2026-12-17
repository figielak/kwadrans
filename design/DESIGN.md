# DESIGN.md: styl G „Ciepłe drewno”

Docelowy styl wizualny Kwadransa po rebrandingu: jak ma wyglądać i dlaczego. Opis powstał z klikalnej makiety
w tym folderze (`G/index.html`), sprawdzonej na 360×640 i na szerokim ekranie.

Ten plik opisuje styl, którego jeszcze nie ma w aplikacji. Obecny wygląd opisuje `DESIGN.md` w katalogu głównym;
przy wdrożeniu ten plik go zastąpi, a tokeny trafią do `apps/web/src/index.css`. Jedynym katalogiem tokenów, ich ról
i skali promieni jest sekcja 2. Implementacja w makiecie: `G/style.css` (wygląd), `shared/base.css` (układ), `shared/app.js` (znaczniki).

Reguły odbioru gry (pola dotykowe, czasy animacji, wibracje) są w [ZASADY.md](../ZASADY.md), sekcje 4 i 5; przy sprzeczności obowiązują ZASADY.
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
| `fg-subtle` | `#8a7766` | tylko nieistotne detale: separatory „·”, znalezione liczby (3,9:1, poniżej progu tekstu) |
| `accent` | `#ff9e80` | główna akcja platformy, focus, znak aplikacji, linki, seria dni, odliczanie 3-2-1 (8,2:1 na `surface`) |
| `accent-ink` | `#2b120a` | tekst na akcencie (8,8:1) |
| `accent-soft` | akcent 12% | tło serii dni, ikony gry na ekranie gry, wygranej opcji głosowania, podświetlenie w podglądzie |
| `warning` | `#ff4d6d` | pasek i ramka ostrzeżenia (ostatnie sekundy), zawsze z ikoną albo tekstem |
| `warning-text` | `#ff8399` | tekst i ikona ostrzeżenia, pomyłka, „znoszą się” (7,0:1 na `surface`) |
| `warning-soft` | `warning` 14% | tło pigułki czasu w ostatnich sekundach i błędnie dotkniętego pola |
| `success` | `#7ee0c3` | gotowość, „Nowy rekord!” (10,5:1) |
| `gold` | `#f2c14e` | korona lidera (tylko korona, nie tekst ani tła) |

Papier (tylko gry karciane, patrz 3.4):

| Token | Wartość | Rola |
|---|---|---|
| `paper` | `#efe2c8` + delikatny szum | lico karty: nagroda, karty w ręce, odsłonięte karty |
| `paper-edge` | `#b49c74` | grubość karty (cień 3 px pod spodem) i wewnętrzna ramka karty nagrody |
| `paper-ink` | `#26180f` | tekst na karcie (13,4:1) |
| kara na papierze | `#b3203f` | wartość i ramka ujemnej nagrody (5,1:1), zawsze z ikoną i słowem „Kara” |

Kolory graczy to dane, nie dekoracja (`PLAYER_COLORS` w `lobby.ts`, bez zmian): `#3b9eff`, `#ffc53d`, `#46a758`, `#8e7cff`, `#0ac5b3`, `#f76fbe`.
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
  16 px (przyciski ikon, emotki, toast), 14 px (chipy graczy, statystyki, pola Schultego, ikony w kwadracie), 10 px (karty papierowe, komórki podglądu), 6 px (małe karty: koszulki i odkryte karty Sabotażu, karty szlaku Wyprawy), 999 px (seria dni, kropki, plakietki).
- Awatary to zaokrąglone kwadraty w kolorze gracza z inicjałem (56 px w lobby, 36 px na listach, 22 px w głosowaniu). Koło tylko dla własnego awatara w nagłówku startu i dla kropek.
- Jedna kolumna, margines boczny 16 px, odstęp między blokami 14 px, między kaflami 8 px, wnętrze kafla 12-16 px.
- Przyciski mają 54 px, każde pole dotykowe co najmniej 48 px; akcje leżą w tacy, w zasięgu kciuka.
- Cieni nie ma, z dwoma wyjątkami: papierowe karty (grubość karty i miękki cień) oraz wybrana karta w ręce, która się unosi.
- Ikony Phosphor: `regular` domyślnie, `fill` dla korony, serii dni, trofeum i gotowości; 20-22 px w przyciskach i kaflach.

## 3. Wzorcowe sekcje

Te fragmenty makiety najlepiej oddają styl. Nowy ekran powinien wyglądać jak ich rodzeństwo.

### 3.1 Ekran główny i taca (`#home`)

Nagłówek: znak (kwadrat 24 px w `raised` z ćwiartką akcentu w prawym górnym rogu) i „kwadrans” małymi literami, po prawej okrągły awatar gracza.
Sekcja „Ze znajomymi” stoi na górze: wiersze „Wróć do …” (ikona historii, kod mono, separator `line` pod spodem), podpis „Masz kod od znajomych?” i cztery pola kodu 60 px
w `surface` (wypełnione przechodzi w `raised`, aktywne ma wewnętrzny obrys 2 px w akcencie). Ostatni znak dołącza od razu.
„Sam”: wyzwanie dnia to kafel `raised` 72 px z ikoną gry, podpisem, nazwą i pigułką serii (`accent` na `accent-soft`); pod nim „Losowa gra” i link „Wszystkie mini-gry (30)” w akcencie.
Taca: „Rekordy” jako wąski przycisk z obrysem (ikona nad napisem) i wypełnione „Utwórz pokój” na resztę szerokości. Przy pełnym kodzie „Utwórz pokój” traci wypełnienie, a wypełnione jest „Dołącz”.

Do skopiowania: jedna wypełniona akcja i zawsze w tacy; kafel tylko dla tego, co ma się wyróżniać.

### 3.2 Lobby (`#lobby`)

Kod pokoju jest plakatem: mono 46 px na środku nagłówka, nad nim mały podpis, po bokach „Wróć” i „Udostępnij”.
Gracze to rząd zaokrąglonych kwadratów 56 px (pięć kolumn, ostatnia to przerywane „Zaproś”). Gospodarz ma koronę `gold` w kółku `bg` w rogu awatara.
Własny awatar ma pierścień w swoim kolorze; dotknięcie rozwija pod rzędem próbki wolnych kolorów (48 px, wybrana z pierścieniem `fg`).
Nowy gracz wjeżdża krótką animacją. Pod rzędem pigułka pojedynku `surface` („Ty : Ola 7:4”, kropki w kolorach, wynik mono).
Gry to siatka 3×2 kafli `surface` 92 px: ikona u góry, nazwa i zakres osób mono na dole, bez koloru na grę.
Taca: „Start” z obrysem i wypełniona „Szybka seria”.

Do skopiowania: gdy ekran ma jedną informację do przekazania (kod), powiększ ją; reszta zostaje w ciszy brązu.

### 3.3 Nagłówek partii, statystyki i pasek czasu (`#schulte`)

Nagłówek: „Przerwij” (X), nazwa gry, po prawej pigułka czasu mono w `surface`. W ostatnich 10 s pigułka dostaje ikonę ostrzeżenia, tło `warning-soft`,
obrys `warning` i tekst `warning-text`.
Statystyki to trzy osobne kafle `surface` 14 px (podpis 11 px `fg-muted`, liczba mono 18 px), błędy z ikoną X w `warning-text`.
Postęp rywali to jedna wyciszona linia nad polem gry (kropki w kolorach, liczby mono), postęp gracza to pasek 8 px w jego kolorze pod polem gry.
Pola Schultego są płaskie (`raised`, 56 px); znalezione stają się puste z obrysem `line` i liczbą `fg-subtle`, pomyłka to krótkie drżenie i `warning-soft`.

Do skopiowania: kolor gracza niesie postęp i czas, interfejs wokół zostaje brązowy; liczby zawsze z podpisem i `tabular-nums`.

### 3.4 Gra karciana: papierowe karty (`#licytacja`)

Jedyne miejsce z fizyczną materią. Karty mają lico `paper` z szumem, grubość 3 px w `paper-edge` i miękki cień, tekst `paper-ink`.
Karta nagrody (96×124 px) jest lekko przekręcona (−2°), ma ramkę z papieru i wewnętrzną linię `paper-edge`; kara ma tę samą kartę z czerwoną linią, ikoną i słowem „Kara”.
Ręka to siatka 5×3 kart 52 px. Wybrana karta unosi się o 6 px z pierścieniem w kolorze gracza; zagrana zostawia wgłębienie w stole; po „Gotowe” reszta ręki ciemnieje.
Nad ręką chipy graczy (`surface`, punkty mono) z ptaszkiem `success` u gotowych; obrys chipa przyjmuje kolor gracza w 45%.
Odsłona: cztery karty z paskiem 8 px w kolorze właściciela odwracają się kolejno co 90 ms; zniesione pary są przyciemnione i przekrzywione z podpisem „znoszą się”,
wygrana karta ma pierścień i poświatę w kolorze zwycięzcy, a jego chip pokazuje przyrost punktów.
„Gotowe” i „Dalej” między rundami są wypełnione kolorem gracza (akcja w partii), po zatwierdzeniu taca pokazuje notkę „Czekasz na: Bartek i Zuza”.

Do skopiowania: papier tylko tam, gdzie gra naprawdę dotyczy kart (Licytacja, Sabotaż, Memory); plansze i gry na czas zostają płaskie.

### 3.5 Wynik po partii (`#wyniki`)

Zwycięzca to wielki wiersz 64 px wypełniony jego kolorem (nick 20 px 800, wynik mono 22 px, tekst `bg`), pozostali to zwykłe wiersze 44 px
(miejsce mono `fg-muted`, kropka, nick, wynik); mój wiersz ma wewnętrzny obrys w moim kolorze.
Panel rekordu (`surface`, 20 px): plakietka „Nowy rekord!” obrysowana `success`, „3. miejsce wszech czasów”, potem linie z ikonami:
„Do Oli brakuje 1,4 s”, lider z koroną `gold`, rekord stołu z kropką. Niżej jedna wyciszona linia wieczoru i rząd sześciu emotek 48 px.
Taca ma dwa rzędy: „Inna gra” i „Do lobby” z obrysem, pod nimi wypełniony „Rewanż” na całą szerokość. Solo: „Wyjdź” i „Jeszcze raz”.

Do skopiowania: wynik ma jednego bohatera w kolorze zwycięzcy; reszta ekranu nie konkuruje z nim kolorem.

### 3.6 Podsumowanie wieczoru (`#wieczor`)

Ekran do udostępnienia. Medal: kwadrat 56 px w kolorze mistrza z trofeum, podpis „Mistrz wieczoru”, imię 40 px w kolorze mistrza, linia mono „9 partii · 2 h 14 min”.
Tabela to podium: słupki w kolorach graczy rosnące od dołu, punkty mono nad słupkiem, nick pod nim.
Tytuły wieczoru to kafle `surface` z paskiem 4 px w kolorze bohatera po lewej, ikoną w kwadracie, podpisem i nickiem w jego kolorze.
Taca: „Na start” z obrysem i wypełnione „Udostępnij”.

### 3.7 Rekordy (`#rekordy`)

Tytuł do lewej, trzy sekcje z licznikiem mono („Twoje rekordy 2”, „Do pobicia 4”, „Jeszcze nie grane 3”), potem „Ranking wygranych”.
Każda gra to akordeon w kaflu `surface` (otwarty jeden naraz): ikona w kwadracie `raised`, nazwa, lider z koroną i wynikiem mono, po prawej „Ty: 3.” w moim kolorze, strzałka.
Rozwinięty: pięć wierszy z separatorami `line`, mój wiersz w moim kolorze, jedno zdanie straty („Do Oli brakuje 2,9 s”) i „Pobij” z obrysem.

## 4. Stany

| Stan | Wygląd | Przykład |
|---|---|---|
| focus (klawiatura) | obrys 2 px `accent` | przyciski, pola |
| pole w edycji | wewnętrzny obrys 2 px `accent` | pole kodu |
| przycisk nieaktywny | krycie 40%, bez reakcji na dotyk, podpis mówi dlaczego | „Gotowe” bez wybranej karty |
| naciśnięcie | skala 0,98 (przycisk), 0,9 (emotka) | każdy przycisk |
| czekamy na mnie | poświata i ramka 3 px w moim kolorze dookoła ekranu | wybór karty w Licytacji |
| czekam na innych | notka w tacy (`raised`, ikona klepsydry w akcencie, nicki pogrubione) | „Czekasz na: Bartek i Zuza” |
| gracz gotowy | ptaszek `success` i obrys chipa w jego kolorze | chipy Licytacji, lista na ekranie gry |
| wybrany element gracza | wypełnienie albo pierścień w kolorze gracza | wybrana karta, własny głos, własny awatar |
| wybrana opcja głosowania | obrys 2 px w kolorze gracza; wygrana: obrys akcentu i tło akcentu 14%, pozostałe krycie 40% | „Inna gra” |
| ostatnie sekundy | `warning-soft`, obrys `warning`, ikona i tekst `warning-text`; pasek czasu w `warning` | pigułka czasu, pasek wyboru karty |
| pomyłka | krótkie drżenie, tło `warning-soft`, licznik błędów z ikoną X | pole Schultego |
| znalezione / zużyte | puste pole z obrysem `line` i liczbą `fg-subtle`; zagrana karta jako wgłębienie | Schulte, ręka Licytacji |
| nowy rekord | plakietka z obrysem `success` i ikoną iskry, wjeżdża raz | panel rekordu |
| lider | korona `fill` w `gold` | rekordy, lista mini-gier, instrukcja |
| wolne miejsce | przerywany obrys `#6b5646`, ikona `fg-muted` | „Zaproś” |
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
- **Papier tylko dla kart.** Fizyczna materia (szum, grubość, cień) jest zarezerwowana dla gier karcianych, żeby karta była czymś szczególnym.
- **Ruch tłumaczy, nie zdobi.** Animacja pokazuje tylko to, co się właśnie stało, i trwa najwyżej 0,6 s (wejście gracza, odwrócenie kart, wzrost słupków podium).
  Poświata jest nieruchoma; `prefers-reduced-motion` wyłącza animacje.
- **Tylko ciemny motyw, teksty po polsku, bez em-dashy, z przecinkiem dziesiętnym.**

## 6. Wdrożenie i różnice względem obecnej aplikacji

Co się zmienia przy przejściu z obecnego stylu:

| Obecnie | Styl G |
|---|---|
| tło `#0e0e10`, chłodne szarości | ciepły brąz `#1a1411`, `#261d18`, `#33271f` |
| akcent czerwony `#ff2445` | brzoskwinia `#ff9e80`, tekst na niej `#2b120a` |
| Satoshi + Geist Mono | Bricolage Grotesque + Martian Mono (Google Fonts, warianty 400-800) |
| kafle szklane z blur i obrysem 1 px | kafle pełne, bez obrysu i bez blur |
| przyciski w kształcie pigułki | przyciski 54 px z promieniem 18 px |
| promienie 20 / 10 / 999 px | skala z sekcji 2 (10-28 px) |
| `StickyBar` jako pasek | taca `surface` z górnymi rogami 28 px |
| poświata w prawym górnym rogu | poświata u góry na środku, plus ramka ekranu, gdy czekamy na mnie |
| awatary okrągłe 44 px | zaokrąglone kwadraty 56 px w lobby |
| ostrzeżenie `#ff6369` | `#ff4d6d` na paski i ramki, `#ff8399` na tekst |

Bez zmian: kolory graczy, role tokenów (`surface`, `fg-muted`, `success`, `gold` itd.), zasada jednego wypełnionego przycisku,
pola dotykowe 48 px, ciemny motyw, ikony Phosphor, wyjątki gęstych plansz z obecnego `DESIGN.md` §6.

Czego makieta nie sprawdziła: gęstych plansz (Gomoku, Statki, Chińczyk, Labirynt, Kampus Tour), Kalamburów, Państw-miast, ekranu „Raport gier”
i stanów połączenia. Przy wdrożeniu każdą z nich trzeba obejrzeć na 360×640 w nowych kolorach, zwłaszcza kolory grup Kampus Tour na brązowym tle.
