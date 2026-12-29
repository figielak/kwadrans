/**
 * Talie Czółka. Hasło zna każdy przy stole, ma do 3 słów i 24 znaków i da się je zgadnąć w około 10 s.
 * Bez powtórek w talii i między taliami (test sprawdza po `normalize`). Listy nie są sekretem, są w kodzie współdzielonym z frontendem.
 */
const list = (text: string) => text.split(/[,\n]/).map((word) => word.trim()).filter(Boolean);

/** „Ogólne”: podpowiadanie słowami. */
const ogolne = list(`
  Robert Lewandowski, Adam Małysz, Iga Świątek, Fryderyk Chopin, Mikołaj Kopernik, Maria Skłodowska-Curie, Adam Mickiewicz, Jan Paweł II, Lech Wałęsa, Napoleon
  Kleopatra, Albert Einstein, Leonardo da Vinci, Michael Jackson, Elvis Presley, Freddie Mercury, Juliusz Cezar, Krzysztof Kolumb, William Szekspir, Ludwig van Beethoven
  Cristiano Ronaldo, Leo Messi, Taylor Swift, Beyoncé, Eminem, Brad Pitt, Leonardo DiCaprio, Elon Musk, Magda Gessler, Robert Makłowicz
  Jan III Sobieski, Mieszko I, Charlie Chaplin, Vincent van Gogh, Pablo Picasso
  Harry Potter, Hermiona, Lord Voldemort, Darth Vader, Mistrz Yoda, Gandalf, Frodo, Gollum, Spider-Man, Batman
  Superman, Joker, Hulk, Iron Man, Shrek, Osioł ze Shreka, Kot w butach, Król Lew, Elsa, Myszka Miki
  Kaczor Donald, Kubuś Puchatek, Prosiaczek, Kłapouchy, Tygrysek, SpongeBob, Scooby-Doo, Pikachu, Super Mario, Sonic
  Barbie, Bob Budowniczy, Reksio, Bolek i Lolek, Miś Uszatek, Koziołek Matołek, Pszczółka Maja, Smerfetka, Gargamel, Muminek
  Mała Mi, Wiedźmin, Jaskier, James Bond, Sherlock Holmes, Indiana Jones, Tarzan, Zorro, Robin Hood, Piotruś Pan
  Kopciuszek, Królewna Śnieżka, Czerwony Kapturek, Jaś i Małgosia, Calineczka, Pinokio, Brzydkie kaczątko, Baba Jaga, Smok Wawelski, Święty Mikołaj
  Frankenstein, Drakula, King Kong, Godzilla, Minionek, Rumcajs, Zeus, Herkules
  Titanic, Matrix, Avatar, Gwiezdne wojny, Jurassic Park, Szczęki, Rocky, Terminator
  Gra o tron, Przyjaciele, Stranger Things, Squid Game, Simpsonowie, Miodowe lata, Familiada
  Milionerzy, Jeden z dziesięciu, Taniec z gwiazdami, Kuchenne rewolucje, Pan Tadeusz, Lalka, Mały Książę, Akademia Pana Kleksa
  Minecraft, Tetris, Pac-Man, The Sims, Monopoly, Scrabble, Szachy, Poker, Wisielec
  Paryż, Londyn, Rzym, Wenecja, Nowy Jork, Las Vegas, Hollywood, Tokio, Dubaj, Barcelona
  Berlin, Praga, Amsterdam, Moskwa, Kraków, Gdańsk, Zakopane, Rzeszów, Sopot
  Bieszczady, Mazury, Giewont, Morskie Oko, Malbork, Wawel, Pałac Kultury, Kolumna Zygmunta
  Egipt, Australia, Grenlandia, Islandia, Brazylia, Chiny, Meksyk, Szwajcaria, Hawaje, Antarktyda
  Sahara, Amazonka, Mount Everest, Bałtyk, Wisła, Wieża Eiffla, Koloseum, Statua Wolności, Big Ben, Mur chiński
  Krzywa wieża, Stonehenge, Machu Picchu, Trójkąt Bermudzki, Biegun północny, Atlantyda, Piekło, Raj, Czarna dziura, Droga Mleczna
  Lotnisko, Szpital, Biblioteka, Muzeum, Kino, Siłownia
  Sauna, Basen, Aquapark, Lunapark, Zoo, Akwarium, Plaża, Pustynia, Dżungla, Wodospad
  Wulkan, Jaskinia, Lodowiec, Bezludna wyspa, Kopalnia, Elektrownia, Stacja benzynowa, Autostrada
  Rondo, Parking, Winda, Piwnica, Strych, Akademik, Dziekanat
  Więzienie, Sąd, Poczta, Bank, Apteka, Kwiaciarnia, Piekarnia, Żabka
  Galeria handlowa, Cmentarz, Kościół, Klasztor, Stadion, Lodowisko, Stok narciarski, Schronisko górskie
  Rosół, Żurek, Bigos, Schabowy, Gołąbki, Placki ziemniaczane, Zapiekanka, Oscypek
  Kaszanka, Golonka, Tatar, Pierogi ruskie, Kluski śląskie, Sałatka jarzynowa
  Ogórek kiszony, Kapusta kiszona, Karp, Barszcz z uszkami, Opłatek, Makowiec, Sernik, Szarlotka, Piernik
  Ptasie mleczko, Chałwa, Wata cukrowa, Beza, Tiramisu, Kisiel, Kogel-mogel
  Jajko sadzone, Parówka, Owsianka, Tosty, Twaróg, Masło orzechowe, Nutella, Dżem
  Spaghetti, Lasagne, Ramen, Curry, Tortilla, Hot dog, Falafel
  Tofu, Hummus, Awokado, Mango, Granat, Kiwi, Rabarbar
  Szparagi, Bakłażan, Kalafior, Szpinak, Burak, Czosnek, Chrzan, Musztarda, Ketchup
  Majonez, Cynamon, Wanilia, Pieprz, Bazylia, Kompot, Oranżada, Lemoniada
  Lekarz, Dentysta, Pielęgniarka, Weterynarz, Ratownik, Strażak, Policjant, Żołnierz, Detektyw, Szpieg
  Sędzia, Adwokat, Nauczyciel, Bibliotekarka, Kierowca autobusu, Taksówkarz, Pilot samolotu, Stewardesa, Marynarz
  Rybak, Rolnik, Górnik, Hydraulik, Elektryk, Stolarz, Mechanik
  Fryzjer, Kosmetyczka, Tatuażysta, Kucharz, Kelner, Barista, Ochroniarz, Listonosz
  Kurier, Sprzątaczka, Architekt, Programista, Księgowy, Dziennikarz, Prezenter pogody, Fotograf, Reżyser, Aktor
  Malarz, Rzeźbiarz, Dyrygent, Raper, DJ, Baletnica, Klaun, Iluzjonista, Kaskader
  Astronauta, Archeolog, Ksiądz, Papież, Prezydent, Król, Rycerz
  Pirat, Kowboj, Wiking, Samuraj, Ninja, Gladiator, Faraon, Czarownica, Wróżka
  Wampir, Wilkołak, Zombie, Duch, Mumia, Syrena, Jednorożec, Smok, Krasnoludek, Kosmita
  Borsuk, Dzik, Żubr, Szop pracz, Skunks, Wydra, Surykatka, Koala
  Dziobak, Pancernik, Szympans, Gepard, Hiena, Renifer, Niedźwiedź polarny, Osioł
  Struś, Kolibry, Sęp, Kameleon, Jaszczurka
  Karaluch, Komar, Kleszcz, Szerszeń, Świetlik, Dżdżownica, Konik morski, Rozgwiazda
  Jamnik, Mops, Owczarek niemiecki, Tyranozaur, Mamut, Piranha
  Ekspres do kawy, Mikrofalówka, Zmywarka, Lodówka, Piekarnik, Czajnik, Blender, Odkurzacz, Pralka
  Suszarka do włosów, Żelazko, Deska do prasowania, Kaloryfer, Klimatyzacja, Powerbank, Ładowarka, Słuchawki, Drukarka
  Dron, Hulajnoga elektryczna, Rolki, Deskorolka, Trampolina, Hamak, Namiot, Śpiwór, Latarka
  Kompas, Lornetka, Mikroskop, Teleskop, Termometr, Strzykawka, Wózek inwalidzki, Kule, Gips
  Plaster, Okulary przeciwsłoneczne, Soczewki kontaktowe, Aparat na zęby, Szczoteczka do zębów, Nić dentystyczna, Papier toaletowy, Szampon, Dezodorant, Perfumy
  Maszynka do golenia, Grzebień, Kolczyk, Obrączka, Krawat
  Garnitur, Suknia ślubna, Piżama, Szlafrok, Kalosze, Szpilki, Skarpetki
  Dżinsy, Bluza z kapturem, Kamizelka odblaskowa, Rękawiczki, Kapelusz, Plecak
  Portfel, Karta płatnicza, Paragon, Dowód osobisty, Paszport, Prawo jazdy, Mandat, Legitymacja studencka
  Zszywacz, Taśma klejąca, Kalkulator, Gąbka, Długopis
  Wiertarka, Śrubokręt, Taczka, Łopata, Kosiarka, Siekiera, Betoniarka
  Tramwaj, Metro, Ciężarówka, Karetka, Radiowóz, Motocykl, Kajak, Łódź podwodna
  Balon lotniczy, Rakieta kosmiczna, Kombajn, Koparka, Śmieciarka, Limuzyna, Kamper
  Deszcz meteorów, Zorza polarna, Zaćmienie Słońca, Trzęsienie ziemi, Powódź, Huragan, Mgła, Lawina
  Boże Narodzenie, Wielkanoc, Sylwester, Walentynki, Halloween, Śmigus-dyngus, Tłusty czwartek, Andrzejki, Prima aprilis, Dzień Kobiet
  Studniówka, Matura, Juwenalia, Sesja egzaminacyjna, Poprawka z matmy, Praca magisterska, Pierwsza randka, Rozmowa kwalifikacyjna, Przeprowadzka
  Remont, Korek uliczny, Kolejka do lekarza, Kontrola biletów, Zasięg, Hasło do wifi, Spam, Mem, Selfie
  Facebook, Instagram, TikTok, YouTube, Netflix, Spotify, Tinder, Allegro, Wikipedia, ChatGPT
  Grawitacja, Fotosynteza, Magnes, Tablica Mendelejewa, Twierdzenie Pitagorasa, Potop szwedzki, Bitwa pod Grunwaldem
  Olimpiada, Siatkówka, Koszykówka, Hokej, Rugby, Golf, Skoki narciarskie, Maraton, Sumo
  Formuła 1, Rzut karny, Spalony, Złoty medal, Żużel, Bramkarz
  Teatr, Opera, Kask, Szminka, Kibic, Kołysanka, Disco polo, Techno, Karaoke, Orkiestra dęta, Saksofon
`);

/** „Pokaż to”: tylko gesty, bez mówienia. */
const pokaz = list(`
  Mycie zębów, Czesanie włosów, Golenie brody, Malowanie paznokci, Malowanie rzęs, Mycie głowy, Branie prysznica, Suszenie włosów, Wiązanie butów, Zapinanie kurtki
  Zakładanie skarpetek, Wiązanie krawata, Prasowanie koszuli, Wieszanie prania, Odkurzanie, Mycie okien, Zamiatanie, Mycie podłogi, Zmywanie naczyń, Ścielenie łóżka
  Podlewanie kwiatów, Koszenie trawy, Kopanie dołu, Grabienie liści, Rąbanie drewna, Piłowanie deski, Wbijanie gwoździa, Wiercenie w ścianie, Malowanie ściany, Wkręcanie żarówki
  Otwieranie puszki, Otwieranie słoika, Krojenie cebuli, Ubijanie piany, Wałkowanie ciasta, Podrzucanie naleśnika, Obieranie banana, Jedzenie spaghetti, Jedzenie arbuza, Jedzenie pałeczkami
  Picie przez słomkę, Picie gorącej herbaty, Lizanie lodów, Żucie gumy, Gryzienie jabłka, Solenie zupy, Dmuchanie balonu, Dmuchanie świeczek, Puszczanie baniek, Krojenie tortu
  Gra na gitarze, Gra na pianinie, Gra na perkusji, Gra na skrzypcach, Gra na trąbce, Gra na harfie, Dyrygowanie orkiestrą, Śpiewanie do mikrofonu, Rapowanie, Miksowanie płyt
  Walc, Breakdance, Taniec robota, Moonwalk, Balet, Tango, Taniec brzucha, Makarena, Kaczuszki, Stepowanie
  Boks, Karate, Szermierka, Strzelanie z łuku, Podnoszenie ciężarów, Pompki, Przysiady, Brzuszki, Pajacyki, Skakanka
  Hula-hoop, Joga, Bieg przez płotki, Skok w dal, Skok o tyczce, Rzut oszczepem, Rzut młotem, Pchnięcie kulą, Rzut wolny, Kozłowanie piłki
  Serwis w tenisie, Ping-pong, Kręgle, Bilard, Gra w golfa, Rzutki, Jazda konna, Jazda na nartach, Jazda na łyżwach, Snowboard
  Surfowanie, Wiosłowanie, Pływanie żabką, Pływanie na plecach, Nurkowanie, Skok do wody, Wspinaczka, Skok ze spadochronem, Skok na bungee, Chodzenie po linie
  Jazda na rowerze, Jazda motocyklem, Prowadzenie samochodu, Zmiana opony, Tankowanie, Pchanie auta, Łapanie stopa, Kasowanie biletu, Jazda w tłoku, Turbulencje w samolocie
  Instrukcja stewardesy, Lot w kosmos, Chodzenie po Księżycu, Kierowanie ruchem, Wręczanie mandatu, Zakładanie kajdanek, Napad na bank, Ucieczka z więzienia, Otwieranie sejfu, Skradanie się
  Rozbrajanie bomby, Rzut granatem, Celowanie z pistoletu, Salutowanie, Marsz wojskowy, Gaszenie pożaru, Masaż serca, Mierzenie ciśnienia, Zastrzyk, Wyrywanie zęba
  Badanie wzroku, Operacja, Zakładanie gipsu, Chodzenie o kulach, Kichanie, Kaszel, Czkawka, Drapanie się, Ziewanie, Chrapanie
  Lunatykowanie, Wyłączanie budzika, Przeciąganie się, Ból brzucha, Ból zęba, Skurcz łydki, Gorączka, Choroba morska, Zawrót głowy, Mdlenie
  Płacz, Atak śmiechu, Wielka złość, Strach, Wstyd, Zakochanie, Zazdrość, Nuda, Zamyślenie, Duma
  Oświadczyny, Pierwszy taniec, Rzut bukietem, Pocałunek w rękę, Przytulanie, Machanie na pożegnanie, Przybijanie piątki, Uścisk dłoni, Ukłon, Oklaski
  Robienie selfie, Pozowanie do zdjęcia, Pisanie SMS-a, Pisanie na klawiaturze, Gra na konsoli, Szukanie zasięgu, Szukanie okularów, Szukanie kluczy, Przewijanie telefonu, Rozmowa przez telefon
  Ściąganie na egzaminie, Spanie na wykładzie, Zgłaszanie się, Pisanie na tablicy, Ostrzenie ołówka, Wycinanie nożyczkami, Klejenie, Czytanie gazety, Liczenie pieniędzy, Płacenie kartą
  Wypłata z bankomatu, Pchanie wózka sklepowego, Dźwiganie zakupów, Przymierzanie butów, Czekanie w kolejce, Jazda windą, Wchodzenie po schodach, Przejście po lodzie, Spacer z psem, Sprzątanie po psie
  Karmienie gołębi, Dojenie krowy, Strzyżenie owcy, Łowienie ryb, Zbieranie grzybów, Zrywanie jabłek, Ucieczka przed osą, Zabijanie komara, Walka z niedźwiedziem, Ujeżdżanie byka
  Chód pingwina, Skaczący kangur, Lecący orzeł, Pełznący wąż, Kura znosząca jajko, Pies przy latarni, Myjący się kot, Goryl, Słoń z trąbą, Rak idący tyłem
  Rozpalanie ogniska, Rozkładanie namiotu, Opalanie się, Smarowanie kremem, Budowanie zamku, Lepienie bałwana, Rzucanie śnieżkami, Odśnieżanie auta, Parasol na wietrze, Skakanie przez kałużę
  Kołysanie dziecka, Zmiana pieluchy, Pchanie huśtawki, Zabawa w chowanego, Przeciąganie liny, Skakanie w workach, Klasy, Żonglowanie, Sztuczka z kartami, Pantomima ze ścianą
`);

/** „Dla dorosłych”: hasła imprezowe i z podtekstem, podpowiadanie słowami. */
const dorosli = list(`
  Kac, Shot, Urwany film, Klin, Setka, Bruderszaft, Strzemienny, Melanż, Domówka, Afterparty
  Before, Karniak, Wieczór kawalerski, Wieczór panieński, Striptizer, Striptizerka, Taniec na rurze, Klub nocny, Kasyno, Rozbierany poker
  Prawda czy wyzwanie, Butelka, Nigdy przenigdy, Beer pong, Flanki, Wódka z ogórkiem, Bimber, Tequila z solą, Jägerbomba, Wściekły pies
  Mojito, Aperol, Cosmopolitan, Tanie wino, Wino z kartonu, Grzaniec, Piwo z sokiem, Piwo bezalkoholowe, Browar w plenerze, Szampan
  Whisky z colą, Absynt, Spirytus, Cytrynówka, Żołądkowa Gorzka, Żubrówka, Nalewka babci, Kieliszek, Piersiówka, Korkociąg
  Barman, Zgon na imprezie, Wymiotowanie, Alkomat, Izba wytrzeźwień, Zakąska, Kebab o czwartej, Nocny autobus, Powrót nad ranem, Spacer wstydu
  Sąsiad z policją, Zakłócanie ciszy, Taniec na stole, Pijany SMS, Telefon do byłej, Karaoke po pijaku, Rzyganie w taksówce, Zgubiony but, Obcy w łóżku, Tatuaż po pijaku
  Prezerwatywa, Tabletka antykoncepcyjna, Test ciążowy, Viagra, Wibrator, Kajdanki z futerkiem, Pejcz, Lateks, Lubrykant, Sex shop
  Kamasutra, Pozycja na jeźdźca, Pozycja misjonarska, Sześćdziesiąt dziewięć, Gra wstępna, Orgazm, Udawany orgazm, Szybki numerek, Trójkąt, Orgia
  Swingersi, Seks w samochodzie, Seks na plaży, Seks w windzie, Seks telefoniczny, Sexting, Nagie zdjęcie, Film dla dorosłych, OnlyFans, Kamerka internetowa
  Punkt G, Strefa erogenna, Malinka, Francuski pocałunek, Pocałunek z języczkiem, Klaps, Masaż erotyczny, Olejek do masażu, Wspólny prysznic, Bita śmietana
  Truskawki w czekoladzie, Afrodyzjak, Ostrygi, Stringi, Koronkowa bielizna, Podwiązki, Pończochy, Push-up, Stanik, Gorset
  Bokserki, Slipy, Brak bielizny, Dekolt, Rozporek, Pośladki, Biust, Klata, Sześciopak, Mięsień piwny
  Owłosiona klata, Depilacja bikini, Depilacja woskiem, Botoks, Silikon, Powiększanie ust, Plaża nudystów, Golas, Ekshibicjonista, Podglądacz
  Akt, Kąpiel nago, Sauna bez ręcznika, Body painting, Sesja buduarowa, Playboy, Króliczek Playboya, Christian Grey, Bridgerton, Casanova
  Don Juan, Femme fatale, Podryw na parkiecie, Tani podryw, Flirt, Puszczanie oczka, Randka w ciemno, Randka z Tindera, Superlike, Ghosting
  Przyjaźń z korzyściami, Friendzone, Przygoda jednej nocy, Kochanek w szafie, Romans w biurze, Zdrada, Były chłopak, Była dziewczyna, Teściowa, Rozwód
  Intercyza, Noc poślubna, Miesiąc miodowy, Kryzys wieku średniego, Sugar daddy, Cougar, Singiel, Celibat, Dziewictwo, Pierwszy raz
  Cicha sąsiadka, Skrzypiące łóżko, Cienkie ściany, Łóżko wodne, Lustro na suficie, Hotel na godziny, Czerwone światło, Dzielnica czerwonych, Burdel, Dominatrix
  Uległy, Fetysz stóp, Związane ręce, Opaska na oczy, Hasło bezpieczeństwa, Przebieranki w sypialni, Strój pielęgniarki, Strój strażaka, Seksowna policjantka, Lap dance
  Chippendales, Tłusty kawał, Świntuszenie, Sprośny żart, Przekleństwo, Środkowy palec, Pierdzenie, Beknięcie, Zatkana toaleta, Sikanie w krzakach
  Sikanie na stojąco, Biegunka, Hemoroidy, Lewatywa, Próbka moczu, Badanie prostaty, Ginekolog, Urolog, Seksuolog, Wazektomia
  Menopauza, Andropauza, Libido, Hormony, Feromony, Testosteron, Zakola, Poranny oddech, Poranny wzwód, Mokry sen
  Mokry podkoszulek, Bitwa na poduszki, Skok w bok, Numer do kochanki, Zboczeniec, Papieros po seksie, Epapieros, Shisha, Zioło, Ciasteczka z haszem
  Komornik, Kredyt na mieszkanie, Pierwsza zmarszczka, Podatki, Wypalenie zawodowe, Szef idiota, Impreza firmowa, Premia pod stołem, Zwolnienie na kaca, Kłamstwo w CV
`);

export const DECKS: Record<string, string[]> = { ogolne, pokaz, dorosli };
