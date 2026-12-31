/**
 * Pytania „Kto z nas?”: po 32 w kategorii, czyli cztery partie bez powtórki. „Mieszane” bierze z wszystkich pięciu.
 * Pytanie dotyczy osoby, która sama dołączyła i siedzi obok, więc żartuje z zachowania, a nie z wyglądu, zdrowia, pieniędzy, wiary czy orientacji,
 * i nie pyta o zdradę ani o nic, co ktoś mógł powiedzieć w zaufaniu. „Bez cenzury” jest wulgarne i o seksie, dla dorosłych.
 * Pytanie jest też swoim identyfikatorem: poprawiona treść to dla imprezy nowe pytanie.
 */
const list = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

const rozgrzewka = list(`
  Kto z nas zawsze przychodzi ostatni?
  Kto z nas najdłużej wybiera danie w restauracji?
  Kto z nas odpisuje na wiadomość po trzech dniach?
  Kto z nas ma najwięcej nieprzeczytanych wiadomości?
  Kto z nas najczęściej szuka telefonu, który trzyma w ręce?
  Kto z nas zna najwięcej bezużytecznych ciekawostek?
  Kto z nas najszybciej zaprzyjaźni się z obcym psem?
  Kto z nas zgubi się nawet z nawigacją?
  Kto z nas najgorzej znosi przegraną w planszówki?
  Kto z nas przeczyta instrukcję, zanim zacznie skręcać szafę?
  Kto z nas mówi „już wychodzę”, siedząc jeszcze pod prysznicem?
  Kto z nas najgłośniej śpiewa w samochodzie?
  Kto z nas ma najwięcej otwartych kart w przeglądarce?
  Kto z nas pierwszy zaśnie na filmie?
  Kto z nas nie odda ostatniego kawałka pizzy?
  Kto z nas opowie tę samą historię trzeci raz?
  Kto z nas planuje wakacje w tabelce?
  Kto z nas wstaje najwcześniej w weekend?
  Kto z nas kupi coś tylko dlatego, że była promocja?
  Kto z nas najlepiej gotuje?
  Kto z nas najdłużej żegna się przy drzwiach?
  Kto z nas popłacze się na bajce dla dzieci?
  Kto z nas pamięta o urodzinach wszystkich?
  Kto z nas najczęściej mówi „jeszcze jeden odcinek”?
  Kto z nas bierze na weekend walizkę jak na miesiąc?
  Kto z nas najszybciej wygra kłótnię spokojnym głosem?
  Kto z nas pożyczy ładowarkę i zapomni ją oddać?
  Kto z nas ma najdziwniejsze połączenia smaków na kanapce?
  Kto z nas odbierze telefon i będzie chodzić przy tym po całym domu?
  Kto z nas zostałby najlepszym nauczycielem?
  Kto z nas pierwszy zauważy, że coś w pokoju się zmieniło?
  Kto z nas najlepiej dotrzymuje tajemnic?
`);

const absurdalne = list(`
  Kto z nas przegra walkę z gołębiem o bułkę?
  Kto z nas najdłużej wytrzyma w szafie bez wyraźnego powodu?
  Kto z nas założy sektę, zupełnie przypadkiem?
  Kto z nas przekona kosmitów, że rządzi Ziemią?
  Kto z nas zginie pierwszy w horrorze, bo pójdzie sprawdzić hałas?
  Kto z nas zostanie królem bezludnej wyspy i od razu wprowadzi podatki?
  Kto z nas dogada się z niedźwiedziem?
  Kto z nas w poprzednim życiu był meblem?
  Kto z nas trafi do więzienia za kradzież krasnala ogrodowego?
  Kto z nas przeżyje apokalipsę zombie, w ogóle jej nie zauważając?
  Kto z nas wygra mistrzostwa świata w patrzeniu w ścianę?
  Kto z nas ożeni dwa ziemniaki i zaprosi nas na wesele?
  Kto z nas najlepiej udaje zepsuty odkurzacz?
  Kto z nas zapomni, jak się chodzi, gdy ktoś na niego patrzy?
  Kto z nas ma w domu tajne przejście i nam o tym nie powiedział?
  Kto z nas przegada przez telefon oszusta, aż ten się rozłączy?
  Kto z nas nada imię robotowi sprzątającemu i będzie się z nim kłócić?
  Kto z nas cofnie się w czasie tylko po to, żeby zjeść ten sam obiad?
  Kto z nas wyda autobiografię o jednym wtorku?
  Kto z nas sprzeda komuś powietrze w słoiku?
  Kto z nas przez pomyłkę zostanie prezydentem innego kraju?
  Kto z nas wpadnie do fontanny na oczach całego miasta?
  Kto z nas ma największe szanse zostać memem?
  Kto z nas zje zupę widelcem, żeby nie myć łyżki?
  Kto z nas po cichu jest trzema szopami w płaszczu?
  Kto z nas przegra w szachy z dzieckiem i zażąda rewanżu?
  Kto z nas obrazi się na pogodę?
  Kto z nas dostanie rolę drzewa i zagra ją za bardzo?
  Kto z nas otworzy muzeum pojedynczych skarpetek?
  Kto z nas zacznie negocjować z automatem do kawy?
  Kto z nas wygra pojedynek na miny z posągiem?
  Kto z nas ucieknie z cyrku, a potem do niego wróci po kurtkę?
`);

const imprezowe = list(`
  Kto z nas pierwszy wejdzie na stół?
  Kto z nas przejmie głośnik i już go nie odda?
  Kto z nas zniknie z imprezy bez pożegnania?
  Kto z nas zostanie do rana i jeszcze pomoże sprzątać?
  Kto z nas najdłużej siedzi w kuchni na imprezie?
  Kto z nas zamówi pizzę o trzeciej w nocy?
  Kto z nas pierwszy pójdzie spać w cudzym łóżku?
  Kto z nas zna słowa wszystkich piosenek disco polo?
  Kto z nas zrobi dziś najwięcej zdjęć?
  Kto z nas zacznie poważną rozmowę o życiu o czwartej nad ranem?
  Kto z nas najlepiej tańczy, gdy myśli, że nikt nie patrzy?
  Kto z nas zje wszystkie chipsy, zanim przyjdą goście?
  Kto z nas przyprowadzi na imprezę zupełnie obcą osobę?
  Kto z nas powie „ostatni” i zostanie jeszcze dwie godziny?
  Kto z nas wyśpiewa karaoke, nie trafiając w żaden dźwięk?
  Kto z nas pierwszy zgubi kurtkę?
  Kto z nas rozleje drinka na kanapę i przykryje plamę poduszką?
  Kto z nas pogodzi dwie kłócące się osoby?
  Kto z nas zaproponuje grę, której zasad nikt nie zrozumie?
  Kto z nas pójdzie tylko na chwilę do sklepu i wróci po dwóch godzinach?
  Kto z nas zaprzyjaźni się z sąsiadem, który przyszedł uciszać?
  Kto z nas rano powie „już nigdy więcej”?
  Kto z nas pije wodę między drinkami i ma rację?
  Kto z nas opowie żart i pierwszy się z niego zaśmieje?
  Kto z nas zagada kierowcę w drodze do domu?
  Kto z nas puści trzeci raz tę samą piosenkę?
  Kto z nas dopilnuje, żeby każdy bezpiecznie wrócił do domu?
  Kto z nas przyjdzie w przebraniu na zwykłą domówkę?
  Kto z nas pierwszy zacznie śpiewać chórem?
  Kto z nas znajdzie na imprezie kota i spędzi z nim cały wieczór?
  Kto z nas wzniesie toast dłuższy niż pięć minut?
  Kto z nas pokaże dziś sztuczkę, która się nie uda?
`);

const bezCenzury = list(`
  Kto z nas przeklina najwięcej?
  Kto z nas najgłośniej jęczy w łóżku?
  Kto z nas ma najbardziej zboczone poczucie humoru?
  Kto z nas wysłałby nudesa na grupę rodzinną, zamiast do właściwej osoby?
  Kto z nas prędzej uprawiałby seks w namiocie niż w hotelu?
  Kto z nas pierwszy pokaże gołą dupę dla żartu?
  Kto z nas ma najciekawszą szufladę przy łóżku?
  Kto z nas po trzech drinkach mówi tylko o seksie?
  Kto z nas opowie za dużo szczegółów ze swojej randki?
  Kto z nas pierdnie i spojrzy na psa?
  Kto z nas najlepiej wypadłby w striptizie?
  Kto z nas zasnąłby w trakcie seksu?
  Kto z nas powiedziałby w łóżku coś, po czym oboje umrą ze śmiechu?
  Kto z nas zna najwięcej pozycji, choćby w teorii?
  Kto z nas pójdzie nago popływać, jeśli ktoś rzuci hasło?
  Kto z nas ma najbardziej przejebane po dwóch kieliszkach?
  Kto z nas napisze dziś do kogoś z byłych?
  Kto z nas założyłby OnlyFans i naprawdę na tym zarobił?
  Kto z nas rzuci „kurwa” przy babci i nie zauważy?
  Kto z nas ma historię o seksie, której nikt by nie uwierzył?
  Kto z nas najdłużej wytrzymałby bez seksu?
  Kto z nas pomyliłby w sypialni imię?
  Kto z nas wybrałby jedzenie zamiast seksu?
  Kto z nas zrobi najbardziej wulgarny toast wieczoru?
  Kto z nas wyrzyga się i wróci na parkiet?
  Kto z nas kupi w sex shopie prezent na święta?
  Kto z nas uprawiałby seks w skarpetkach?
  Kto z nas najlepiej flirtuje, kompletnie o tym nie wiedząc?
  Kto z nas zatka kibel i nikomu nie powie?
  Kto z nas ma w telefonie zdjęcia, których nie może zobaczyć mama?
  Kto z nas napisałby najlepsze opowiadanie erotyczne?
  Kto z nas ma największe jaja, żeby powiedzieć szefowi „spierdalaj”?
`);

const sylwestrowe = list(`
  Kto z nas zaśnie przed północą?
  Kto z nas złamie noworoczne postanowienie jeszcze przed śniadaniem?
  Kto z nas pierwszy otworzy szampana i trafi korkiem w lampę?
  Kto z nas zacznie odliczać o minutę za wcześnie?
  Kto z nas wyśle życzenia dopiero drugiego stycznia?
  Kto z nas prześpi cały Nowy Rok?
  Kto z nas kupi karnet na siłownię i pójdzie dwa razy?
  Kto z nas spędzi północ w kolejce do łazienki?
  Kto z nas będzie najgłośniej odliczać?
  Kto z nas dalej będzie pisać stary rok w marcu?
  Kto z nas ma najwięcej brokatu na sobie i nie wie skąd?
  Kto z nas wzruszy się przy składaniu życzeń?
  Kto z nas jutro pierwszy zje resztki sałatki?
  Kto z nas ma postanowienie, w które nikt nie wierzy?
  Kto z nas dotrzyma postanowienia do grudnia?
  Kto z nas powie „do zobaczenia w przyszłym roku” i uzna to za świetny żart?
  Kto z nas zmarznie na dworze, bo wyjdzie bez kurtki?
  Kto z nas przytuli dziś najwięcej osób?
  Kto z nas ma najlepszy strój na dzisiejszą noc?
  Kto z nas zgubi się w drodze na pokaz sztucznych ogni?
  Kto z nas obudzi się jutro w cudzych skarpetkach?
  Kto z nas przeżyje w nowym roku największą przygodę?
  Kto z nas w nowym roku zmieni pracę?
  Kto z nas w nowym roku wyjedzie najdalej?
  Kto z nas w nowym roku zacznie nowe hobby i porzuci je w lutym?
  Kto z nas w nowym roku zrobi coś, o czym będziemy opowiadać latami?
  Kto z nas będzie dziś na parkiecie do samego końca?
  Kto z nas ma za sobą najdziwniejszy rok?
  Kto z nas o północy będzie szukać kieliszka?
  Kto z nas pierwszy zadzwoni do kogoś zaraz po północy?
  Kto z nas zorganizuje następnego sylwestra?
  Kto z nas rozpocznie rok od zimnej pizzy?
`);

export const QUESTIONS: Record<string, string[]> = { rozgrzewka, absurdalne, imprezowe, "bez-cenzury": bezCenzury, sylwestrowe };
