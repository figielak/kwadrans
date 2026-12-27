# Roadmap
<!-- ≤ 80 lines. One phase per line, updated by `telos roadmap set <NN> <status>`:
     "- NN-name [status] goal · done when: criterion"
     status: planned | drafted | active | done | dropped
     NN-name must match the directory in phases/.
     Optional milestone headings "## M1 · Name"; a finished milestone collapses
     to "## M1 · Name — done (01–05)". -->

## M0 · Platforma i gry (przed telos) — done
<!-- Etapy 0-5 i 7 z dawnego planu w KONCEPT.md: infrastruktura, skorupa, Gomoku, Statki, Kampus Tour, PWA i rekordy,
     a poza planem Chińczyk, Memory, Labirynt, Kalambury, Państwa-miasta, 30 mini-gier i Turniej. Bez katalogów faz. -->

## M1 · Audyt spójności (GSD) — done (01–05)
<!-- Prowadzony w .planning/phases/ (usunięte, w gicie pod fb0f5d2); skrót był w .telos/AUDIT.md, w gicie pod 53da0f3. -->
- 01-audyt-zasad [done] kod zasad, testy i podpięcie kontra KONCEPT, ZASADY-GIER i ZASADY §2, §3, §6 · done when: FINDINGS F1 z plik:linia dla każdej gry
- 02-audyt-wygladu [done] ekrany kontra ZASADY §4-5 i DESIGN · done when: FINDINGS F2 (kolory, 48 px, 360×640, teksty, animacje, wibracje)
- 03-audyt-balansu [done] równe szanse partii, sufit, remisy, krzywa trudności, limity, gry główne · done when: FINDINGS F3 z rekomendacją
- 04-raport-akceptacja [done] jeden raport z priorytetami i decyzją użytkownika · done when: ZG4-v1 zatwierdzone i zakres S5-v1 zapisany
- 05-poprawki [done] zaakceptowane rozbieżności usunięte · done when: 62/62 pakietów, typecheck/test/build PASS

## M2 · Po audycie (propozycje, kolejność nieustalona, każda czeka na akceptację planu)
- 06-odbiory-urzadzen [dropped] domknąć odbiory U03, U04, U09, U14 i P11 na telefonie i w partiach · done when: każdy odbiór ma wynik albo jawną decyzję o pozostawieniu
- 07-atrakcyjnosc [done] ATR-00..05: pomiar, wyniki z momentem, rywalizacja w partii, wieczór w pokoju, wygląd, powroty · done when: zaakceptowane etapy wdrożone i zmierzone
- 08-podrobka [done] nowa gra główna `podrobka` (POD-01..07) · done when: TDD, ekran, podpięcie i odbiór 3/6 graczy z obserwatorem
- 09-blef-na-kosciach [dropped] nowa gra główna (BLEF-01..05) · done when: TDD, ekran, podpięcie i odbiór 2/6 graczy z obserwatorem
- 10-wyprawa [done] nowa gra główna (WYP-01..05) · done when: TDD, ekran, podpięcie i odbiór 2/6 graczy z obserwatorem
- 11-sabotaz [done] nowa gra główna (SAB-01..05) · done when: TDD, ekran, podpięcie i odbiór 3/6 graczy z obserwatorem
- 12-wspolny-szyfr [dropped] gra kooperacyjna z rozszerzeniem kontraktu o wynik drużyny (SZYFR-01..06) · done when: TDD, odbiór 2/6 i brak regresji starych gier
- 13-zapis-pokoi [done] stan pokoi w SQLite, przeżywa restart i deploy · done when: partia trwa po restarcie serwera
- 14-poprawka [done] gra karciana typu Uno, 2-6 graczy, ukryte ręce (KONCEPT §2.2) · done when: zestaw kart ustalony, TDD, ekran i odbiór
- 15-jak-grac [done] karta Jak grać dla każdej gry głównej, dostępna przed partią i w jej trakcie · done when: 11 gier głównych ma kartę, test pilnuje kompletu, odbiór techniczny 360×640 przy 2 i 6 graczach
- 16-kropki-i-kreski [done] gra główna Kropki i kreski (2-4 osoby): dorysowywanie kresek, kwadrat daje punkt i kolejny ruch, plansze 3×3, 5×5 i 7×7 · done when: ZASADY-GIER ma sekcję gry, testy zasad i pnpm test przechodzą, kafel i karta Jak grać są w lobby, odbiór techniczny 2 i 4 graczy z obserwatorem na 360×640 zaliczony
- 17-statystyki-i-profile [done] historia partii, profil gracza i ukryty raport gier /statystyki · done when: historia partii zapisywana, profil i raport dostępne, pnpm test przechodzi
- 18-licytacja [done] gra główna Licytacja na ślepo (2-6 osób): wszyscy naraz kładą zakrytą kartę 1-15 o odkrytą nagrodę, remisy się znoszą, 15 rund · done when: ZASADY-GIER ma sekcję gry, testy zasad i pnpm test przechodzą, kafel i karta Jak grać są w lobby, odbiór techniczny 2 i 6 graczy z obserwatorem na 360×640 zaliczony
- 19-atrakcyjnosc-etapy-4-5 [done] ATR-04 wybór gry i wygląd (jaśniejsze powierzchnie, kafle z podglądem, Dla was teraz), ATR-05 powroty (pojedynki, rekord pokoju, seria dni, wspólny układ wyzwania) · done when: zaakceptowany plan, wdrożenie i odbiór techniczny
- 20-styl-g [done] wdrożenie stylu G „Ciepłe drewno” z design/DESIGN.md na wszystkich ekranach i grach, bez pozostałości starego stylu · done when: strażnik stylu w testach ma pustą listę wyjątków, zrzuty 360×640 z pełnego spisu obejrzane, design/DESIGN.md zastąpił DESIGN.md, pnpm typecheck && pnpm test i build bez błędów
- 21-uklad-platformy [done] ekran główny, ekran po partii mini-gry i nagrody za postęp: mniej tekstu, jeden cel na ekranie, pętla Jeszcze raz · done when: zrzuty 360×640 ekranu głównego (nowy gracz, stały gracz) i wyniku mini-gry (solo, pokój 2 os., nowy rekord) obejrzane przez użytkownika, każda liczba wyniku pokazana raz, pnpm typecheck && pnpm test i build bez błędów
- 22-uklad-gier-glownych [done] ekrany partii i podsumowań gier głównych: czytelny stan, mniej szumu, wyraźne co teraz · done when: spis zrzutów 360×640 każdej gry głównej (2 i 4-6 os.) z poprawkami zaakceptowanymi przez użytkownika, pnpm typecheck && pnpm test bez błędów
- 23-kapsle [done] Kapsle, a main game for 2-6 players with 8 simultaneous shots, collisions and a central scoring target · done when: Rules and tests pass, 2 and 6 players finish 8 rounds on 360×640, shots stay secret until reveal, and timing and balance trials are recorded
- 24-owocowy-sloik [done] Owocowy słoik, a mini game for 1-6 players: drop fruit into a jar, equal fruit merge into bigger ones, same shuffled set of 120 for everyone · done when: Rules and tests pass, the server recomputes the score from the drops, solo and 6-player games finish on 360×640 at a steady frame rate, records and the daily challenge work, screenshots of the jar are recorded
- 25-minigolf [done] Minigolf, a main game for 2-6 players: everyone plays the same 9 holes with their own ball at their own pace, then watches a shared replay of each hole · done when: Rules and tests pass, the user accepts the stroke on the three-hole build, 2 and 6 players finish 9 holes on 360×640, rivals' shots stay hidden until you finish the hole, every hole is proven solvable, and balance and timing numbers are recorded
- 26-ryby-prototyp [done] prototype of the Na ryby haul: pick one of three fish shadows, hold and release to land it, four fish temperaments, dev-only · done when: at /dev/ryby on 360×640 a full 10-cast trip can be played, simulation shows no single shadow size wins at every skill level, and the user has decided in HISTORY: go on, rework or drop
- 27-ryby-postep [done] Na ryby as a solo game with saved progress: device key and transfer code, SQLite, trips, 3 waters with 24 species, album and medals · done when: progress survives a page reload, a server restart and a move to another device by code; all 24 species reachable in simulation
- 28-ryby-rywalizacja [done] Na ryby rivalry: water of the week, species records, news · done when: two players see the weekly ranking, species records and news of a beaten record; the week resets on Monday, Polish time
- 29-wyscig-kurczakow [done] Wyścig kurczaków, a main game for 2-6 players: hold to run, release to stop, dodge obstacles on a shared track · done when: Rules and tests pass, 2 and 6 players finish a match on 360×640 with an observer, tile and Jak grać card are in the lobby, balance and timing numbers are recorded
- 30-ukladanie-klockow [done] Układanie klocków, a mini game for 1-6 players: place shapes on a board and clear lines, same shape order for everyone · done when: Rules and tests pass, the server recomputes the score from the moves, solo and 6-player games finish on 360×640, records and the daily challenge work
- 31-przebudowa-interfejsu [done] platform screens outside games get a better layout and satisfying interaction, above all picking a game; style Ciepłe drewno stays, /statystyki excluded · done when: the user accepted the pick-a-game variant and each of the five screen groups on 360×640 before/after screenshots, every platform function and state from KONCEPT still works, reduced motion works, pnpm typecheck && pnpm test and build pass
- 32-satysfakcja-ekranow [done] shared moments on platform screens feel rewarding: evening champion, winner reveal, series final, countdown, readiness, room code · done when: all six moments work at 360x640, reduced motion stands still, behaviour scripts, typecheck, tests and build pass
- 33-ryby-wymiana [planned] Na ryby trading: swap single fish between players; the record stays with the catcher; protection against feeding from fake profiles · done when: two players on two devices swap a fish, both see it after a restart, and a repeated or cancelled offer never copies or loses a fish
- 34-ryby-wyglad [planned] Na ryby custom looks: own colours and shapes of rods, floats and boats for coins, visible to others · done when: a look bought for coins stays after a restart, shows in the haul scene and in the profile others open
- 35-impreza [active] Impreza, a party for up to 30 people above ordinary rooms: a hall with people, tables and a shared score, free seating, a read-only TV page and a closing summary; saved in SQLite · done when: 30 simulated people play at several tables at once, the party survives a server restart and the admin leaving, every finished match adds points (1 for playing, 3 for a win), the TV page and the summary work, ordinary rooms behave as before
- 36-czolko [planned] Czółko, a social guessing game for ordinary rooms and Impreza, also played on one shared phone · done when: rules and tests pass, a match finishes in an ordinary room and on one phone at a party, points reach the party table, tile and Jak grać card are in the lobby, screens fit 360×640
- 37-tajniacy [planned] Tajniacy, a two-team word game: 4-6 people in an ordinary room, up to 10 at a party table; adds bigger tables to Impreza only · done when: rules and tests pass, 4 people finish a match in a room and 10 at a party table, only the clue givers see the key, the whole winning team gets the points, ordinary rooms stay at 6
- 38-mafia [planned] Mafia, a hidden-role game for 7-15 people, only at a party; the phone replaces the narrator: roles, night, votes · done when: rules and tests pass, 7 and 15 people finish a match at a party table, roles never leak to other players or the TV page, the game is absent from ordinary rooms
- 39-promocja [planned] public game pages and readiness for strangers: static /gry pages with rules and a Zagraj button that opens a room with that game, nick filter, a tested room limit per IP, anonymous counter of entry sources · done when: 8 game pages and /gry show their text without JavaScript, each opens a room with its game chosen, sitemap is served, vulgar nicks are refused and ranking entries can be hidden, the room limit comes from a load test, the report shows matches per entry source
