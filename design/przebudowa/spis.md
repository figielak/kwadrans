# Spis zrzutów

Ekrany poza grami, 360×640 (zapis w podwójnej gęstości), stan sprzed przebudowy (faza 31). Pliki leżą w `zrzuty/przed/` i nie trafiają do gita.
`-cale` to ten sam stan na całą wysokość treści. Komplet odtwarza `skrypt/shoot.mjs` (najpierw `pnpm --filter web build`):

    node design/przebudowa/skrypt/shoot.mjs design/przebudowa/zrzuty/po

Dane są zmyślone: główny gracz to Bartek, znajomi to Ola, Zuza, Kuba, Maja i Igor, a Tomek jest nowy.

Skrypty zachowania (kod 1 przy błędzie, dwa naraz tylko z różnym `PORT0`): `baza`, `naglowek`, `start`, `rekordy`, `wyniki`, `wieczor`, `satysfakcja` (chwile nagrody, faza 32) i `sciezka`
(cały wieczór od strony głównej do podsumowania, ze zwykłym i z ograniczonym ruchem).

## Głosowanie „Inna gra”

| Plik | Stan | Wysokość treści |
|---|---|---|
| `glosowanie-01-start.png` + `-cale` | nikt nie zagłosował | 940 px |
| `glosowanie-02-glos.png` + `-cale` | głos rywala | 940 px |
| `glosowanie-03-szesc.png` + `-cale` | 6 osób, mój głos oddany | 999 px |

## Strona główna

| Plik | Stan | Wysokość treści |
|---|---|---|
| `home-01-nowy.png` + `-cale` | nowy gracz, bez nicku | 768 px |
| `home-02-po-nicku.png` + `-cale` | zaraz po zapisaniu nicku, objaśnienie kółka | 710 px |
| `home-03-staly.png` + `-cale` | stały gracz: wyzwanie dnia, seria, cele | 774 px |
| `home-05-pelny-kod.png` + `-cale` | pełny kod z linku, „Dołącz” | 774 px |
| `home-06-blad.png` + `-cale` | nie ma takiego pokoju | 802 px |
| `home-07-zywy-pokoj.png` + `-cale` | żywy pokój, „Wróć do …” | 837 px |
| `home-08-po-wyzwaniu.png` + `-cale` | wyzwanie dnia już zagrane | 770 px |
| `home-09-wyrzucony.png` + `-cale` | komunikat po wyrzuceniu z pokoju | 903 px |
| `home-10-bez-nicku.png` | gra wybrana bez nicku, pole czeka na nick (`skrypt/start.mjs`) | |
| `home-11-blad-kodu.png` | zły kod z „Wyczyść” (`skrypt/start.mjs`) | |
| `home-12-powrot-dlugi.png` | „Wróć do …” z najdłuższą nazwą gry (`skrypt/start.mjs`) | |

## Wszystkie mini-gry

| Plik | Stan | Wysokość treści |
|---|---|---|
| `home-04-wszystkie.png` + `-cale` | lista solo | 1570 px |

## Instrukcja mini-gry

| Plik | Stan | Wysokość treści |
|---|---|---|
| `intro-01-solo.png` | solo, bez limitu | 640 px |
| `intro-02-pokoj.png` | pokój, 15 s, nikt niegotowy | 640 px |
| `intro-03-czekam.png` | pokój, ja gotowy, czekam na resztę | 640 px |
| `intro-04-turniej.png` + `-cale` | kolejna gra turnieju, 3 osoby | 666 px |
| `intro-05-szesc.png` | pokój, 6 osób z długimi nickami (`skrypt/wyniki.mjs`) | |

## Lobby

| Plik | Stan | Wysokość treści |
|---|---|---|
| `lobby-01-sam.png` + `-cale` | gospodarz sam, duży kod | 1368 px |
| `lobby-02-dwie.png` + `-cale` | gospodarz, 2 osoby, pojedynek | 1310 px |
| `lobby-03-szesc.png` + `-cale` | gospodarz, 6 osób, życzenia gości | 1171 px |
| `lobby-04-kolor.png` + `-cale` | wybór koloru otwarty | 1247 px |
| `lobby-05-wyrzucenie.png` + `-cale` | potwierdzenie wyrzucenia gościa | 1285 px |
| `lobby-06-gosc.png` + `-cale` | gość, 3 osoby | 1257 px |
| `lobby-07-gosc-zyczenie.png` + `-cale` | gość z własnym życzeniem | 1257 px |
| `lobby-08-po-partiach.png` + `-cale` | gospodarz, po dwóch partiach | 1310 px |

## Lista mini-gier

| Plik | Stan | Wysokość treści |
|---|---|---|
| `mini-01-nic.png` + `-cale` | gospodarz, nic niewybrane, „Dla was teraz” | 1944 px |
| `mini-02-wybrana.png` + `-cale` | gospodarz, wybrana gra w tacy, gość niegotowy | 2013 px |
| `mini-03-zagraj.png` + `-cale` | gospodarz, gość gotowy, „Zagraj” | 2013 px |
| `mini-04-gosc-przeglada.png` + `-cale` | gość przegląda, bez wyboru gospodarza | 1998 px |
| `mini-05-gosc-wybrana.png` + `-cale` | gość, gospodarz wybrał grę | 819 px |
| `mini-06-gosc-gotowy.png` + `-cale` | gość gotowy | 819 px |
| `mini-07-losowanie.png` | gospodarz, w trakcie „Losuj” (tylko w zestawie po zmianach) | |

## Co nowego

| Plik | Stan | Wysokość treści |
|---|---|---|
| `nowosci-01.png` + `-cale` | lista wersji | 8476 px |
| `nowosci-02-otwarta.png` | rozwinięta starsza wersja (`skrypt/wieczor.mjs`) | |

## Profil

| Plik | Stan | Wysokość treści |
|---|---|---|
| `profil-01-wlasny.png` + `-cale` | własny | 2365 px |
| `profil-02-rywal.png` + `-cale` | cudzy, z rankingu | 2279 px |
| `profil-03-pusty.png` | własny, bez partii | 640 px |
| `profil-04-dlugi-nick.png` | pusty, nick z 16 szerokich znaków (`skrypt/wieczor.mjs`) | |

## Rekordy

| Plik | Stan | Wysokość treści |
|---|---|---|
| `rekordy-01-lista.png` + `-cale` | wszystko zwinięte | 6008 px |
| `rekordy-02-otwarta.png` + `-cale` | otwarta karta z rekordową partią | 6602 px |
| `rekordy-03-bez-wynikow.png` + `-cale` | gracz bez wyników | 5936 px |
| `rekordy-04-z-pokoju.png` + `-cale` | otwarte z pokoju przez gospodarza | 6008 px |
| `rekordy-05-karta.png` | ranking w karcie „W zasięgu” (`skrypt/rekordy.mjs`) | |
| `rekordy-06-wygrane.png` | zakładka „Wygrane partie” (`skrypt/rekordy.mjs`) | |
| `rekordy-07-wygrane-otwarte.png` | rozwinięty ranking wygranych (`skrypt/rekordy.mjs`) | |
| `rekordy-08-gosc.png` | gość w pokoju, bez startu gry (`skrypt/rekordy.mjs`) | |

## Ekran gry głównej

| Plik | Stan | Wysokość treści |
|---|---|---|
| `setup-01-bez-trybow.png` | gospodarz, 6 osób, gra bez trybów, część gotowa | 640 px |
| `setup-02-tryby-szesc.png` + `-cale` | gospodarz, tryby, 6 osób przy grze dla 4 | 677 px |
| `setup-05-cztery-tryby.png` + `-cale` | gospodarz, 2 osoby, cztery tryby, pojedynek | 695 px |
| `setup-06-gosc.png` | gość, tryby tylko do odczytu | 640 px |

## Turniej

| Plik | Stan | Wysokość treści |
|---|---|---|
| `setup-03-turniej.png` + `-cale` | gospodarz, 6 osób, zaznaczone gry | 1494 px |
| `setup-07-turniej-gosc.png` + `-cale` | gość | 1424 px |
| `setup-08-turniej-zestaw.png` + `-cale` | gospodarz, rozwinięty zestaw (tylko w zestawie po zmianach) | |
| `setup-09-potwierdz.png` | gość był gotowy, zestaw się zmienił (tylko w zestawie po zmianach) | |

## Igrzyska

| Plik | Stan | Wysokość treści |
|---|---|---|
| `setup-04-igrzyska.png` | gospodarz, 6 osób, wszyscy gotowi | 640 px |

## Podsumowanie wieczoru

| Plik | Stan | Wysokość treści |
|---|---|---|
| `wieczor-01-dwie.png` + `-cale` | 2 osoby, 3 partie | 654 px |
| `wieczor-02-szesc.png` + `-cale` | 6 osób, 2 partie | 654 px |
| `wieczor-03-dlugi-nick.png` | mistrz z długim nickiem (`skrypt/wieczor.mjs`) | |
| `wieczor-04-siedem.png` | 7 osób w tabeli, lista zamiast podium (`skrypt/wieczor.mjs`) | |

## Wynik mini-gry

| Plik | Stan | Wysokość treści |
|---|---|---|
| `wynik-01-solo-gorszy.png` | solo, gorzej niż własny rekord | 640 px |
| `wynik-02-solo-rekord.png` | solo, nowy rekord gry | 640 px |
| `wynik-03-solo-pierwszy.png` + `-cale` | solo, pierwszy wynik gracza | 668 px |
| `wynik-04-pokoj-rekord.png` + `-cale` | pokój 2 os., wygrana i nowy rekord | 726 px |
| `wynik-05-chce-rewanzu.png` + `-cale` | rywal chce rewanżu | 754 px |
| `wynik-06-pokoj-przegrana.png` + `-cale` | pokój 2 os., przegrana, tabela wieczoru | 886 px |
| `wynik-08-szesc-odslona.png` + `-cale` | 6 osób, w trakcie odsłony | 1002 px |
| `wynik-09-szesc.png` + `-cale` | 6 osób, po odsłonie | 1002 px |
| `wynik-14-dwie-prosby.png` | 6 osób, dwie prośby o rewanż (`skrypt/wyniki.mjs`) | |

## Wynik gry głównej

| Plik | Stan | Wysokość treści |
|---|---|---|
| `wynik-07-glowna-dwie.png` | 2 osoby, Kropki i kreski | 640 px |
| `wynik-10-glowna-szesc.png` + `-cale` | 6 osób, Licytacja, linia wieczoru | 933 px |

## Wynik w turnieju

| Plik | Stan | Wysokość treści |
|---|---|---|
| `wynik-11-miedzy-grami.png` + `-cale` | między grami, 3 osoby | 1019 px |
| `wynik-12-turniej-koniec.png` + `-cale` | koniec turnieju, 3 osoby | 1043 px |
| `wynik-15-zakoncz-turniej.png` | potwierdzenie „Zakończ turniej” (`skrypt/wyniki.mjs`) | |
| `wynik-16-final-rekord.png` | wygrany turniej, po odsłonie (`skrypt/wyniki.mjs`) | |
| `wynik-17-final-szczegoly.png` | finał z rozwiniętą ostatnią grą (`skrypt/wyniki.mjs`) | |

## Podsumowanie Kampus Tour

| Plik | Stan | Wysokość treści |
|---|---|---|
| `wynik-13-kampus.png` | 2 osoby | 640 px |
| `wynik-18-kampus-walkower.png` | walkower, widz w pokoju (`skrypt/wyniki.mjs`) | |

## Czego nie ma i dlaczego

- Rozstrzygnięte głosowanie: serwer od razu uruchamia wygraną grę, więc nie ma osobnego ekranu.
- Koniec Igrzysk: ten sam układ co koniec turnieju, z innym tytułem; samo wejście w Igrzyska jest w `setup-04`.
- Ruch: zrzut pokazuje stan po animacji. Wyjątek to `wynik-08`, zrobiony w trakcie odsłony.
- Wibracje, klawiatura ekranowa i wcięcie ekranu: tylko na prawdziwym telefonie.
- Raport `/statystyki` i ekrany w trakcie partii są poza zakresem fazy.
