# 20-styl-g

## Goal
Wdrożenie stylu G „Ciepłe drewno” (`design/DESIGN.md`, makieta `design/G/index.html`, `design/G/style.css`,
`design/shared/base.css`) na wszystkich ekranach platformy, grach głównych i mini-grach, tak żeby nigdzie nie został
stary wygląd (chłodne szarości, czerwony akcent, Satoshi/Geist, szkło, pigułki, stare promienie).

## Done when
- `apps/web/src/style-guard.test.ts` przechodzi z pustą listą wyjątków (bez stałych kolorów i dowolnych wartości
  poza `index.css` i nazwanym modułem kolorów, bez starych nazw tokenów i fontów).
- Każda pozycja spisu (`.planning/STYL-G-SPIS.md`) ma zrzut 360×640 „po”, obejrzany obok „przed” i odhaczony.
- `design/DESIGN.md` zastąpił główny `DESIGN.md`, `ZASADY.md` §4-5 opisują nowe nazwy, folder `design/` usunięty.
- Wpis w `CHANGELOG` (nowa druga liczba); `pnpm typecheck && pnpm test` i `pnpm --filter web build` bez błędów.

## Decisions
- D-01: Fonty jako pliki w `apps/web/public/fonts/` (wybór użytkownika), bez paczek npm: Bricolage Grotesque
  i Martian Mono jako zmienne `woff2` (licencja OFL, plik `OFL.txt` obok). `@fontsource-variable/geist-mono` i
  `Satoshi-Variable.woff2` usuwamy w tym samym zadaniu (usunięcie zależności nie wymaga zgody).
- D-02: Najpierw fundament, potem ekrany. Stare nazwy tokenów są **usuwane, nie aliasowane**: brak tokenu wychodzi
  na zrzucie jako brak koloru, a strażnik wskazuje miejsce. Mapa nazw: `surface-raised`→`raised`, `accent-fg`→`accent-ink`,
  `surface-glass`, `surface-inset`, `accent-hover`, `line-hover` znikają (zastępstwo w mapie z 20-01); nowe: `line-2`,
  `warning-text`, `warning-soft`, `paper`, `paper-edge`, `paper-ink`. `--color-series-*` zostają (sprawdzone walidatorem).
- D-03: Akcent zmienia znaczenie z czerwieni na brzoskwinię. Każde użycie `accent` w roli błędu, kary albo zakazu
  przechodzi na `warning`/`warning-text`; spis z 20-01 ma osobną kolumnę „zmienia znaczenie”.
- D-04: Strażnik stylu powstaje na początku z listą wyjątków równą obecnym naruszeniom (plik:liczba). Każde zadanie
  ekranowe skraca listę o swoje pliki; lista nigdy nie rośnie (test sprawdza też, że wyjątek nie jest martwy).
- D-05: Istniejące testy stylu (`tokens.test.ts`, `hierarchy.test.ts` i reszta z obszaru web-style) kodują stary styl
  i `DESIGN.md`; zmieniają się razem z dokumentem w tym samym zadaniu, w którym zmienia się reguła, nigdy pod kod.
  Zasady gier, stan i `stateVersion` bez zmian; serwer i `packages/games` nietknięte (poza `PLAYER_COLORS`, które zostają).
- D-06: Zrzuty przez narzędzie Playwright MCP na `pnpm --filter web dev` (`/dev?n=…`), bez nowej zależności.
  Pliki w `.planning/styl-g/przed/` i `.planning/styl-g/po/`, poza gitem (dopisać do `.gitignore`).
- D-07: Wzorce makiety (taca, poświata tury, ramka „czekamy na mnie”, papier) to wspólne klasy w `index.css`
  i komponenty w `screens/ui.tsx`; ekrany ich używają, nie kopiują CSS.

## Tasks
- [ ] **20-01 Spis ekranów i mapa tokenów**
  Utwórz `.planning/STYL-G-SPIS.md`: (a) tabela ekran/gra × stany (lobby, instrukcja, odliczanie, partia, moja tura,
  ostatnie sekundy, koniec, obserwator, pusty, rozłączenie) dla `screens/*.tsx`, `games/*.tsx`, `App.tsx`;
  (b) miejsca poza Reactem: `games/previews.tsx`, canvas Kalamburów i Narysuj koło, wykresy `Statystyki.tsx`,
  `index.html` (`theme-color`), `public/manifest.webmanifest`, `public/icon.svg` i PNG, ekran błędu połączenia;
  (c) mapa `stary token → nowy → zmienia znaczenie?` z `grep -rn` po każdym starym tokenie;
  (d) lista stałych `#hex`, `rgb(`, `[...]` i `rounded-[..]` per plik. Bez zmian w kodzie.
  Accept: każdy plik `.tsx` z `screens/` i `games/` występuje w spisie; mapa obejmuje każdy token z `@theme`.
- [ ] **20-02 Strażnik stylu z listą wyjątków**
  `apps/web/src/style-guard.test.ts`: przegląda `*.tsx`/`*.ts` w `apps/web/src` (bez testów i `index.css`) i zgłasza
  `#hex`, `rgb(`/`rgba(`, `bg-|text-|border-|fill-|stroke-[#…]`, `rounded-[…]`, nazwy z D-02 do usunięcia,
  `Satoshi`, `Geist`, `backdrop-blur`. Wyjątki: obiekt `plik → liczba` z obecnym stanem (z 20-01) plus stały wyjątek
  dla modułu kolorów gier (Kampus Tour, kolory gracza). Test sprawdza też, że liczba w wyjątku nie jest za duża.
  Dopisz `.planning/styl-g/` do `.gitignore`.
  Accept: `pnpm --filter web exec vitest run src/style-guard.test.ts` zielony; dodanie `#123456` w dowolnym ekranie go łamie.
- [ ] **20-03 Zrzuty „przed”**
  Przed 20-04 (kod jeszcze w starym stylu) zrób zrzuty 360×640 każdej pozycji spisu przez Playwright MCP do
  `.planning/styl-g/przed/<ekran>-<stan>.png`; nazwy wpisz w spis. Gęste plansze także w 2 i 4 graczy.
  Accept: każdy wiersz spisu ma plik „przed”.
- [ ] **20-04 Tokeny, fonty i promienie w index.css**
  `apps/web/src/index.css` `@theme`: kolory z `design/DESIGN.md` §2 (z `paper*`), `--font-sans` Bricolage,
  `--font-mono` Martian Mono (`tabular-nums`, odstęp −0,02em w klasie liczb), skala promieni 10/14/16/18/20/24/28 i 999
  jako nazwane `--radius-*`; usuń stare nazwy (D-02). Fonty wg D-01, usuń import z `main.tsx` i zależność z
  `apps/web/package.json`. `index.html` i manifest: `#1a1411`. Popraw `tokens.test.ts` i tabelę §2 głównego
  `DESIGN.md` tylko tam, gdzie test sprawdza nazwy tokenów (pełna podmiana dokumentu w 20-14).
  Accept: `pnpm typecheck && pnpm test` (strażnik może mieć więcej wyjątków za nieistniejące tokeny, ale nie nowe pliki); build.
- [ ] **20-05 Wspólne klasy i komponenty**
  `index.css`: `.btn` 54 px / promień 18, `.btn-player`, `.tile` pełny bez szkła i obrysu, `.label` Bricolage 13/600,
  `.tray` (taca `surface`, górne rogi 28, przyklejona), `.glow` (poświata u góry, kolor z `--glow`), `.my-turn-frame`
  (ramka 3 px), `.paper-card`. `screens/ui.tsx`: `StickyBar` → taca, `Screen` z poświatą (domyślnie akcent, w partii
  kolor czekanego gracza), `Intro`, `Stats` (trzy kafle), pigułka czasu z ostrzeżeniem, toast, okno potwierdzenia od dołu.
  Nowe klasy dopisz do tabeli `ZASADY.md` §5, jeśli mają animację (`animations.test.ts`).
  Accept: testy zielone; strażnik bez wyjątku dla `ui.tsx`.
- [ ] **20-06 Ekran główny, profil, Co nowego**
  `screens/Home.tsx` (znak, pola kodu 60 px, wyzwanie dnia `raised`, taca z „Rekordy” i „Utwórz pokój”) wg §3.1,
  `Profile.tsx`, `Changelog.tsx`, ekrany błędów w `App.tsx`. Accept: zrzuty „po” tych pozycji spisu; wyjątki usunięte.
- [ ] **20-07 Lobby, ekran gry i turniej**
  `Lobby.tsx` wg §3.2 (kod-plakat, kwadratowe awatary 56 px, „Zaproś”, siatka kafli), `Setup.tsx` (ekran gry, turniej),
  `Duels.tsx`, `HowToPlay.tsx`. Accept: zrzuty 1, 2 i 6 graczy oraz obserwatora; wyjątki usunięte.
- [ ] **20-08 Mini-gry: lista, instrukcja, wyniki, rekordy**
  `MiniGames.tsx` (kafle, „Dla was teraz”), `Game.tsx` (nagłówek partii, wyniki §3.5, głosowanie wg tabeli stanów),
  `Records.tsx` §3.7, `Evening.tsx` §3.6 (podium, tytuły). Accept: zrzuty; wyjątki usunięte.
- [ ] **20-09 Mini-gry na czas i quizy**
  `games/` mini-gry bez kart: Quiz i jego gry, Schulte §3.3 (pomyłka `warning-soft`, znalezione `line`), Sudoku,
  Szacowanie, Simon, Kolor, Stroop i reszta z listy spisu. Przejrzyj użycia `accent` pod D-03. Accept: zrzuty; wyjątki usunięte.
- [ ] **20-10 Podglądy i canvas**
  `games/previews.tsx`, Narysuj koło, Kalambury (kolory pędzla i tła canvasu czytane z tokenów przez
  `getComputedStyle`, nie stałe). Accept: `previews.test.tsx` zielony; zrzuty kafli i instrukcji; wyjątki usunięte.
- [ ] **20-11 Gry karciane na papierze**
  Licytacja §3.4, Sabotaż, Memory: `.paper-card`, ręka, odsłona, „Kara” z ikoną i słowem. Podróbka, Wyprawa bez papieru.
  Accept: testy `*.test.tsx` tych gier zielone; zrzuty; wyjątki usunięte.
- [ ] **20-12 Gęste plansze**
  Gomoku, Statki (`WARN` zamiast czerwieni), Chińczyk, Labirynt, Kropki i kreski, Kampus Tour (kolory grup na brązie,
  kontrast ≥ 3:1 obramowania pola), Państwa-miasta. Wyjątki gęstych plansz z `DESIGN.md` §6 zostają.
  Accept: zrzuty 2 i 4 graczy; wyjątki usunięte poza modułem kolorów.
- [ ] **20-13 Raport gier i stany połączenia**
  `Statystyki.tsx` (szeroki układ, tabele, `--color-series-*` sprawdzone walidatorem palety na nowym tle),
  rozłączenie, ponowne łączenie, czekanie na serwer. Accept: zrzuty 360×640 i 1400 px; strażnik ma **pustą** listę wyjątków.
- [ ] **20-14 Dokumenty i zamknięcie**
  `design/DESIGN.md` → `DESIGN.md` (ścieżki do makiety usunięte, sekcja 6 przepisana na „wyjątki”), `ZASADY.md` §4-5
  (`surface-raised`→`raised`, Satoshi→Bricolage, `StickyBar`→taca), `KONCEPT.md` §4 tylko gdy zmienia się stack;
  `.telos/areas/web-style.md` decyzje; usuń `design/`. Zrzuty „po” całego spisu obejrzane obok „przed”, pozycje odhaczone.
  Wpis `CHANGELOG` w `Changelog.tsx` (nowa druga liczba, język gracza) i jego test.
  Accept: `pnpm typecheck && pnpm test` i `pnpm --filter web build` bez błędów; spis w całości odhaczony.

## Notes
- Assumed: zrzuty i spis w `.planning/` (spis w gicie, obrazy poza gitem), bo `.planning/` trzyma plany propozycji.
- Assumed: pliki fontów pobierane z Google Fonts (OFL) jako zmienne `woff2`; jeśli brak wersji zmiennej, statyczne 400-800.
- Ryzyko: makieta nie sprawdziła gęstych plansz, Kalamburów, Państw-miast, raportu i stanów połączenia (`design/DESIGN.md` §6);
  tam decyzje zapadają na zrzutach w 20-12 i 20-13 i trafiają do `DESIGN.md`.
- Ryzyko: Martian Mono jest szeroki; pola z liczbami (kod 46 px, pigułka czasu, tabele raportu) sprawdzić na 360 px.
- Ryzyko: istniejące testy stylu mogą wymagać przepisania kilku asercji; każda zmiana z odpowiadającą zmianą dokumentu (D-05).
- Folder `design/` i `.telos/resume-test.md` są nieśledzone; `design/` zostaje do 20-14 jako wzorzec.
