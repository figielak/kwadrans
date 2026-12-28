<p align="center">
  <img src="apps/web/public/icon.svg" width="96" alt="Logo Kwadransa" />
</p>

<h1 align="center">Kwadrans</h1>

<p align="center">
  Gry multiplayer w przeglądarce, do grania ze znajomymi.<br />
  Jedna strona, kod pokoju, każdy gra na swoim telefonie.
</p>

<p align="center">
  <a href="https://games.figielak.dev">games.figielak.dev</a>
  ·
  <a href="https://github.com/figielak/kwadrans/actions/workflows/ci.yml"><img src="https://github.com/figielak/kwadrans/actions/workflows/ci.yml/badge.svg" alt="CI" align="center" /></a>
</p>

## Co to jest

- **Bez kont i instalacji.** Wpisujesz nick i czteroznakowy kod pokoju. Stronę można dodać do ekranu głównego jako PWA.
- **Do 6 graczy w pokoju**, kilka pokoi równolegle; kto nie ma miejsca przy stole, ogląda.
- **Impreza do 30 osób.** Jeden kod, wspólna sala, kilka stołów naraz i jedna tabela punktów, także na telewizorze.
- **Tryb cichy.** Ciemny motyw, bez dźwięku, wibracje zamiast powiadomień, limit czasu na turę.
- **Odporność na słabe Wi-Fi.** Stan gry żyje na serwerze, klient łączy się ponownie sam, a po odświeżeniu strony wracasz do partii.
- **Także w pojedynkę.** Wyzwanie dnia (jedna mini-gra dziennie, ta sama dla wszystkich) i rekordy wszech czasów w każdej mini-grze.

## Gry

| Gra | Graczy | W skrócie |
|---|---|---|
| **Kampus Tour** | 2-4 | gra planszowa o kupowaniu pól i czynszach, w realiach Politechniki Rzeszowskiej i Rzeszowa |
| **Statki** | 2 | cztery tryby, od szybkiego 8×8 po flotę wojenną 12×12 |
| **Gomoku** | 2 | pięć w rzędzie na planszy 15×15 |
| **Chińczyk** | 2-4 | tryb klasyczny i szybki |
| **Memory** | 2-6 | trzy rozmiary planszy |
| **Poprawka** | 2-6 | studencka karcianka: dokładasz kartę z tym samym przedmiotem albo symbolem, wygrywa pusta ręka |
| **Państwa-miasta** | 2-6 | 5 rund, wszyscy piszą naraz, odpowiedzi ocenia głosowanie |
| **Mini-gry** (30) | 1-6 | krótkie wyzwania na refleks, pamięć, oko i liczenie: Refleks, Sekwencja, Narysuj koło, Mapa, Wieża, Rytm, Sudoku i inne |
| **Na ryby** | 1 | łowienie z zapisem postępu: album 24 gatunków, trzy łowiska, sprzęt za monety |
| **Turniej** | 1-6 | seria mini-gier w jednym pokoju ze wspólną tabelą punktów |

Dokładne zasady każdej gry: [ZASADY-GIER.md](ZASADY-GIER.md).

## Jak to działa

```
Telefon (PWA, React)  ⇄  WebSocket  ⇄  Serwer Colyseus (Node)
                                          │
                                          ├─ logika gier (czyste funkcje TS)
                                          └─ SQLite (ranking, rekordy i zapis pokoi na czas restartu)
```

Serwer jest jedynym źródłem prawdy. Klient wysyła intencje („rzucam kośćmi”), serwer je waliduje, losuje,
liczy nowy stan i rozsyła każdemu graczowi jego widok, więc ukrytych informacji (ręka, plansza przeciwnika) nie da się podejrzeć.

Każda gra to moduł niezależny od sieci i interfejsu: `setup`, `validateMove`, `applyMove`, `playerView`, `isOver`
(kontrakt `GameDefinition` w [packages/games/src/core.ts](packages/games/src/core.ts)).

**Stack:** TypeScript, pnpm workspaces, Colyseus + Express, zod, Vite + React, Tailwind, SQLite (`node:sqlite`), Vitest, Docker.

### Kierunki rozwoju stacku

Rekomendacja dla kolejnych gier to zachowanie [obecnego stacku](KONCEPT.md#4-stack) i rozszerzanie go pod potrzeby konkretnej gry.
Migracja całej platformy do Unity lub Godota nie jest potrzebna. Poniższe opcje wymagają osobnej decyzji przed wdrożeniem.

O wyborze sposobu synchronizacji decyduje to, **czy gracze mogą wpływać na ruch obiektów w trakcie jego trwania**.

| Przebieg gry | Przykład | Jak obsłużyć rozgrywkę |
|---|---|---|
| Stan zmienia się po decyzji gracza lub upływie tury | Chińczyk, karcianki | Zachować obecny model `GameDefinition`. Serwer rozlicza ruch i wysyła każdemu jego widok. |
| Po strzale gracz czeka na wynik | Kapsle, Minigolf | Serwer oblicza cały ruch, w tym zderzenia i punkty. Telefon odtwarza tor ruchu z przesłanych próbek. |
| Każdy ma własny ruch, który nie wpływa na innych | Wyścig kurczaków | Telefon liczy bieg od razu, a serwer odtwarza go z zapisu palca i sam ustala wynik. Rywali widać z kanału `live`. |
| Świat zmienia się sam, a gracze mogą w każdej chwili zareagować | Obrona zamku | Dodać pętlę symulacji w Colyseus. Wysyłać zmiany stanu, a na telefonie płynnie odtwarzać ruch między aktualizacjami. |

**Grafika i fizyka.** React pozostaje przy lobby, sterowaniu i wynikach. Do prostych plansz wystarczą SVG i CSS.
Dla animowanej sceny 2D warto najpierw sprawdzić Canvas 2D, a przy wielu ruchomych obiektach rozważyć PixiJS.
Do grafiki 3D można rozważyć Three.js. Dla kilku krążków wystarczy własna symulacja w TypeScript.
Owocowy słoik ma własną fizykę kół w `packages/games/src/sloik.ts`: serwer odtwarza nią próbę i sam liczy wynik, a gotowa biblioteka tylko u klienta by tego nie dała.
Matter.js albo Rapier 2D warto rozważyć dopiero przy innych kształtach niż koła.
Nowe zależności wymagają zgody. Większe biblioteki graficzne warto ładować dopiero po wybraniu danej gry.

**Postęp i wydajność.** Ekwipunek zachowywany między partiami wymaga osobnego zapisu w SQLite i sposobu rozpoznawania
właściciela niezależnie od nicku. Obecny zapis pokoju znika po jego zamknięciu. Przed zmianą limitu pamięci kontenera
(`256m`) warto zmierzyć zużycie RAM, czas symulacji i rozmiar wiadomości przy kilku równoległych pokojach na Raspberry Pi.

## Uruchomienie

Wymaga Node 24 i pnpm 12.

```sh
pnpm install
pnpm --filter server dev   # http://localhost:2567
pnpm --filter web dev      # http://localhost:5173
pnpm typecheck && pnpm test
```

Drugi katalog roboczy (`git worktree`) potrzebuje własnych portów: `PORT=2568 pnpm --filter server dev`
i `VITE_SERVER_PORT=2568 pnpm --filter web dev --port 5174 --strictPort`. Bazę każdy katalog ma własną.

Tryb testowy `http://localhost:5173/dev?n=4` pokazuje kilku graczy obok siebie w jednym pokoju.
`/dev?n=4&impreza` sadza ich na jednej imprezie, a ekran na telewizor to `/impreza/KOD`.

Imprezę w przeglądarce sprawdza `node design/przebudowa/skrypt/impreza.mjs [folder na zrzuty]` (najpierw `pnpm --filter web build`),
a 30 osób, sześć stołów i restart serwera: `pnpm --filter server exec vitest run src/impreza.load.test.ts`.

## Struktura

```
packages/games/src/   zasady gier z testami, kontrakt, rejestr GAMES
apps/server/src/      pokój Colyseus, SQLite, API rankingów
apps/web/src/         frontend: screens/ (platforma), games/ (interfejs każdej gry)
```

| Dokument | Zawartość |
|---|---|
| [KONCEPT.md](KONCEPT.md) | założenia, katalog gier, architektura, reguły platformy |
| [ZASADY-GIER.md](ZASADY-GIER.md) | dokładne zasady każdej gry |
| [ZASADY.md](ZASADY.md) | proces dodawania gry, obowiązkowe testy, spójność wyglądu i animacji |
| [DESIGN.md](DESIGN.md) | styl wizualny: tokeny, wzorcowe sekcje, stany |
| [AGENTS.md](AGENTS.md) | instrukcje dla agentów AI |

## Deploy (Raspberry Pi)

Push na `master` uruchamia CI, które buduje obraz `linux/arm64` i publikuje go w GHCR jako `ghcr.io/figielak/kwadrans:<sha>`.
Sam push nie zmienia produkcji: wersję przypina repo `homelab` (katalog `stacks/kwadrans/`, na Pi `/opt/homelab`).
Jeden kontener serwuje frontend i WebSockety, a Cloudflare Tunnel wystawia go pod `games.figielak.dev` bez otwierania portów.

Nowa wersja, gdy CI skończy budować:

```sh
cd ~/Documents/Projects/homelab
scripts/kwadrans-version.sh && git push   # przypina najnowszy zbudowany commit
ssh castle 'cd /opt/homelab && git pull --ff-only && cd stacks/kwadrans && docker compose up -d'
```

Konkretna wersja albo powrót do starszej: `scripts/kwadrans-version.sh <sha>`, dalej tak samo. Ustawienia produkcji zmienia się tylko przez repo `homelab`,
nie ręcznie na Pi.
Baza, kopie i odtwarzanie od zera: `docs/services/kwadrans.md` w `homelab`.

Ukrycie nicku w rankingach, rekordach, profilach i „Na ryby” (partie zostają w bazie, działa od razu, bez restartu; nick bez różnicy wielkości liter i polskich znaków):

```sh
ssh castle docker exec kwadrans node apps/server/src/nicki.ts ukryj obraźliwy_nick   # albo: pokaz obraźliwy_nick, lista
```

Kontener ma system plików tylko do odczytu: serwer może pisać tylko w `/app/data` (baza) i `/tmp` (znika przy restarcie).

Utworzenie tunelu od nowa, gdy nie ma kopii `credentials.json` (bez Zero Trust; domena `figielak.dev` jest na koncie Cloudflare),
z [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) na dowolnej maszynie:

```sh
cloudflared tunnel login                              # w przeglądarce wybierz figielak.dev
cloudflared tunnel create games                       # tworzy ~/.cloudflared/<UUID>.json, czyli credentials.json
cloudflared tunnel route dns games games.figielak.dev # rekord CNAME na tunel
```

Tunel łączy się z Pi na zewnątrz, więc działa za CGNAT i bez przekierowania portów.

Aktualizacja nie kończy partii: przed zamknięciem serwer zapisuje pokoje do SQLite (ta sama baza co ranking), po starcie je odtwarza,
a otwarte strony same wracają na swoje miejsca. Przerwa trwa tyle, ile wymiana kontenera. Tak samo działa restart i awaria (traci najwyżej ostatnie 5 s).
Zapis starszy niż godzina przepada. W dev to samo dzieje się przy każdym restarcie `node --watch`.
