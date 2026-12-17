# Spis do wdrożenia stylu G (faza 20)

Lista kontrolna fazy `20-styl-g`: co musi przejść na styl G (dawniej `design/DESIGN.md`, od 20-14 główny `DESIGN.md`). Pozycja jest zrobiona, gdy ma zrzut „przed”
i „po” w 360×640 (`.planning/styl-g/przed|po/<id>.png`, poza gitem) i jest odhaczona w kolumnie „po”.
Stan liczony skryptem na commicie `16e414b` (gałąź `faza/20-styl-g`), bez plików `*.test.*`.

## A. Ekrany i stany

Stany: **L** lobby/ekran gry, **I** instrukcja, **O** odliczanie 3-2-1, **P** partia, **M** moja tura (poświata i ramka),
**T** czyjaś tura, **S** ostatnie sekundy, **K** koniec/wyniki, **W** obserwator, **E** pusty, **R** rozłączenie.
Id zrzutu: `<id>-<stan>`, np. `lobby-L1` (1 osoba), `lobby-L6` (6 osób), `schulte-S`.

### A1. Platforma (`screens/`, `App.tsx`)

| Id | Plik | Stany do zrzutu | Zadanie | Przed | Po |
|---|---|---|---|---|---|
| home | `screens/Home.tsx` | bez nicku, z nickiem, z „Wróć do …”, wyzwanie z serią, pełny kod (Dołącz), błąd kodu | 20-06 | [x] | [x] |
| profile | `screens/Profile.tsx` | własny (Zmień nick), cudzy, E (nowy gracz), historia strona 2 | 20-06 | [x] | [x] |
| changelog | `screens/Changelog.tsx` | lista wersji | 20-06 | [x] | [x] |
| app | `App.tsx` | ładowanie, R (łączenie, czekanie na serwer), wyrzucony, toast | 20-06 / 20-13 | [x] | [x] |
| lobby | `screens/Lobby.tsx` | L1 (duży kod), L2, L6, W, wybór koloru, „Zaproś”, życzenia gości, wyrzucanie (okno) | 20-07 | [x] | [x] |
| setup | `screens/Setup.tsx` | ekran gry głównej z trybami (gospodarz, gość gotowy/niegotowy), turniej (ustawienia, zaznaczona gra) | 20-07 | [x] | [x] |
| duels | `screens/Duels.tsx` | linia pojedynku w lobby i po partii | 20-07 | [x] | [x] |
| howto | `screens/HowToPlay.tsx` | sekcja na ekranie gry, okno „?” w partii | 20-07 | [x] | [x] |
| minigames | `screens/MiniGames.tsx` | lista solo, w pokoju z „Dla was teraz” (2 i 6 osób), karta wybranej gry, W | 20-08 | [x] | [x] |
| game | `screens/Game.tsx` | nagłówek partii, I, O, S (pigułka czasu), K zwycięzca/remis/walkower, głosowanie „Inna gra”, reakcje, przerwanie (okno), turniej między grami | 20-08 | [x] | [x] |
| ui | `screens/ui.tsx` | `Intro`, `Stats`, `StickyBar`→taca, `ResultHero`, `EveningTable`, `VoteCards`, `ReactionBar`, `LiveBoard` (widoczne na zrzutach innych ekranów) | 20-05 | [x] | [x] |
| records | `screens/Records.tsx` | trzy sekcje, akordeon otwarty, rekordowa partia, rankingi wygranych, E | 20-08 | [x] | [x] |
| evening | `screens/Evening.tsx` | mistrz, współliderzy, tytuły, bez „Udostępnij” | 20-08 | [x] | [x] |
| report | `screens/Statystyki.tsx` | 360×640 i 1400 px: liczby, wykres dni, siatka godzin, tabela gier rozwinięta, tabela graczy | 20-13 | [x] | [x] |
| dev | `Dev.tsx` | tylko dev, ramki `/dev?n=4` (bez zrzutu, ale bez starych kolorów) | 20-13 | n/d | [x] |

### A2. Gry główne (`games/`)

| Id | Plik | Stany | Zadanie | Przed | Po |
|---|---|---|---|---|---|
| kampus | `KampusTour.tsx`, `KampusSummary.tsx` | P2, P4, M, T, kupno, karta Dziekanatu, Juwenalia, K (podsumowanie) | 20-12 | [x] | [x] |
| gomoku | `PiecWRzedzie.tsx` | M, T, K (linia), remis | 20-12 | [x] | [x] |
| statki | `Statki.tsx` | ustawianie (zły duch, strefa), M, T, trafienie, zatopienie, K | 20-12 | [x] | [x] |
| chinczyk | `Chinczyk.tsx` | P2, P4, M (rzut), wybór pionka, K | 20-12 | [x] | [x] |
| memory | `Memory.tsx` | trzy rozmiary, odsłona pary, K | 20-11 | [x] | [x] |
| kalambury | `Kalambury.tsx` | rysujący, zgadujący, podpowiedź, K | 20-10 | [x] | [x] |
| labirynt | `Labirynt.tsx` | 9×9 P4, 7×7, ścianka, K | 20-12 | [x] | [x] |
| kropki-kreski | `KropkiIKreski.tsx` | 3×3, 7×7, zamknięty kwadrat, K | 20-12 | [x] | [x] |
| sabotaz | `Sabotaz.tsx` | stosy, licytacja, odkrywanie, K | 20-11 | [x] | [x] |
| wyprawa | `Wyprawa.tsx` | decyzja (M), czekanie, odsłona zagrożenia, K | 20-11 | [x] | [x] |
| podrobka | `Podrobka.tsx` | pytanie, głosowanie, odsłona, K | 20-11 | [x] | [x] |
| licytacja | `Licytacja.tsx` | wybór karty (M), czekanie, odsłona, kara, K | 20-11 | [x] | [x] |
| panstwa | `PanstwaMiasta.tsx` | pisanie, STOP, głosowanie, K | 20-12 | [x] | [x] |

### A3. Mini-gry (`games/`, wspólnie `MiniGame.tsx`, `Quiz.tsx`, `Szacowanie.tsx`)

Każda: **I** (z podglądem), **P**, **S**, **K** (ekran końcowy i rekordowa partia w Rekordach). Zadanie 20-09, chyba że podano inne.

| Id | Plik | Uwagi | Przed | Po |
|---|---|---|---|---|
| minigame | `MiniGame.tsx` | rama wszystkich mini-gier, ekrany końcowe | [x] | [x] |
| quiz | `Quiz.tsx` + `Liczenie`, `Inny`, `Obrot`, `Literowka`, `Dziesiatki` | wspólny ekran | [x] | [x] |
| kolor | `Kolor.tsx` (Odcień) | stałe kolory treści (`#2f8fd8`, `#3f7fe6`, HSB) | [x] | [x] |
| stroop | `Stroop.tsx` (Kolor liter) | kolory treści czerwony/niebieski/zielony/żółty | [x] | [x] |
| simon | `Simon.tsx` | kolory treści jak Stroop | [x] | [x] |
| szacowanie | `Szacowanie.tsx` + `Kropki` (Policz kropki), `Kat` | wspólny ekran | [x] | [x] |
| schulte | `Schulte.tsx` | wzorcowa sekcja §3.3 | [x] | [x] |
| sudoku | `Sudoku.tsx` | | [x] | [x] |
| rok | `Rok.tsx` | | [x] | [x] |
| balon | `Balon.tsx` | `rounded-[50%]` | [x] | [x] |
| wieza | `Wieza.tsx` | | [x] | [x] |
| wpamieci | `WPamieci.tsx` | | [x] | [x] |
| sledzenie | `Sledzenie.tsx` | | [x] | [x] |
| kubki | `Kubki.tsx` | | [x] | [x] |
| srodek | `Srodek.tsx` | | [x] | [x] |
| mapa | `Mapa.tsx` | | [x] | [x] |
| zakupy | `Zakupy.tsx` | | [x] | [x] |
| tort | `Tort.tsx` | | [x] | [x] |
| nozyczki | `Nozyczki.tsx` | | [x] | [x] |
| refleks | `Refleks.tsx` | | [x] | [x] |
| stoj | `Stoj.tsx` | | [x] | [x] |
| stoper | `Stoper.tsx` | | [x] | [x] |
| przytrzymaj | `Przytrzymaj.tsx` | | [x] | [x] |
| zaslona | `Zaslona.tsx` | | [x] | [x] |
| rytm | `Rytm.tsx` | | [x] | [x] |
| kolo | `Kolo.tsx` | canvas, zadanie 20-10 | [x] | [x] |


20-09: zrzuty „po” `<id>-I` i `<id>-P` dla 30 gier (Simon jako `sekwencja`, Odcień jako `odcien`), `schulte-znalezione`, `schulte-pomylka`, wspólna rama `stroop-S` i `stroop-K`. Odcień przewija się na 360×640 jak przed zmianą.

20-10: Kalambury i Narysuj koło rysują w SVG, nie na `<canvas>`, więc `stroke="var(--color-fg)"` i tło `bg-surface` biorą tokeny wprost
(sprawdzone `getComputedStyle` w przeglądarce); `getComputedStyle` w kodzie niepotrzebne. Ramka podglądu jest o stopień ciemniejsza od tła pod nią
(`GamePreview` `on`: na `raised` tło `surface`, na `surface` i w tacy `bg`), promień `card`; pola w podglądach płaskie `raised` jak w grach (20-09);
miniatury prób Koła `raised` w kafelku. Zrzuty „po”: `minigames-solo(-cala)`, `minigames-karta-gospodarz`, `minigames-karta-gosc`, `kolo-I`, `kolo-P`,
`kolo-P-podpowiedz`, `kolo-K`, `schulte-I`, `kalambury-P-wybor`, `kalambury-P-rysujacy`, `kalambury-P-zgadujacy`, `kalambury-P-odslona`,
`kalambury-P-podpowiedz`, `kalambury-K(-cala)`.

20-11: papier (`.paper-card`, nowe `.paper-prize`, `.paper-penalty`, `.paper-lift`, `.paper-win`, `.paper-dim`, `.paper-hole` w `index.css`) tylko w Licytacji,
Sabotażu i Memory; kara w Licytacji to karta w `paper-penalty` z czaszką i słowem „Kara”. Nowy promień `--radius-pip` 6 px dla małych kart (Sabotaż, szlak Wyprawy).
Podróbka i Wyprawa płaskie: pola `surface` bez obrysu, w tacy `raised`, ostrzeżenia w `warning-text`/`warning-soft`. Zrzuty „po”: `licytacja-P-kara`,
`licytacja-P-wybrana`, `licytacja-P-zatwierdzone`, `licytacja-P-odslona`, `licytacja-P-runda2`, `sabotaz-P-wybor`, `sabotaz-P-dokladanie`, `sabotaz-P-licytacja`,
`sabotaz-P-podbij`, `sabotaz-P-odkrywanie`, `memory-P-pierwsza`, `memory-P-pudlo`, `memory-P-para`, `podrobka-P-pytanie`, `podrobka-P-glosowanie`,
`podrobka-P-odslona`, `wyprawa-P(-cala)`. **Bez zrzutu „po”** (do obejrzenia w 20-14): ekrany końcowe K wszystkich pięciu gier, Memory w trzech rozmiarach,
czekanie i odsłona zagrożenia w Wyprawie.

20-12: gęste plansze na tokenach G: plansza to `surface` (`rounded-chip`), pola `raised` z liniami `line-2` (Gomoku, Statki, Labirynt), tor Chińczyka `line`
(`raised` zlewał się z kaflem), kreski Kropek `line-2`; `surface-inset`, `line-hover` i `rounded-inset` usunięte z tych plików. Statki: trafienie i zatopienie w
`warning`/`warning-text`, bez akcentu (`DESIGN.md` §6, `tokens.test.ts`). Państwa-miasta: aktywny wiersz `raised` z lewą belką w kolorze gracza (bez cienia),
pola głosu `rounded-chip`. Kampus Tour: kolory grup i rogów w `games/colors.ts` (`KAMPUS_GROUPS`, `KAMPUS_CORNERS`, test kontrastu ≥ 3:1), pola `raised`,
rogi `line`, obrys wolnego pola `fg-subtle` (3,9:1), podstawa i cień pionka jako `.kampus-table`/`.kampus-pawn`/`.kampus-halo` w `index.css`, okna bez cienia
i rozmycia (`rounded-sheet`), także `KampusSummary`. Zrzuty „po”: `gomoku-P2-gracz1`, `gomoku-M-wybrane-pole`, `labirynt-P4-gracz-w-turze`, `labirynt-P4-czeka`,
`kropki-kreski-P4-gracz-w-turze`, `kropki-kreski-P4-czeka`, `chinczyk-P4-gracz-w-turze`, `chinczyk-P4-czeka`, `statki-ustawianie`, `statki-P2-gracz1/2`,
`panstwa-P-gracz1/2`, `kampus-wybor-postaci`, `kampus-rozbudowa(-poziomo)`, `kampus-P2-gracz1/2`, `kampus-P4-gracz1..4`, `kampus-P4-pion`.
**Bez zrzutu „po”** (do obejrzenia w 20-14): ekrany końcowe K, podsumowanie Kampus Tour, Labirynt 7×7, Kropki 7×7, STOP i głosowanie w Państwach-miastach.

20-13: raport bez obrysu paneli (`rounded-tile bg-surface`), kafle liczb `rounded-chip` z wartością `text-xl` bez łamania („1 h 8 min” w Martian Mono łamał się
na 360 px), przełączniki okresu i filtru `rounded-chip`/`rounded-card`, komórki siatki godzin `rounded-xs`, uwagi w `warning-text`; liczby w tabeli gier
13 px z odstępem `pl-3` (Martian Mono sklejał sąsiednie kolumny na 1400 px). Walidator palety (skill dataviz, `validate_palette.js --mode dark`) przechodzi
dla `#3987e5,#d95926,#199e70` na `surface` `#261d18` i `bg` `#1a1411` (najsłabsza para CVD ΔE 9,4). Usunięty `--radius-inset`; strażnik ma pustą listę wyjątków
i test, który tego pilnuje. Stany połączenia złapane przy restarcie serwera dev (`touch apps/server/src/index.ts`): `polaczenie-zerwane-w-pokoju`,
`polaczenie-czekanie-na-serwer`; raport: `raport-360(-cala)`, `raport-360-tabela`, `raport-1400`, `raport-1400-tabela`, `raport-1400-cala`.

## B. Miejsca poza ekranami React

| Miejsce | Co zmienić | Zadanie | Po |
|---|---|---|---|
| `games/previews.tsx` | podglądy kafli i instrukcji (pierwsza klatka `.still`); same tokeny, sprawdzić kontrast na `raised` | 20-10 | [x] |
| canvas Kalamburów (`Kalambury.tsx`) | paleta pędzla `#4ade80 #60a5fa #b4763a #facc15` (treść), tło canvasu z tokenu | 20-10 | [x] |
| canvas Narysuj koło (`Kolo.tsx`) | kolory linii z tokenów / koloru gracza | 20-10 | [x] |
| wykresy `Statystyki.tsx` | `--color-series-*` sprawdzić walidatorem palety na `#1a1411` | 20-13 | [x] |
| `index.html` | `<meta name="theme-color" content="#0e0e10">` → `#1a1411` | 20-04 | [x] |
| `public/manifest.webmanifest` | `background_color`, `theme_color` `#0e0e10` → `#1a1411` | 20-04 | [x] |
| `public/icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | znak z makiety (kwadrat `raised` z ćwiartką akcentu); PNG wygenerować z SVG | 20-04 | [x] |
| `public/fonts/` | `Satoshi-Variable.woff2` → Bricolage Grotesque i Martian Mono (`woff2`, OFL) | 20-04 | [x] |
| `main.tsx:6` | import `@fontsource-variable/geist-mono` i zależność w `apps/web/package.json` usunąć | 20-04 | [x] |
| `clock.ts` | `text-[10px]` (rozmiar poniżej skali G 11 px) | 20-05 | [x] |
| `index.css` `.ambient` (`:69`) | poświata `85% -10%` → u góry na środku, 15%, kolor z `--ambient` | 20-05 | [x] |
| `index.css` klasy `.tile .btn .field .label` i kropki (`:74-200`) | szkło, obrys 1 px, pigułki → pełne kafle, promienie G | 20-05 | [x] |

## C. Mapa tokenów

Użycia: wystąpienia / pliki (klasy Tailwind i `var(--color-…)`, z `index.css`).

| Stary | Użycia | Nowy | Zmienia znaczenie? | Uwagi |
|---|---|---|---|---|
| `bg` `#0e0e10` | 93 / 30 | `bg` `#1a1411` | nie | tekst na kolorze gracza i akcencie zostaje `bg` |
| `surface` `#1c1c1f` | 69 / 30 | `surface` `#261d18` | nie | taca, kafle, okna |
| `surface-raised` `#232327` | 4 / 3 | `raised` `#33271f` | nie | zmiana nazwy; `Lobby.tsx`, `MiniGames.tsx`, `tokens.test.ts`, `ZASADY.md:182` |
| `surface-inset` `#111113` | 14 / 8 | `bg` (wgłębienie w stole) albo `surface` | **tak, rozstrzygnąć per miejsce** | `KropkiIKreski`, `Labirynt`, `Memory`, `PanstwaMiasta`, `PiecWRzedzie`, `Sabotaz`, `Statki`, `.field`; w G warstwy tylko jaśnieją |
| `surface-glass` | 2 / 1 | usunąć (`surface`) | tak: bez blur | tylko `.tile` w `index.css` |
| `line` biel 12% | 146 / 39 | `line` `#43352b` | nie | pełny kolor zamiast przezroczystego (pułapka „półprzezroczyste znika na siatce” znika) |
| `line-hover` biel 16% | 27 / 14 | `line-2` `#5a4738` | częściowo | w G to obrys przycisku drugorzędnego; hover na dotyku bez znaczenia, sprawdzić każde z 14 miejsc |
| `fg` `#ededef` | 132 / 40 | `fg` `#f5ece2` | nie | |
| `fg-muted` `#8b8b92` | 392 / 56 | `fg-muted` `#bfae9e` | nie | jaśniejszy (7,7:1); tekst może wyglądać głośniej, ocenić na zrzutach |
| `fg-subtle` `#5c5c63` | 10 / 9 | `fg-subtle` `#8a7766` | nie | tylko detale (3,9:1) |
| `accent` `#ff2445` | 16 / 5 | `accent` `#ff9e80` | **tak** | patrz D |
| `accent-hover` | 2 / 1 | usunąć | tak | `.btn-primary:hover`; w G naciśnięcie to skala 0,98 |
| `accent-soft` czerwień 12% | 7 / 6 | `accent-soft` brzoskwinia 12% | nie | `Home`, `Lobby`, `MiniGames`, `ui.tsx:122`, `KampusTour.tsx:927` |
| `accent-fg` `#0e0e10` | 2 / 1 | `accent-ink` `#2b120a` | nie | zmiana nazwy; `tokens.test.ts` sprawdza `accent-fg` |
| `warning` `#ff6369` | 62 / 28 | `warning` `#ff4d6d` (paski, ramki, tła) **+** `warning-text` `#ff8399` (tekst, ikony) | **tak, podział** | 36× `text-warning` w 23 plikach i 5× `var(--color-warning)` → przejrzeć każde: tekst/ikona → `warning-text` |
| (brak) | | `warning-soft` `warning` 14% | nowy | pigułka czasu w ostatnich sekundach, błędne pole |
| `success` `#3dd68c` | 44 / 26 | `success` `#7ee0c3` | nie | |
| `gold` `#f2c14e` | 6 / 3 | `gold` `#f2c14e` | nie | tylko korona |
| `series-1..3` | 9 / 2 | bez zmian | nie | sprawdzić walidatorem na nowym tle |
| (brak) | | `paper` `paper-edge` `paper-ink` | nowe | tylko Licytacja, Sabotaż, Memory |
| `--font-sans` Satoshi | | Bricolage Grotesque | | |
| `--font-mono` Geist Mono | | Martian Mono | | `tabular-nums`, odstęp −0,02em, o 1-2 px mniejszy niż tekst obok |
| `--radius-tile` 20 | 14 klas | `--radius-tile` 20 | nie | |
| `--radius-inset` 10 | 84 klasy | rozbić: 18 przyciski i pola, 14 chipy i statystyki, 10 karty i komórki | **tak** | każde `rounded-inset` przypisać do roli |
| (brak) | | 28 taca i okna, 24 podgląd instrukcji, 16 przyciski ikon i toast | nowe | |
| `rounded-full` | 120 | 999 tylko kropki, plakietki, seria dni; awatary w lobby → zaokrąglony kwadrat | **tak** | przyciski-pigułki → 18 px |

## D. Akcent zmienia znaczenie (czerwień → brzoskwinia)

| Miejsce | Dziś | Po |
|---|---|---|
| `Statki.tsx:179` `RED = var(--color-accent)`, `:407` ikona trafienia `text-accent` | trafienie czerwone | trafienie to nie błąd gracza, ale brzoskwinia może być słaba na planszy; decyzja na zrzucie: akcent albo kolor strzelającego gracza |
| `Simon.tsx`, `Stroop.tsx` `#ff2445` | czerwony kolor treści (równy staremu akcentowi przypadkiem) | zostaje jako kolor treści w module kolorów gier |
| `index.css:111,200` focus | obrys akcentu | zostaje akcent (G §4) |
| `Home.tsx:31` znak, `:173` ikona wyzwania, `:332` pole kodu w edycji | akcent | zostaje (G §3.1) |
| `Lobby.tsx:479`, `MiniGames.tsx:69,121` wybrany kafel | obrys akcentu + `accent-soft` | zostaje, ale G mówi „bez koloru na grę”: wybór akcentem jest zgodny z §4 tylko dla platformy |
| `ui.tsx:122`, `KampusTour.tsx:927` komunikat | `accent-soft` | G: notka w tacy `raised` z klepsydrą w akcencie |

Inne miejsca, gdzie czerwień niosła błąd, używają już `warning` (62 wystąpienia); przechodzą przez podział z C.

## E. Stałe wartości poza tokenami (dla strażnika 20-02)

Kolory i efekty (wyjątki strażnika na starcie; po fazie zostaje tylko moduł kolorów treści gier):

| Plik | Co | Docelowo |
|---|---|---|
| `games/KampusTour.tsx` | 12 hex (kolory grup i narożników), 2× `rgb(0 0 0 / …)`, 6× `shadow-[…rgb(0 0 0)…]`, 3× `backdrop-blur-sm`, `color-mix` tła, `rounded-[1px]`, `rounded-[3px]` | kolory grup do modułu kolorów gier (dane, sprawdzić kontrast na brązie); cienie i blur usunąć (G: bez cieni poza papierem) |
| `games/KampusSummary.tsx` | `shadow-[…]`, `backdrop-blur-sm` | okno od dołu `surface`, bez cienia |
| `games/Kalambury.tsx` | 4 hex palety pędzla | moduł kolorów treści (`KALAMBURY_INKS` w `games/colors.ts`, 20-10) |
| `games/Simon.tsx`, `games/Stroop.tsx` | 4 hex kolorów treści | moduł kolorów treści (jeden wspólny zestaw) |
| `games/Kolor.tsx` | 2 hex, `rgb(${…})` z HSB | treść gry (liczona), wyjątek nazwany |
| `games/Chinczyk.tsx`, `games/Memory.tsx` | `color-mix(var(--color-fg) 11-12%, var(--color-bg))` | token `raised` albo `line` |
| `games/PanstwaMiasta.tsx` | `shadow-[inset_3px_0_0_var(--pm-color)]` | pasek w kolorze gracza, dozwolony (zmienna, nie stała) |
| `screens/Game.tsx` (2), `screens/HowToPlay.tsx` | `bg-black` (przyciemnienie pod oknem) | token przyciemnienia, np. `bg/70` |
| `Dev.tsx` | `border-white` | token `fg` |
| `screens/MiniGames.tsx`, `screens/Setup.tsx`, `screens/ui.tsx` | `backdrop-blur` | usunąć (taca pełna) |

Promienie spoza skali: `Sabotaz` 7× `[10px]` 5× `[4px]`, `Wyprawa` 6× `[10px]` 1× `[8px]`, `Podrobka` 5× `[10px]`, `Licytacja` `[6px]` `[8px]`,
`Statystyki` `[2px]` 2× `[8px]`, `Balon` `[50%]`, `KampusTour` `[1px]` `[3px]` → nazwane `--radius-*` (słupki wykresów i komórki planszy mogą dostać mały token).

Rozmiary pisma poza skalą (strażnik ich nie liczy, przejrzeć przy ekranie): `text-[8px]` (Sabotaż, Zakupy), `text-[9px]` (KampusTour, KampusSummary, Statki, Statystyki),
`text-[10px]` (11 miejsc), `text-[0.55rem]` `[0.6rem]` (Gomoku, Chińczyk). G zaczyna od 11 px; gęste plansze mogą zostać mniejsze jako wyjątek z `DESIGN.md` §6.

## F. Testy i dokumenty, które kodują stary styl

| Plik | Co sprawdza | Zadanie |
|---|---|---|
| `apps/web/src/tokens.test.ts` | `surface-raised` w `@theme` i w `DESIGN.md`, `.label` w Satoshi, `accent-fg`, kafle na `bg-surface-raised`, Statki `RED`/`WARN` | 20-04 / 20-05 |
| `apps/web/src/hierarchy.test.ts`, `a11y.test.ts`, `states.test.ts`, `animations.test.ts`, `numbers.test.ts` | jeden wypełniony akcent, stany, tabela animacji `ZASADY.md` §5 | przy zmianie reguły (D-05) |
| `ZASADY.md:163,182,202,209` | `StickyBar`, Satoshi, `surface-raised` | 20-14 |
| `DESIGN.md` (główny) | cały | 20-14 (zastąpić) |
| `.telos/areas/web-style.md` | decyzje o powierzchniach i Satoshi | 20-14 |
| `StickyBar` w 15 plikach | nazwa komponentu | 20-05 (taca może zostać pod tą nazwą albo `Tray`; jedna nazwa w kodzie i `ZASADY.md`) |

## G. Zrzuty „przed” (20-03)

222 pliki w `.planning/styl-g/przed/` (poza gitem), zrobione 16.12.2026 na `faza/20-styl-g` przed zmianą kodu, 360×640
(raport także 1400 px). Nazwy: `<id>-<stan>.png`, wersja `-cala` to cała przewijana strona. Pokój testowy `/?dev=1…6`, solo na `/`.

Mają zrzut: wszystkie wiersze A1-A3 (co najmniej wejście i partia), a także: ekran główny (bez nicku, z nickiem, „Wróć do …”, 3 znaki kodu, błąd kodu,
wyrzucony), lobby (1, 2, 6 osób, gość, kolory, życzenia, okno wyrzucania), ekran gry (gospodarz, gość, gotowość, „Jak grać”), turniej (ustawienia,
zaznaczenie gościa, pierwsza gra szybkiej serii, przerwanie), partia (kropki rozwinięte, reakcje, okno „?”, okno wyjścia gospodarza i gościa),
wynik (zwycięzca, przegrany, szczegóły, rewanż, głosowanie trzy stany), mini-gra w pokoju (instrukcja, gotowy, odliczanie, wynik z tabelą wieczoru),
solo (lista, instrukcja i partia każdej z 30 gier, „Nieukończono”, wynik z panelem rekordu), Schulte (pomyłka, znalezione, ostatnie sekundy),
Licytacja (wybór, czekanie, odsłona), Gomoku (wybrane pole, moja i cudza tura, wygrana), Kampus Tour (wybór postaci, rzut, kupno, rywal, obserwator),
Chińczyk (rzut), planszówki w 2 i 4 osoby z obserwatorem, wieczór, rekordy (lista, akordeon z rekordową partią, partia Koła), profil (własny pusty,
własny z historią, cudzy), raport (360 i 1400 px, wiersz rozwinięty), połączenie (zerwane w pokoju, czekanie na serwer), toast.

Brakuje (do zrobienia razem z „po” w zadaniu danego ekranu, bo stary wygląd i tak widać na zrzutach obok):
- wyzwanie dnia z serią (baza dev nie ma serii), ładowanie aplikacji;
- Kalambury: rysowanie i zgadywanie; Państwa-miasta: STOP i głosowanie; Statki: bitwa i zatopienie; Sabotaż, Wyprawa, Podróbka: fazy po pierwszej;
  Memory w trybach Mała i Duża; Labirynt 7×7, Kropki i kreski 7×7; podsumowanie Kampus Tour (`KampusSummary`);
- ekrany wyniku gier głównych poza Gomoku (wspólny `ResultHero`, różnią się tylko szczegóły), remis i walkower;
- ostatnie sekundy i wynik w mini-grach poza Schultem, Refleksem i „Który rok?” (wspólna rama `MiniGame.tsx`), turniej między grami i jego koniec.

20-14: `design/DESIGN.md` zastąpił główny `DESIGN.md` (sekcja 6 to wyjątki: gęste plansze, treść w `games/colors.ts`, promienie spoza skali, Statki, Kampus 2.5D, raport),
`ZASADY.md` §4-5 mówią o tacy i Bricolage, folder `design/` usunięty. Panel zegara (`clock.ts`) 11 px; `.ambient` zastąpiła `.glow` w 20-05, a klasy `.tile .btn .field .label`
przeszły na G w 20-05. Zrzuty „po”: `howto-sekcja-setup`. Ekrany bez osobnego zrzutu „po” wymienione wyżej (K gier, Memory w trzech rozmiarach, Labirynt i Kropki 7×7,
podsumowanie Kampus Tour, STOP i głosowanie Państw-miast) składają się z tych samych, sprawdzonych już elementów i strażnik nie ma w nich wyjątków.
