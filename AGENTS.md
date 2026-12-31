# AGENTS.md

Instrukcje dla agentów AI (Claude Code, GitHub Copilot). Odpowiadaj po polsku.

Kwadrans: prywatna platforma gier multiplayer w przeglądarce (games.figielak.dev): monorepo pnpm, TypeScript,
serwer Colyseus (Node 24), frontend Vite + React, zasady gier jako czyste funkcje w `packages/games`.

## Najpierw przeczytaj

| Plik | Co zawiera | Kiedy czytać |
|---|---|---|
| `KONCEPT.md` | założenia, katalog gier, architektura, kontrakt `GameDefinition`, reguły platformy, mini-gry i rekordy, stack | zawsze, przed pierwszą zmianą |
| `ZASADY-GIER.md` | dokładne zasady każdej gry | przed zmianą gry (jej sekcja) |
| `ZASADY.md` | proces dodawania gry, obowiązkowe testy, spójność zasad, wyglądu, animacji i wibracji | przed nową grą albo zmianą ekranu gry |
| `DESIGN.md` | styl wizualny: tokeny, wzorcowe sekcje, stany (przy sprzeczności wygrywa `ZASADY.md`) | przed zmianą wyglądu |
| `PREFERENCJE.md` | co się użytkownikowi podoba, a co nie (materiał na przyszły skill) | przed projektowaniem ekranu gry (skrót) |
| `README.md` | dev i deploy | przy pracy z infrastrukturą |

Te pliki są źródłem prawdy. Nie powielaj ich treści tutaj; po zmianie zasad lub architektury popraw właściwy plik.

`.telos/` to pamięć projektu i bieżący stan prac: `STATUS.md` mówi, gdzie jesteśmy, `ROADMAP.md` podaje fazy,
`MAP.md` wskazuje obszary kodu, a `areas/<obszar>.md` trzymają ich punkty wejścia, decyzje i pułapki.
To nie jest źródło prawdy; przy sprzeczności wygrywają pliki z tabeli wyżej. Stan i fazy zmienia się poleceniami `telos`
(`status set`, `roadmap set`, `history add`). Archiwum jest w historii gita: zakończony audyt spójności (fazy 01-05) pod `fb0f5d2`, dawne skróty `.telos/` (AUDIT, PROPOSALS, GAMES, LESSONS)
i rozpiski faz 07-16 pod `53da0f3`, a rozpiski faz 18-22 i dawny katalog `.planning/` (spisy zrzutów, plany porzuconych gier) pod `9107dc5`.

## Komendy

```sh
pnpm install
pnpm --filter server dev   # http://localhost:2567, node --watch (restart po zmianie w apps/server i packages/games)
pnpm --filter web dev      # http://localhost:5173, tryb testowy: /dev?n=4
pnpm typecheck && pnpm test
pnpm --filter @kwadrans/games exec vitest run src/<gra>.test.ts   # jeden plik testów
pnpm --filter web build
```

Przed zgłoszeniem zmiany jako gotowej: `pnpm typecheck && pnpm test` bez błędów (to samo sprawdza CI).

## Sposób pracy

- Plan → akceptacja użytkownika → implementacja.
- TDD: testy zasad gry (`packages/games/src/<gra>.test.ts`) w osobnym commicie **przed** implementacją.
  Nie zmieniaj testów pod implementację; jeśli zasada była zła, najpierw popraw test i `ZASADY-GIER.md`.
- Zmiana zasad gry = aktualizacja `ZASADY-GIER.md` w tym samym zadaniu; `KONCEPT.md` tylko przy zmianie katalogu gier albo reguł platformy.
  Zmiana zasad gry głównej poprawia też jej kartę „Jak grać” w `apps/web/src/screens/howToPlay.ts`.
- Przed publikacją na `master` zmian widocznych dla graczy dodaj jeden wpis na początku `CHANGELOG` w `apps/web/src/screens/Changelog.tsx`, opisujący całość językiem gracza: nowy numer (same poprawki: trzecia liczba, nowość: druga), data i krótki `title` z tematem, najlepiej nazwą gry. Publikacja bez widocznych zmian nie zmienia numeru.
- Po nowej grze albo większej zmianie wyglądu sam zadaj użytkownikowi 2-4 krótkie pytania o konkretne szczegóły (co się podoba, co przeszkadza, czego mógł nie zauważyć), bez czekania na przypomnienie.
  Odpowiedzi i każdą inną ocenę wyglądu od razu dopisz do `PREFERENCJE.md`. Przy drobnych poprawkach nie pytaj.
- Commity po angielsku, Conventional Commits (format niżej). Commit i push tylko na prośbę użytkownika.
- Push na `master` buduje i publikuje obraz produkcyjny, więc pracuj na gałęzi.

### Format commita

```
<type>(<scope>): <summary>

<why the change was needed, 1-3 sentences>

- <key change>
- <key change>

<footer: BREAKING CHANGE, state version, app version>
```

- `type`: `feat`, `fix`, `test`, `refactor`, `perf`, `docs`, `chore`.
- `scope`: id zadania w fazie Telos (`23-06`), poza fazą id gry (`kapsle`) albo obszar (`server`, `web`, `lobby`, `records`); gdy nic nie pasuje, `quick`.
- `summary`: tryb rozkazujący, mała litera, bez kropki, cały nagłówek do 72 znaków. Nazwy gier jak w UI, bez tłumaczenia.
- Treść mówi, dlaczego i co się zmienia dla gracza albo kodu, a nie wymienia pliki. Drobna zmiana może mieć sam nagłówek.
- Stopka tylko, gdy jest co podać, np. `State-Version: kapsle 2`, `App-Version: 1.10.0`.
- Jeden commit to jedna zmiana; testy zasad osobno, przed implementacją. Merge: `merge: <branch> - <summary>`.
- Starej historii nie przepisujemy. Teksty w aplikacji i dokumentacja zostają po polsku.

```
feat(kapsle): change scoring fields every round

Aiming at the centre was the best answer in every round, so rounds felt alike.

- add Tarcza, Pierścień and Wyspy layouts in a random order
- preview the next layout in the board corner
- return only knocked-out caps to the start

State-Version: kapsle 2
App-Version: 1.10.0
```

## Twarde reguły

- **Serwer jest jedynym źródłem prawdy.** Klient wysyła intencje, `validateMove` jest jedynym strażnikiem.
  Jawny wyjątek: kanał `live` to dekoracyjna liczba zgłaszana przez klienta, przekazywana rywalom bez `validateMove`; nie wpływa na stan zasad, wyniki ani rekordy.
  Drugi wyjątek: Czółko na jednym telefonie na imprezie prowadzi telefon, a serwer liczy punkty z liczb tur (`ZASADY-GIER.md` §21).
- **Losowość tylko z `rng`** przekazanego do `setup` i `applyMove`. Żadnego `Math.random` ani `Date.now` w zasadach.
- **Stan gry to zwykły obiekt JSON**, `applyMove` zwraca nowy i nie zmienia poprzedniego.
  Pokoje przeżywają restart serwera, więc zmiana kształtu stanu istniejącej gry podbija jej `stateVersion` (szczegóły: `ZASADY.md`).
- **Ukryte informacje** filtruje `playerView`; obserwator dostaje widok dla `""`.
- **`apps/server` nie może mieć bezpośredniej zależności `zod`** (druga kopia `@colyseus/core` daje
  „seat reservation expired”). Schematy trzymamy w `packages/games`.
- **`id` gry nigdy się nie zmienia** (klucz rankingu w SQLite), nawet gdy zmienia się nazwa w UI.
- **Bez nowych zależności** bez zgody użytkownika; animacje w CSS (`index.css`), wspólne funkcje z `core.ts`.
- **UI**: tylko ciemny motyw, kolory z tokenów, teksty po polsku bez em-dashy, kolor gracza zamiast czerwieni
  dla jego akcji, pola dotykowe min. 48 px, ekran mieści się na 360×640. Szczegóły w `ZASADY.md` (sekcje 4 i 5).

<!-- telos:start v5 -->
## Telos
Project memory in `.telos/`, kept by the `telos` CLI. Read only what the step needs:
PROJECT.md (rules) · MAP.md (where things are) · STATUS.md (now/next) · ROADMAP.md (phases)
· phases/NN-name.md (the current plan) · HISTORY.md (why).
- Run `telos status` first in every session: phase, next step, stale areas.
- Locate code via MAP.md; never read the whole repo. Before editing under a path, read its
  area: `telos area for <path>` names it, then read `.telos/areas/<name>.md`.
- Never recreate paths or approaches listed in HISTORY.md §Delete-zone.
- Steps: run `telos ctx <step>` and follow its output (`/telos:<step>` in Claude Code):
  `plan [NN]` a phase · `close` it · `catchup` after work done outside Telos · `map` the code.
- Tick a task's box in the phase file when its work lands; change ROADMAP, STATUS and
  HISTORY only through `telos`; edit other `.telos/` files only when asked.
- `.telos/` files are written in English; reply in the user's language.
- Commits: Conventional Commits, scope = task id (`feat(01-02): …`), else see „Format commita”; stage
  specific files only (never `git add -A` or `.`); never `--no-verify`, `reset --hard`, push.
<!-- telos:end -->
