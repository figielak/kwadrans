/**
 * Pary różnych rzeczy z jedną lub dwiema wspólnymi cechami: pierwsze skojarzenie może pasować do obu, kolejne już je rozdzielają.
 * Nie dawaj tu dwóch odmian tego samego (kawa i herbata, pszczoła i osa). Która strona pary trafi do większości, losuje serwer.
 */
export const PAIRS: readonly (readonly [string, string])[] = [
  // Jedzenie i picie
  ["Kawa", "Piwo"], ["Herbata", "Rosół"], ["Wino", "Perfumy"], ["Szampan", "Fajerwerki"], ["Pizza", "Tort"], ["Pierogi", "Sushi"],
  ["Masło", "Krem"], ["Jabłko", "Marchewka"], ["Truskawka", "Arbuz"], ["Cytryna", "Ocet"], ["Czosnek", "Skarpetki"],
  ["Czekolada", "Kwiaty"], ["Lody", "Bałwan"], ["Chleb", "Ser"], ["Jajko", "Ziemniak"], ["Popcorn", "Bilet"],
  // Zwierzęta
  ["Pies", "Koń"], ["Kot", "Sowa"], ["Lew", "Niedźwiedź"], ["Słoń", "Wieloryb"], ["Żaba", "Kangur"], ["Pszczoła", "Mrówka"],
  ["Motyl", "Papuga"], ["Komar", "Wampir"], ["Rekin", "Krokodyl"], ["Orzeł", "Samolot"], ["Łabędź", "Żaglówka"], ["Wąż", "Pająk"],
  ["Żółw", "Ślimak"], ["Jeż", "Kaktus"], ["Pingwin", "Kelner"], ["Małpa", "Akrobata"], ["Kogut", "Budzik"],
  // Dom
  ["Łóżko", "Wanna"], ["Lustro", "Aparat"], ["Lampa", "Księżyc"], ["Dywan", "Trawnik"], ["Poduszka", "Chmura"], ["Kołdra", "Kurtka"],
  ["Widelec", "Grabie"], ["Lodówka", "Szafa"], ["Pralka", "Karuzela"], ["Odkurzacz", "Suszarka"], ["Miotła", "Pędzel"],
  ["Prysznic", "Deszcz"], ["Telefon", "Portfel"], ["Telewizor", "Akwarium"], ["Klucz", "Hasło"], ["Drzwi", "Książka"],
  ["Kominek", "Grill"], ["Dach", "Parasol"], ["Toaleta", "Tron"], ["Winda", "Rakieta"],
  // Ubrania i drobiazgi
  ["Buty", "Opony"], ["Czapka", "Kask"], ["Korona", "Medal"], ["Krawat", "Smycz"], ["Okulary", "Lornetka"], ["Zegarek", "Kalendarz"],
  ["Pierścionek", "Kajdanki"], ["Walizka", "Namiot"], ["Długopis", "Klawiatura"], ["Gazeta", "Radio"], ["Tatuaż", "Blizna"],
  ["Makijaż", "Maska"],
  // Ludzie i postacie
  ["Lekarz", "Mechanik"], ["Policjant", "Sędzia"], ["Strażak", "Ratownik"], ["Kucharz", "Chemik"], ["Fryzjer", "Ogrodnik"],
  ["Prezydent", "Kapitan"], ["Duch", "Wiatr"], ["Smok", "Wulkan"], ["Zombie", "Student"], ["Mikołaj", "Kurier"],
  ["Teściowa", "Szef"], ["Dentysta", "Horror"],
  // Miejsca i transport
  ["Kino", "Kościół"], ["Szkoła", "Więzienie"], ["Las", "Labirynt"], ["Plaża", "Pustynia"], ["Basen", "Sauna"], ["Hotel", "Szpital"],
  ["Restauracja", "Wesele"], ["Bank", "Kasyno"], ["Most", "Tęcza"], ["Rower", "Narty"], ["Helikopter", "Wiatrak"], ["Statek", "Wyspa"],
  ["Siłownia", "Klub"], ["Cmentarz", "Biblioteka"], ["Metro", "Jaskinia"], ["Autostrada", "Rzeka"],
  // Czas wolny i życie
  ["Gitara", "Mikrofon"], ["Szachy", "Wojna"], ["Boks", "Taniec"], ["Balon", "Latawiec"], ["Urodziny", "Sylwester"], ["Zima", "Noc"],
  ["Burza", "Kłótnia"], ["Randka", "Rekrutacja"], ["Kac", "Grypa"], ["Sen", "Film"], ["Ślub", "Pogrzeb"], ["Wędkarstwo", "Medytacja"],
  ["Zakupy", "Polowanie"],
];
