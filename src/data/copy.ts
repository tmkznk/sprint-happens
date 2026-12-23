import { smokeCounts } from "./balance"
import type { PlayerProfile } from "../engine/profile"

export const defaultIdentity = { name: "Janusz", company: "JanuszSoft", gender: "male" } as const
type Identity = Pick<PlayerProfile, keyof typeof defaultIdentity>

// Teksty z dodatków A–H. Wartości liczbowe reguł są w balance.ts.
export const storiesFor = ({ name, company, gender }: Identity, fromGarage = true) => [
  {
    stage: "Prolog",
    title: "Na swoim",
    subtitle: "Firma w garażu",
    body: [
      "Etat w korporacji się skończył — z twojej inicjatywy, co podkreślasz przy każdej okazji. Masz laptopa, garaż i pomysł na software house.",
      `Siedziba firmy ${company} mieści się w garażu, serwerownia — na półce między wiertarką a słoikami z gwoździami. Na start wystarczy.`,
      "Pierwszy klient już czeka. Wujek Zbyszek wszystko załatwił.",
    ],
    action: "Do garażu",
  },
  {
    stage: "Rozdział 1",
    title: "Teraz jesteśmy firmą",
    subtitle: "Pierwsze prawdziwe biuro",
    body: [
      fromGarage
        ? `${name} i Paweł zamykają garaż po dwóch zleceniach dla Mirka. Na kartonie z ekspresem do kawy Paweł napisał „Infrastruktura krytyczna”.`
        : `Czas na pierwsze biuro firmy ${company}. Biurka już stoją, ekspres działa. Teraz trzeba jeszcze zatrudnić kogoś, kto będzie pił tę kawę.`,
      `Wynajmujesz pierwsze prawdziwe biuro. W cenie masz open space, gabinet ${gender === "female" ? "szefowej" : "szefa"} i pokój relaksu. Czynsz też jest prawdziwy.`,
      fromGarage
        ? "Biurka i ekspres czekają w magazynie. Wybierz „Rozstaw”, żeby ustawić je bez opłat. Potem czas na pierwsze zlecenie w nowym biurze."
        : "Od teraz liczą się kontrakty, terminy, pensje i reputacja. Pierwsze oferty czekają na tablicy zleceń.",
    ],
    action: "Do biura",
  },
  {
    stage: "Rozdział 2",
    title: "Agile, czyli szybciej",
    subtitle: "Firma odkrywa procesy",
    body: [
      "Firma przetrwała, a nawet urosła. Stały klient chce teraz regularnych dostaw — co dwa tygodnie, z demo i uśmiechem.",
      "Dochodzisz do wniosku, że problem tkwi w organizacji pracy. Na LinkedInie wszyscy mają Scruma, więc wy też będziecie.",
      "Przenosicie się do większego biura z salką konferencyjną. Meble jadą w kartonach — rozstawisz je na miejscu. Zespół jedzie z wami.",
      "Na pierwsze spotkanie przychodzi konsultant od transformacji agile. Obiecuje, że będzie szybciej, lepiej i z karteczkami. Na razie wystawił fakturę.",
    ],
    action: "Przeprowadzka",
  },
  {
    stage: "Epilog",
    title: "Dojrzałość organizacyjna",
    subtitle: "Koniec kampanii",
    body: [
      "Sprinty się domykają, retro kończy się wnioskami, a daily trwa prawie piętnaście minut. Konsultant od transformacji agile ogłosił sukces i wystawił ostatnią fakturę.",
      `Firma ${company} ma stałych klientów, zespół, który wie, co robi, i reputację, której nie trzeba już tłumaczyć wujkowi Zbyszkowi.`,
      "Z garażu został tylko słoik z gwoździami na twoim biurku. Na pamiątkę. I na wypadek, gdyby ekspres znów się zepsuł.",
      "Kampania ukończona. Dziękujemy za grę!",
    ],
    action: "Zakończ",
  },
]
export const stories = storiesFor(defaultIdentity)

const profiles = [
  {
    id: 0,
    role: "fe",
    name: defaultIdentity.name,
    level: "mid",
    skin: "#f5d3b8",
    hair: "#2a1d14",
    cut: "zaczes",
    glasses: false,
    bio: "Założyciel, prezes, programista i osoba upoważniona do wynoszenia śmieci. Zna frontend, backend i numer do człowieka, który zna resztę. Odszedł z etatu, bo nie chciał, żeby ktoś mówił mu, co ma robić. Teraz robią to wszyscy klienci.",
  },
  {
    id: 1,
    role: "fe",
    name: "Ola Pikselska",
    level: "junior",
    skin: "#f5d3b8",
    hair: "#2a1d14",
    cut: "długie",
    glasses: false,
    bio: "Wycentruje każdy div — za trzecim razem i z tutorialem z 2016 roku. Ulubiony framework? Ten, który wyszedł wczoraj.",
  },
  {
    id: 2,
    role: "fe",
    name: "Kuba Flexowski",
    level: "junior",
    skin: "#8d5a3b",
    hair: "#a33a2a",
    cut: "krótkie",
    glasses: false,
    bio: "Ma w zakładkach 214 artykułów o CSS. Przeczytanie ich zaplanował na sprint, który nigdy nie nadejdzie.",
  },
  {
    id: 3,
    role: "fe",
    name: "Zuza Divańska",
    level: "junior",
    skin: "#a86b48",
    hair: "#6b3a1e",
    cut: "bob",
    glasses: true,
    bio: "Na rozmowie rekrutacyjnej pokazała portfolio z animowanym kursorem. Kursor był najmocniejszą częścią portfolio.",
  },
  {
    id: 4,
    role: "fe",
    name: "Bartek Responsywny",
    level: "mid",
    skin: "#8d5a3b",
    hair: "#4a2c1a",
    cut: "bez włosów",
    glasses: false,
    bio: "Kiedy mówi „to kwestia dwóch pikseli”, zespół rezerwuje resztę sprintu. Ma osobną zakładkę przeglądarki na każdą emocję.",
  },
  {
    id: 5,
    role: "fe",
    name: "Natalia Gridowska",
    level: "mid",
    skin: "#f1c7a5",
    hair: "#b0782e",
    cut: "kok",
    glasses: false,
    bio: "Rozróżnia dziewięć odcieni „prawie działa w Safari”. Folder node_modules traktuje jak zjawisko pogodowe — nie walczy, przeczekuje.",
  },
  {
    id: 6,
    role: "fe",
    name: "Igor Komponentowski",
    level: "mid",
    skin: "#e0ac85",
    hair: "#6b3a1e",
    cut: "broda",
    glasses: false,
    bio: "Każdy przycisk zamienia w komponent, a każdy komponent — w bibliotekę. Ostatnio wydzielił do osobnej paczki słowo „Zapisz”.",
  },
  {
    id: 7,
    role: "fe",
    name: "Halina Stylowa",
    level: "senior",
    skin: "#a86b48",
    hair: "#1c1410",
    cut: "kucyk",
    glasses: false,
    bio: "Pamięta czasy, gdy stronę robiło się bez tysiąca paczek. Na pytanie „czy da się szybciej?” odpowiada bardzo wolnym spojrzeniem.",
  },
  {
    id: 8,
    role: "fe",
    name: "Marek Średnik",
    level: "senior",
    skin: "#f5d3b8",
    hair: "#2a1d14",
    cut: "zaczes",
    glasses: false,
    bio: "Przeżył trzy wojny o średniki i żadnej nie przegrał. Code review zaczyna od westchnienia, a kończy na „ogólnie spoko”.",
  },
  {
    id: 9,
    role: "fe",
    name: "Weronika Renderska",
    level: "senior",
    skin: "#a86b48",
    hair: "#1c1410",
    cut: "długie",
    glasses: false,
    bio: "Słyszy zbędny re-render z drugiego końca biura. W wolnym czasie optymalizuje przepisy kulinarne pod kątem liczby kroków.",
  },
  {
    id: 10,
    role: "be",
    name: "Kacper Endpointowski",
    level: "junior",
    skin: "#c68863",
    hair: "#d9b56a",
    cut: "krótkie",
    glasses: false,
    bio: "Pierwszy endpoint napisał do sprawdzania, czy kawa jest gotowa. Drugi — do sprawdzania, czy działa pierwszy.",
  },
  {
    id: 11,
    role: "be",
    name: "Maja Selectowska",
    level: "junior",
    skin: "#8d5a3b",
    hair: "#2a1d14",
    cut: "bob",
    glasses: true,
    bio: "Uważa, że SELECT * to nie problem, tylko styl życia. Logi czyta jak horoskop: szuka w nich czegoś o sobie.",
  },
  {
    id: 12,
    role: "be",
    name: "Oskar Nullowy",
    level: "junior",
    skin: "#f1c7a5",
    hair: "#6b3a1e",
    cut: "bez włosów",
    glasses: false,
    bio: "Wierzy, że null to stan umysłu. Na pytanie o obsługę błędów odpowiada, że błędów jeszcze nie było.",
  },
  {
    id: 13,
    role: "be",
    name: "Kinga Kolejkowska",
    level: "mid",
    skin: "#c68863",
    hair: "#2a1d14",
    cut: "kok",
    glasses: false,
    bio: "Lubi czystą architekturę i brudne kubki. Bałagan na biurku nazywa systemem rozproszonym.",
  },
  {
    id: 14,
    role: "be",
    name: "Paweł Schematowski",
    level: "mid",
    skin: "#8d5a3b",
    hair: "#2a1d14",
    cut: "broda",
    glasses: false,
    bio: "Nazywa zmienne tak dokładnie, że dokumentacja czuje się zbędna. Na każde pytanie odpowiada „to zależy” — i rysuje diagram.",
  },
  {
    id: 15,
    role: "be",
    name: "Dominika Keszowska",
    level: "mid",
    skin: "#f5d3b8",
    hair: "#d9b56a",
    cut: "kucyk",
    glasses: true,
    bio: "Wszystko, co się da, trzyma w cache’u — łącznie z urazą do ostatniego piątkowego wdrożenia.",
  },
  {
    id: 16,
    role: "be",
    name: "Bogdan Indeksowski",
    level: "senior",
    skin: "#f1c7a5",
    hair: "#1c1410",
    cut: "zaczes",
    glasses: false,
    bio: "Słyszy wolne zapytania przez ścianę. Po jego ostatniej optymalizacji bazy klient pytał, gdzie się podziała połowa danych.",
  },
  {
    id: 17,
    role: "be",
    name: "Grażyna Transakcyjna",
    level: "senior",
    skin: "#f1c7a5",
    hair: "#9a9a9a",
    cut: "długie",
    glasses: false,
    bio: "Nosi w głowie mapę wszystkich mikroserwisów i nikomu jej nie pokazuje — dla dobra psychicznego zespołu.",
  },
  {
    id: 18,
    role: "be",
    name: "Leszek Monolitowski",
    level: "senior",
    skin: "#8d5a3b",
    hair: "#b0782e",
    cut: "krótkie",
    glasses: true,
    bio: "Widział, jak mikroserwisy wchodziły w modę, i spokojnie czeka, aż z niej wyjdą. Jego monolit jest starszy niż niejeden junior.",
  },
  {
    id: 19,
    role: "mobile",
    name: "Wiktoria Emulatorska",
    level: "junior",
    skin: "#c68863",
    hair: "#6b3a1e",
    cut: "bob",
    glasses: false,
    bio: "Testuje aplikację na telefonie z pękniętym ekranem, bo „to prawdziwe warunki użytkownika”. Emulatorów ma więcej niż wolnych gniazdek.",
  },
  {
    id: 20,
    role: "mobile",
    name: "Szymon Apkowski",
    level: "junior",
    skin: "#c68863",
    hair: "#b0782e",
    cut: "bez włosów",
    glasses: false,
    bio: "Wierzy, że recenzja w sklepie z aplikacjami potrwa jeden dzień. Zespół nie ma serca wyprowadzić go z błędu.",
  },
  {
    id: 21,
    role: "mobile",
    name: "Amelia Swajpowska",
    level: "junior",
    skin: "#8d5a3b",
    hair: "#6b3a1e",
    cut: "kok",
    glasses: false,
    bio: "Każdy ekran chce obsługiwać gestem. Na spotkaniach przesuwa palcem po stole, kiedy chce zmienić temat.",
  },
  {
    id: 22,
    role: "mobile",
    name: "Tomek Powiadomieński",
    level: "mid",
    skin: "#8d5a3b",
    hair: "#1c1410",
    cut: "broda",
    glasses: false,
    bio: "Zna trzy sposoby na obejście ograniczeń systemu. Czwarty to wpis w release notes, że to zamierzone zachowanie.",
  },
  {
    id: 23,
    role: "mobile",
    name: "Iga Androidowska",
    level: "mid",
    skin: "#a86b48",
    hair: "#a33a2a",
    cut: "kucyk",
    glasses: false,
    bio: "Każdą rozmowę zaczyna od „a na Androidzie…”. Ładowarki nosi przy sobie tak, jak inni chusteczki.",
  },
  {
    id: 24,
    role: "mobile",
    name: "Michał Buildowski",
    level: "mid",
    skin: "#f1c7a5",
    hair: "#a33a2a",
    cut: "zaczes",
    glasses: false,
    bio: "Zna na pamięć czas kompilacji każdego projektu i planuje wokół niego przerwy na kawę. Rekord: trzy kawy na jeden build.",
  },
  {
    id: 25,
    role: "mobile",
    name: "Ewa Natywna",
    level: "senior",
    skin: "#c68863",
    hair: "#9a9a9a",
    cut: "długie",
    glasses: false,
    bio: "Jej aplikacje działają nawet na telefonach z szuflady z kablami. Słowo „responsywny” stosuje też wobec ekspresu.",
  },
  {
    id: 26,
    role: "mobile",
    name: "Robert Synchroniczny",
    level: "senior",
    skin: "#f5d3b8",
    hair: "#6b3a1e",
    cut: "krótkie",
    glasses: true,
    bio: "Pamięta każdą odrzuconą aktualizację i powód odrzucenia — z datą. Tryb ciemny włącza wszędzie, nawet w kalendarzu urlopów.",
  },
  {
    id: 27,
    role: "mobile",
    name: "Lena Tabletowska",
    level: "senior",
    skin: "#c68863",
    hair: "#9a9a9a",
    cut: "bob",
    glasses: false,
    bio: "Testuje na czternastu urządzeniach jednocześnie i wszystkie trzyma w rękach. Nikt nie wie jak.",
  },
  {
    id: 28,
    role: "ops",
    name: "Filip Yamlowski",
    level: "junior",
    skin: "#e0ac85",
    hair: "#a33a2a",
    cut: "bez włosów",
    glasses: false,
    bio: "Dostęp do produkcji ma od wczoraj, pokorę od dzisiaj rana. Wcięcia w YAML-u mierzy linijką.",
  },
  {
    id: 29,
    role: "ops",
    name: "Hania Restartowska",
    level: "junior",
    skin: "#e0ac85",
    hair: "#2a1d14",
    cut: "kok",
    glasses: true,
    bio: "Na każdy problem ma jedno rozwiązanie: wyłączyć i włączyć. Działa częściej, niż seniorzy chcieliby przyznać.",
  },
  {
    id: 30,
    role: "ops",
    name: "Adrian Pipelinowski",
    level: "junior",
    skin: "#e0ac85",
    hair: "#d9b56a",
    cut: "broda",
    glasses: false,
    bio: "Pierwszy pipeline zbudował w weekend, drugi naprawiał przez cały tydzień. Twierdzi, że taki był plan.",
  },
  {
    id: 31,
    role: "ops",
    name: "Agata Skryptowska",
    level: "mid",
    skin: "#f1c7a5",
    hair: "#b0782e",
    cut: "kucyk",
    glasses: false,
    bio: "Automatyzuje wszystko, co musi zrobić drugi raz. Przy trzecim razie automatyzuje tłumaczenie, dlaczego automatyzacja nie zadziałała.",
  },
  {
    id: 32,
    role: "ops",
    name: "Krzysztof Kontenerski",
    level: "mid",
    skin: "#f1c7a5",
    hair: "#a33a2a",
    cut: "zaczes",
    glasses: false,
    bio: "Ma plan awaryjny do planu awaryjnego. Za najstabilniejsze środowisko uważa kanapę po pracy.",
  },
  {
    id: 33,
    role: "ops",
    name: "Paulina Klastrowa",
    level: "mid",
    skin: "#8d5a3b",
    hair: "#4a2c1a",
    cut: "długie",
    glasses: false,
    bio: "Wszystko pakuje w kontenery — łącznie z drugim śniadaniem. Twierdzi, że teraz smakuje tak samo w każdej lodówce.",
  },
  {
    id: 34,
    role: "ops",
    name: "Zbigniew Dyżurny",
    level: "senior",
    skin: "#f1c7a5",
    hair: "#d9b56a",
    cut: "krótkie",
    glasses: false,
    bio: "Nie wierzy w pecha, wierzy w brak monitoringu. W piątki po piętnastej nie wyłącza serwerów, tylko możliwość negocjacji.",
  },
  {
    id: 35,
    role: "ops",
    name: "Renata Monitorska",
    level: "senior",
    skin: "#f5d3b8",
    hair: "#b0782e",
    cut: "bob",
    glasses: false,
    bio: "Uptime liczy z dokładnością do sekundy, urlop — z dokładnością do incydentu. Do telefonu dyżurnego mówi po imieniu.",
  },
  {
    id: 36,
    role: "ops",
    name: "Janusz Backupowski",
    level: "senior",
    skin: "#f5d3b8",
    hair: "#1c1410",
    cut: "bez włosów",
    glasses: false,
    bio: "Hasło „admin123” wyczuwa z odległości trzech serwerowni. Kopię zapasową ma nawet z kopii zapasowej.",
  },
  {
    id: 37,
    role: "qa",
    name: "Julia Klikalska",
    level: "junior",
    skin: "#e0ac85",
    hair: "#4a2c1a",
    cut: "kok",
    glasses: true,
    bio: "Kliknie tam, gdzie nikt rozsądny nie kliknąłby nawet przypadkiem. Nazywa to empatią wobec użytkownika.",
  },
  {
    id: 38,
    role: "qa",
    name: "Mateusz Zgłoszeniowski",
    level: "junior",
    skin: "#f5d3b8",
    hair: "#2a1d14",
    cut: "broda",
    glasses: true,
    bio: "Zgłasza błędy z taką radością, że developerzy podejrzewają premię od sztuki. Premii nie ma — jest pasja.",
  },
  {
    id: 39,
    role: "qa",
    name: "Nina Brzegowa",
    level: "junior",
    skin: "#c68863",
    hair: "#a33a2a",
    cut: "kucyk",
    glasses: true,
    bio: "Do każdego formularza wpisuje emoji, minus zero i swoje imię wspak. Formularze rzadko to przeżywają.",
  },
  {
    id: 40,
    role: "qa",
    name: "Wojtek Regresyjny",
    level: "mid",
    skin: "#f5d3b8",
    hair: "#b0782e",
    cut: "zaczes",
    glasses: false,
    bio: "Potrafi zepsuć kalkulator, wpisując do niego imię kota. Gdy mówi „mam tylko jedną uwagę”, developerzy zapisują wszystkie pliki.",
  },
  {
    id: 41,
    role: "qa",
    name: "Ania Krokowska",
    level: "mid",
    skin: "#e0ac85",
    hair: "#6b3a1e",
    cut: "długie",
    glasses: false,
    bio: "Nigdy nie mówi „a nie mówiłam” — po prostu wkleja numer zgłoszenia sprzed miesiąca. Jej ulubiony happy path prowadzi prosto do błędu krytycznego.",
  },
  {
    id: 42,
    role: "qa",
    name: "Daniel Przypadkowski",
    level: "mid",
    skin: "#a86b48",
    hair: "#1c1410",
    cut: "krótkie",
    glasses: false,
    bio: "Każde zgłoszenie opisuje w dwunastu krokach, z nagraniem i hipotezą. Developerzy boją się czytać do końca, bo zwykle ma rację.",
  },
  {
    id: 43,
    role: "qa",
    name: "Beata Testowa",
    level: "senior",
    skin: "#a86b48",
    hair: "#2a1d14",
    cut: "bob",
    glasses: false,
    bio: "Wie, gdzie siedzi błąd, zanim powstanie kod. Testy regresji odpala z takim spokojem, jakby to była medytacja.",
  },
  {
    id: 44,
    role: "qa",
    name: "Ryszard Bugajski",
    level: "senior",
    skin: "#e0ac85",
    hair: "#4a2c1a",
    cut: "bez włosów",
    glasses: true,
    bio: "Pamięta każdy błąd, który „już nigdy nie wróci”. Prowadzi ich listę. Lista jest długa.",
  },
  {
    id: 45,
    role: "qa",
    name: "Elżbieta Akceptacyjna",
    level: "senior",
    skin: "#f5d3b8",
    hair: "#9a9a9a",
    cut: "kok",
    glasses: false,
    bio: "Kryteria akceptacji czyta jak umowę z diabłem — z lupą i drobnym drukiem. Nic jeszcze nie przeszło jej testów za pierwszym razem.",
  },
  {
    id: 46,
    role: "design",
    name: "Antek Fontowski",
    level: "junior",
    skin: "#8d5a3b",
    hair: "#a33a2a",
    cut: "broda",
    glasses: false,
    bio: "Rozpoznaje font po literze „a”. Na spotkaniach zwraca uwagę głównie na odstępy między wypowiedziami.",
  },
  {
    id: 47,
    role: "design",
    name: "Zosia Inspiracka",
    level: "junior",
    skin: "#c68863",
    hair: "#6b3a1e",
    cut: "kucyk",
    glasses: false,
    bio: "Ma moodboard na każdą okazję, w tym na moodboardy. Słowo „minimalizm” wypowiada z trzema wykrzyknikami.",
  },
  {
    id: 48,
    role: "design",
    name: "Kamila Gradientowa",
    level: "junior",
    skin: "#f1c7a5",
    hair: "#a33a2a",
    cut: "długie",
    glasses: false,
    bio: "Do każdego projektu dodaje gradient, „żeby było nowocześnie”. Na urodziny dostała tort w kolorach od #ff7a59 do #ffd36e.",
  },
  {
    id: 49,
    role: "design",
    name: "Marta Odcieniowa",
    level: "mid",
    skin: "#f1c7a5",
    hair: "#2a1d14",
    cut: "bob",
    glasses: false,
    bio: "Ma siedem odcieni bieli i konkretne zdanie o każdym. Słowo „ładniej” traktuje jak zgłoszenie bez kryteriów akceptacji.",
  },
  {
    id: 50,
    role: "design",
    name: "Sebastian Warstwowy",
    level: "mid",
    skin: "#f5d3b8",
    hair: "#a33a2a",
    cut: "zaczes",
    glasses: false,
    bio: "Warstwy w Figmie nazywa staranniej niż developerzy zmienne. Uwagi do makiet zostawia w kolorze pasującym do tła.",
  },
  {
    id: 51,
    role: "design",
    name: "Patrycja Siatkowska",
    level: "mid",
    skin: "#f5d3b8",
    hair: "#b0782e",
    cut: "kok",
    glasses: false,
    bio: "Wszystko układa na siatce ośmiu pikseli, łącznie z kubkami na biurku. Siedem pikseli uważa za osobisty afront.",
  },
  {
    id: 52,
    role: "design",
    name: "Jerzy Makietowski",
    level: "senior",
    skin: "#c68863",
    hair: "#6b3a1e",
    cut: "krótkie",
    glasses: false,
    bio: "Potrafi usunąć połowę przycisków i przekonać klienta, że dostał więcej. Na „zróbmy logo większe” ma gotową prezentację.",
  },
  {
    id: 53,
    role: "design",
    name: "Izabela Kontrastowa",
    level: "senior",
    skin: "#f1c7a5",
    hair: "#2a1d14",
    cut: "kucyk",
    glasses: true,
    bio: "Jednym spojrzeniem rozpoznaje, który przycisk dodał klient. Zwykle ten najbardziej czerwony.",
  },
  {
    id: 54,
    role: "design",
    name: "Wiesław Kerningowski",
    level: "senior",
    skin: "#f1c7a5",
    hair: "#4a2c1a",
    cut: "bez włosów",
    glasses: false,
    bio: "Poprawia kerning na szyldach sklepów, obok których przechodzi. Ma zdanie o każdym logo w okolicy i chętnie się nim dzieli.",
  },
  {
    id: 55,
    role: "pm",
    name: "Karolina Arkuszowa",
    level: "junior",
    skin: "#f5d3b8",
    hair: "#4a2c1a",
    cut: "długie",
    glasses: false,
    bio: "Ma arkusz do śledzenia arkuszy, ale nie przyznaje się do tego na retrospektywie. Każde spotkanie kończy pytaniem o kolejne.",
  },
  {
    id: 56,
    role: "pm",
    name: "Piotr Szacunkowy",
    level: "junior",
    skin: "#a86b48",
    hair: "#6b3a1e",
    cut: "broda",
    glasses: false,
    bio: "Wciąż wierzy w estymaty. Zespół trzyma kciuki i nie pokazuje mu historii zadań.",
  },
  {
    id: 57,
    role: "pm",
    name: "Alicja Tablicowa",
    level: "junior",
    skin: "#8d5a3b",
    hair: "#a33a2a",
    cut: "bob",
    glasses: false,
    bio: "Karteczki samoprzylepne kupuje hurtowo, w dwunastu kolorach. Na tablicy ma już kolumnę „Do przemyślenia kiedyś”.",
  },
  {
    id: 58,
    role: "pm",
    name: "Łukasz Zakresowy",
    level: "mid",
    skin: "#e0ac85",
    hair: "#1c1410",
    cut: "zaczes",
    glasses: false,
    bio: "Tłumaczy „to niemożliwe” na „wymaga zmiany zakresu”. Kalendarz koloruje tak starannie, że spotkania wyglądają na przyjemne.",
  },
  {
    id: 59,
    role: "pm",
    name: "Magda Syncowska",
    level: "mid",
    skin: "#e0ac85",
    hair: "#1c1410",
    cut: "kok",
    glasses: false,
    bio: "„Szybki sync” w jej wykonaniu naprawdę bywa szybki — zespół wciąż to bada. Przy mailach od klienta ćwiczy oddychanie przeponą.",
  },
  {
    id: 60,
    role: "pm",
    name: "Rafał Kamieniowski",
    level: "mid",
    skin: "#f1c7a5",
    hair: "#1c1410",
    cut: "krótkie",
    glasses: false,
    bio: "Kamienie milowe rozstawia tak gęsto, że wyglądają jak żwir. Każdy z nich świętuje pączkiem.",
  },
  {
    id: 61,
    role: "pm",
    name: "Dorota Terminowa",
    level: "senior",
    skin: "#a86b48",
    hair: "#9a9a9a",
    cut: "kucyk",
    glasses: false,
    bio: "Potrafi zamknąć spotkanie, zanim ktoś zaproponuje kolejne. Terminy zapisuje ołówkiem, ustalenia z klientem — w trzech kopiach.",
  },
  {
    id: 62,
    role: "pm",
    name: "Andrzej Priorytetowy",
    level: "senior",
    skin: "#c68863",
    hair: "#9a9a9a",
    cut: "bez włosów",
    glasses: true,
    bio: "Na „to mała zmiana” reaguje tylko uniesieniem brwi. Klienci po tym sami zmniejszają zakres.",
  },
  {
    id: 63,
    role: "pm",
    name: "Teresa Retrospektywna",
    level: "senior",
    skin: "#f1c7a5",
    hair: "#1c1410",
    cut: "długie",
    glasses: false,
    bio: "Prowadziła już tyle retrospektyw, że zna wnioski przed spotkaniem. Zapisuje je w kopercie i otwiera na końcu.",
  },
  {
    id: 64,
    role: "sm",
    name: "Kasia Retrospektywa",
    level: "junior",
    skin: "#f1c9a5",
    hair: "#b5532a",
    cut: "kucyk",
    glasses: false,
    bio: "Świeżo po dwudniowym certyfikacie. Ma karteczki w pięciu kolorach i plan, żeby daily trwało tyle, ile trzeba. Na razie trzeba długo.",
  },
  {
    id: 65,
    role: "sm",
    name: "Tomek Velocity",
    level: "mid",
    skin: "#d9a07a",
    hair: "#3b2a1e",
    cut: "krótkie",
    glasses: true,
    bio: "Przeprowadził trzy transformacje agile. Dwie firmy nadal istnieją. Pyta „co cię blokuje?” tak, że nikt nie ma odwagi powiedzieć, że on.",
  },
  {
    id: 66,
    role: "sm",
    name: "Grażyna Timebox",
    level: "senior",
    skin: "#f5d3b8",
    hair: "#9a9a9a",
    cut: "kok",
    glasses: true,
    bio: "Daily w piętnaście minut, retro bez łez, planowanie bez obietnic bez pokrycia. Klepsydrę nosi w torebce i nie zawaha się jej użyć.",
  },
] as const

export const people = profiles.map((p) => ({ ...p, smokes: smokeCounts[p.name] ?? 0 }))
export const prologueBio =
  "Nazywa zmienne tak dokładnie, że dokumentacja czuje się zbędna. Na każde pytanie odpowiada „to zależy” i rysuje diagram. Lubi backend, bo użytkownik nie może poprosić, żeby baza danych była bardziej beżowa. Jeszcze nie poznał Mirka."

export const contracts = [
  {
    name: "Tylko mała stronka",
    description:
      "Pięć zakładek, formularz i galeria. Do tego sklep, system rezerwacji i panel dla franczyzobiorców. Klient nadal mówi o tym „wizytówka”.",
  },
  {
    name: "Piksel w lewo",
    description:
      "Odświeżenie strony dla klienta z wyczuciem estetyki. Wie dokładnie, czego chce, ale potrafi to opisać dopiero po zobaczeniu czegoś innego. Obecnie poszukuje koloru „bardziej wow, tylko spokojniejszego”.",
  },
  {
    name: "Kliknij, żeby pracować",
    description:
      "System do mierzenia produktywności pracowników. Co piętnaście minut trzeba w nim zaznaczyć, czym się człowiek zajmował. Najczęściej wybieraną odpowiedzią w prototypie jest „uzupełnianie systemu”.",
  },
  {
    name: "Zgodnie z załącznikiem",
    description:
      "Projekt opisano szczegółowo w załączniku do wiadomości. Załącznika nie ma. Klient pyta, czy możemy już podać termin realizacji.",
  },
  {
    name: "R.I.P. — Rezerwacje Internetowe Pogrzebów",
    description:
      "Strona dla zakładu pogrzebowego. Przycisk „Zapisz się na zawsze” trzeba zmienić na coś mniej dosłownego, a z koszyka usunąć „Wróć”. Klient zapewnia, że reklamacji jeszcze nie było.",
  },
  {
    name: "BożenaDB",
    description:
      "Od osiemnastu lat cała firma działa na jednym Excelu. Nikt nie wie, co robi kolumna AF, ale po jej usunięciu magazyn przestaje wydawać towar. Pani Bożena zgodziła się na cyfryzację pod warunkiem, że wszystko zostanie w Excelu.",
  },
  {
    name: "U mnie działa",
    description:
      "Aplikacja działa wyłącznie na laptopie poprzedniego programisty. Laptop leży w sali konferencyjnej i nie wolno go zamykać. Celem projektu jest umożliwienie firmie ponownego korzystania z sali konferencyjnej.",
  },
  {
    name: "Legacy of the Ancients",
    description:
      "System napisał człowiek, którego nazwisko wymawia się w firmie szeptem. Dokumentacja odsyła do forum, które już nie istnieje. W kodzie znaleziono komentarz „tymczasowo”, datowany na 2006 rok.",
  },
  {
    name: "AI, czyli Andrzej Inaczej",
    description:
      "Firma chce zastąpić obsługę klienta sztuczną inteligencją. Na razie na pytania odpowiada Andrzej, podpisując się „Asystent AI”. Projekt ma zautomatyzować Andrzeja, zanim pójdzie na urlop.",
  },
  {
    name: "Deploy przed grillem",
    description:
      "Niewielka aktualizacja, którą trzeba wdrożyć w piątek po południu. Klient zapewnia, że w weekend nikt nie korzysta z systemu. System obsługuje rezerwacje domków letniskowych.",
  },
  {
    name: "Chmura nad firmą",
    description:
      "Zarząd zdecydował, że wszystko ma być w chmurze. Jakiej — jeszcze nie ustalono, ale prezentacja zawierała bardzo przekonujące zdjęcie nieba. Lokalny serwer już wystawiono na sprzedaż.",
  },
  {
    name: "Tinder dla gołębi",
    description:
      "Aplikacja dla hodowców poszukujących idealnej pary dla swoich podopiecznych. Przesunięcie w prawo oznacza zainteresowanie, w lewo — rosół. Klient podkreśla, że ten drugi komunikat jest jeszcze do konsultacji.",
  },
  {
    name: "Final_final_OSTATECZNY",
    description:
      "Agencja potrzebuje systemu do zarządzania wersjami plików. Aktualnie obowiązująca wersja projektu nazywa się „nowy_final2_poprawiony_TO_TEN”. Nikt jej nie używa, bo na pulpicie jest nowsza.",
  },
  {
    name: "Zmień tylko logo",
    description:
      "Klient kupił konkurencyjną firmę i chce podmienić jej logo w aplikacji. Przy okazji trzeba połączyć bazy danych, płatności i konta użytkowników z siedmiu krajów. Budżet zatwierdzono na podmianę logo.",
  },
  {
    name: "Spotkanie mogło być aplikacją",
    description:
      "Platforma do organizacji spotkań, na których ustala się terminy kolejnych spotkań. Klient chce skrócić ten proces do trzech spotkań. Warsztat ustalający zakres potrwa dwa dni.",
  },
  {
    name: "Uber dla koparek",
    description:
      "Rewolucyjna aplikacja łącząca ludzi, którzy mają koparkę, z ludźmi, którzy właśnie potrzebują dziury. Założyciel ma już logo i bluzę z logo. Szuka kogoś, kto zrobi resztę.",
  },
  {
    name: "MVP: Minimum Viable Pałac",
    description:
      "Klient chce najprostszą możliwą wersję produktu. Przesłał listę 146 niezbędnych funkcji, w tym program lojalnościowy, rozpoznawanie twarzy i obsługę lodówek. Wszystkie oznaczył jako „na start”.",
  },
  {
    name: "Synergia360",
    description:
      "Platforma do usprawniania komunikacji między działami. Każdy dział podał inne wymagania i poprosił, żeby nie konsultować ich z pozostałymi. Spotkanie otwierające odbędzie się osobno dla każdej ze stron.",
  },
  {
    name: "Portal bez barier*",
    description:
      "Nowoczesny portal, dostępny dla każdego obywatela. Wymaga konkretnej wersji przeglądarki, wtyczki sprzed dekady i certyfikatu wydawanego w pokoju 214. Pokój 214 jest czynny we wtorki.",
  },
  {
    name: "Mirek w internecie",
    description:
      "Mirek potrzebuje prostej strony: lista usług, godziny pracy i numer telefonu. Numer musi być szczególnie widoczny, bo Mirek uważa, że klienci nie dzwonią dlatego, że nie mogą go znaleźć. Żona ma inną teorię, ale nie została uwzględniona w briefie. Klient trafił do ciebie z polecenia wujka Zbyszka, który obiecał rabat rodzinny. Nie ustalono jeszcze, do której rodziny należy Mirek.",
  },
  {
    name: "Mirek przyjmuje zapisy",
    description:
      "Po uruchomieniu strony klienci zaczęli dzwonić. Mirek uznał to za poważny problem organizacyjny. Chce formularza, w którym będzie można opisać remont, oraz panelu, w którym zobaczy zgłoszenia i zdecyduje, komu powiedzieć „najwcześniej w listopadzie”. Formularz ma działać sam. Panel też. Idealnie byłoby, gdyby sam działał również remont, ale to zostawiamy na kolejną wersję.",
  },
]

export const events = [
  {
    name: "Mała zmiana",
    body: "Klient prosi o „jeden przycisk”. Przycisk ma otwierać panel, który ma trzy zakładki.",
    condition: "aktywny projekt z zakresem Frontend",
    options: [
      {
        name: "Zrobimy w ramach umowy",
        effect: "zakres Frontend +25%, reputacja +3",
      },
      {
        name: "Wycenimy jako zmianę",
        effect: "zakres Frontend +25%, wynagrodzenie +20%, termin +1 dzień",
      },
      {
        name: "To nie jest mała zmiana",
        effect: "reputacja −2",
      },
    ],
  },
  {
    name: "A może jednak mobile?",
    body: "Klient był na konferencji. Teraz chce też aplikację. „Przecież to ten sam kod, nie?”",
    condition: "aktywny projekt bez zakresu Mobile",
    options: [
      {
        name: "Bierzemy",
        effect: "nowy zakres Mobile 80 pp, wynagrodzenie +30%, termin +2 dni",
      },
      {
        name: "Może w drugim etapie",
        effect: "bez skutków",
      },
    ],
  },
  {
    name: "Ekspres strajkuje",
    body: "Ekspres miga trzema diodami. Instrukcja jest po włosku. Zespół patrzy na Ciebie.",
    condition: "sprawny ekspres w biurze",
    options: [
      {
        name: "Wezwij serwis",
        effect: "saldo −400 zł",
      },
      {
        name: "„Damy radę bez kawy”",
        effect: "ekspres niedostępny do końca dnia",
      },
    ],
  },
  {
    name: "Konferencja o frameworku sprzed tygodnia",
    body: "Framework ma już dwie wersje główne i jeden fork. Bilety w promocji early bird.",
    condition: "saldo co najmniej 3 000 zł",
    options: [
      {
        name: "Wyślij zespół",
        effect: "saldo −1 500 zł, reputacja +3",
      },
      {
        name: "Obejrzymy nagrania",
        effect: "bez skutków",
      },
    ],
  },
  {
    name: "Klient płaci po terminie płatności",
    body: "Faktura „utknęła w obiegu”. Obieg składa się z jednej osoby na urlopie.",
    condition: "projekt oddany dziś lub wczoraj",
    options: [
      {
        name: "Uprzejme przypomnienie",
        effect: "bez skutków",
      },
      {
        name: "Windykacja",
        effect: "saldo +500 zł, reputacja −2",
      },
    ],
  },
  {
    name: "Audyt bezpieczeństwa",
    body: "Klient zamówił audyt. Audytor pyta, czemu hasło do bazy to „admin1”.",
    condition: "aktywny projekt z zakresem Backend (co najmniej 100 pp)",
    options: [
      {
        name: "Przejdźmy audyt",
        effect: "wykrycie do 2 ukrytych błędów Backend",
      },
      {
        name: "„U nas działa”",
        effect: "bez skutków",
      },
    ],
  },
  {
    name: "Dzień otwarty dla kandydatów",
    body: "HR proponuje dzień otwarty. Budżet: pizza i naklejki z logo.",
    condition: "saldo co najmniej 0 zł",
    options: [
      {
        name: "Organizujemy",
        effect: "saldo −800 zł, reputacja +2",
      },
      {
        name: "Nie tym razem",
        effect: "bez skutków",
      },
    ],
  },
  {
    name: "Daily, które mogło być mailem",
    body: "Ktoś zaprosił wszystkich na „szybkie 15 minut”. Agenda: „ustalimy na miejscu”.",
    condition: "co najmniej 3 pracowników",
    options: [
      {
        name: "Idziemy",
        effect: "nikt nie pracuje przez 30 s",
      },
      {
        name: "Odwołaj",
        effect: "zadowolenie wszystkich −5",
      },
    ],
  },
  {
    name: "Daily na 45 minut",
    body: "Ktoś zauważył, że „szanujemy komunikację”. Daily właśnie wchodzi w drugą rundę.",
    condition: "co najmniej 3 pracowników",
    options: [
      {
        name: "Niech się wygadają",
        effect: "nikt nie pracuje przez 56 s, zadowolenie wszystkich +2",
      },
      {
        name: "Daily na stojąco i do rzeczy",
        effect: "zadowolenie wszystkich −2",
      },
    ],
  },
  {
    name: "Termin już sprzedany",
    body: "Zespół estymuje zadania. Klient ma termin w umowie od tygodnia.",
    condition: "aktywny projekt z zakresem Backend",
    options: [
      {
        name: "Nadgonimy",
        effect: "zadowolenie wszystkich −4",
      },
      {
        name: "Prosimy o przesunięcie",
        effect: "termin +2 dni, reputacja −2",
      },
    ],
  },
  {
    name: "Story pointy jako KPI",
    body: "Chcesz wprowadzić ranking pracowników według punktów. „Przecież to obiektywne”.",
    condition: "co najmniej 3 pracowników",
    options: [
      {
        name: "Ranking na tablicy",
        effect: "zadowolenie wszystkich −5, saldo +1 000 zł",
      },
      {
        name: "Punkty zostają zespołowi",
        effect: "zadowolenie wszystkich +2",
      },
    ],
  },
  {
    name: "Piłkarzyki obok backendu",
    body: "Konsultant poleca piłkarzyki na integrację. Wolne miejsce jest tylko obok backendu.",
    condition: "saldo co najmniej 800 zł",
    options: [
      {
        name: "Stawiamy",
        effect: "saldo −800 zł, zadowolenie wszystkich +4",
      },
      {
        name: "Nie tym razem",
        effect: "zadowolenie wszystkich −2",
      },
    ],
  },
  {
    name: "Płaska struktura",
    body: "W ogłoszeniu obiecujesz płaską strukturę i autonomię. W praktyce każdą decyzję zatwierdzasz osobiście.",
    condition: "co najmniej 3 pracowników",
    options: [
      {
        name: "Zatwierdzam osobiście",
        effect: "zadowolenie wszystkich −3",
      },
      {
        name: "Niech zespół decyduje",
        effect: "zadowolenie wszystkich +3, reputacja −1",
      },
    ],
  },
  {
    name: "Nowy framework",
    body: "Wyszedł nowy framework. Frontend chce przepisać działającą aplikację „póki jest czas”.",
    condition: "aktywny projekt z zakresem Frontend (co najmniej 30 pp)",
    options: [
      {
        name: "Przepisujemy",
        effect: "zakres Frontend +30%, zadowolenie wszystkich +3",
      },
      {
        name: "Działa, nie ruszamy",
        effect: "zadowolenie wszystkich −2",
      },
    ],
  },
  {
    name: "Raport z każdej ceremonii",
    body: "Konsultant przekonał klienta, że każda ceremonia potrzebuje raportu. Z wykresem.",
    condition: "saldo co najmniej 0 zł",
    options: [
      {
        name: "Piszemy raporty",
        effect: "saldo +1 500 zł, zadowolenie wszystkich −3",
      },
      {
        name: "Wystarczy demo",
        effect: "reputacja −1",
      },
    ],
  },
  {
    name: "Jelitówka w pracy",
    body: "Na czacie padło pytanie, kto jeszcze jadł sałatkę ze stołówki. Wszyscy. Do końca dnia cały zespół będzie częściej chodzić do toalety. Pod drzwiami może się ustawić kolejka.",
    condition: "co najmniej dwie osoby w biurze z łazienką",
    options: [
      {
        name: "Zamów zapas miękkiego papieru",
        effect: "saldo −300 zł, zadowolenie wszystkich +3",
      },
      {
        name: "Dzielimy ostatnią rolkę",
        effect: "zadowolenie wszystkich −2",
      },
    ],
  },
]

export const cards = [
  {
    name: "Definition of Done",
    tradeoff: "Mniej błędów / Praca trochę wolniej",
    effect: "ryzyko błędu −30%, praca −10%",
    body: "„Zrobione” znaczy teraz zrobione. Nikt nie wie, kto to wymyślił, ale wszyscy się boją.",
  },
  {
    name: "Środy bez spotkań",
    tradeoff: "Wolniejsze zmęczenie / Dłuższe ceremonie",
    effect: "zużycie energii −10%, długość ceremonii +20%",
    body: "Jeden dzień w tygodniu bez kalendarza. Pozostałe dni nadrabiają z nawiązką.",
  },
  {
    name: "Pair programming",
    tradeoff: "Dużo mniej błędów / Praca wolniej",
    effect: "ryzyko błędu −50%, praca −20%",
    body: "Dwie osoby, jedna klawiatura, zero prywatności. Błędy nie mają gdzie się schować.",
  },
  {
    name: "Piłkarzyki w open space",
    tradeoff: "Zadowolenie rośnie / Praca odrobinę wolniej",
    effect: "zadowolenie +2 dziennie, praca −5%",
    body: "Integracja przez rywalizację. Stół stoi obok osób, które potrzebują skupienia.",
  },
  {
    name: "Testy automatyczne",
    tradeoff: "Szybsze testy / Praca odrobinę wolniej",
    effect: "testy +25%, praca −5%",
    body: "Pipeline świeci na zielono. Na czerwono świeci tylko w piątki o 16:55.",
  },
  {
    name: "Timeboxing",
    tradeoff: "Krótsze ceremonie / Zadowolenie spada",
    effect: "długość ceremonii −30%, zadowolenie −1 dziennie",
    body: "Każde spotkanie ma klepsydrę. Niektóre także osobę, która ją pilnuje z zapałem.",
  },
  {
    name: "Story pointy na tablicy",
    tradeoff: "Praca szybciej / Zadowolenie spada",
    effect: "praca +10%, zadowolenie −1 dziennie",
    body: "Velocity rośnie. Nikt nie wie, czy to praca, czy inflacja punktów.",
  },
  {
    name: "Code review we dwoje",
    tradeoff: "Mniej błędów / Praca wolniej",
    effect: "ryzyko błędu −25%, praca −10%",
    body: "Każdy merge zatwierdzają dwie osoby. Trzecia pyta, czemu tak długo.",
  },
  {
    name: "Asynchroniczne daily na Slacku",
    tradeoff: "Dużo krótsze ceremonie / Więcej błędów",
    effect: "długość ceremonii −50%, ryzyko błędu +10%",
    body: "Wszyscy piszą, nikt nie czyta.",
  },
  {
    name: "Kawa speciality",
    tradeoff: "Wolniejsze zmęczenie / Praca odrobinę wolniej",
    effect: "zużycie energii −15%, praca −5%",
    body: "Ekspres z młynkiem. Kolejka do niego to nowe spotkanie integracyjne.",
  },
  {
    name: "Hackathon w piątki",
    tradeoff: "Zadowolenie rośnie / Praca wolniej",
    effect: "zadowolenie +2 dziennie, praca −10%",
    body: "Raz w tygodniu robimy, co chcemy. Zwykle to samo, ale z naklejkami.",
  },
]

// Imiona graczy pozostają w mianowniku, również gdy nie da się przewidzieć ich odmiany.
const mirror =
  "Paweł dołączył do zespołu. Po raz pierwszy możesz powiedzieć „porozmawiam z programistą” bez podchodzenia do lustra."
export const stepsFor = ({ name, company, gender }: Identity) => [
  {
    title:
      gender === "female"
        ? "Prezeska, programistka i dział sprzedaży."
        : "Prezes, programista i dział sprzedaży.",
    body: [
      `Witaj w firmie ${company}. Zatrudniasz tylko siebie. Atmosfera jest rodzinna, struktura płaska, a wszystkie konflikty w zespole rozstrzygasz pod prysznicem.`,
      "Wujek Zbyszek polecił cię Mirkowi. Obiecał, że będzie szybko i tanio. Nie uznał za konieczne pytać cię o zdanie.",
    ],
    task: "Otwórz panel zleceń i przyjmij projekt „Mirek w internecie”.",
    action: "Zobacz zlecenie",
    life: [`Firma ${company} otwarta. Ekspres działa, stanowisko jest. Brakuje tylko klienta.`],
  },
  {
    title: "Dział sprzedaży skończył. Ty nie.",
    body: [
      `Zlecenie przyjęte. Teraz trzeba znaleźć kogoś, kto je wykona. Po krótkim przeglądzie zasobów ludzkich projekt dostaje ${name}.`,
      "Przydziel się do projektu. Zarząd przyjął wiadomość o konieczności pracy z umiarkowanym zrozumieniem.",
    ],
    task: "Przypisz się do projektu „Mirek w internecie”.",
    action: "Otwórz zespół",
    life: [
      "Pierwszy klient zdobyty. Wujek Zbyszek już wpisuje sobie „Head of Sales” do opisu na komunikatorze.",
    ],
  },
  {
    title: "Pierwszy projekt w produkcji.",
    body: [
      `${name} pracuje. To dobry moment, żeby poznać pauzę i tempo gry. Czas można przyspieszyć. Nabieranie doświadczenia życiowego przez klienta niestety nie.`,
    ],
    task: "Doprowadź do ukończenia i rozliczenia pierwszego projektu.",
    action: "Otwórz projekty",
    life: [
      `${name} prowadzi daily. Wszyscy obecni zgodnie twierdzą, że mają za dużo roboty.`,
      "Wymagania Mirka: ma być nowocześnie, ale żeby nic się nie zmieniło.",
      `Dział techniczny poprosił o więcej czasu. Zarząd odrzucił prośbę. ${name} ma do siebie pretensje.`,
    ],
  },
  {
    title: "Firma rośnie. Ręce nadal tylko dwie.",
    body: [
      "Pierwsze pieniądze zarobione. Możesz teraz zainwestować w rozwój firmy, czyli sprawić, żeby ktoś inny też miał gdzie pracować.",
      "Przygotuj drugie stanowisko. „Młody, weź sobie coś podłóż” nie jest jeszcze zatwierdzonym standardem wyposażenia.",
    ],
    task: "Kup i ustaw dodatkowe stanowisko pracy.",
    action: "Urządź biuro",
    life: [
      `Mirek zapłacił. ${name} trzy razy odświeża saldo, żeby upewnić się, że to nie wersja demonstracyjna.`,
    ],
  },
  {
    title: "Rekrutacja. Tym razem kandydat to nie ty.",
    body: [
      "Na stanowisko zgłosił się Paweł, backendowiec. Chce pracować przy ciekawych projektach, rozwijać kompetencje i otrzymywać wynagrodzenie. Ostatni punkt trochę cię zaskoczył.",
      "Poznaj kandydata i zatrudnij go. Przy kolejnym zleceniu przyda się ktoś, kto ogarnie to, czego nie widać na stronie.",
    ],
    task: "Zatrudnij Pawła Schematowskiego.",
    action: "Poznaj kandydata",
    life: [
      `Drugie stanowisko gotowe. ${name} przez chwilę rozważa zatrudnienie własnego klona, ale odrzuca kandydata za trudny charakter.`,
    ],
  },
  {
    title: "Klient wrócił. Z pomysłem.",
    body: [
      "Strona Mirka działa tak dobrze, że telefon nie przestaje dzwonić. Mirek chciał więcej klientów, ale nie przewidział, że trzeba będzie z nimi rozmawiać.",
      "Teraz potrzebuje formularza zgłoszeń i panelu do ich przeglądania. Według Mirka to jeden przycisk. Według reszty świata: kolejne zlecenie.",
    ],
    task: "Przyjmij projekt „Mirek przyjmuje zapisy”.",
    action: "Zobacz zlecenie",
    life: [mirror],
  },
  {
    title: `${name} robi przód. Paweł ogarnia resztę.`,
    body: [
      "Przydziel siebie do frontendu, a Pawła do backendu. Po raz pierwszy „przekazuję temat do innego działu” będzie oznaczało coś więcej niż przełożenie zadania na jutro.",
      "Paweł musi rzeczywiście popracować przy tym projekcie. Samo figurowanie na liście płac zostawiamy bardziej dojrzałym organizacjom.",
    ],
    task: "Przydziel siebie i Pawła do drugiego projektu zgodnie z waszymi rolami.",
    action: "Otwórz zespół",
    life: [mirror],
  },
  {
    title: "Pierwszy projekt zespołowy w toku.",
    body: [
      "Cały zespół ma zajęcie. Doprowadź projekt do ukończenia. To dobry moment, żeby sprawdzić postęp, zanim Mirek zapyta, czy już gotowe. Mirek zawsze pyta, czy już gotowe.",
    ],
    task: "Ukończ „Mirek przyjmuje zapisy” z udziałem Pawła.",
    action: "Otwórz projekty",
    life: [
      `Pierwsze spotkanie całego zespołu trwało trzy minuty. ${name} zapisuje to jako przewagę konkurencyjną.`,
      `Paweł pyta o dokumentację. ${name} zapewnia, że jest bardzo bezpośredni dostęp do wiedzy eksperckiej.`,
      "Frontend czeka na backend. Backend pyta, co właściwie obiecał frontend. Firma osiągnęła pełną dojrzałość organizacyjną.",
      "Mirek uważa, że dane zapisują się „gdzieś w internecie”. Paweł poprosił, żeby nie zdradzać klientom szczegółów architektury.",
      `${name} mówi „nasz zespół” bez cudzysłowu. Paweł nie wie, że uczestniczy w historycznej chwili.`,
    ],
  },
]
export const steps = stepsFor(defaultIdentity)

export const goals = [
  "Przyjąć pierwsze zlecenie.",
  "Przypisać się do tego zlecenia.",
  "Przygotować miejsce dla nowego pracownika.",
  "Zatrudnić nowego pracownika — backendowca.",
  "Ukończyć jeden projekt z udziałem nowego pracownika.",
]

export const finaleFor = ({ name, company, gender }: Identity) => ({
  title: `${company}. Teraz naprawdę w liczbie mnogiej.`,
  body: [
    `${gender === "female" ? "Zaczynałaś jako prezeska" : "Zaczynałeś jako prezes"} jednoosobowego działu wszystkiego. Masz za sobą dwa zlecenia, drugie stanowisko i pierwszy projekt wykonany z pracownikiem.`,
    "Możesz już mówić „skonsultuję to z zespołem” i faktycznie kogoś zapytać. Mirek jest zadowolony. Paweł jeszcze nie złożył wypowiedzenia. To bardzo dobry początek.",
  ],
  summary: `Pierwsze zlecenie przyjęte. ${name} ${gender === "female" ? "przypisana" : "przypisany"} do pracy. Drugie stanowisko przygotowane. Backendowiec zatrudniony. Pierwszy wspólny projekt ukończony.`,
  action: "Zakończ prolog",
  life: `${name} dodaje „CEO” do podpisu. Paweł pyta, czy oznacza to, że ktoś inny będzie teraz wynosił śmieci.`,
})

export const locks = {
  Zespół: "Najpierw przyjmij zlecenie. Masz duży potencjał, ale musisz wiedzieć, co właściwie robić.",
  Urządź: "Najpierw ukończ pierwsze zlecenie. Entuzjazm zarządu nie jest akceptowaną formą płatności.",
  Rekrutacja:
    "Przygotuj stanowisko pracy. „Elastyczne miejsce zatrudnienia” nie oznacza siedzenia komuś na kolanach.",
  Finanse:
    "Wróć po rozliczeniu pierwszego projektu. Wtedy będzie co analizować z miną dyrektora finansowego.",
  "Inne meble w kroku 4":
    "Najpierw stanowisko dla pracownika. Roślina ma świetne podejście do nadgodzin, ale słabo programuje.",
  "Tempo gry": "Najpierw przydziel się do projektu — zegar ruszy, gdy będzie co robić.",
  Pozostałe:
    "Dostępne po ukończeniu prologu. Najpierw opanuj małą firmę, zanim zaczniesz mieć duże problemy.",
}

export const tips = {
  firstSteps: [
    [
      "Kawa jest. Brakuje tylko zespołu.",
      "Przyjmij pierwsze zlecenie i zatrudnij ludzi, którzy zamienią kofeinę w kod.",
    ],
    ["Zespół gotowy. Brakuje klienta.", "Wybierz zlecenie — zaliczka od razu trafi na konto."],
    [
      "Zlecenie przyjęte. Kto to zrobi?",
      "Zatrudnij developerów zakresów z kontraktu i przydziel ich do projektu.",
    ],
  ],
  furniture: [
    "Stanowisko pracy — bez biurka nikt nie pracuje.",
    "Regeneracja dla najbardziej zmęczonych.",
    "Szybki zastrzyk energii między taskami.",
    "Dekoracja. Biuro od razu wygląda na mniej korpo.",
    "Daily, planowanie i retro. Osiem krzeseł — reszta zespołu postoi.",
  ],
  ceremonies: [
    "Planowanie sprintu. Estymacja zespołowa — termin i tak już sprzedany.",
    "Daily przy stole konferencyjnym. Co wczoraj, co dziś, co blokuje.",
    "Retrospektywa. Karteczki: co poszło dobrze, co źle i kto przyniesie pączki.",
  ],
  recruit:
    "W ogłoszeniu obiecujesz płaską strukturę organizacyjną. Paweł nie spodziewał się, że będzie aż tak płaska, że zobaczy cały zarząd bez odwracania głowy.",
  scenes: [
    "Kto zostawił kubek w zmywarce od 2019?",
    "Działa u mnie lokalnie.",
    "Kto ma uprawnienia do produkcji?",
    "Jeszcze tylko jeden hotfix.",
    "Daily przeciągnęło się do lunchu.",
  ],
}

export const refusals = {
  missionEnded: "Misja została zakończona.",
  phaseNotAllowed: "Ta czynność nie jest teraz dostępna.",
  invalidSpeed: "Nieobsługiwane tempo gry.",
  unknownCandidate: "Ten kandydat nie jest już dostępny.",
  noRoomToEnter: "Przy wejściu nie ma wolnego miejsca — spróbuj za chwilę.",
  unknownOffer: "Ta oferta nie jest już dostępna.",
  unknownProject: "Ten projekt nie istnieje.",
  projectClosed: "Projekt został już oddany.",
  pmAlreadyAssigned: "Projekt ma już Project Managera — najwyżej jeden na projekt.",
  eventPending: "Najpierw zdecyduj, co zrobić ze zdarzeniem.",
  noPendingEvent: "Nie ma zdarzenia czekającego na decyzję.",
  unknownEventOption: "Nieznana odpowiedź na zdarzenie.",
  projectIncomplete: "Najpierw ukończ wszystkie części techniczne projektu.",
  unknownEmployee: "Ten pracownik nie jest już zatrudniony.",
  unknownFurniture: "Tego mebla już nie ma.",
  notADesk: "To nie jest stanowisko pracy.",
  deskTaken: "To biurko jest już przypisane innej osobie.",
  employeeAway: "Tej osoby nie ma teraz w biurze.",
  bathroomBusy: "Poczekaj, aż ta osoba skończy wizytę w łazience.",
  unreachableTarget: "Tam nie da się dojść.",
  noAction: "Z tego nic się nie da zrobić.",
  coffeeBroken: "Ekspres strajkuje — dziś bez kawy.",
  notPaused: "Edycja biura wymaga pauzy.",
  prologueLocked: "Dostępne na dalszym etapie prologu.",
  prologueTeamLost: "Ktoś odszedł z zespołu. Do przeprowadzki potrzebne są obie osoby.",
  notInStorage: "Tego mebla nie ma już w magazynie.",
  scrumMasterExists: "Firma ma już Scrum Mastera. Jeden wystarczy — dwóch zrobiłoby retro z retro.",
  sprintGoalPending: "Najpierw wybierz cel sprintu.",
  noPendingGoal: "Cel sprintu jest już wybrany.",
  retroPending: "Najpierw wybierz usprawnienie z retrospektywy.",
  noPendingRetro: "Retrospektywa jest już zamknięta.",
  unknownCard: "Tej karty nie było na retro.",
  cardLimit: "Limit usprawnień — wskaż, które zastąpić.",
  notAvailable: "Ten mebel będzie dostępny w większym biurze.",
  notAssignable: "Scrum Master nie pracuje nad projektem — prowadzi ceremonie całego zespołu.",
  invalidRotation: "Nieprawidłowy obrót.",
  outOfFloor: "Mebel musi stać w całości na podłodze pokoju.",
  collision: "Mebel koliduje z innym wyposażeniem.",
  occupiedByPerson: "Na tym miejscu stoi pracownik.",
  blocksAccess: "To ustawienie blokuje przejście, drzwi lub dostęp do mebla.",
  duplicateOperation: "Ta operacja została już wykonana.",
  insufficientFunds: "Brak wystarczających środków.",
  inDebt: "Przy ujemnym saldzie nie można zatrudniać ani kupować wyposażenia.",
}

export const faqIntro =
  "Krótki przewodnik po tym, jak naprawdę działa Twój software house. Bez tabelek w Excelu i bez prezentacji na 40 slajdów — same zasady, które przydają się, gdy termin płonie, a ekspres właśnie odmówił współpracy."

export const faq = [
  {
    title: "Praca nad projektem",
    items: [
      {
        q: "Kto robi co w projekcie?",
        a: [
          "Projekt składa się z części technicznych — frontendu, backendu, aplikacji mobilnej czy wdrożenia. Każdą robi developer tej specjalizacji. Wszystkie części idą równolegle: backendowiec nie czeka na frontendowca (i vice versa, choć obaj chętnie by na siebie ponarzekali).",
          "Do tego dochodzą role wspierające: QA szuka dziury w całym, Designer dba, żeby całość nie wyglądała jak panel admina z 2004 roku, a PM pilnuje, żeby wszystko szło sprawniej.",
        ],
      },
      {
        q: "Czy więcej developerów to szybciej?",
        a: [
          "Tak. Dwóch frontendowców w jednym projekcie skończy frontend mniej więcej dwa razy szybciej — ich praca po prostu się sumuje. W tym biurze nie działa klątwa „dziewięć kobiet nie urodzi dziecka w miesiąc”. Fred Brooks byłby w szoku.",
          "Pamiętaj tylko, że przyspieszasz wyłącznie ich część. Projekt jest gotowy dopiero, gdy skończone są wszystkie części techniczne — najwolniejsza z nich wyznacza tempo. A każda dodatkowa osoba to dodatkowa pensja, której klient nie zauważy, ale Twoje konto — owszem.",
        ],
      },
      {
        q: "Junior, mid, senior — co za różnica?",
        a: [
          "Senior pracuje szybciej i myli się znacznie rzadziej. Junior jest tańszy, pełen entuzjazmu i równie pełen błędów. Mid jest pośrodku — już wie, że nic nie wie, ale jeszcze się tym nie przejmuje.",
          "Gdy nad jedną częścią pracuje kilka osób, jakość zależy od tego, kto ile napisał — senior z juniorem dają wynik pośredni. Code review niestety nie wliczono w budżet.",
        ],
      },
      {
        q: "Po co mi PM?",
        a: [
          "PM nie pisze kodu, ale przyspiesza cały zespół swojego projektu — developerów, testerów i naprawy błędów. Jak? Nikt do końca nie wie, ale działa. Im bardziej doświadczony PM, tym większy zastrzyk tempa.",
          "Potrzebuje własnego biurka, też się męczy i robi przerwy. Na szczęście jego tabelki działają nawet wtedy, gdy stoi w kolejce po kawę.",
        ],
      },
      {
        q: "A Designer?",
        a: [
          "Designer pracuje obok techniki, nad wyglądem projektu. Nie jest wymagany do oddania, ale dobry design to dodatkowa reputacja — tym większa, im bardziej klientowi zależy, żeby „było ładnie, ale bez przesady, i może jednak trochę bardziej niebiesko”.",
          "Częściowy design daje część premii, a brak designu nie jest karany. Klient po prostu dostanie Times New Roman.",
        ],
      },
      {
        q: "Kiedy ktoś w ogóle pracuje?",
        a: [
          "Tylko przy własnym biurku, przydzielony do projektu, w godzinach pracy i nie w trakcie przerwy. Osoba bez biurka nie pracuje wcale — laptop na kolanach w kuchni to nie jest stanowisko pracy. Kup biurko i je przydziel.",
        ],
      },
    ],
  },
  {
    title: "Błędy i testy",
    items: [
      {
        q: "Skąd się biorą błędy?",
        a: [
          "Z pisania kodu. Każdy kawałek nowej pracy może zawierać błąd — junior wpuszcza ich więcej niż senior, a zmęczony więcej niż wypoczęty. Kod pisany o 16:55 w piątek ma swoją legendę.",
          "Błędy są niewidoczne. Dopóki nikt ich nie znajdzie, nie wiesz, ile ich jest. „U mnie działa” to nie jest raport z testów.",
        ],
      },
      {
        q: "Co robi QA?",
        a: [
          "QA testuje już napisaną pracę, kawałek po kawałku, i wykrywa ukryte w niej błędy. Tester nie wie, gdzie są błędy, więc sprawdza wszystko — także to, co okaże się bezbłędne. Taki zawód: wiecznie podejrzliwy.",
          "QA błędów nie naprawia. Wykryty błąd ląduje z powrotem u developerów, z krótką notatką „nie działa”.",
          "W projekcie widzisz pokrycie testami i liczbę wykrytych błędów. Niskie pokrycie oznacza, że w kodzie może czaić się więcej niespodzianek — a klient uwielbia niespodzianki. Wcale nie.",
        ],
      },
      {
        q: "Kto naprawia błędy?",
        a: [
          "Developer tej specjalizacji, w której błąd powstał: błąd frontendu naprawi tylko frontendowiec, błąd backendu — tylko backendowiec. Backendowiec nie dotknie CSS-a, nawet za podwyżkę. Nie musi to jednak być autor błędu — wystarczy ktoś z tej roli w projekcie.",
          "Developer najpierw kończy swoją część, a dopiero potem bierze się za naprawy. Naprawa jest szybka, nie tworzy nowych błędów i nie wymaga ponownego testu. Tak, w tym biurze poprawki naprawdę niczego nie psują. To gra.",
          "Kilku developerów tej samej roli naprawia różne błędy jednocześnie.",
        ],
      },
      {
        q: "Co jeśli zabiorę z projektu jedynego frontendowca?",
        a: [
          "Wtedy nikt nie naprawi błędów frontendu — QA może je dalej wykrywać, ale będą wisieć jak stare tickety w backlogu. Jeśli frontend nie był skończony, stanie też jego dalsza budowa.",
          "Bezpiecznie jest przenieść kogoś, gdy jego część jest skończona, przetestowana, a wykryte błędy naprawione.",
        ],
      },
    ],
  },
  {
    title: "Oddanie projektu",
    items: [
      {
        q: "Kiedy mogę oddać projekt?",
        a: [
          "Gdy skończone są wszystkie części techniczne. Testy, design i naprawy nie są wymagane — możesz wypuścić to „na produkcję i zobaczymy”. Ocena klienta pokaże, jak to wyszło.",
        ],
      },
      {
        q: "Jak klient ocenia projekt?",
        a: [
          "Liczą się terminowość, jakość techniczna i design. Za oddanie w terminie jest premia do reputacji, za każdy dzień spóźnienia — kara i mniejsza wypłata. „Prawie skończone” to nie jest status.",
          "Jakość zależy od wszystkich nienaprawionych błędów — także tych, których QA nie zdążyło znaleźć. Klient je znajdzie. Zawsze znajduje, najlepiej w piątek wieczorem. Większy projekt zniesie więcej błędów niż mały.",
          "Błędy nie zmniejszają wypłaty, ale potrafią mocno uderzyć w reputację. Pełną ocenę zobaczysz w raporcie po oddaniu.",
        ],
      },
    ],
  },
  {
    title: "Energia i przerwy",
    items: [
      {
        q: "Jak zmęczenie wpływa na pracę?",
        a: [
          "Energia spada podczas pracy. Zmęczona osoba pracuje wolniej i robi więcej błędów, a bez energii nie robi nic — patrzy w monitor i zastanawia się nad sensem życia.",
          "Chodzenie, czekanie czy brak zadań nie męczą — męczy tylko praca. Jak w życiu.",
        ],
      },
      {
        q: "Kawa czy kanapa?",
        a: [
          "Ludzie sami robią sobie przerwy, gdy czują zmęczenie. Kawa to szybki zastrzyk energii, kanapa — dłuższy, porządny odpoczynek dla naprawdę wykończonych.",
          "Za mało ekspresów i kanap oznacza kolejki, a czas w kolejce to czas bez pracy. Kolejka do ekspresu to też najlepsze miejsce na plotki, ale tego akurat gra nie liczy. Przy większym zespole dokup miejsca odpoczynku.",
          "Niektórzy wychodzą też na papierosa na taras — to przerwa, która energii nie dodaje, ale bez niej się nie da.",
        ],
      },
      {
        q: "Skąd kolejka do łazienki?",
        a: [
          "Z łazienki korzysta jedna osoba naraz. Siku trwa 4 sekundy, a kupa 12 sekund czasu symulacji. Jeśli w pokoju jest umywalka, mycie rąk trwa jeszcze 3 sekundy. Do tego dolicz dojście i powrót.",
          "Zwykle pracownik wychodzi raz dziennie, gdy WC się zwolni. Po przerwie odzyskuje 10 energii.",
          "Jelitówka w pracy zwiększa częstotliwość wizyt całego zespołu do końca dnia. Pracownicy czekają przed drzwiami w kolejności zgłoszeń i nie odzyskują wtedy energii. W edytorze możesz dodać kolejną łazienkę.",
        ],
      },
      {
        q: "Czy mogę wysłać kogoś na przerwę?",
        a: [
          "Tak. Zaznacz postać w biurze i wyślij ją do ekspresu, na kanapę, do biurka albo na wybrane miejsce. Odpoczynek na kanapie z Twojego polecenia trwa przynajmniej chwilę, nawet gdy ktoś twierdzi, że „już jest okej”.",
          "Po kawie czy kanapie z Twojego polecenia pracownik sam wraca do biurka i dalej chodzi na przerwy jak zwykle.",
        ],
      },
      {
        q: "Termin goni! Mogę przycisnąć pracownika?",
        a: [
          "Możesz. Odeślij go do biurka (albo w wybrane miejsce) — od tej chwili nie pójdzie sam na kawę, dopóki dosłownie nie padnie ze zmęczenia albo nie skończy się dzień. Klasyczny crunch: „jeszcze tylko ten jeden ficzer i wdrażamy”.",
          "Działa, ale ma swoją cenę. Zmęczony pracuje coraz wolniej, sieje błędami jak junior po trzech energetykach i powoli traci humor. Przyciśnij, dowieź, a potem wyślij biedaka na kanapę — należy mu się.",
        ],
      },
    ],
  },
  {
    title: "Zadowolenie zespołu",
    items: [
      {
        q: "Co psuje humor pracownikom?",
        a: [
          "Brak własnego biurka, czekanie na wolne miejsce odpoczynku i praca na oparach energii. Chwilę wytrzymają, ale dłuższe złe warunki powoli obniżają zadowolenie.",
          "Brak przydziału do projektu nikomu nie przeszkadza — płatne siedzenie bez zadań to dla wielu spełnienie marzeń.",
          "Część zdarzeń w biurze też potrafi podnieść albo obniżyć humor całego zespołu. Spróbuj odwołać spotkanie, a zobaczysz.",
        ],
      },
      {
        q: "Czy ktoś może odejść?",
        a: [
          "Tak. Bardzo niezadowolony pracownik dostaje ostrzeżenie (i zaczyna aktualizować profil na LinkedInie), a jeśli długo nic się nie zmieni — składa wypowiedzenie. Nie ma tu losowania: wystarczy w porę poprawić warunki.",
          "Gdy warunki są dobre, zadowolenie samo wraca do normy. Owocowe czwartki nie są wymagane.",
        ],
      },
      {
        q: "Jak mogę zadbać o zespół?",
        a: [
          "Daj każdemu biurko — bez niego nikt nie pracuje i każdy się frustruje, nawet gdy nic nie robi.",
          "Kup tyle ekspresów i kanap, żeby nie było kolejek, i postaw je niedaleko biurek — krótsza droga to krótsza przerwa. Bez ekspresu ludzie nie robią sobie małych przerw zawczasu i częściej dochodzą do ściany.",
          "Nie dopuszczaj do wyczerpania: jeśli przyciskasz kogoś przy biurku, pamiętaj, żeby w porę wysłać go na odpoczynek. Męczy tylko praca, ale samo siedzenie bez zadań energii nie przywraca — od tego są kawa, kanapa i noc.",
          "W zdarzeniach licz się z humorem zespołu — oszczędność czasu bywa okupiona niezadowoleniem.",
          "Rośliny cieszą oko, ale na energię i humor nie wpływają. Pensja ani tempo gry — też nie.",
          "Gdy ktoś ma już ostrzeżenie, a warunków nie da się szybko poprawić, możesz go zwolnić, zanim sam odejdzie — dniówkę za ten dzień i tak zapłacisz.",
        ],
      },
    ],
  },
  {
    title: "Pieniądze i cel misji",
    items: [
      {
        q: "Skąd biorę pieniądze i na co idą?",
        a: [
          "Przyjęcie zlecenia daje zaliczkę, oddanie projektu — resztę wynagrodzenia (pomniejszoną za spóźnienie, bo klient też umie liczyć).",
          "Codziennie płacisz pensje i utrzymanie biura. Pensję dostaje każdy, kto był zatrudniony choćby przez część dnia — także zwolniony. Meble kupujesz jednorazowo, a sprzedaż zwraca tylko część ceny — rynek używanych kanap jest bezlitosny.",
        ],
      },
      {
        q: "Kiedy przegrywam?",
        a: [
          "Gdy po rozliczeniu dnia kasa jest na minusie, masz kilka dni na wyjście nad kreskę. Jeśli się nie uda — bankructwo, a Twój software house trafia do anegdot na meetupach. Wyjście z długu kasuje odliczanie.",
        ],
      },
      {
        q: "Kiedy wygrywam?",
        a: [
          "Gdy jednocześnie oddasz wymaganą liczbę projektów, zgromadzisz odpowiednią kwotę i zdobędziesz wystarczającą reputację. Progi znajdziesz w zakładce „Cel misji” — sprawdzamy je po rozliczeniu dnia.",
        ],
      },
    ],
  },
  {
    title: "Czas i pauza",
    items: [
      {
        q: "Jak wygląda dzień w biurze?",
        a: [
          "Rano ludzie przychodzą i siadają do biurek, od 9:00 do 17:00 pracują, potem wychodzą — punktualnie, co do minuty. Nadgodzin nie ma, to nie ta gra. Gdy biuro opustoszeje, rozliczasz dzień i zaczynasz następny.",
          "Przyspieszenie gry sprawia, że wszystko dzieje się szybciej, ale dokładnie tak samo — wynik nie zależy od wybranego tempa.",
        ],
      },
      {
        q: "Kiedy gra sama się zatrzymuje?",
        a: [
          "Przy zdarzeniu w biurze, które wymaga Twojej decyzji.",
          "Na koniec dnia pracy, gdy biuro opustoszeje — czas na rozliczenie. Nowy dzień rusza w tempie, w którym skończył się poprzedni.",
          "Przy urządzaniu biura: kupowanie, przesuwanie i sprzedawanie mebli działa tylko na pauzie. Nikt nie chce, żeby mu ktoś wyniósł biurko spod laptopa.",
          "Gdy wyjdziesz z gry — przełączysz aplikację, wygasisz ekran albo zmienisz kartę przeglądarki. Po powrocie gra czeka na pauzie i niczego nie nadrabia, więc nic nie dzieje się za Twoimi plecami. Zespół też udaje, że cały czas pracował.",
          "Po wczytaniu zapisu, przed aktualizacją gry, po otwarciu gry w innej karcie i na koniec prologu.",
        ],
      },
      {
        q: "A gdy przeglądam zakładki?",
        a: [
          "Otwarcie Projektów, Zespołu, Finansów czy tych zasad gry nie zatrzymuje czasu — biuro żyje dalej, a termin się nie przesuwa. Jeśli chcesz spokojnie poczytać albo coś zaplanować — włącz pauzę.",
        ],
      },
    ],
  },
  {
    title: "Rozdział 2: Scrum",
    items: [
      {
        q: "Co się zmienia w rozdziale 2?",
        a: [
          "Firma wyrasta z biura i przenosi się do większego — z salką konferencyjną. Zespół, pieniądze, reputacja i rozpoczęte projekty jadą z Tobą, meble w kartonach: ustawiasz je z magazynu za darmo w trybie „Urządź”. Cele są nowe i wyższe — na szczęście nikt nie każe zaczynać od garażu.",
        ],
      },
      {
        q: "Kim jest Scrum Master?",
        a: [
          "Osoba, która prowadzi ceremonie: planowanie, daily i retrospektywę. Nie pisze kodu i nie bierze projektów — jej projektem jest zespół. Potrzebuje biurka.",
          "Senior zamyka daily w kwadrans, junior ma do przekazania jeszcze kilka ważnych myśli. Jeden Scrum Master na firmę w zupełności wystarczy.",
        ],
      },
      {
        q: "Po co stół konferencyjny?",
        a: [
          "Przy nim odbywają się wszystkie ceremonie. Krzeseł jest osiem, reszta zespołu stoi wokół — tak też jest zwinnie. Bez stołu i bez Scrum Mastera nie ma sprintów, a firma pracuje po staremu.",
        ],
      },
      {
        q: "Jak działa sprint?",
        a: [
          "Sprint trwa kilka dni. Pierwszego dnia rano gra się zatrzymuje i wybierasz cel sprintu — projekt, na którym zespół się skupi. Praca nad nim idzie szybciej.",
          "Oddasz go przed końcem sprintu — reputacja i humory w górę. Nie zdążysz — klient też to zauważy. Możesz też wybrać sprint bez celu: spokojniej, ale bez premii.",
        ],
      },
      {
        q: "Co daje daily?",
        a: [
          "Codziennie o 10:00 zespół idzie do salki. Przez chwilę nikt nie koduje, ale potem wszyscy wiedzą, co robią, i pracują szybciej do końca dnia. Premię dostają ci, którzy przyszli.",
          "Kto akurat pali, dołączy, jeśli zdąży. Jeśli wydasz komuś rozkaz w trakcie spotkania, wyjdzie z daily — i premię straci.",
        ],
      },
      {
        q: "Czym jest retrospektywa?",
        a: [
          "Ostatniego dnia sprintu, pod koniec pracy, zespół siada do retro i zgłasza trzy pomysły na usprawnienia. Wybierasz jeden — obowiązuje do odwołania.",
          "Każde usprawnienie ma plus i minus: pair programming ogranicza błędy, ale spowalnia; piłkarzyki poprawiają humor, ale nie skupienie. Naraz działają najwyżej trzy. Możesz też grzecznie podziękować za pomysły. Bez Scrum Mastera usprawnienia przestają działać — nikt ich nie pilnuje.",
        ],
      },
    ],
  },
]
