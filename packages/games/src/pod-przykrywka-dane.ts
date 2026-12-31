/** Pary podobnych słów: o obu da się powiedzieć to samo, a jednak są różne. Która strona pary trafi do większości, losuje serwer. */
export const PAIRS: readonly (readonly [string, string])[] = [
  // Jedzenie i picie
  ["Kawa", "Herbata"], ["Piwo", "Wino"], ["Szampan", "Prosecco"], ["Pizza", "Zapiekanka"], ["Pierogi", "Uszka"], ["Rosół", "Żurek"],
  ["Ketchup", "Musztarda"], ["Masło", "Margaryna"], ["Jabłko", "Gruszka"], ["Pomarańcza", "Mandarynka"], ["Truskawka", "Malina"],
  ["Ogórek", "Cukinia"], ["Ziemniak", "Batat"], ["Cebula", "Czosnek"], ["Czekolada", "Karmel"], ["Pączek", "Drożdżówka"],
  ["Lody", "Jogurt"], ["Chleb", "Bułka"],
  // Zwierzęta
  ["Pies", "Wilk"], ["Kot", "Królik"], ["Lew", "Tygrys"], ["Słoń", "Nosorożec"], ["Żaba", "Jaszczurka"], ["Pszczoła", "Osa"],
  ["Motyl", "Ważka"], ["Komar", "Mucha"], ["Orzeł", "Sowa"], ["Rekin", "Delfin"], ["Koń", "Osioł"], ["Kaczka", "Gęś"],
  // Dom
  ["Krzesło", "Fotel"], ["Łóżko", "Kanapa"], ["Lustro", "Okno"], ["Lampa", "Świeca"], ["Dywan", "Koc"], ["Poduszka", "Kołdra"],
  ["Łyżka", "Widelec"], ["Talerz", "Miska"], ["Lodówka", "Zamrażarka"], ["Pralka", "Zmywarka"], ["Odkurzacz", "Miotła"],
  ["Prysznic", "Wanna"], ["Mydło", "Szampon"], ["Grzebień", "Szczotka"], ["Telefon", "Tablet"], ["Telewizor", "Projektor"],
  // Ubrania i drobiazgi
  ["Buty", "Skarpetki"], ["Czapka", "Kapelusz"], ["Szalik", "Krawat"], ["Okulary", "Gogle"], ["Zegarek", "Bransoletka"],
  ["Pierścionek", "Kolczyki"], ["Plecak", "Walizka"], ["Parasol", "Peleryna"], ["Długopis", "Ołówek"], ["Książka", "Gazeta"],
  // Ludzie i postacie
  ["Lekarz", "Dentysta"], ["Policjant", "Strażak"], ["Kucharz", "Kelner"], ["Król", "Prezydent"], ["Czarownica", "Wróżka"],
  ["Wampir", "Zombie"], ["Duch", "Szkielet"], ["Smok", "Dinozaur"],
  // Miejsca i transport
  ["Kino", "Teatr"], ["Szkoła", "Przedszkole"], ["Las", "Park"], ["Morze", "Jezioro"], ["Plaża", "Basen"], ["Hotel", "Namiot"],
  ["Restauracja", "Stołówka"], ["Bank", "Poczta"], ["Szpital", "Apteka"], ["Zamek", "Pałac"], ["Most", "Tunel"], ["Winda", "Schody"],
  ["Pociąg", "Tramwaj"], ["Taksówka", "Autobus"], ["Rower", "Hulajnoga"], ["Samolot", "Helikopter"], ["Statek", "Żaglówka"],
  // Czas wolny, święta i pogoda
  ["Gitara", "Skrzypce"], ["Fortepian", "Akordeon"], ["Narty", "Łyżwy"], ["Boks", "Judo"], ["Szachy", "Warcaby"], ["Piłka", "Balon"],
  ["Wesele", "Urodziny"], ["Sylwester", "Karnawał"], ["Wigilia", "Wielkanoc"], ["Zima", "Jesień"], ["Śnieg", "Deszcz"],
  ["Burza", "Wichura"], ["Słońce", "Księżyc"],
];
