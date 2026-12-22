# Kwadrans. Audyt ekranów poza rozgrywką

**Najlepiej działa chwila, w której wiadomo, o co gramy.** Duży kod pokoju, podgląd Stopera i wyróżniony wiersz zwycięzcy dają odpowiedź od razu. Przy wyborze gry często trzeba jednak najpierw wskazać tytuł całemu pokojowi, żeby dowiedzieć się, na czym polega. Po partii łatwo zobaczyć, kto wygrał, trudniej dostrzec własny postęp. W finale turnieju największa liczba dotyczy ostatniej gry.

## Zakres i kryteria

Obejrzałem wszystkie **109 plików PNG** z [katalogu przed przebudową](zrzuty/przed/) według [spisu](spis.md). To 17 ekranów, 60 stanów w oknie 360 × 640 i 49 dodatkowych ujęć `-cale`. Porównałem je z kodem w [apps/web/src/screens](../../apps/web/src/screens/), z wyłączeniem `Statystyki.tsx` i przebiegu partii. Przy Kampus Tour oceniam pokazany finał i wskazuję punkty integracji w `screens`.

- Skróty takie jak `mini-02` oznaczają początek nazwy pliku, łącznie z wariantem `-cale`, jeśli istnieje. [Skrypt zrzutów](skrypt/shoot.mjs#L69) ogranicza wysokość do 6000 px. Dłuższe ujęcia Nowości i części Rekordów pokazują wycinki. Samo ucięcie obrazu na granicy pliku nie jest wadą aplikacji.
- Satysfakcję oceniam po tym, czy przed dotknięciem widać sens wyboru, po nim jego skutek, a po partii wynik, postęp i cel rewanżu. To ocena ekspercka bez badań z graczami. Z pojedynczych klatek nie oceniam płynności, wibracji ani działania klawiatury telefonu.
- Zachowałbym „Ciepłe drewno”, trzy poziomy brązu, brzoskwiniową akcję platformy, kolory graczy z dodatkowym znakiem wyboru, Bricolage Grotesque i Martian Mono do liczb. Propozycje zakładają dotyk minimum 48 × 48 px, stały dostęp do dolnych akcji, brak przewijania w bok i zachowanie reguł serwera. Długość listy ma znaczenie wtedy, gdy utrudnia konkretne zadanie.
- **Wysoka** oznacza ryzyko pomyłki, zablokowaną akcję lub ukryty kluczowy wynik. **Średnia** oznacza dodatkowe szukanie albo słabą informację zwrotną. **Niska** dotyczy lokalnej poprawy czytelności. Odnośniki prowadzą do kodu sprzed przebudowy.

## Co warto zachować

- **Wejście i pokój.** Cztery pola kodu i zmiana głównej akcji po jego wypełnieniu są czytelne. Sam gospodarz dostaje duży kod, po dołączeniu znajomych odzyskuje miejsce na gry. W `lobby-05` zaznaczenie awatara Igora, pytanie z nickiem i „Anuluj” dobrze zabezpieczają przed pomyłką.
- **Wybór.** Miniatury pozwalają rozpoznać grę przed przeczytaniem nazwy. „Dla was teraz” daje powód do pojedynku. W Igrzyskach „ok. 8 min” pomaga zdecydować, czy ekipa zdąży rozegrać serię.
- **Wynik.** W `wynik-02` duże 9 ms, awans i „Jeszcze raz” mieszczą się w jednym spojrzeniu. W `wynik-07` kolor Oli i obrys Bartka pozwalają natychmiast znaleźć zwycięzcę i siebie. Taką hierarchię warto utrzymać przy sześciu osobach.

## Strona główna

### X-01 · Strzałka podpowiada pogorszenie rekordu

**Waga wysoka** · Strona główna · home-03, home-08 · [Home.tsx:185-201](../../apps/web/src/screens/Home.tsx#L185-L201) · [home.ts:29-39](../../apps/web/src/screens/home.ts#L29-L39)

**Problem** Przy obronie rekordu w Narysuj koło gracz widzi „96,8% → 95,9%”. Pogrubiony, gorszy wynik Igora wygląda jak cel. W drugim przykładzie szerokie liczby skracają nazwę do „Policz kr…”.

**Propozycja** Pierwszą linię oddać nazwie gry i własnemu wynikowi. W drugiej nazwać relację, np. „Goni cię Igor · 95,9%” albo „Prowadzi Kuba · 22 traf.”. Zachować cały wiersz jako wejście do gry.

### X-02 · Kafel nie uprzedza, kiedy próba liczy się do rankingu

**Waga wysoka** · Strona główna · home-02, home-03, home-08 · [Home.tsx:156-178](../../apps/web/src/screens/Home.tsx#L156-L178) · [home.ts:43-46](../../apps/web/src/screens/home.ts#L43-L46)

**Problem** Przy serii znika koniec zdania „Jeden wspólny układ dla ws…”. Po rozegraniu wyzwania zmienia się miejsce, lecz identyczna ikona gry nadal zaprasza do próby. Gracz może oczekiwać, że poprawi dzisiejszą pozycję.

**Propozycja** Przenieść serię obok etykiety wyzwania. Przed wynikiem podać zasadę „Liczy się tylko pierwsza próba”, a przy wyniku „Dziś 3. z 3 · Zagraj trening”. Nie obiecywać wolnej próby na podstawie samego braku wyniku, bo gracz mógł ją porzucić.

### X-03 · Błąd kodu trwa podczas poprawiania

**Waga średnia** · Strona główna · home-05, home-06 · [Home.tsx:88-93](../../apps/web/src/screens/Home.tsx#L88-L93) · [Home.tsx:293-321](../../apps/web/src/screens/Home.tsx#L293-L321)

**Problem** Po błędzie cztery pola mają obrys ostrzeżenia. Zmiana tekstu nie czyści błędu aż do kolejnej próby, więc przy poprawianiu kodu obrys nadal przesłania oznaczenie bieżącej pozycji. Kursor zawsze wraca na koniec.

**Propozycja** Po pierwszej zmianie kodu usunąć komunikat dotyczący poprzedniej wartości i przywrócić oznaczenie aktywnego pola. Przy błędnym pełnym kodzie udostępnić „Wyczyść” obok etykiety. Zachować wklejanie linku i automatyczne dołączenie.

### X-04 · Powrót do trwającej gry wygląda jak wpis historii

**Waga średnia** · Strona główna · home-07, home-09 · [Home.tsx:243-257](../../apps/web/src/screens/Home.tsx#L243-L257)

**Problem** Najpilniejsza akcja jest wprawdzie pierwsza, lecz znika między logo a dużym „Ze znajomymi”. Już przy Kapslach tekst kończy się na „12 mi…”. Po wyrzuceniu obok siebie stoją komunikat i zaproszenie do powrotu.

**Propozycja** Użyć powierzchni `raised` i dwóch linii. Wyróżnić „Wróć do 3KD3 · Kapsle”, pod spodem podać osoby i czas. Przy komunikacie o wyrzuceniu podpisać listę „Dostępne pokoje”, żeby było jasne, że to osobny wybór.

## Wszystkie mini-gry solo

### X-05 · Bez nicku dotknięcie gry nie daje widocznej odpowiedzi

**Waga wysoka** · Wszystkie mini-gry solo · home-01 → home-04, wniosek z kodu · [Home.tsx:80-93](../../apps/web/src/screens/Home.tsx#L80-L93) · [Home.tsx:112-136](../../apps/web/src/screens/Home.tsx#L112-L136) · [Home.tsx:340-374](../../apps/web/src/screens/Home.tsx#L340-L374)

**Problem** Nowy gracz może otworzyć listę bez nicku. Po wyborze gry walidacja kończy działanie, a komunikat trafia do formularza na niewidocznej stronie głównej. Ta sama ścieżka dotyczy startu z Rekordów.

**Propozycja** Pozwolić przeglądać bez nicku. Po wybraniu gry pokazać pole nicku z nazwą wybranej gry i fokusem. Po poprawnym zatwierdzeniu otworzyć jej instrukcję, z możliwością powrotu do tej samej pozycji listy.

### X-06 · Trudno odróżnić gry do odkrycia od już ogranych

**Waga średnia** · Wszystkie mini-gry solo · home-04 · [MiniGames.tsx:53-85](../../apps/web/src/screens/MiniGames.tsx#L53-L85) · [Home.tsx:130-135](../../apps/web/src/screens/Home.tsx#L130-L135)

**Problem** W trzech kolumnach pierwsze miejsce wygląda tak samo jak piąte, a przy Za zasłoną i Zakupach zostaje puste miejsce. Brak podpisu może też wynikać z oczekiwania na rekordy. Gracz nie dostaje wskazówki, czego jeszcze spróbować.

**Propozycja** Zachować rozpoznawalne miniatury i grupy po sześć. Gdy znamy nick i wyniki, w stałej dolnej linii wyróżnić pierwsze miejsce koroną, a przy braku własnego wyniku napisać „Bez wyniku”. Wczytywanie zakomunikować raz nad listą.

## Lobby

### X-07 · Pierwszy wybór wymaga znajomości gier

**Waga wysoka** · Lobby · lobby-02, lobby-03, lobby-08 · [Lobby.tsx:139-153](../../apps/web/src/screens/Lobby.tsx#L139-L153) · [Lobby.tsx:526-558](../../apps/web/src/screens/Lobby.tsx#L526-L558) · [Setup.tsx:39-50](../../apps/web/src/screens/Setup.tsx#L39-L50)

**Problem** Przy sześciu osobach Kapsle, Minigolf i Wyścig kurczaków mają ten sam podpis „2–6 os.”. Dopiero po wyborze gospodarza cały pokój przechodzi do opisu. Trudno porównać, co grupa będzie robiła.

**Propozycja** Na kaflach zachować nazwę, ikonę i limit. Dodać krótkie porównywalne wskazówki, np. „8 rund · strzelacie razem” i „9 dołków · własne tempo”. Przy szerokości 360 px użyć dwóch kolumn tam, gdzie trzy wymusiłyby skróty. Nie dodawać kroku przed wyborem.

### X-08 · Najmocniejszy przycisk nie zapowiada natychmiastowego startu

**Waga wysoka** · Lobby · lobby-01, lobby-02 · [Lobby.tsx:128-138](../../apps/web/src/screens/Lobby.tsx#L128-L138) · [Lobby.tsx:159-165](../../apps/web/src/screens/Lobby.tsx#L159-L165)

**Problem** „Turniej” ma tylko zakres osób, a „Szybka seria · 5 gier” wygląda jak równoległa droga do ustawień. Tymczasem uruchamia serię dla wszystkich bez zgłaszania gotowości. Szczególnie łatwo o pomyłkę podczas czekania na znajomych.

**Propozycja** Na kaflu Turniej dać podpis „Ustaw liczbę i gry”. W tacy użyć czasownika „Rozpocznij serię · 5 gier” i krótkiego dopisku „Wszyscy od razu”, a w pustym pokoju „Teraz grasz sam”.

### X-09 · Życzenie nie zmienia komunikatu dla gościa

**Waga średnia** · Lobby · lobby-03, lobby-06, lobby-07 · [Lobby.tsx:101-105](../../apps/web/src/screens/Lobby.tsx#L101-L105) · [Lobby.tsx:166-169](../../apps/web/src/screens/Lobby.tsx#L166-L169) · [Lobby.tsx:509-517](../../apps/web/src/screens/Lobby.tsx#L509-L517)

**Problem** Po wybraniu Kapsli pozostaje instrukcja „Dotknij tej, w którą chcesz zagrać”. Po przewinięciu znika jedyny widoczny ślad wyboru. Gospodarz musi dopasowywać drobne kropki do kolorów awatarów.

**Propozycja** Po potwierdzeniu przez serwer zmienić tekst tacy na „Chcesz zagrać w Kapsle” i dać „Cofnij”. Gospodarzowi przy nazwie gry pokazać liczbę chętnych, a przy kropkach inicjały. Zachować sterowanie gospodarza.

### X-10 · Przygaszenie sugeruje blokadę także przy dostępnej akcji

**Waga średnia** · Lobby · lobby-01, lobby-02 · [Lobby.tsx:138-143](../../apps/web/src/screens/Lobby.tsx#L138-L143) · [Lobby.tsx:545-558](../../apps/web/src/screens/Lobby.tsx#L545-L558)

**Problem** Sam gospodarz najpierw trafia na przygaszone Zawody. Gry nadal da się wybrać. Dostępne od razu Klocki i Owocowy słoik są dopiero niżej. Podróbka wymaga trzech osób, więc ogólna wskazówka o dołączeniu kogoś jest nieprecyzyjna.

**Propozycja** Przy jednej osobie zachować duży kod, a pod zestawami wyeksponować gry dostępne samemu. Przy pozostałych zachować czytelne nazwy, przygasić ikonę i podać dokładny brak, np. „Brakuje 2 osób”. Wyjaśnić raz, że można już wybrać grę.

### X-11 · Paleta przy pełnym stole nie oferuje zmiany

**Waga niska** · Lobby · lobby-04 · [Lobby.tsx:674-703](../../apps/web/src/screens/Lobby.tsx#L674-L703)

**Problem** Po otwarciu widzę swój kolor i pięć przyciemnionych próbek. Wszystkie alternatywy są zajęte, a przyczyna jest podana w dostępnej nazwie przycisku, niewidocznej na ekranie.

**Propozycja** Gdy nie ma wolnej próbki, pokazać przy awatarze „Wszystkie kolory zajęte”. Pozostawić dostęp do innych akcji własnego awatara w ustawieniach gry.

## Lista mini-gier w pokoju

### X-12 · Wybrana rekomendacja znika spod palca

**Waga wysoka** · Lista mini-gier w pokoju · mini-01 → mini-02, mini-03 · [MiniGames.tsx:98-107](../../apps/web/src/screens/MiniGames.tsx#L98-L107) · [MiniGames.tsx:158-177](../../apps/web/src/screens/MiniGames.tsx#L158-L177) · [MiniGames.tsx:205-222](../../apps/web/src/screens/MiniGames.tsx#L205-L222)

**Problem** W pierwszym ujęciu Refleks otwiera „Dla was teraz”, po wyborze jego miejsce zajmuje Tabela Schultego. Kod wyklucza bieżącą grę i szuka poprzedniej karty rekomendacji, której już nie ma. Wypełnienie tacy potwierdza wybór w innym miejscu.

**Propozycja** Zachować wykluczanie bieżącej gry z rekomendacji. Jeśli wybrana karta zniknęła, wskazać odpowiadający jej kafel w siatce i odsłonić go nad tacą. Obrys uzupełnić znakiem wyboru, a nazwę w tacy ogłosić jako zmianę stanu.

### X-13 · Rekomendacje powtarzają pierwszy rząd katalogu

**Waga średnia** · Lista mini-gier w pokoju · mini-01, mini-04 · [MiniGames.tsx:110-130](../../apps/web/src/screens/MiniGames.tsx#L110-L130) · [MiniGames.tsx:204-222](../../apps/web/src/screens/MiniGames.tsx#L204-L222)

**Problem** Gość widzi Refleks, Stój! i Stoper w rekomendacjach, a zaraz pod nimi te same trzy gry. Nad tacą ledwo zaczyna się katalog o wysokości blisko 2000 px. Mocną stroną rekomendacji jest powód, dla którego warto zagrać właśnie teraz.

**Propozycja** Wyeksponować jedną propozycję z pełnym powodem, pozostałe dwie podać jako krótsze wiersze z miniaturą. Dodać skrót do wyboru kategorii. Zostawić stałą kolejność gier w siatce, żeby dało się wrócić do znanego miejsca.

### X-14 · Opis w tacy urywa się w połowie zdania

**Waga średnia** · Lista mini-gier w pokoju · mini-02, mini-03 · [MiniGames.tsx:270-291](../../apps/web/src/screens/MiniGames.tsx#L270-L291)

**Problem** Po wyborze Refleksu gospodarz czyta „Dotknij pola, gdy zmieni kolor. 12 zmian, l…”. Pod spodem jeden wiersz 11 px ma pomieścić nawet trzy rekordy. Najbardziej użyteczna przed startem informacja o rywalach jest na końcu.

**Propozycja** Dla tacy przygotować krótką wersję zadania, np. „Reaguj na 12 zmian koloru”. W linii rekordu dać pierwszeństwo stołowi, gdy ma odrębny rekord. Pozostałe wartości udostępnić w rozwinięciu. Zachować stałą wysokość zwiniętej tacy.

### X-15 · Podgląd gościa wygląda jak rozpoczęta próba

**Waga średnia** · Lista mini-gier w pokoju · mini-05, mini-06 · [MiniGames.tsx:225-244](../../apps/web/src/screens/MiniGames.tsx#L225-L244)

**Problem** Największy element woła „Teraz!” albo „Czekaj…”, również przed potwierdzeniem gotowości. Nazwa gry leży pod nim, a z rankingu w pierwszym widoku zostaje sam nagłówek.

**Propozycja** Umieścić „Refleks” na początku karty i podpisać animację „Podgląd”. Ograniczyć jej wysokość do tej z instrukcji. Sprawdzić, czy nad tacą widać również pierwszy wynik lub rekord stołu.

### X-16 · Powody wyboru brzmią nienaturalnie

**Waga niska** · Lista mini-gier w pokoju · mini-01, mini-02, mini-04 · [MiniGames.tsx:94-95](../../apps/web/src/screens/MiniGames.tsx#L94-L95) · [MiniGames.tsx:126-129](../../apps/web/src/screens/MiniGames.tsx#L126-L129)

**Problem** „Nowa dla Ola”, „Nowa dla Bartek” i „Ola prowadzi o 1 para” psują najbardziej osobisty fragment listy.

**Propozycja** Użyć nicku w mianowniku i oddzielić liczbę od zdania, np. „Ola · bez wyniku” i „Ola prowadzi · 1 para”. Pozwolić na drugi wiersz przy długim nicku.

## Ustawienia gry głównej

### X-17 · Taca zasłania parametry wybranego trybu

**Waga wysoka** · Ustawienia gry głównej · setup-02, setup-05 · [Setup.tsx:53-63](../../apps/web/src/screens/Setup.tsx#L53-L63) · [Setup.tsx:74-90](../../apps/web/src/screens/Setup.tsx#L74-L90)

**Problem** W Statkach taca przecina dolny rząd z wybranym trybem Klasycznym. Opis floty widać dopiero po przewinięciu. W Kropkach i kreskach nad tacą mieści się wybór „Średnia”, lecz jego rozmiar już nie. Treść ma odpowiednio 695 i 677 px.

**Propozycja** Zachować graczy nad trybami i zwinięte „Jak grać”. Przenieść limit osób do wiersza tytułu, skrócić pionowe odstępy w karcie i umieścić parametry przy etykiecie „Tryb”. Przy zamkniętych zasadach cały zaznaczony przycisk i parametry powinny być widoczne na 360 × 640.

### X-18 · Licznik gotowości i liczba miejsc mają różne podstawy

**Waga średnia** · Ustawienia gry głównej · setup-01, setup-02, setup-06 · [Lobby.tsx:318-337](../../apps/web/src/screens/Lobby.tsx#L318-L337) · [Lobby.tsx:411-415](../../apps/web/src/screens/Lobby.tsx#L411-L415) · [Lobby.tsx:432-440](../../apps/web/src/screens/Lobby.tsx#L432-L440)

**Problem** Przy sześciu awatarach gospodarz czyta „Gotowość 0/3”, „Grają 4/4” i ponownie „0/3” w tacy. Wymaga to odgadnięcia, że tylko goście z miejscem potwierdzają gotowość.

**Propozycja** Podpisać licznik „Gotowi goście 0/3”. Przy limicie podać „Grają 4 osoby · 2 oglądają”. W tacy przy jednej lub dwóch osobach wskazać, na kogo czekamy, przy większej grupie podać liczbę brakujących zgłoszeń.

### X-19 · Bilans rywali przypomina wynik bieżącej gry

**Waga średnia** · Ustawienia gry głównej · setup-01, setup-05, setup-06 · [Lobby.tsx:326-329](../../apps/web/src/screens/Lobby.tsx#L326-L329) · [Lobby.tsx:366-379](../../apps/web/src/screens/Lobby.tsx#L366-L379)

**Problem** Liczby „1:1” i „1:0” stoją na różnych wysokościach zależnie od obecności słowa „czeka”. Kolejność „ty, rywal” jest zapisana w kodzie etykiety, lecz nie widać jej na ekranie. Przy samym nicku Oli „1:0” można odczytać na jej korzyść.

**Propozycja** Wyrównać liczby do jednego poziomu, dać stały podpis „Pojedynki · ty pierwszy” i zostawić stan gotowości przy awatarze. Nie rezerwować wiersza, gdy brak historii.

## Turniej przed startem

### X-20 · Zmiana składu turnieju może zaskoczyć gotowych graczy

**Waga wysoka** · Turniej przed startem · setup-03, setup-07 · [Setup.tsx:150-164](../../apps/web/src/screens/Setup.tsx#L150-L164) · [Setup.tsx:246-270](../../apps/web/src/screens/Setup.tsx#L246-L270) · [Setup.tsx:307-325](../../apps/web/src/screens/Setup.tsx#L307-L325)

**Problem** Gość widzi „Dotknij, aby” i „Na pewno”. Nie wiadomo, czy to życzenie jak w lobby, czy zmiana wspólnej listy. Zmiana gry lub długości kasuje gotowość gości, a z ekranu trudno wyczytać dlaczego.

**Propozycja** Przy przełączniku napisać „Zmieniasz zestaw dla wszystkich”. Gdy są już zgłoszenia, uprzedzić „Zmiana wymaga ponownej gotowości”. Po zmianie pokazać w tacy, że trzeba potwierdzić nowy zestaw.

### X-21 · Żeby sprawdzić skład, trzeba przejrzeć całą siatkę

**Waga średnia** · Turniej przed startem · setup-03 · [Setup.tsx:166-169](../../apps/web/src/screens/Setup.tsx#L166-L169) · [Setup.tsx:277-299](../../apps/web/src/screens/Setup.tsx#L277-L299) · [Setup.tsx:314-325](../../apps/web/src/screens/Setup.tsx#L314-L325)

**Problem** Z podsumowania „2 wybrane + 8 losowych z 27” i kolorowych segmentów nie wynika, że wybrano Refleks i Wieżę, a wykluczono Sudoku. Wieża leży prawie na końcu listy liczącej 1494 px.

**Propozycja** Zmienić podsumowanie w rozwijany przycisk z liczbą wybranych, losowanych i wykluczonych gier oraz czasem. Po rozwinięciu pokazać tytuły i autorów pod nagłówkami „Na pewno” i „Wykluczone”. Zostawić gotowość w tacy.

### X-22 · Puste segmenty nie tłumaczą losowania

**Waga niska** · Turniej przed startem · setup-07 · [Setup.tsx:187-204](../../apps/web/src/screens/Setup.tsx#L187-L204) · [Setup.tsx:314-324](../../apps/web/src/screens/Setup.tsx#L314-L324)

**Problem** Gość widzi pięć pustych pól nad aktywną gotowością. Przy samych losowanych grach przypominają pięć brakujących wyborów. Objaśnienie „5 losowych z 30” jest mniej wyraźne od pustych miejsc.

**Propozycja** Przy zerze wskazań schować paski i wyświetlić „Wylosujemy 5 gier · ok. 8 min”. Przy mieszanym składzie zachować podział na gry ustalone i losowe.

## Igrzyska przed startem

### X-23 · Lista konkurencji wygląda jak zestaw przycisków

**Waga niska** · Igrzyska przed startem · setup-04 · [Setup.tsx:110-125](../../apps/web/src/screens/Setup.tsx#L110-L125)

**Problem** Czas całych Igrzysk i krótsze dystanse dobrze pomagają podjąć decyzję. Trzy osobne wiersze na `raised` wyglądają jednak podobnie do wyboru trybu, chociaż wszystkie gry wchodzą do zestawu w losowej kolejności.

**Propozycja** Zebrać konkurencje na wspólnej powierzchni z separatorami i podpisem „Gramy we wszystkie · kolejność losowa”. Zachować ikony i wyrównane do prawej liczby rund, dołków i gonitw.

## Instrukcja mini-gry

### X-24 · Po zgłoszeniu gotowości znika informacja o automatycznym starcie

**Waga wysoka** · Instrukcja mini-gry · intro-02 → intro-03 · [ui.tsx:1042-1057](../../apps/web/src/screens/ui.tsx#L1042-L1057) · [intro.ts:12-17](../../apps/web/src/screens/intro.ts#L12-L17)

**Problem** „Start automatycznie za 14 s” zmienia się w bezterminowe „Czekamy na pozostałych”. Po zniknięciu przycisku i zegara cały wyśrodkowany blok przesuwa się w dół. Gracz nadal musi być gotowy na wspólne odliczanie.

**Propozycja** Zachować miejsce po przycisku na spokojny status i termin także po „Gotowy”, np. „Czekamy na pozostałych · do 12 s”. Przy komplecie od razu pokazać serwerowe 3-2-1. Solo pozostawić bez limitu.

### X-25 · Własny rekord wraca w roli rekordu stołu

**Waga średnia** · Instrukcja mini-gry · intro-01, intro-02, intro-03, intro-04 · [Game.tsx:833-841](../../apps/web/src/screens/Game.tsx#L833-L841) · [ui.tsx:1054-1073](../../apps/web/src/screens/ui.tsx#L1054-L1073)

**Problem** W pokoju dwa razy widnieje 161 ms Bartka. Tekst łamie się na dwie linie obok kolejnych informacji o gotowości. W turnieju ostatnia osoba wypada częściowo poza 640 px, choć jej stan sygnalizuje też kropka u góry.

**Propozycja** Jeśli rekord stołu należy do mnie, połączyć podpisy w „Twój i stołu · 161 ms”. W turnieju zmniejszyć wysokość podglądu o brakujące 26 px i skrócić listę do grup „Czytają” i „Gotowi” z nickami. Zachować trzy punkty instrukcji i widoczny przycisk.

## Głosowanie „Inna gra”

### X-26 · Głosowanie wygląda jak dalsza część poprzedniego wyniku

**Waga wysoka** · Głosowanie „Inna gra” · glosowanie-01, glosowanie-02 · [ui.tsx:79-95](../../apps/web/src/screens/ui.tsx#L79-L95) · [Game.tsx:959-975](../../apps/web/src/screens/Game.tsx#L959-L975)

**Problem** U góry nadal dominuje „Wygrywa Ola”. W tacy małe „Co dalej?” z liczbą sekund nie wyjaśnia, że trwa wspólne głosowanie, a po komplecie głosów gra od razu ruszy. Najszerszym przyciskiem jest „Do lobby”, które przerywa głosowanie całego pokoju.

**Propozycja** Dać tacy nagłówek „Głosuj na grę” z czytelnym zegarem i podpis „Start po wszystkich głosach lub po czasie”. Dla obserwatora zachować „Głosują gracze”. Zostawić gospodarzowi mniejszą akcję „Do lobby” o polu minimum 48 px i opisać skutek dla grupy.

### X-27 · Własny głos i przewagę trzeba odczytać z kropek

**Waga średnia** · Głosowanie „Inna gra” · glosowanie-02, glosowanie-03 · [ui.tsx:87-105](../../apps/web/src/screens/ui.tsx#L87-L105)

**Problem** Przy wyniku 3 do 1 do 1 liczy się małe kropki. Własny głos wyróżnia obrys i zmiana wypełnienia ikony, ale po wyborze napis „Co dalej?” zostaje. Nie jest jasne, czy można zmienić zdanie.

**Propozycja** W czasie głosowania po wyborze pokazać „Twój głos · Podróbka” i „Możesz zmienić głos”. Dodać liczbę przy grupie kropek oraz znak wyboru na własnej karcie. Nie ogłaszać zwycięzcy przed decyzją serwera.

## Wynik mini-gry

### X-28 · Różnica w rankingu wygląda jak strata z ostatniej próby

**Waga wysoka** · Wynik mini-gry · wynik-01, wynik-06 · [results.ts:145-157](../../apps/web/src/screens/results.ts#L145-L157) · [Records.tsx:96-122](../../apps/web/src/screens/Records.tsx#L96-L122)

**Problem** Pod wynikiem 431 ms czytam „Wyżej: Igor, brakuje 41 ms”. Tyle dzieli mój rekord 161 ms od 120 ms Igora. Właśnie rozegrana próba była o 311 ms gorsza od wyniku Igora. Po porażce z Olą duże „Prowadzisz” podobnie zmienia kontekst bez ostrzeżenia.

**Propozycja** Nazwać panel „Rekordy wszech czasów”. Zachować jeden cel liczony z dotychczasowego rekordu, np. „Twój rekord dzieli od Igora 41 ms” lub „W rekordach prowadzisz o 26 ms”. Przy liderze pozostawić nick rywala w tabeli.

### X-29 · Osobisty rekord ginie pod tacą

**Waga wysoka** · Wynik mini-gry · wynik-04, wynik-08, wynik-09 · [Game.tsx:425-437](../../apps/web/src/screens/Game.tsx#L425-L437) · [Game.tsx:535-538](../../apps/web/src/screens/Game.tsx#L535-L538) · [ui.tsx:574-584](../../apps/web/src/screens/ui.tsx#L574-L584) · [Records.tsx:93-108](../../apps/web/src/screens/Records.tsx#L93-L108)

**Problem** Po odsłonie sześciu miejsc widać zwycięstwo Kuby. Bartek jest trzeci, poprawił własny rekord ze 161 do 120 ms, lecz cała informacja o tym jest poniżej pierwszego widoku. W pełnym ujęciu „Nowy rekord!” przy czwartym miejscu w rankingu może sugerować pobicie rekordu gry.

**Propozycja** Przy własnym wyniku umieścić krótki znak i tekst „Rekord osobisty”, gdy to poprawa własnego wyniku. „Nowy rekord!” zostawić dla pobicia najlepszego wyniku gry. Przenieść oznaczenie z panelu, zachować jedną linię celu, jedną nagrodę po odsłonie i brak powtórki liczby.

### X-30 · Pierwszy wynik solo pokazuje dwa miejsca

**Waga wysoka** · Wynik mini-gry · wynik-02, wynik-03 · [ui.tsx:683-720](../../apps/web/src/screens/ui.tsx#L683-L720) · [Game.tsx:658-660](../../apps/web/src/screens/Game.tsx#L658-L660) · [Records.tsx:37-46](../../apps/web/src/screens/Records.tsx#L37-L46)

**Problem** W Refleksie Tomek jest jednocześnie pierwszy w jednoosobowej tabeli i czwarty w rekordach. Wykres oraz nagłówki mają więcej miejsca niż pierwszy rezultat. Ekran ma 668 px, więc taca nachodzi na dół panelu. Stoper pokazuje czytelniejszy wzorzec z jedną dużą liczbą.

**Propozycja** W jednoosobowym wariancie tabeli pokazać główną miarę „Średnio 290 ms” bez numeru miejsca i nicku. Zachować kary i najlepszą reakcję jako szczegóły. Wykres można zwinąć. Zmieścić cel, faktyczne miejsce w rekordach i „Jeszcze raz” w 640 px.

### X-31 · W czasie odsłony najwięcej miejsca zajmuje pusty obszar

**Waga średnia** · Wynik mini-gry · wynik-08 → wynik-09 · [ui.tsx:552-565](../../apps/web/src/screens/ui.tsx#L552-L565) · [ui.tsx:593-602](../../apps/web/src/screens/ui.tsx#L593-L602) · [Game.tsx:425-428](../../apps/web/src/screens/Game.tsx#L425-L428)

**Problem** Gdy widać tylko Maję i Igora, zarezerwowane miejsce na tytuł i pierwsze cztery wiersze wygląda jak przerwa w ładowaniu. Taca już proponuje rewanż. Przy szybkiej grze łatwo przeoczyć, że trwa odsłona.

**Propozycja** W miejscu tytułu dać neutralny podpis „Wyniki · 2 z 6” na czas odsłony, a potem zastąpić go werdyktem. Zachować wysokość, kolejność od końca, limit około 2 s, natychmiastowe pominięcie dotykiem i aktywne akcje.

### X-32 · Układ akcji utrudnia szybki wybór kolejnej partii

**Waga średnia** · Wynik mini-gry · wynik-04, wynik-05, wynik-07, wynik-10 · [Game.tsx:982-996](../../apps/web/src/screens/Game.tsx#L982-L996) · [Game.tsx:1003-1020](../../apps/web/src/screens/Game.tsx#L1003-L1020)

**Problem** „Inna gra” sąsiaduje z „Do lobby”, a „Rewanż” zajmuje oddzielny dolny rząd. Po prośbie rywala rośnie też taca. Układ odpowiada DESIGN.md §3.5, lecz ZASADY.md §4 wymaga sąsiedztwa dwóch decyzji o grze.

**Propozycja** Ustawić „Rewanż” i „Inna gra” obok siebie, z jednym wypełnieniem. Pod nimi dać gospodarzowi mniejsze „Do lobby” o celu co najmniej 48 × 48 px. Zachować prośbę rywala i jej wyróżnienie. Ten sam układ stosować przy wynikach gier głównych.

## Wynik gry głównej

### X-33 · Różnica bez punktu odniesienia myli przy sześciu miejscach

**Waga średnia** · Wynik gry głównej · wynik-07, wynik-10 · [results.ts:63-73](../../apps/web/src/screens/results.ts#L63-L73) · [ui.tsx:574-583](../../apps/web/src/screens/ui.tsx#L574-L583)

**Problem** Przy dwóch osobach „o 7 kwadratów” jest jednoznaczne. Przy sześciu Bartek ma 7 pkt, Ola 15 pkt, a pod wynikiem Bartka widnieje „o 1 pkt”. To różnica do Mai, po której zaraz pojawia się jeszcze dystans do lidera wieczoru.

**Propozycja** Własny wiersz podpisać „Do miejsca wyżej · 1 pkt”. W pozostałych użyć krótkiej strzałki w górę z dostępnym opisem różnicy. Zachować ukrywanie różnicy przy remisie i odrębne zdanie o wieczorze.

### X-34 · Trzy skale rywalizacji wyglądają jak jeden wynik

**Waga średnia** · Wynik gry głównej · wynik-07, wynik-10 · [Game.tsx:438-447](../../apps/web/src/screens/Game.tsx#L438-L447) · [Game.tsx:653-656](../../apps/web/src/screens/Game.tsx#L653-L656) · [Duels.tsx:16-30](../../apps/web/src/screens/Duels.tsx#L16-L30)

**Problem** Po porażce 1 do 8 widzę „Do lidera wieczoru: 1 pkt”, „Ty : Ola 2:2” i tabelę 2 do 1. Wyjaśnienie, że 2:2 to bilans pojedynków w tej grze, jest tylko w etykiecie dostępnej dla czytnika.

**Propozycja** Dodać widoczny podpis „Pojedynki w tej grze” przy bilansie, np. „Z Olą · 2:2”. Przy wielu osobach ułożyć pary w wyrównanych kolumnach. Zachować czytelny kolor zwycięzcy i obrys własnego wiersza.

## Wynik w turnieju

### X-35 · Ostatnia próba dominuje nad finałem turnieju

**Waga wysoka** · Wynik w turnieju · wynik-12 · [Game.tsx:181-186](../../apps/web/src/screens/Game.tsx#L181-L186) · [Game.tsx:456-486](../../apps/web/src/screens/Game.tsx#L456-L486) · [Game.tsx:506-524](../../apps/web/src/screens/Game.tsx#L506-L524) · [Game.tsx:814-819](../../apps/web/src/screens/Game.tsx#L814-L819)

**Problem** Pod napisem „Wygrywasz turniej!” dominuje 40 ms. Ta liczba powtarza się w tabeli Stopera i w rekordzie stołu. Klasyfikacja 3, 2, 1 pkt leży na końcu 1043 px treści. Łatwiej zobaczyć propozycję rewanżu niż przewagę nad Zuzą.

**Propozycja** Bezpośrednio pod tytułem finału pokazać końcową tabelę z wyróżnionym mistrzem i własnym miejscem. Ostatnią grę podpisać nazwą i zwinąć jej szczegóły bez odmontowania gry. Nie powtarzać wartości wyniku w kolejnych rolach. Zachować osobną wersję solo bez tabeli zer.

### X-36 · Między grami nie widać, co zmieniła właśnie zakończona runda

**Waga wysoka** · Wynik w turnieju · wynik-11 · [Game.tsx:425-443](../../apps/web/src/screens/Game.tsx#L425-L443) · [Game.tsx:456-481](../../apps/web/src/screens/Game.tsx#L456-L481) · [Game.tsx:1025-1037](../../apps/web/src/screens/Game.tsx#L1025-L1037)

**Problem** Widać remis w Trzech kubkach i informację, że do Oli brakuje rundy w rekordach. Tymczasem w turnieju wszyscy pozostają na pierwszym miejscu z zerem punktów. Tabela leży poniżej pierwszego widoku, a taca już odlicza do Refleksu.

**Propozycja** Pod wynikiem partii dodać jeden krótki komunikat z tabeli turnieju, np. „Turniej · nadal remis, bez punktów”. Przy zmianie pozycji pokazać przyrost i bieżące miejsce. Zachować pełną tabelę, kolejność panelu rekordów i widoczny termin następnej gry.

### X-37 · Zakończenie serii jest łatwe do pomylenia z przejściem dalej

**Waga średnia** · Wynik w turnieju · wynik-11 · [Game.tsx:1038-1053](../../apps/web/src/screens/Game.tsx#L1038-L1053)

**Problem** Gospodarz ma pod „Dalej” drugi pełnoszeroki przycisk. „Zakończ turniej” od razu wysyła powrót do lobby dla wszystkich. Nie ma możliwości wycofania przypadkowego dotknięcia.

**Propozycja** Zostawić „Dalej” jako główną akcję. Przy zakończeniu wykorzystać istniejące potwierdzenie od dołu z opisem skutku dla wszystkich. Nie zatrzymywać serwerowego zegara, zamknąć potwierdzenie przy zmianie fazy.

## Podsumowanie Kampus Tour

### X-38 · Akcje wypierają wykres z poziomego okna

**Waga wysoka** · Podsumowanie Kampus Tour · wynik-13, po obróceniu do 640 × 360 · [Game.tsx:275-279](../../apps/web/src/screens/Game.tsx#L275-L279) · [Game.tsx:990-1019](../../apps/web/src/screens/Game.tsx#L990-L1019)

**Problem** Po tytule i miejscach widać legendę oraz skrawek wykresu. Dwa rzędy akcji i osobny przycisk „Plansza” zajmują ponad połowę wysokości okna podsumowania. Przebiegu rywalizacji nie da się odczytać z pierwszego widoku.

**Propozycja** W poziomie wykorzystać szerokość. Wydzielić boczną strefę stałych akcji z „Rewanż” i „Inna gra” obok siebie oraz mniejszymi „Do lobby” i „Plansza” poniżej. Po lewej zostawić tytuł, miejsca i czytelny wykres z przewijaną treścią. Sprawdzić 48 px po skalowaniu.

### X-39 · Wiersze klasyfikacji nie wyjaśniają zwycięstwa

**Waga średnia** · Podsumowanie Kampus Tour · wynik-13 · [Game.tsx:49-65](../../apps/web/src/screens/Game.tsx#L49-L65) · [Game.tsx:265-279](../../apps/web/src/screens/Game.tsx#L265-L279) · [ui.tsx:555-575](../../apps/web/src/screens/ui.tsx#L555-L575)

**Problem** W podsumowaniu widać miejsca i nicki. Kwoty 390 zł i 345 zł są na przyciemnionym tle planszy. Obok rywalizacji bardziej czytelna jest ciekawostka o dubletach niż powód wygranej.

**Propozycja** Przy własnym tytule Kampusu dodać krótki powód rozstrzygnięcia wynikający ze stanu gry. Majątek podać w wierszach tylko wtedy, gdy rozstrzyga wynik. Zachować wariant bez odsłony, a ciekawostki zostawić pod klasyfikacją.

## Podsumowanie wieczoru

### X-40 · Trzy wyróżnienia opowiadają o tej samej osobie

**Waga średnia** · Podsumowanie wieczoru · wieczor-01, wieczor-02 · [Evening.tsx:63-74](../../apps/web/src/screens/Evening.tsx#L63-L74) · [Evening.tsx:99-117](../../apps/web/src/screens/Evening.tsx#L99-L117)

**Problem** Po dużym imieniu Oli i jej słupku trzy niemal identyczne karty ponownie wymieniają Olę. W grupie sześciu osób dwie karty mówią tylko „Ola 1”. Najciekawszy fakt, odrobienie straty, ma taką samą wagę jak jedno zwycięstwo.

**Propozycja** Połączyć tytuły tej samej osoby w jeden blok. Wyróżnić konkretny wyczyn, np. „Ola odrobiła 1 pkt straty”, a pozostałe tytuły podać krócej. Zachować wszystkich faktycznych zdobywców i reguły przyznawania wyróżnień.

### X-41 · Wykres traci czytelność, gdy przy stole zmienia się skład

**Waga średnia** · Podsumowanie wieczoru · wieczor-02, ryzyko z kodu · [Evening.tsx:77-95](../../apps/web/src/screens/Evening.tsx#L77-L95) · [ui.tsx:137](../../apps/web/src/screens/ui.tsx#L137)

**Problem** Przy sześciu graczach słupek będący przyciskiem profilu ma dokładnie 48 px szerokości. Z 328 px treści po odjęciu pięciu przerw po 8 px zostaje 288 px. Tabela wieczoru pamięta też osoby, które wyszły. Siódmy uczestnik w historii oznaczałby już tylko 40 px na przycisk.

**Propozycja** Do sześciu osób zachować podium. Dla dłuższej tabeli przejść na pionową listę z poziomymi słupkami i całym wierszem profilu o wysokości minimum 48 px. Pozostawić remisy i graczy, którzy wyszli.

### X-42 · Nie widać, że słupek otwiera profil

**Waga niska** · Podsumowanie wieczoru · wieczor-01, wieczor-02 · [Evening.tsx:81-94](../../apps/web/src/screens/Evening.tsx#L81-L94)

**Problem** Etykieta „Profil” jest dostępna dla czytnika. Na ekranie liczby, słupki i nicki wyglądają jak statyczna ilustracja, zwłaszcza że pozostałe elementy podsumowania też są kolorowe.

**Propozycja** Przy wykresie dodać jeden krótki podpis „Dotknij słupka, by zobaczyć profil” oraz widoczny stan naciśnięcia. Nie dodawać osobnych małych przycisków przy nickach.

## Rekordy

### X-43 · Ranking wygranych trudno znaleźć wśród rekordów

**Waga wysoka** · Rekordy · rekordy-01, rekordy-03, rekordy-04 · [Records.tsx:375-410](../../apps/web/src/screens/Records.tsx#L375-L410) · [Records.tsx:413-445](../../apps/web/src/screens/Records.tsx#L413-L445) · [Records.tsx:453-480](../../apps/web/src/screens/Records.tsx#L453-L480)

**Problem** Na początku są tylko statystyki rekordów i propozycja gry. Ranking wygranych zaczyna się po wszystkich kategoriach rekordów, a każda tabela jest rozwinięta. W stanie zwiniętym cała strona ma 6008 px, ponad dziewięć wysokości telefonu.

**Propozycja** Przy tytule dać skróty „Rekordy” i „Wygrane”, prowadzące do właściwych sekcji. W wygranych pokazać od razu nazwę gry, lidera i własny bilans, resztę rozwijać. Przy powrocie z profilu przywrócić miejsce i otwartą grę.

### X-44 · Nazwę gry wypierają liczby z różnych rankingów

**Waga wysoka** · Rekordy · rekordy-01, rekordy-02, rekordy-04 · [Records.tsx:229-254](../../apps/web/src/screens/Records.tsx#L229-L254)

**Problem** „Policz k…”, „Narysuj …” i „W pa…” wymagają zgadywania. W Stoperze „4/6” oznacza moje miejsce, 38 ms należy do Kuby, a 123 ms jest moją stratą. Wzrok łatwo łączy liczbę po prawej z własnym miejscem.

**Propozycja** Rozdzielić kartę na wiersz pełnej nazwy i własnego miejsca oraz wiersz lidera z wynikiem. Stratę lub przewagę podpisać bezpośrednio przy własnym miejscu. Gdy brakuje szerokości, przenieść informację do trzeciej linii, zachowując cyfry mono.

### X-45 · Przycisk podjęcia wyzwania pojawia się dopiero po cudzej partii

**Waga średnia** · Rekordy · rekordy-02 · [Records.tsx:256-264](../../apps/web/src/screens/Records.tsx#L256-L264)

**Problem** Po rozwinięciu Stopera widać sześciu graczy. Poniżej jest jeszcze bardzo duże 38 ms z zapisanej partii Kuby. Żeby zagrać, trzeba przewinąć całość, chociaż różnica do rekordu była już znana przed rozwinięciem.

**Propozycja** Umieścić „Pobij” albo „Zagraj ponownie” na początku rozwinięcia. Zostawić ranking poniżej, a powtórkę oznaczyć „Zobacz rekordową partię” i rozwijać na żądanie.

### X-46 · Identyczne „Zagraj” ma inny skutek w pokoju

**Waga średnia** · Rekordy · rekordy-01, rekordy-04 · [Records.tsx:288-299](../../apps/web/src/screens/Records.tsx#L288-L299) · [Records.tsx:307-322](../../apps/web/src/screens/Records.tsx#L307-L322) · [Home.tsx:112-113](../../apps/web/src/screens/Home.tsx#L112-L113)

**Problem** Widoki różnią się głównie kolorem własnych wyników. Po wejściu ze strony głównej gracz zaczyna solo, a gospodarz wskazuje grę całej grupie i wraca do przygotowań. Etykieta nie ujawnia tej różnicy.

**Propozycja** Na górnej karcie użyć „Zagraj solo” lub „Wybierz dla pokoju”. To samo rozróżnienie zastosować po rozwinięciu gry. Gościom pozostawić przeglądanie bez akcji gospodarza.

### X-47 · „Nie grane” oznacza dwa różne stany

**Waga średnia** · Rekordy · rekordy-03 · [Records.tsx:220-224](../../apps/web/src/screens/Records.tsx#L220-L224) · [Records.tsx:341-346](../../apps/web/src/screens/Records.tsx#L341-L346) · [Records.tsx:405-426](../../apps/web/src/screens/Records.tsx#L405-L426)

**Problem** Nowy gracz widzi przy Refleksie wynik Bartka i słabo kontrastowy dopisek „nie grane”. Niżej jest sekcja „Jeszcze nie grane”. Pierwszy napis dotyczy gracza, drugi wszystkich. Przy pustym profilu ten sam dopisek powtarza się 28 razy.

**Propozycja** Nazwać stany „Bez twojego wyniku” i „Nikt jeszcze nie grał”. Przy całkowicie pustym profilu wystarczy wspólny opis nad listą. Na mieszanej liście do ważnego dopisku zmienić `fg-subtle` na `fg-muted`.

## Profil

### X-48 · Podsumowanie zapowiada więcej rekordów, niż można obejrzeć

**Waga średnia** · Profil · profil-01, profil-02 · [Profile.tsx:145-157](../../apps/web/src/screens/Profile.tsx#L145-L157) · [Profile.tsx:179-199](../../apps/web/src/screens/Profile.tsx#L179-L199)

**Problem** Bartek prowadzi w siedmiu grach, Ola w dziewięciu. W obu profilach da się obejrzeć tylko pięć pozycji. Sąsiednia sekcja „Gry” ma „Pokaż wszystkie”, więc brak tej samej możliwości przy rekordach wygląda jak niepełna lista.

**Propozycja** Przy rekordach powtórzyć mechanizm „Pokaż wszystkie” z sekcji gier. Liczbę pierwszych miejsc zostawić w podpisie, np. „Ola prowadzi w 9 grach”, również po rozwinięciu.

### X-49 · „Najlepsza seria” nie określa osiągnięcia

**Waga średnia** · Profil · profil-01, profil-02 · [Profile.tsx:114-135](../../apps/web/src/screens/Profile.tsx#L114-L135)

**Problem** Obok „Najlepsza seria 5” widnieje „Seria 4 dni”. Można uznać, że obie liczby opisują wyzwanie dnia, chociaż pierwsza dotyczy kolejnych pierwszych miejsc.

**Propozycja** Podpisać kafel „Seria 1. miejsc”, a przy wyzwaniu pozostawić jednostkę „dni”. Zachować wspólną linię bazową trzech liczb.

### X-50 · „1 z 3” wymaga szukania legendy pod listą

**Waga średnia** · Profil · profil-01, profil-02 · [Profile.tsx:156-175](../../apps/web/src/screens/Profile.tsx#L156-L175)

**Problem** W jednej kolumnie są wygrane z rozegranych partii i sam licznik partii. Dopiero mały tekst za listą wyjaśnia ułamek. Po rozwinięciu wszystkich gier legenda oddala się jeszcze bardziej.

**Propozycja** Przy wygranych użyć pucharu i widocznego podpisu „Wygrane / partie” nad pierwszym wierszem. Dla gier liczonych samymi partiami zostawić jednostkę w wierszu. Niech czytnik nadal odczytuje pełną relację.

### X-51 · Pusty profil zachęca do gry bez wskazania drogi

**Waga niska** · Profil · profil-03 · [Profile.tsx:81-109](../../apps/web/src/screens/Profile.tsx#L81-L109) · [Profile.tsx:265-270](../../apps/web/src/screens/Profile.tsx#L265-L270)

**Problem** Pod „Zagraj, a tu pojawi się twoja historia” jest prawie pusty ekran. Widoczne działania to „Wróć”, „Zmień nick” oraz odległe „Co nowego”.

**Propozycja** Przy wejściu z ekranu głównego przenieść powrót pod komunikat i nazwać go „Wróć do wyboru gry”. W cudzym profilu zachować neutralny opis.

## Co nowego

### X-52 · Wejście z profilu zaczyna się w środku archiwum

**Waga wysoka** · Co nowego · nowosci-01, profil-01 · [Home.tsx:114-121](../../apps/web/src/screens/Home.tsx#L114-L121) · [Profile.tsx:265-269](../../apps/web/src/screens/Profile.tsx#L265-L269) · [Changelog.tsx:192-205](../../apps/web/src/screens/Changelog.tsx#L192-L205)

**Problem** Pierwszy kadr zaczyna się od końcówki wpisu o wibracjach. Pierwszy widoczny numer to 1.13.0. Profil i początek listy w kodzie wskazują 1.16.0. Poza kadrem są również tytuł i „Wróć”. Prawdopodobną przyczyną jest zachowanie przewinięcia po przejściu ze stopki profilu.

**Propozycja** Przy otwarciu ustawić początek listy i fokus na nagłówku. Zapamiętać położenie stopki profilu na powrót. Sprawdzić tę drogę zarówno po 20 wpisach historii, jak i z pustego profilu. Pierwszy kadr ma zawierać „Wróć”, tytuł i aktualną wersję.

### X-53 · Wersje są łatwiejsze do znalezienia niż nowości

**Waga średnia** · Co nowego · nowosci-01-cale · [Changelog.tsx:200-212](../../apps/web/src/screens/Changelog.tsx#L200-L212)

**Problem** Na liście o wysokości 8476 px wzrok prowadzą duże numery. Nazwy Minigolf i Kapsle giną w akapitach o identycznej wadze. Kilka wydań z tą samą datą utrudnia szukanie konkretnej gry.

**Propozycja** Każdą wersję zatytułować tematem, np. „Minigolf i zmiany w Owocowym słoiku”. Numer i datę zostawić jako metrykę. Najnowszy wpis rozwinąć, starsze udostępnić pod nagłówkami z wygodnym polem dotyku.

## Trzy zmiany, które dałyby najwięcej

1. **Pokazać konsekwencję wyboru, zanim zmieni się ekran całej grupy** (X-07, X-08, X-09, X-12, X-20). Na liście podać, co robią gracze, i rozróżnić życzenie, ustawienia oraz start od razu. Po dotknięciu wybrany tytuł powinien pozostać widoczny nad tacą albo w niej.
2. **Po każdej partii oddzielić bieżący wynik od rekordu i pokazać własny postęp** (X-28, X-29, X-30, X-33). W pierwszym widoku gracz powinien rozpoznać własną liczbę, punkt odniesienia i ewentualny rekord. Sprawdziłbym to na gorszej próbie solo, pierwszym wyniku i trzecim miejscu z rekordem osobistym przy sześciu graczach.
3. **Oddać finał turnieju klasyfikacji całej serii** (X-35, X-36). Po rundzie pokazać wpływ wyniku na tabelę, a po ostatniej grze mistrza i punkty przed szczegółami próby. W stanie `wynik-12` bez przewijania powinno być jasne, że Bartek wygrał turniej 3 do 2 z Zuzą, a 40 ms dotyczy Stopera.
