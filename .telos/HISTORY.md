# History
<!-- Why things were decided, removed or reverted. Changes themselves live in git. -->

## Delete-zone
<!-- Never rotated. One line each; do not recreate unless the user asks.
     "- `path/` — reason (ref, YYYY-MM-DD)"   ← checked by the edit hook
     "- approach: … — reason (ref, YYYY-MM-DD)" ← injected into plan/quick bundles
     `history add remove … --path <relative-path>` or `--approach <text>` records one target.
     `history add revert …` clears only its exact selector; no selector means Log only. -->
- approach: sterowanie przechylaniem telefonu w Czółku — Czółko: tilting the phone removed on the user's decision; it needs HTTPS and permission and one marking person with undo replaces it; last code: 4dc2470 (36, 2026-12-29)
- approach: gra główna Wyprawa (wspólny szlak, tajna decyzja powrotu) — Wyprawa była niewypałem (ocena użytkownika), gra usunięta w całości; ostatnia wersja kodu i zasad: 27c4a37 (quick, 2026-12-21)
- approach: gra główna Sabotaż (zakryte stosy, licytacja i odkrywanie) — Sabotaż był niewypałem (ocena użytkownika), gra usunięta w całości; ostatnia wersja kodu i zasad: 27c4a37 (quick, 2026-12-21)
- approach: gra kooperacyjna Wspólny szyfr — Wspólny szyfr porzucony decyzją użytkownika przed implementacją; plan: git show 9107dc5:.planning/WSPOLNY-SZYFR-PLAN.md (12, 2026-12-21)
- approach: gra główna Blef na kościach — Blef na kościach porzucony decyzją użytkownika przed implementacją; plan: git show 9107dc5:.planning/BLEF-NA-KOSCIACH-PLAN.md (09, 2026-12-21)
- approach: ręczne skróty kontekstu w .telos/ (GAMES.md, AUDIT.md, PROPOSALS.md, LESSONS.md) zamiast obszarów — Ręczne skróty w .telos/ (GAMES, AUDIT, PROPOSALS, LESSONS) dezaktualizowały się bez kotwicy; wiedza w .telos/areas/, archiwum 53da0f3 (quick, 2026-11-18)
- approach: dodanie zod jako zależności apps/server — Bezpośrednia zależność zod w apps/server psuje dołączanie do pokoju (quick, 2026-11-05)
- approach: osobne losowanie rodzaju planszy lub wytrzymałości balonu zamiast kompletu — Osobne losowanie trudności na planszę zastąpione potasowanymi kompletami (quick, 2026-11-05)
- approach: losowy cel Stopera (6-14 s) lub losowe BPM Rytmu — Losowy cel Stopera i losowe tempo Rytmu dawały nierówne szanse rekordów (quick, 2026-11-05)
- approach: kolo.turn / limit mini-gry odnawiany wynikiem lub próbą rywala — turn() w Narysuj koło odnawiał limit po próbie; usunięte w P4-022 (05, 2026-11-05)
- `plany` — Szkice mini-gier w plany/ usunięte; zasady tylko w ZASADY-GIER.md (quick, 2026-11-05)

## Log
<!-- Newest first; written by `telos history add`. Over limits.history_entries,
     oldest entries move to HISTORY-archive.md.
     "- YYYY-MM-DD <kind> <ref>: text"
     kinds: decision | phase | revert | remove | quick | profile | init
     ref: NN, NN-MM, ADR NNN, quick, telos
     Archive is installed first; after an interrupted write it may duplicate live Log rows. -->
- 2026-12-31 phase 45: closed 45-wlasna-postac: 11/11 tasks; a look is chosen once, kept on the phone and drawn in the lobby, hall, party games and on TV; tests cover refresh, return, restart, equal markup for every role and identical figures in the Anonimowe wyznania reveal; the owner accepted the editor; build, types and tests pass; not checked on a phone
- 2026-12-31 phase 40: closed 40-bez-konca-partii: in games for 3+ people a match goes on without the person who left and gives the seat back by code, also in series and at party tables; two-player matches still end by walkover. Podróbka and Anonimowe wyznania end at two (owner). Kampus Tour keeps the clock's moves for a leaver, its own hook dropped by the owner before a rework. Checked live at 360×640; build, typecheck and tests pass
- 2026-12-31 phase 44: closed 44-piec-sekund: matches with 3 and 6 players in the browser at 360x640, min and max matches in rooms and points at party tables covered by tests, prompts stay hidden until the start, typecheck, tests and build pass, accepted by the owner
- 2026-12-31 phase 43: closed 43-ranking-znajomych: matches with 3 and 6 players finished in rooms at 360x640, Impreza points and privacy covered by tests, typecheck, tests and build pass, accepted by the owner
- 2026-12-31 phase 42: closed 42-anonimowe-wyznania: matches with 3 and 6 players finished in rooms at 360x640, Impreza points and privacy covered by tests, typecheck, tests and build pass, accepted by the owner
- 2026-12-30 phase 38: closed 38-mafia: matches of 7 with a spectator (mafia wins, runoff, host exit, rematch, server restart) and of 15 (town wins) finished in the browser at 360x640, reload in every phase; messages to phones, hall and TV carry no foreign roles; Mafia cannot be picked outside its party table; mafia and town wins, leavers, third match and a stopped match score as in the rules; build, types and tests pass; not checked on real phones; version 2.10.0
- 2026-12-29 phase 41: closed 41-bez-filtra: full matches of 3 with a spectator and of 6 in the browser at 360x640, and one at a party table with a server restart mid-reading; 550 messages to listeners carried no answer text before the verdict; refresh and timeout in every phase, tie, rematch, leaving, ranking and party points checked; only the judge reads the answers (user); build, types and tests pass; version 2.9.0
- 2026-12-29 phase 37: closed 37-tajniacy: matches of 4 with a spectator, 5, 6, 7 and 10 people finished in the browser at 360x640 with all three endings, restart, return and rematch; raw socket frames carry the key only to the two captains; a restart keeps the turn and saves the result once; clues are spoken, not typed (user); accepted by the user; build, types and tests pass; version 2.8.0
- 2026-12-29 phase 36: closed 36-czolko: build, types, tests pass; a 3-person room match and a 10-person one-phone match finished, points reached the party table, tile and card in lobby, screens fit 360x640; real-phone acceptance not confirmed
- 2026-12-29 remove 36: Czółko: tilting the phone removed on the user's decision; it needs HTTPS and permission and one marking person with undo replaces it; last code: 4dc2470
- 2026-12-29 phase 39: closed 39-promocja: /gry and 8 static pages, sitemap live in production, rude nicks refused and hiding command, 80 rooms after a test on the Pi, visits and matches per page in the report; build, types and tests pass
- 2026-12-27 phase 35: closed 35-impreza: 30 people at 6 tables with 36 matches and a restart agree with an independent sum (impreza.load.test.ts); a whole evening in the browser with the TV, a restart and the admin gone passes; peak 128 MB; ordinary room and solo unchanged; version 2.5.1
- 2026-12-27 decision 06: Phase 06 dropped, the user's choice: we do not plan trials on phones or with people. U03, U04, U09, U14 and P11 stay without a result; list: git show 53da0f3:.telos/AUDIT.md
- 2026-12-23 phase 29: closed 29-wyscig-kurczakow: 2 players with an observer and 6 players finished five heats at 360x640, the server repeated the run to the tick, also with 500 ms of delay, a refresh and a hidden tab; limits, tie, rematch and walkover pass; 60 random tracks can be finished; build, types and tests pass; not checked on a phone
- 2026-12-23 decision 28: Na ryby: trading (33) and custom looks (34) wait for the future, the user's choice. Review about 2027-01-20, after four weeks of data: how many profiles have attempts in week 3 and 4 against week 1 (ryby_attempts), and where players stop in the main game (ryby_fish.caught_at, gear in the save). Then choose orders (catch 3 perch), looks or nothing. Looks before trading: coins lose their use after the last purchase, and trading needs several active players and guards against fake profiles
- 2026-12-23 phase 28: closed 28-ryby-rywalizacja: three players at 360x640 on a real server with a moved clock saw the ranking, record holders and beaten-record news equal to SQLite; the week changed on Monday 00:00 Polish time; a haul survived SIGKILL; p95 at most 5.6 ms at 4x throttling; build, types and tests pass; not checked on a phone; version 2.2.0
- 2026-12-23 phase 27: closed 27-ryby-postep: a browser at 360x640 kept coins, gear and album through a reload, SIGTERM, SIGKILL and a move by code, checked in SQLite; all 24 species reached in simulation; pace retuned to about 6 h for all gear (D-13); not checked on a phone
- 2026-12-22 decision 27: Na ryby: all gear takes about 10 hours with 13 purchases (six floats, a sonar marking species missing from the album), the user's choice over raising prices alone, which left gaps of about 30 trips
- 2026-12-22 phase 26: closed 26-ryby-prototyp: user picked the hold and release haul and decided go; typecheck, tests and build pass; a bot played the whole first trip with lessons at 360x640; not checked on a phone by Claude
- 2026-12-22 decision 26: Na ryby: go. A flex game: album for new players, biggest and rarest fish for regulars, coins with rod, float and boat upgrades. Gear opens waters, species and heavier fish but never changes the length roll, so records stay fair. Limited and 1/1 fish come in 28, trading and custom looks later
- 2026-12-22 decision 26: Na ryby: the haul is Trzymanie (hold to reel, release when the fish jerks), the user's choice after playing all three; Zacięcie and Przeciąganie removed, last version of their code: d4559ea
- 2026-12-22 phase 32: closed 32-satysfakcja-ekranow: six shared moments (evening champion, winner reveal, series final, countdown, readiness, room code) checked at 360x640 with normal and reduced motion; eight behaviour scripts, typecheck, tests and build pass; vibration strength not judged on a phone; part of 1.17.0
- 2026-12-22 phase 31: closed 31-przebudowa-interfejsu: user accepted the list variant and all five before/after sheets at 360x640; behaviour scripts and the whole evening walk pass, also with reduced motion; typecheck, tests and build pass; version 1.17.0; D-29, D-30, D-31, D-33 not checked on a phone
- 2026-12-22 decision 30: Klocki and Owocowy słoik are long solo games (long: true): records and solo play, but outside the mini-game list, tournament, daily challenge and random pick, because they last minutes
- 2026-12-22 phase 30: closed 30-ukladanie-klockow: rules, tests and server replay pass, solo/2/6 players finish at 360×640, records work, user accepted dragging and rewards; daily challenge and tournament dropped on the user's decision (long solo game)
- 2026-12-22 phase 14: closed 14-poprawka: 78 kart w ZASADY-GIER §16, testy zasad przed kodem, ekran-stół 360×640, odbiór 2 i 6 graczy oraz obserwatora, build, typy i testy (3206+334+847) bez błędów, wersja 1.14.0
- 2026-12-22 decision 14: Poprawka: przewaga zaczynającego 5,5 pkt przy 2 planujących botach przyjęta przez użytkownika, bo rewanż zmienia zaczynającego; ekran to stół z rywalami i lotami kart, bo lista była nudna
- 2026-12-22 decision 25: Minigolf: piłki rywali jawne przez cały dołek (odwraca D-02), bo ukryte odbierały chęć rywalizacji; wspólna powtórka usunięta, odsłona 12 s
- 2026-12-22 phase 24: closed 24-owocowy-sloik: build, types and tests pass; score equal in Node, WebKit and SpiderMonkey; solo and 6 players at 360x640, p95 1.8 ms per frame at 4x throttling; watermelon made reachable; jar restart bug fixed
- 2026-12-22 phase 25: closed 25-minigolf: build, types and tests pass; 2 and 6 players finished 9 holes at 360x640; all 12 holes solved in at most 2 strokes; hidden shots tested; stroke accepted by the user's request to finish the phase
