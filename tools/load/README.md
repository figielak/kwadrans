# Test obciążenia pokoi

`rooms.mjs` otwiera coraz więcej pokoi, w których boty grają prawdziwe partie sześciu gier, i mierzy opóźnienie ruchu, pamięć i procesor serwera.
Z wyniku pochodzi limit wszystkich pokoi, `MAX_ROOMS` w `apps/server/src/LobbyRoom.ts` (`.telos/phases/39-promocja.md`, 39-05).

**Nie kieruj go na produkcję**: partie botów trafiają do bazy serwera, z którym się łączy. Adresy `figielak.dev` skrypt odrzuca.

## Na laptopie

```sh
cd apps/server && PORT=2577 DB_PATH=/tmp/kwadrans-load.db node src/index.ts   # osobny serwer z pustą bazą
node tools/load/rooms.mjs --rooms 5,20,40                                     # w drugim terminalu, z katalogu repo
```

## Na Raspberry Pi

Osobny kontener z tym samym obrazem i limitami co produkcja, z pustą bazą w pamięci. Skrypt działa na laptopie w tej samej sieci, żeby boty nie zabierały procesora Pi.
Tylko gdy nikt nie gra.

```sh
ssh castle 'docker run -d --rm --name kwadrans-load --memory 256m --pids-limit 200 --read-only --tmpfs /tmp --tmpfs /data \
  -e DB_PATH=/data/games.db -e TZ=Europe/Warsaw -p 2577:2567 "$(docker inspect -f "{{.Config.Image}}" kwadrans)"'

node tools/load/rooms.mjs --url http://ADRES_PI:2577 --rooms 5,10,20,40,80 --seconds 30 --guard https://games.figielak.dev \
  --probe 'ssh castle docker exec kwadrans-load cat /sys/fs/cgroup/memory.stat /sys/fs/cgroup/cpu.stat /sys/fs/cgroup/memory.events'

ssh castle docker stop kwadrans-load   # kontener i jego baza znikają
```

`--guard` co chwilę czyta tylko `/health` podanego serwera i przerywa test, gdy ten zwolni.

## Opcje

| Opcja | Domyślnie | Znaczenie |
|---|---|---|
| `--rooms` | `5,10,20,40` | kolejne liczby pokoi, rosnąco; średnio 4 osoby w pokoju |
| `--seconds` | `8` | pomiar na jeden krok |
| `--think` | `1000` | średni czas między ruchami bota w ms, co najmniej 220; ludzie grają wolniej |
| `--probe` | brak | polecenie wypisujące `memory.stat`, `cpu.stat` i `memory.events` z cgroup |
| `--guard` | brak | adres serwera, który nie może zwolnić |
| `--limit` | `256` | limit pamięci kontenera w MB |
| `--max-p95` | `300` | dopuszczalne opóźnienie ruchu w ms |

Test kończy się przed czasem, gdy ruch p95 przekroczy próg, pamięć 85% limitu, strażnik zwolni, zabraknie pamięci albo bot trafi na błąd.
„skrypt p99” to zadyszka samego skryptu (ok. 11 ms to norma); gdy rośnie do kilkudziesięciu ms, ogranicza laptop, a nie serwer.
Opóźnienie na prawdziwym telefonie jest większe o drogę przez internet i Cloudflare.
