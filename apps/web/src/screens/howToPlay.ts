import {
  POLL_ROUNDS, POLL_VOTE_SECONDS, POLL_REVEAL_SECONDS, PIEC_SEKUND_ROTATIONS, PIEC_SEKUND_SECONDS,
  BEZ_FILTRA_HAND_SIZE,
  BEZ_FILTRA_PICK_SECONDS,
  BEZ_FILTRA_READ_SECONDS,
  BEZ_FILTRA_ROTATIONS,
  BEZ_FILTRA_SUBMIT_SECONDS,
  CZOLKO_PLAY_SECONDS,
  MAFIA_NIGHT_SECONDS, MAFIA_TALK_SECONDS, MAFIA_TALK_PLAYER_SECONDS, MAFIA_VOTE_SECONDS,
  POD_PRZYKRYWKA_BLANK_FROM, POD_PRZYKRYWKA_CLUE_SECONDS, POD_PRZYKRYWKA_ROUNDS, POD_PRZYKRYWKA_VOTE_SECONDS,
  TAJNIACY_GUESS_SECONDS, TAJNIACY_CLUE_SECONDS,
  SLOIK_MAX_TICKS,
  SLOIK_QUEUE_LENGTH,
  SLOIK_TICKS_PER_SECOND,
  KLOCKI_COUNT,
  KLOCKI_TRIAL_MS,
  KALAMBURY_HALF_SECONDS,
  KAMPUS_ROUNDS,
  KAPSLE_AIM_SECONDS,
  KAPSLE_REVEAL_SECONDS,
  KAPSLE_RINGS,
  KAPSLE_ROUNDS,
  KAPSLE_SHORT_ROUNDS,
  KRESKI_TURN_SECONDS,
  LICYTACJA_CHOOSE_SECONDS,
  LICYTACJA_HAND,
  LICYTACJA_ROUNDS,
  MINIGOLF_FAILED,
  MINIGOLF_MAX_STROKES,
  MINIGOLF_PLAY_SECONDS,
  PM_ANSWER_MAX,
  PM_CATEGORIES,
  PODROBKA_ROUNDS,
  PODROBKA_VOTE_SECONDS,
  PODROBKA_WRITE_SECONDS,
  POPRAWKA_HAND_BIG,
  POPRAWKA_HAND_SMALL,
  POPRAWKA_KOLOKWIUM_DRAW,
  POPRAWKA_MIN_TURNS,
  POPRAWKA_TURN_SECONDS,
  WYSCIG_HEATS,
  WYSCIG_SHORT_HEATS,
} from "@kwadrans/games";

/** Karta „Jak grać”: cel, przebieg, punktacja i nieoczywiste pułapki. Treść dla gracza, nie kopia ZASADY-GIER.md. */
export type HowToPlay = { goal: string; flow: string[]; scoring: string[]; watch: string[] };

export const HOW_TO_PLAY: Record<string, HowToPlay> = {
  "anonimowe-wyznania": {
    goal: "Odgadnij, ile osób odpowie „Tak”.",
    flow: [
      "Gospodarz wybiera pytania: Normalne albo 18+ (seks, związki, alkohol).",
      `W każdej z ${POLL_ROUNDS} rund masz ${POLL_VOTE_SECONDS} s na odpowiedź i typ. Wlicz siebie. Możesz spasować.`,
      `Zobaczycie wspólny wynik przez ${POLL_REVEAL_SECONDS} s. Gdy wszyscy wybiorą „Dalej”, od razu gracie dalej.`,
    ],
    scoring: ["Dokładny typ daje 2 pkt, pomyłka o jeden daje 1 pkt. Pas i brak odpowiedzi dają zero. Wygrywa największa suma, remisy dzielą miejsce."],
    watch: ["Przy mniej niż trzech odpowiedziach wynik zostaje ukryty i nikt nie punktuje. Gdy zostaną dwie osoby, partia się kończy.", "Widać tylko sumę, ale przy jednomyślności można odgadnąć odpowiedzi."],
  },
  "ranking-znajomych": {
    goal: "Traf jak najwięcej miejsc na wspólnym podium.",
    flow: [
      "Gospodarz wybiera pytania: Normalne albo 18+ (seks, randki, alkohol).",
      `W każdej z ${POLL_ROUNDS} rund masz ${POLL_VOTE_SECONDS} s. Dotknij trzech osób w kolejności od pierwszego miejsca. Możesz wybrać siebie.`,
      `Twój typ daje im kolejno 3, 2 i 1 głos. Suma głosów ustala miejsca. Odsłona trwa do ${POLL_REVEAL_SECONDS} s.`,
    ],
    scoring: ["Każde trafione miejsce daje 1 pkt. Wygrywa największa suma. Remisy dają wspólne miejsce, np. 1, 1, 3."],
    watch: ["Dotknij wybranej osoby ponownie, żeby usunąć ją z podium.", "Nie widać cudzych typów. Brak wyboru daje zero. Potrzeba przynajmniej dwóch zgłoszeń."],
  },
  "piec-sekund": {
    goal: "Wymień na głos trzy różne przykłady, zanim minie czas.",
    flow: [
      "Gospodarz wybiera zadania: Normalne albo 18+ (seks, randki, alkohol).",
      `Każdy gra ${PIEC_SEKUND_ROTATIONS} razy. Dotknij „Start” lub poczekaj ${PIEC_SEKUND_SECONDS.ready} s.`,
      `Wszyscy zobaczą zadanie. Masz ${PIEC_SEKUND_SECONDS.read} s na przeczytanie i ${PIEC_SEKUND_SECONDS.play} s na odpowiedź.`,
      `Następna osoba ma ${PIEC_SEKUND_SECONDS.check} s na ocenę. Potem sama odpowiada.`,
    ],
    scoring: ["Zaliczona odpowiedź daje 1 pkt. Wygrywa największa suma, remisy dzielą miejsce."],
    watch: ["Musicie się słyszeć. Telefon nie nagrywa odpowiedzi.", "Brak oceny oznacza zero punktów."],
  },
  "bez-filtra": {
    goal: "Rozbaw sędziego, dobierając do pytania najlepszą odpowiedź ze swojej ręki.",
    flow: [
      "Gospodarz wybiera talię: Oryginalna albo Talia AI (nowe karty, ostrzej, 18+, także zdania z luką).",
      `Dostajesz ${BEZ_FILTRA_HAND_SIZE} kart. Poza sędzią każdy ma ${BEZ_FILTRA_SUBMIT_SECONDS} s na zatwierdzenie jednej odpowiedzi.`,
      `Sędzia czyta pytanie, a potem odkrywa i czyta na głos po jednej odpowiedzi (do ${BEZ_FILTRA_READ_SECONDS} s na kartę). Tylko on widzi teksty, reszta słucha.`,
      `Ma ${BEZ_FILTRA_PICK_SECONDS} s na wybór najlepszej. Wtedy wszyscy widzą wygraną odpowiedź, a po chwili jej autora.`,
      `Po werdykcie każdy, kto zagrał, dobiera kartę. Rola sędziego obchodzi stół ${BEZ_FILTRA_ROTATIONS} razy.`,
    ],
    scoring: ["Autor wybranej odpowiedzi dostaje 1 punkt. Wygrywa największa suma, remis oznacza wspólne miejsce."],
    watch: [
      "Po czasie serwer losuje kartę z ręki osoby, która nie odpowiedziała. Jeśli sędzia nie wybierze, nikt nie punktuje.",
      "Grajcie w jednym pokoju albo na rozmowie głosowej, bo odpowiedzi trzeba słyszeć.",
      "W obu taliach jest czarny humor i niezręczne sytuacje.",
    ],
  },
  kapsle: {
    goal: `Zdobądź najwięcej punktów w ${KAPSLE_ROUNDS} rundach (w Igrzyskach w ${KAPSLE_SHORT_ROUNDS}). Zatrzymaj kapsel na najlepszym polu.`,
    flow: [
      "Przeciągnij palcem w dowolnym miejscu planszy w kierunku strzału. Im dalej przeciągniesz, tym mocniej strzelisz.",
      `Masz ${KAPSLE_AIM_SECONDS} s. Tylko ty widzisz swoją strzałkę i możesz ją poprawiać, aż wybierzesz „Strzel”. „Zostań” nie rusza kapsla.`,
      `Kapsle ruszają naraz. Po odsłonie (${KAPSLE_REVEAL_SECONDS} s) następną rundę zaczynasz tam, gdzie stoisz, ale pola są już inne.`,
    ],
    scoring: [
      `Pola dają od 1 do ${KAPSLE_RINGS[0].points} pkt. Na najlepszym musi leżeć 3/4 kapsla, pozostałych wystarczy dotknąć.`,
      "Poza polami masz 0 pkt. Przy remisie na pierwszym miejscu nikt nie wygrywa.",
    ],
    watch: [
      "Miniatura „Potem” pokazuje pola następnej rundy, więc możesz ustawić się zawczasu.",
      "Kto wypadł przez lukę, ma 0 pkt i wraca na start.",
    ],
  },
  "wyscig-kurczakow": {
    goal: `Zdobądź najwięcej punktów w ${WYSCIG_HEATS} gonitwach (w Igrzyskach w ${WYSCIG_SHORT_HEATS}). Kurczak biegnie sam, ty skaczesz.`,
    flow: [
      "Przytrzymaj palec w dowolnym miejscu toru: kurczak przykuca i ładuje skok. Puść, a skoczy tam, gdzie leży pierścień.",
      "Rzekę i płotki przeskakujesz, na kłodach jedziesz, młot trzeba przeczekać, a trampolina sama przerzuca przez szeroką wodę.",
      "Na końcu wali się most: deski spadają za tobą, więc nie czekaj. Upadek cofa na jego początek.",
    ],
    scoring: [
      "Za każdą gonitwę punkt za każdego, kto był za tobą, a w ostatniej dwa. Kto nie dobiegnie w 45 s, liczy się według odległości.",
      "Przy równych punktach wygrywa mniejsza suma czasów.",
    ],
    watch: [
      "Lądowanie w jasnym pasie tuż za przeszkodą albo na środku kłody daje zryw. Ziarno też. Wpadka zeruje cały zryw.",
      "Młot trafia także w locie.",
      "Rywali widzisz z małym opóźnieniem, o miejscach decydują czasy.",
    ],
  },
  minigolf: {
    goal: "Umieść piłkę w dołku jak najmniejszą liczbą uderzeń.",
    flow: [
      "Odciągnij palec do tyłu jak w procy i puść: piłka poleci w przeciwną stronę. Im dalej odciągniesz, tym mocniej. Wróć palcem, żeby anulować.",
      `Dołków jest dziewięć (w Igrzyskach trzy), coraz trudniejszych. Wszyscy grają ten sam naraz, każdy we własnym tempie, najwyżej ${MINIGOLF_PLAY_SECONDS} s.`,
      "Piłki rywali widzisz na żywo i przenikają przez twoją. Gdy skończą wszyscy, widać, kto wygrał dołek i kto prowadzi.",
    ],
    scoring: [
      `Na dołek masz ${MINIGOLF_MAX_STROKES} uderzeń. Bez trafienia, także po czasie, dostajesz ${MINIGOLF_FAILED}.`,
      "Wygrywa najmniejsza suma ze wszystkich dołków. Przy remisie na pierwszym miejscu nikt nie wygrywa.",
    ],
    watch: [
      "Za szybka piłka przelatuje nad dołkiem, a każde odbicie od bandy zabiera część siły.",
      "Woda kosztuje dodatkowe uderzenie, a piłka wraca tam, skąd uderzasz. Piasek mocno hamuje, strzałki rozpędzają, a zielony portal przenosi piłkę.",
      "Wiatrak przepuszcza, gdy nie ma różowej belki.",
    ],
  },
  podrobka: {
    goal: `Wykryj osobę z innym pytaniem, a jeśli to ty, uniknij wykrycia. Gra trwa ${PODROBKA_ROUNDS} rund.`,
    flow: [
      `Każdy odpowiada na swoje pytanie (${PODROBKA_WRITE_SECONDS} s). Jedna osoba, Podróbka, dostała inne, ale podobne.`,
      "Widzicie wszystkie odpowiedzi z nickami i rozmawiacie o nich.",
      `Tajnie głosujecie na podejrzanego (${PODROBKA_VOTE_SECONDS} s). Potem odsłona pytań i Podróbki.`,
    ],
    scoring: [
      "Własny głos na Podróbkę daje 2 pkt, nawet gdy grupa jej nie wykryła. Niewykryta Podróbka dostaje 3 pkt, jeśli sama zagłosowała.",
    ],
    watch: [
      "Podróbka jest wykryta tylko wtedy, gdy ma samodzielnie najwięcej głosów i co najmniej 2. Remis na prowadzeniu oznacza ucieczkę.",
      "Broń odpowiedzi, nie cytuj swojego pytania. Kto nic nie wpisze, nie gra w tej rundzie. Gdy milczy Podróbka albo zostają mniej niż trzy odpowiedzi, runda przepada.",
      "Gdy z gry wyjdzie Podróbka, runda też przepada. Gdy zostaną dwie osoby, partia się kończy.",
    ],
  },
  tajniacy: {
    goal: "Odkryjcie wszystkich swoich agentów, zanim zrobią to rywale.",
    flow: [
      "Wybierzcie drużyny i po jednym szefie wywiadu. Tylko szefowie widzą klucz. Zaczyna strona z 9 hasłami, druga ma 8.",
      `Szef ma ${TAJNIACY_CLUE_SECONDS} s: mówi na głos jedno słowo i liczbę haseł, a w telefonie wybiera samą liczbę. Potem milczy.`,
      `Naradźcie się. Dowolny agent potwierdza jedno hasło w ciągu ${TAJNIACY_GUESS_SECONDS} s. Po trafieniu można spasować albo strzelać dalej. „Morze 3” daje od 1 do 4 prób.`,
    ],
    scoring: [
      "Neutralny kończy turę. Trafienie rywala też, a do tego odkrywa mu agenta. Ostatni agent daje jego drużynie wygraną nawet w cudzej turze.",
    ],
    watch: [
      "Zabójca oznacza natychmiastową przegraną.",
      "Podpowiadaj znaczeniem, bez liter, gestów i słów z nieodkrytych kart. Koniec czasu oddaje turę.",
    ],
  },
  mafia: {
    goal: "Miasto szuka mafii, a mafia chce, żeby zostało jej tylu, co reszty.",
    flow: [
      "Przytrzymaj kartę, żeby poznać rolę. Mafia zna wspólników. Karta zakrywa się po puszczeniu.",
      `Noc, ${MAFIA_NIGHT_SECONDS} s: każdy wskazuje jedną osobę. Mafia wybiera ofiarę, lekarz chroni, detektyw sprawdza, a mieszkaniec typuje, kto jest w mafii.`,
      `Dzień: rozmawiacie na głos, ${MAFIA_TALK_SECONDS} s i po ${MAFIA_TALK_PLAYER_SECONDS} s na osobę. Potem ${MAFIA_VOTE_SECONDS} s na tajny głos i dogrywka przy remisie.`,
      "Około połowy osób ma jednorazową kartę akcji. Gra się ją w dzień, jawnie, a wynik zna tylko grający. Opisy są pod ikoną kart.",
    ],
    scoring: ["Wygrywa cała strona, także ci, którzy odpadli.", "Mieszkaniec z najlepszymi typami dostaje tytuł „Najlepszy nos”, bez punktów."],
    watch: [
      "Nie pokazuj karty. Role wychodzą na jaw dopiero po partii.",
      "Kto odpadł, ogląda w ciszy.",
      "Lekarz nie ochroni tej samej osoby dwie noce z rzędu.",
    ],
  },
  "pod-przykrywka": {
    goal: "Większość ma to samo słowo i szuka agentów, którzy mają inne, ale z czymś wspólnym. Swoją stronę znacie tylko w trybie „Agent wie”.",
    flow: [
      "Przytrzymaj kartę, żeby zobaczyć słowo. Zajrzysz do niej w każdej chwili.",
      `Po kolei mówicie na głos po jednym skojarzeniu, do ${POD_PRZYKRYWKA_CLUE_SECONDS} s na osobę. Potem rozmowa.`,
      `Tajne głosowanie, ${POD_PRZYKRYWKA_VOTE_SECONDS} s. Odpada osoba z największą liczbą głosów i widać jej stronę. Remis daje dogrywkę, a drugi remis nikogo nie usuwa.`,
      `W trybie „Z Pustym”, od ${POD_PRZYKRYWKA_BLANK_FROM} osób, jedna osoba nie ma słowa. Gdy odpadnie, raz próbuje zgadnąć słowo większości.`,
    ],
    scoring: [
      `Większość wygrywa, gdy usunie agentów i Pustego. Oni wygrywają, gdy jest ich tylu, co reszty, albo po ${POD_PRZYKRYWKA_ROUNDS} rundach.`,
      "Pusty, który zgadnie, wygrywa sam.",
      "W trybie „Agent wie” tak samo zgaduje i wygrywa agent, który odpadnie.",
    ],
    watch: ["Nie mów swojego słowa. Skojarzenie zbyt jasne pomaga agentom, a zbyt ogólne budzi podejrzenia.", "Kto odpadł, nie zdradza słowa do końca partii."],
  },
  czolko: {
    goal: "Zgadnij jak najwięcej haseł, których nie widzisz, i dobrze podpowiadaj innym.",
    flow: [
      "Zgadujecie po kolei. Trzymasz telefon poziomo przy czole, a reszta podpowiada na głos.",
      `Masz ${CZOLKO_PLAY_SECONDS} s. Hasła zalicza i pomija osoba, która zgaduje następna. Nie wiesz? Powiedz „dalej”.`,
      "Po turze poprawiasz listę i wskazujesz osobę, która najlepiej podpowiadała.",
      "Tryb „Kim jestem?”: każdy ma swoje hasło, widoczne tylko dla innych. Pytacie po kolei, na „tak” albo „nie”, aż zgadną wszyscy. Przy dużym stole na Imprezie do 15 osób.",
    ],
    scoring: ["Zgadujący dostaje 1 pkt za hasło, a najlepiej podpowiadający połowę tej liczby, w górę.", "„Kim jestem?”: im szybciej zgadniesz, tym więcej punktów. Przy 4 osobach 4, 3, 2 i 1."],
    watch: [
      "Nie wolno powiedzieć hasła ani jego części. W talii „Pokaż to” są same gesty, bez mówienia.",
      "Klikasz za innych? Pomyłkę naprawi „Cofnij”.",
    ],
  },
  poprawka: {
    goal: "Pozbądź się wszystkich kart przed innymi.",
    flow: [
      `Dostajesz ${POPRAWKA_HAND_SMALL} kart, a przy 4-6 osobach ${POPRAWKA_HAND_BIG}. Zagraj kartę z tym samym przedmiotem albo symbolem co na stosie lub dobierz jedną.`,
      `Dobraną kartę możesz od razu zagrać. Na turę masz ${POPRAWKA_TURN_SECONDS} s, potem dobierasz i kończysz.`,
      `Kolokwium: następna osoba dobiera ${POPRAWKA_KOLOKWIUM_DRAW}. Dziekanka: traci turę. Zmiana planu: gracie w drugą stronę. Termin zerowy: grasz jeszcze raz.`,
      "Pasują zawsze i zmieniają przedmiot: Warunek (dobierasz 1), Sesja (reszta dobiera po 1), Przepisywanie (zamieniasz się ręką z kimś, kto ma mniej kart).",
    ],
    scoring: [`Wygrywa pusta ręka. Po około ${POPRAWKA_MIN_TURNS} turach wygrywa najmniej kart, a remis na szczycie to brak zwycięzcy.`],
    watch: ["Warunek nie może być ostatnią kartą, bo zaraz po nim dobierasz.", "Przy 2 osobach Zmiana planu zabiera rywalowi turę."],
  },
  licytacja: {
    goal: `Zbierz najwięcej punktów z nagród w ${LICYTACJA_ROUNDS} rundach.`,
    flow: [
      `Masz karty od 1 do ${LICYTACJA_HAND}, każdą raz. W każdej rundzie odkrywa się nagroda od −5 do +10.`,
      `Wszyscy naraz kładą zakrytą kartę: dotknij karty i zatwierdź „Gotowe”. Masz ${LICYTACJA_CHOOSE_SECONDS} s.`,
      "Potem karty się odkrywają. Nagrodę dodatnią bierze najwyższa karta, ujemną najniższa.",
    ],
    scoring: ["Punkty to suma zdobytych nagród. Wygrywa najwięcej punktów, a remis na szczycie oznacza brak zwycięzcy."],
    watch: [
      "Równe karty się znoszą: nagrodę bierze najlepsza karta, której nikt nie powtórzył. Gdy takiej nie ma, nagroda przechodzi do następnej rundy.",
      "Zagrana karta przepada, także zniesiona. Ostatnia runda rozgrywa się sama, a po limicie czasu karta wybiera się losowo.",
      "Kto wyjdzie i wróci, traci losową kartę za każdą opuszczoną rundę.",
    ],
  },
  sloik: {
    goal: "Zdobądź jak najwięcej punktów, łącząc owoce w swoim słoiku.",
    flow: [
      `Przeciągasz palcem, żeby wycelować, i puszczasz owoc. Wszyscy dostają te same ${SLOIK_QUEUE_LENGTH} owoców w tej samej kolejności.`,
      "Dwa jednakowe owoce, które się dotkną, łączą się w większy, od wiśni aż do arbuza. Jedno połączenie może uruchomić następne.",
      `Całość trwa najwyżej ${SLOIK_MAX_TICKS / SLOIK_TICKS_PER_SECOND / 60} minut.`,
    ],
    scoring: ["Im większe owoce połączysz, tym więcej punktów. Dwa arbuzy dają 55 pkt i znikają.", "Przy równych punktach wygrywa większy największy owoc."],
    watch: ["Owoc, który wystaje ponad brzeg dłużej niż 1,5 s, kończy grę. Punkty zostają.", "Trzymaj jednakowe owoce blisko siebie, a duże nisko."],
  },
  klocki: {
    goal: "Zdobądź jak najwięcej punktów z tych samych klocków, które dostają wszyscy.",
    flow: [
      `Każdy gra na swojej planszy 7×7. Przeciągasz klocki z tacy, jest ich ${KLOCKI_COUNT}, a całość trwa najwyżej ${KLOCKI_TRIAL_MS / 60_000} minuty.`,
      "Pełny rząd albo kolumna znika i zwalnia miejsce. Klocków nie da się obrócić.",
      "Raz na partię możesz odrzucić jeden klocek.",
    ],
    scoring: [
      "Każde położone pole to 1 pkt. Jedna linia daje 10 pkt, dwie naraz 40, trzy 90, cztery 160.",
      "Przy równych punktach wygrywa ten, komu zostało mniej pól na planszy.",
    ],
    watch: ["Czekanie na kilka linii naraz daje najwięcej, ale zabiera miejsce.", "Gdy nic już nie pasuje, a odrzucenie jest zużyte, kończysz. Punkty zostają."],
  },
  "kropki-i-kreski": {
    goal: "Zamknij więcej kwadratów niż rywale.",
    flow: [
      `Na planszy z kropek rysujecie po kolei jedną kreskę między sąsiednimi kropkami. Na ruch masz ${KRESKI_TURN_SECONDS} s.`,
      "Dotknij kreski, żeby ją wybrać, i potwierdź ruch.",
      "Kto zamknie kwadrat, bierze go w swoim kolorze i rysuje kolejną kreskę.",
    ],
    scoring: ["Kreska zamykająca dwa kwadraty naraz daje dwa punkty. Wygrywa najwięcej kwadratów, a remis na szczycie oznacza brak zwycięzcy."],
    watch: [
      "Trzecia kreska przy kwadracie oddaje go rywalowi, który zamknie go czwartą.",
      "Kolejny ruch po zamknięciu kwadratu jest obowiązkowy, a po limicie czasu kreska pojawia się sama.",
    ],
  },
  "piec-w-rzedzie": {
    goal: "Ułóż w linii pięć swoich kamieni, zanim zrobi to rywal.",
    flow: ["Na planszy 15×15 stawiacie kamienie na zmianę. Zaczyna pierwszy gracz z listy.", "Linia może biec poziomo, pionowo albo po skosie."],
    scoring: ["Wygrywa ten, kto pierwszy ma pięć lub więcej kamieni w linii."],
    watch: ["Dłuższa linia też wygrywa: sześć w rzędzie się liczy.", "Pełna plansza bez linii to remis. Po czasie na ruch kamień ląduje na losowym wolnym polu."],
  },
  statki: {
    goal: "Zatop całą flotę rywala, zanim on zatopi twoją.",
    flow: [
      "Najpierw rozstawiasz statki: przenosisz je, obracasz albo losujesz od nowa, potem zgłaszasz gotowość. Rozstawianie ma jeden wspólny limit czasu.",
      "Potem strzelacie na zmianę w pola planszy rywala. Pudło oddaje turę, a trafienie daje kolejny strzał.",
    ],
    scoring: ["Wygrywa ten, kto pierwszy zatopi wszystkie statki rywala."],
    watch: [
      "Statki nie mogą się dotykać, nawet rogami, chyba że tryb dopuszcza stykanie.",
      "Wokół zatopionego statku pola są oznaczone i nie da się w nie strzelić (w trybie ze stykaniem tego nie ma).",
    ],
  },
  chinczyk: {
    goal: "Doprowadź wszystkie cztery pionki do domku końcowego.",
    flow: [
      "Rzucasz jedną kostką. Z domku startowego pionek wychodzi tylko na 6.",
      "Prowadzisz pionek o tyle pól, ile oczek. Stając na pionku rywala, odsyłasz go do domku startowego.",
      "Szóstka daje kolejny rzut, ale trzecia z rzędu kończy turę bez ruchu.",
    ],
    scoring: [
      "Kończysz, gdy wszystkie 4 pionki są w domku końcowym. Gra toczy się do pełnego rankingu.",
      "Tryb Szybki kończy się, gdy ktoś ma 3 pionki w domku końcowym.",
    ],
    watch: [
      "Ruch musi zmieścić się w torze i nie wolno stanąć na własnym pionku.",
      "Pole startowe z pionkiem właściciela jest bezpieczne: rywal nie może na nim stanąć.",
      "Szybki: jeden pionek stoi już na starcie, z domku wychodzi się na 1 albo 6, a zbicie i wejście do domku dają dodatkowy rzut.",
    ],
  },
  memory: {
    goal: "Zbierz najwięcej par jednakowych kart.",
    flow: ["Karty leżą zakryte na wspólnej planszy. W swojej turze odkrywasz dwie.", "Para zostaje u ciebie i grasz dalej. Pudło oddaje turę, a obie karty chwilę widać."],
    scoring: ["Wygrywa najwięcej par. Remis na pierwszym miejscu oznacza brak zwycięzcy."],
    watch: ["Pamiętaj karty rywali: pudła widzą wszyscy.", "Nie można odkryć zebranej karty ani drugi raz tej samej w jednej turze."],
  },
  kalambury: {
    goal: "Zdobądź najwięcej punktów, rysując hasła i zgadując cudze.",
    flow: [
      "Rysujecie po kolei. Rysujący wybiera jedno z trzech haseł i rysuje palcem, reszta wpisuje zgadnięcia na czacie.",
      `Rysowanie ma dwie połowy po ${KALAMBURY_HALF_SECONDS} s. Po pierwszej odsłania się jedna litera hasła.`,
      "Runda kończy się, gdy wszyscy zgadną albo spasują.",
    ],
    scoring: ["Zgadujący dostają 10, 8, 6, 5, 4 pkt według kolejności trafień, a rysujący 3 pkt za każdego, kto zgadł."],
    watch: [
      "Każda faza ma własny limit: wybór hasła, pierwsza połowa, druga połowa i odsłona.",
      "Kto spasuje albo zgadnie, nie strzela dalej. Rysujący może cofnąć wyczyszczony rysunek.",
    ],
  },
  labirynt: {
    goal: "Pierwszy dojdź pionkiem na przeciwległą krawędź planszy.",
    flow: [
      "W swojej turze wybierasz jedno: krok pionkiem o pole albo ściankę o długości 2 pól.",
      "Pionek nie przechodzi przez ścianki. Rywala stojącego obok przeskakujesz prosto, a gdy za nim jest przeszkoda, stajesz skośnie.",
    ],
    scoring: ["Wygrywa ten, kto pierwszy stanie na polu celu. Remisu nie ma."],
    watch: [
      "Ścianka nie może nikomu całkiem zamknąć drogi do celu ani nachodzić na inną.",
      "Gdy ktoś wyjdzie z gry, jego pionek zostaje, ale można wejść na jego pole.",
      "Ścianek w puli jest mało i się kończą. Po czasie na ruch pionek robi losowy krok.",
    ],
  },
  "panstwa-miasta": {
    goal: "Zdobądź najwięcej punktów w 5 rundach, wpisując odpowiedzi na wylosowaną literę.",
    flow: [
      `W każdej rundzie jest inna litera i ${PM_CATEGORIES.length} kategorii: ${PM_CATEGORIES.join(", ")}. Odpowiedź ma do ${PM_ANSWER_MAX} znaków.`,
      "Wszyscy piszą naraz. Kto pierwszy odda kartkę, daje STOP, a reszta ma wtedy niewiele czasu.",
      "Potem głosowanie: odrzucasz cudze odpowiedzi, które uważasz za błędne. Odpada ta, którą odrzuci ponad połowa pozostałych.",
    ],
    scoring: ["Za kategorię: 15 pkt za jedyną ważną odpowiedź, 10 za unikalną, 5 za powtórzoną, 0 za brak lub odrzuconą."],
    watch: [
      "Każda faza ma własny limit czasu, a STOP odlicza go od nowa.",
      "Powtórką jest też odpowiedź różniąca się tylko wielkością liter albo polskimi znakami.",
      "Brak głosu w czasie oznacza, że niczego nie odrzucasz.",
    ],
  },
  "kampus-tour": {
    goal: `Zostań ostatnim wypłacalnym graczem, zbierz 3 pełne grupy pól albo miej największy majątek po ${KAMPUS_ROUNDS} rundach.`,
    flow: [
      "Rzucasz dwiema kośćmi i idziesz o sumę oczek. Przejście przez Początek daje kieszonkowe. Dublet daje kolejny rzut, a trzeci z rzędu wysyła na Kolokwium.",
      "Wolne pole możesz kupić. Własne rozbudowujesz, ale tylko gdy na nim stoisz. Za cudze płacisz czynsz właścicielowi.",
      "Po zapłaceniu czynszu możesz wykupić cudze pole za dwukrotną wartość. Budynki zostają, landmarku wykupić nie można.",
      "Pola specjalne: Karty Dziekanatu dają zysk albo opłatę, Juwenalia mnożą czynsz jednego twojego pola, Bilet MPK pozwala w następnej turze skoczyć na dowolne pole, a z Kolokwium wychodzisz dubletem albo po straconej turze.",
    ],
    scoring: [
      "Czynsz rośnie z każdym poziomem budynków, a pełna grupa kolorów podwaja go na pustym polu. Szczegóły pola zobaczysz po dotknięciu go na planszy.",
      `Wygrywa ostatni wypłacalny albo ten, kto zbierze 3 pełne grupy (od razu). Po ${KAMPUS_ROUNDS} rundach wygrywa największy majątek: gotówka i wartość pól z budynkami.`,
    ],
    watch: [
      "Bez pełnej grupy zbudujesz najwyżej poziom 2. Poziom 3 i landmark wymagają kompletu.",
      "Gdy brakuje gotówki, sprzedajesz pola bankowi za połowę wartości. Jeśli to nie wystarczy, bankrutujesz.",
      "Bilet MPK nie daje kieszonkowego za Początek, a zwykły rzut zużywa niewykorzystany bilet.",
    ],
  },
};
