# Sprint Happens!

**Małe biuro. Wielkie ambicje!** Prowadzisz własną firmę od pierwszego zlecenia w garażu do przeprowadzki i pierwszego sprintu w nowej siedzibie. Gra jest po polsku, wymaga przeglądarki z obsługą WebGL 2 i zapisuje kampanię na urządzeniu.

[Zagraj na sprint-happens.fun](https://sprint-happens.fun/) · [Zwiedź biura w 3D](https://sprint-happens.fun/biura/)

Gałąź `main` zawiera bieżącą grę 3D zbudowaną w Three.js i React. [Gałąź `classic`](https://github.com/tmkznk/sprint-happens/tree/classic) zachowuje ostatnie wydanie w Phaserze wraz z historią projektu do [commitu `6895028`](https://github.com/tmkznk/sprint-happens/commit/68950282736d7daf443e0b22e50bfaac7c3ac29c). Obie wersje mają osobne zapisy. Po przejściu na wersję 3D gracz zaczyna nową kampanię.

## Zacznij grać

Po uruchomieniu gry zobaczysz menu główne. Zanim założysz firmę, możesz zajrzeć do **FAQ** i **O grze**, zwiedzić biura 3D albo uruchomić edytor. Na telefonie menu zajmuje cały ekran w obu orientacjach. Na dużym ekranie obok menu widać garaż lub twoje ostatnie biuro. Porusza się tylko kamera. Przycisk w rogu zatrzymuje jej obrót.

Wybierz **Nowa gra**. Wpisz imię i nazwę firmy albo zostaw domyślne **Janusz** i **JanuszSoft**. Wybierz płeć, twarz, fryzurę, kolor włosów i skóry oraz ubranie. Przeciągnij postać, żeby obejrzeć ją z każdej strony. Przycisk **Załóż firmę** zapisuje profil z kampanią i otwiera prolog.

Jeśli masz zapis, **Kontynuuj** wczyta ostatni moment kampanii na pauzie. Żeby przerwać rozgrywkę, wybierz **Menu → Wróć do menu głównego**. Gra zatrzyma zegar i zapisze stan firmy. Przy błędzie zapisu możesz ponowić próbę. W trybie bez zapisu możesz wracać do menu i kontynuować grę w tej samej karcie do chwili jej zamknięcia lub odświeżenia.

**Edytuj profil** jest dostępne w menu głównym i podczas rozgrywki. Możesz zmienić dane i wygląd bez utraty postępów. Starsze zapisy bez profilu otwierają się z domyślną postacią. Gdy zaczynasz kolejną kampanię, kreator proponuje dotychczasowe dane. Poprzedni zapis zostanie zastąpiony dopiero po wybraniu **Załóż firmę** i potwierdzeniu nowej gry.

**Każda nowa gra zaczyna się od obowiązkowego prologu w garażu.** Po ukończeniu obu zleceń dla Mirka twoja postać i Paweł przenoszą się do małego biura. Wybierz **Rozstaw**, żeby bez opłat ustawić biurka i ekspres z garażu. Każde rozpakowane biurko automatycznie trafia do kolejnej osoby bez stanowiska.

**Po bankructwie możesz ponowić bieżący rozdział.** Gra zapisuje początek każdego biura przed rozstawieniem mebli. Wybierz **Ponów rozdział 1**, żeby wrócić do małego biura na 9:00 pierwszego dnia z 15 000 zł, reputacją 50, zespołem i meblami z garażu. Po kolejnej przeprowadzce dostępne będzie **Ponów rozdział 2** z firmą w stanie z początku dużego biura. Zmiany profilu zostają z tobą. **Nowa gra** usuwa punkt wznowienia i zaczyna kampanię w garażu.

- **Na komputerze** otwórz [stronę gry](https://sprint-happens.fun/) lub zbuduj samodzielny plik poleceniem `npm run portable` i otwórz `portable/Sprint Happens!.html` w Chrome. Wszystkie modele, czcionki, ilustracje fabularne i kod mieszczą się w jednym pliku. Zależnie od przeglądarki dostęp do IndexedDB z pliku lokalnego może być ograniczony.
- **Do dłuższej kampanii** uruchom produkcyjną wersję z katalogu `dist` pod stałym adresem. Po pierwszym pobraniu u dołu menu głównego znajdziesz informację „Gra gotowa offline”.
- **Na telefonie** otwórz stronę gry przez HTTPS i dodaj ją do ekranu głównego. W obsługiwanej przeglądarce pomoże przycisk „Zainstaluj grę”. Na iPhonie użyj w Safari polecenia „Udostępnij” i „Do ekranu początkowego”. Rozpocznij właściwą kampanię w tym samym trybie, w którym chcesz do niej wracać.
- **Zapis jest lokalny.** Plik, różne porty serwera, profile i urządzenia mogą korzystać z osobnych zapisów. Usunięcie danych witryny usuwa lokalną grę. Serwer uruchomiony na `127.0.0.1` działa na tym samym komputerze.

### Statystyki gry

Na [sprint-happens.fun](https://sprint-happens.fun/) GoatCounter zlicza odsłony gry i wycieczki 3D. Gra przekazuje też [zdarzenia](src/platform/analytics.ts) o stałych nazwach. Imię, nazwa firmy, zawartość zapisu i projekty biur pozostają na urządzeniu. Wersja przenośna i lokalny podgląd działają bez licznika. Blokada skryptu nie przeszkadza w grze.

| Co mierzymy | Zdarzenia w GoatCounter |
|---|---|
| Założenie firmy i wybór „Kontynuuj” | `campaign-started`, `campaign-resumed` |
| Przyjęcie i oddanie pierwszego zlecenia | `prologue-first-accepted`, `prologue-first-delivered` |
| Ukończenie prologu, bankructwo i ponowienie | `prologue-finished`, `prologue-bankrupt`, `prologue-retried` |
| Przejście do biura i wynik rozdziału | `chapter-1-started`, `chapter-1-won`, `chapter-1-bankrupt` i analogicznie dla `chapter-2` |
| Zatrudnienia i ponowienia rozdziału | `chapter-1-hire`, `chapter-1-retried` i analogicznie dla `chapter-2` |
| Otwarcie edytora | `editor-opened` |

Każde zatrudnienie w biurze, bankructwo i ponowienie liczymy osobno. Pomijamy obowiązkowe zatrudnienie Pawła w prologu i rozgrywki testowe w edytorze. Wczytanie ukończonego rozdziału nie powtarza wyniku. `chapter-2-won` oznacza ukończenie kampanii. Jedna osoba może kontynuować grę kilka razy, więc liczba wznowień nie mówi, ilu graczy wróciło kolejnego dnia.

## Edytor biur

W menu głównym wybierz **Edytor biur**. Możesz też dopisać `/#edytor` do adresu gry albo po `npm run portable` otworzyć `portable/Edytor-biur.html`. Adres z `/#edytor/nowy` od razu otwiera okno nowego projektu, również wtedy, gdy masz już zapisane biuro.

1. **Utwórz działkę.** Wpisz nazwę i wymiary od 5 do 48 pól na każdym boku. Cała prostokątna działka jest początkowo trawnikiem. Karta **Szablony** zawiera też pusty budynek, układy małego i dużego biura z gry oraz dwa przykłady z wyposażeniem.
2. **Narysuj ściany zewnętrzne.** Przeciągaj kolejne odcinki poziomo lub pionowo. Żółte kropki wskazują końce ścian. Połącz ostatni narożnik z pierwszym, a edytor wypełni środek podłogą. Możesz w ten sposób narysować np. literę L. Kliknij **Dodaj wejście** i wskaż prosty odcinek elewacji. Kolejne użycie narzędzia **Drzwi** na elewacji przenosi wejście.
3. **Podziel i urządź wnętrze.** Narysuj działówki lub przeciągnij narzędzie **Pokój** po przekątnej. Wszystkie działówki, także szklane, mają tę samą wysokość co ściany zewnętrzne. Drzwi i okna potrzebują prostego odcinka ściany. Okna możesz łączyć przeciągnięciem. Materiał posadzki zastosuj w całym pokoju albo na jednym polu. Kreskowanie pokazuje pół pola między siatką mebli a osią ściany. Przerywane ramki oznaczają miejsca na krzesła i korzystanie z wyposażenia.
4. **Urządź łazienkę.** Wydziel pokój działówkami i wstaw jedne drzwi do biura. Wybierz **Meble → Toaleta** i postaw ją na dowolnym wolnym polu, także na środku pokoju. Klawisz `R` zmienia kierunek. Opcjonalna **Umywalka z lustrem** przylega do wolnej ściany, a bateria stoi na tylnym rancie. Zostaw osobne pole na dojście przed każdym urządzeniem, poza zasięgiem drzwi. Edytor rozpozna łazienkę po toalecie i zachowa wybrane wykończenie. Dodaj kolejne WC w osobnym pokoju, jeśli chcesz skrócić kolejkę.
5. **Zaplanuj teren.** Przeciągnij **Taras** po trawniku, zostawiając dojście z biura. Narzędzie **Wyjście** dodaje drzwi na zewnątrz. Na pierwszym tarasie z wystarczającą ilością miejsca pojawia się popielniczka. Możesz ją przesunąć lub usunąć. Sosny i krzewy wymagają trawnika, skrzynki z kwiatami można ustawiać również na tarasie. Narzędzia **Budynek** i **Trawnik** dodają lub odejmują prostokątne fragmenty zabudowy.
6. **Sprawdź poziom.** Ikona śladów pokazuje dostępne drogi przy zajętych stanowiskach. Przycisk w lewym dolnym rogu wyświetla problemy z dojściem. **Widok 3D** pozwala obracać kamerę, zmieniać porę dnia i obejrzeć wszystkie elewacje ikoną domu. **Testuj** uruchamia osobną rozgrywkę z zasadami drugiego rozdziału. Gdy w biurze jest biurko, przy wejściu pojawia się Janusz. **Test WC** uruchamia „Jelitówkę w pracy” z grupą pracowników, żeby sprawdzić dojście do toalety i kolejkę. Zmiany w trakcie próby kończą się z chwilą powrotu do edytora. Projekt nie zmienia kampanii.

Pola **Działka** i **Budynek** u góry przybornika zmieniają odpowiednio wymiary całego terenu i obrys biura ze ścianami. Powiększenie działki dodaje trawnik. Przy zmianie wymiarów budynku z ogrodem działka zostaje tej samej wielkości. Gdy budynek zajmuje całą działkę, zmieniają się oba wymiary. Przed usunięciem wyposażenia przy zmianie obrysu edytor wyświetla listę strat.

**Sterowanie.** `V` zaznacza, `E` włącza gumkę, `R` obraca, `G` przełącza siatkę, `Delete` usuwa, `Esc` kończy rysowanie. Przeciągnij zaznaczony element, by go przesunąć. Przytrzymaj spację i przeciągnij, żeby przesunąć plan. Skalę zmienisz kółkiem myszy albo dwoma palcami. `0` dopasowuje rzut do okna. `Ctrl/⌘ Z` cofa zmianę, `Ctrl/⌘ Shift Z` ją ponawia.

**Łazienka w 3D.** Pełna biała klapa zasłania muszlę. Unosi się przy ostatnim kroku pracownika i opada po jego wstaniu. Z baterii leci woda tylko podczas mycia rąk. Na dnie białej umywalki widać odpływ.

**Lustro.** W widoku 3D i podczas gry kliknij taflę, aby zobaczyć odbicie znad ramienia pracownika. Kliknij ponownie, żeby wrócić do poprzedniego kadru. Obrót kamery zmienia to, co widać w lustrze. Z góry zobaczysz głównie umywalkę i podłogę. Każde lustro odbija pomieszczenie i ruchy pracowników na żywo. Dla płynności gry odbicia kończą się na pierwszej tafli.

**Zapis.** Projekty, także niedokończone obrysy, zapisują się automatycznie w pamięci lokalnej przeglądarki. Po powrocie otwiera się ostatni projekt. **Projekty i import** pozwalają otwierać, kopiować i usuwać biura oraz wczytywać pliki JSON. **Eksportuj JSON** zapisuje kopię, którą można przenieść między komputerami, wersją serwerową a plikiem HTML.

## Kamera 3D

[Wycieczkę po biurach 3D](https://sprint-happens.fun/biura/) otworzysz z menu głównego przyciskiem **Zwiedź biura 3D**. Po pobraniu pakietu gry wycieczka działa offline. W wersji przenośnej otwórz `portable/Biura-3D.html`. Podgląd korzysta z przykładowych scen i nie otwiera bazy zapisów. Suwak zmienia światło od 9.00 do 17.00.

Wybierz **Duże biuro → Toaleta** lub otwórz [ujęcie toalety](https://sprint-happens.fun/biura/#toaleta). Janusz wstaje z WC, podchodzi do umywalki, myje ręce i wraca na WC. Animacja powtarza się do wstrzymania. Przy włączonym ograniczeniu ruchu uruchom ją przyciskiem odtwarzania.

W garażu „Całość” pokazuje początek prologu z jednym biurkiem Janusza. Wybierz „Zespół”, żeby zobaczyć Pawła przy drugim biurku w przeciwległym narożniku. Możesz też otworzyć stanowisko Janusza w rzucie z góry (`Biura-3D.html#biurko`) i użyć przycisku z kratką lub klawisza `T`, aby spojrzeć na nie z boku.

W osobno dystrybuowanej dokumentacji wizualnej otwórz **Animacje pracowników → Zespół w ruchu**. Możesz obejrzeć cały film (26 s) lub osobno chód, picie kawy, pracę przy biurku i palenie papierosa. Włącz „Powtarzaj”, żeby obejrzeć ruch kilka razy. Pierwsze ujęcie chodu jest w zwykłym tempie, a zbliżenie na stopy jest dwukrotnie spowolnione. Materiały są w osobnym katalogu `Podglad`, poza pakietem aplikacji.

W kampanii dotknięcie osoby przybliża do niej kamerę. Zamknięcie wyboru przywraca poprzedni kadr, chyba że w międzyczasie samodzielnie przesuniesz widok.

| Czynność | Telefon | Mysz i klawiatura |
| --- | --- | --- |
| Przesuwanie | Przeciągnij palcem po biurze. | Przytrzymaj lewy przycisk i przeciągnij. |
| Obrót o 360° i pochylenie | Włącz „Obracaj biuro” i przeciągnij w bok lub w pionie. Dwoma palcami możesz też obrócić obraz w zwykłym trybie. | Przeciągnij prawym przyciskiem lub z wciśniętym Shift. Działają też strzałki i Shift z kółkiem myszy. |
| Zbliżenie | Rozsuń palce lub użyj przycisków + i −. | Użyj kółka myszy albo + i −. |
| Rzut pionowy | W „Tylko biuro” lub przy ustawianiu mebli dotknij „Widok z góry”. Powtórz, by wrócić. | Naciśnij `T`. |
| Kadr początkowy | Dotknij celownika „Pokaż całe biuro”. | Naciśnij `Home`. |

Skróty kamery działają, gdy aktywne jest płótno 3D. Już w zwykłej grze obraz wypełnia okno przeglądarki. Po zbliżeniu biuro rozciąga się pod interfejsem aż do brzegów ekranu. „Tylko biuro” chowa panele i od razu włącza obrót jednym palcem. Czas nadal biegnie, jeśli był włączony. Ikoną przysłony zmienisz głębię ostrości. W rzucie z góry i podczas urządzania wszystkie stanowiska pozostają ostre. Użyj „Ukryj sterowanie”, żeby zobaczyć samą scenę. Dotknij ekranu lub naciśnij `Esc`, aby odzyskać przyciski. „Wróć do gry” odtwarza poprzedni kadr.

## Gra z widoku biura

Zegar w garażu i obu biurach pokazuje etap dnia. Gdy firma wejdzie w okres ratunkowy, termin spłaty pojawi się przy kwocie w górnym pasku. Dotknij budżetu, aby zobaczyć finanse. Nazwę trwającego spotkania, frekwencję i pozostały czas widać nad stołem. Krótkie scenki z życia zespołu znajdziesz w zakładce „Cel misji”.

W samouczku po chwili bezczynności biuro lekko ciemnieje. Opisy i przyciski pozostają jasne. Złota ramka przesuwa się wraz z przyciskiem, także podczas rozwijania szczegółów i przewijania. Dotknięcie lub naciśnięcie klawisza rozjaśnia scenę.

Całą kampanię można przejść z poziomu biura. Na starcie używaj przycisków samouczka. W kolejnych biurach najważniejsze są koperta ze zleceniami, dotknięcie postaci lub podłogi i pasek projektu nad zegarem. Pełne listy i historie czekają w zakładkach.

1. **W garażu** wybierz „Do garażu”, potem „Zobacz zlecenie”. Przyjmij pracę dla Mirka. „Otwórz zespół” przybliży twoją postać. Przydziel ją do projektu, wybierz tempo i obserwuj postęp. Projekt z ukończonym zakresem technicznym możesz od razu oddać.
2. **Po pierwszej wypłacie** użyj „Urządź biuro”. Gra zaproponuje miejsce na drugie biurko. Potwierdź zakup, poznaj Pawła i zatrudnij go. Po przyjęciu kolejnego zlecenia przydziel obu. Przejdź do następnego dnia przyciskiem „Rozlicz dzień”. W garażu rano trzeba jeszcze włączyć tempo. Pulsująca ramka najpierw wskazuje zakładkę. Po chwili bezczynności przenosi się na przycisk wykonujący zadanie z biura. W krokach 3 i 8 podpowiedź na pasku projektu chowa się po uruchomieniu zegara.
3. **Przy tablicy z kopertą** sprawdzisz pełne warunki bez wychodzenia z biura. Przesuwaj oferty palcem w bok. Dłuższy opis rozwiniesz na życzenie. Przyjęcie umowy od razu zasila konto zaliczką.
4. **Na pasku projektu** dotknij brakującej roli. Porównaj kandydata na każdym poziomie, w razie potrzeby dotknij portretu i zatrudnij osobę od razu do tego projektu. Możesz też wybrać kogoś z firmy. Ikona przy wolnym stanowisku otwiera rekrutację do konkretnego biurka. Dołączenie pracownika oznacza pełną dniówkę za dziś.
5. **Skład** pokazuje nad postaciami role i paski energii. Zielone etykiety wyróżniają osoby w projekcie widocznym u dołu. Obok „Składu” pojawi się „Dobierz”. Tutaj wybierzesz dowolną rolę i osobę z firmy albo z rynku, nawet jeśli kogoś o tej specjalizacji już masz. Przełącz projekt strzałkami lub przesuń jego pasek w bok. Skrót „Do oddania” pokaże gotowy projekt o najbliższym terminie. W tłumie przybliż obraz, by rozdzielić nakładające się etykiety. Dotknij innej osoby i użyj „Przenieś do”, gdy jej specjalizacja pasuje do projektu.
6. **Dotknij czerwonego licznika błędów** podczas pracy. Zobaczysz tylko wykryte problemy. Etykiety nad zespołem wskażą właściwe osoby, klucz oznacza trwającą naprawę. Wybierz rolę na pasku, żeby sprawdzić pracownika lub uzupełnić brakującą obsadę. Programiści kończą najpierw swój kod, potem naprawiają błędy. Procent napraw obejmuje wszystkie wykryte błędy tej roli, w tym już usunięte. Po ostatniej naprawie wraca zwykły pasek projektu.
7. **Dotknij pracownika** lub jego etykiety. Wybierz wolne pole, biurko, ekspres lub kanapę. Ręczne polecenie włącza crunch do rozpoczęcia odpoczynku lub końca dnia. Rozwiń imię, by zmienić projekt, sprawdzić zadowolenie lub wybrać stanowisko. Zwolnienie zawsze wymaga potwierdzenia.
8. **Dotknij wolnej podłogi** w małym lub dużym biurze, żeby wybrać mebel w tym miejscu. Po przeprowadzce najpierw proponowany jest egzemplarz z magazynu. Dotknij istniejącego mebla bez zaznaczonej osoby, by go przenieść lub sprzedać. W trybie ustawiania stuknij miejsce, przeciągnij podgląd lub użyj strzałek. Czerwone pola oznaczają problem. „Znajdź miejsce” wyszuka dozwolone ustawienie nowego mebla i przesunie kamerę nad propozycję. Zielony podgląd nadal czeka na potwierdzenie. Przy przeprowadzce „Rozstaw” prowadzi przez rzeczy z magazynu, po jednym ustawieniu. Po przerwaniu rozpakowywania wrócisz do niego z wolnego pola lub z magazynu.
9. **Przesuwaj widok** jednym palcem albo myszą, zbliżaj dwoma palcami lub kółkiem. Celownik przywraca pełny kadr. Dotknięcie znacznika spotkania prowadzi do stołu.
10. **Sprawdź finanse** dotknięciem salda i otwórz cele dotknięciem gwiazdki reputacji. Po 17:00 nadal można oddać skończoną pracę, aż do rozliczenia. Przy rozliczeniu zwycięstwo wymaga jednoczesnego osiągnięcia wszystkich trzech progów.

| Miejsce | Warunek przejścia | Co się zmienia |
| --- | --- | --- |
| Garaż | 8 kroków i 5 celów, dwa projekty Mirka | Zespół przechodzi do małego biura, a meble do magazynu. Rozdział 1 zaczyna się od dnia 1 z 15 000 zł, reputacją 50 i nową listą zleceń. |
| Małe biuro | 6 oddanych projektów, 50 000 zł, 65 reputacji | Zostają pieniądze, ludzie, nastrój, przydziały, umowy, historia i numer dnia. Meble z biura trafiają do magazynu razem z rzeczami, których jeszcze nie rozpakowano. |
| Duże biuro | 10 oddanych projektów w tym rozdziale, 120 000 zł, 75 reputacji | Stół i Scrum Master z biurkiem włączają 5-dniowe sprinty od kolejnego poranka. Po wygranej czeka epilog. |

## Uruchomienie ze źródeł

Wymagany Node.js zgodny z polem `engines` w `package.json`. Projekt sprawdzono na Node.js 24 i npm 11. Wszystkie polecenia uruchamiaj w katalogu zawierającym `package-lock.json`.

```sh
npm ci
npm run dev
```

Serwer deweloperski wypisze adres w terminalu. Service worker jest zarezerwowany dla wersji produkcyjnej.

```sh
npm run portable
npm run preview -- --port 5183 --strictPort
```

Jeśli pod tym portem już działa gra, użyj istniejącego podglądu albo wybierz inny port dla osobnej partii. Wycieczka jest dostępna pod ścieżką `/biura/` w obu trybach. Polecenie `npm run build` tworzy w `dist/` pakiet PWA z wycieczką (`biura/index.html`), ikonami, licencjami i listą zasobów offline. Katalog `portable/` zawiera samodzielną grę `Sprint Happens!.html`, podgląd `Biura-3D.html` i edytor `Edytor-biur.html`. Zachowaj grę obok podglądu, aby działały przejścia w obie strony. Polecenie `npm run tour` odbudowuje sam przenośny podgląd.

Po zmianie logo lub hasła uruchom `npm run og`. Polecenie wymaga Chrome, tworzy [podgląd linku](public/og-image.jpg) na podstawie menu gry i odświeża ikony. Samo `npm run icons` generuje favicony oraz ikony PWA z [grafiki kubka](src/ui/mug.svg) i aktualizuje adresy grafik na obu stronach oraz w manifeście. Adres manifestu pozostaje stały.

### Publikacja

Po zmianie `main` [GitHub Actions](.github/workflows/deploy.yml) instaluje zależności, sprawdza format i uruchamia testy. Polecenie `npm run build` sprawdza typy oraz buduje grę i pakiet offline. GitHub Pages publikuje zawartość `dist/` pod adresem [sprint-happens.fun](https://sprint-happens.fun/). Wersja z gałęzi `classic` jest dostępna w repozytorium i można ją uruchomić osobno według [jej instrukcji](https://github.com/tmkznk/sprint-happens/blob/classic/README.md).

Przy pierwszej aktualizacji z poprzedniej gry można wybrać **Zapisz i zaktualizuj** lub zamknąć wszystkie karty gry i otworzyć ją ponownie po pobraniu aktualizacji.

### Hosting statyczny

Na własnym serwerze skopiuj zawartość `dist/` do jednego katalogu w witrynie HTTPS. Adres katalogu powinien kończyć się ukośnikiem i zwracać `index.html`. Ścieżki są względne. Serwer powinien zwracać prawidłowe typy MIME dla modułów JavaScript, manifestu, CSS i czcionek. Przy wymianie wydania opublikuj cały nowy pakiet razem, bez długotrwałego buforowania `sw.js` i `index.html`.

Gra pobiera nową wersję w tle i czeka na zgodę gracza. Przy kolejnych wydaniach gry 3D odśwież kartę pod tym samym adresem. Po pobraniu pakietu wybierz **Dostępna aktualizacja → Zaktualizuj** w stopce menu głównego lub w panelu **Menu** podczas gry. W trakcie rozgrywki gra zatrzyma zegar i zapisze stan firmy. Przełączy wersję po udanym zapisie. Samodzielną wersję HTML aktualizujesz przez wymianę pliku.

## Kod i modyfikacje

| Miejsce | Zawartość |
| --- | --- |
| [src/data/balance.ts](src/data/balance.ts) | Wszystkie parametry rozgrywki, ceny, zasięgi, współrzędne, stawki, szablony umów, papierosy, skutki zdarzeń i kart. |
| [src/data/copy.ts](src/data/copy.ts) | Teksty z dodatków A–H, w tym 67 postaci, 21 zleceń, 16 zdarzeń, 11 usprawnień, poradnik i FAQ. |
| [src/data/labels.ts](src/data/labels.ts) | Skróty ról, opisy stanów, adres kawy, autor, wersja i obrazki. |
| [src/engine/index.ts](src/engine/index.ts) | Sesja, polecenia, fazy, krok 100 ms i przeprowadzka. Logika ekonomii, ruchu i pracy jest podzielona na moduły w tym katalogu. |
| [src/scene/](src/scene/) | Proceduralne modele lokacji i mebli, postacie, kamera, animacja, oświetlenie i gesty. |
| [src/editor/](src/editor/) | Rysowanie działki i pomieszczeń, historia zmian, walidacja, import i eksport projektów oraz próba poziomu. |
| [src/engine/level.ts](src/engine/level.ts) i [src/scene/level.ts](src/scene/level.ts) | Wspólna geometria działki, marginesy, orientacja ścian i drzwi oraz budowa edytowanej lokacji 3D. |
| [src/ui/](src/ui/) | React, interakcje na planszy, samouczek, szczegóły i układy responsywne. |
| [src/platform/](src/platform/) | Zegar prezentacji, kontrola sesji, walidacja, IndexedDB, ochrona przed dwiema kartami i PWA. |
| [tools/podglad/](tools/podglad/) | Samodzielna prezentacja lokacji, cztery przykładowe stany gry, sterowanie porą dnia i ujęcia kamery. |
| [scripts/](scripts/) | Budowanie ikon, licencji, pakietu offline i wersji jednoplikowej. |
| [tests/](tests/) | Testy reguł, boty i scenariusze przeglądarkowe. Komendy i wyniki zebrano w [TESTY.md](TESTY.md). |

Silnik udostępnia `newGame(seed, chapter)`, `command(session, command)`, `advance(session, ticks)`, `frame(session, milliseconds, remainder)` oraz `relocate(session)`. Nowa kampania zawsze wywołuje `newGame(seed, 0)` i przechodzi z garażu do biura przez `relocate`. Bezpośrednie tworzenie małego biura przez `newGame(seed, 1)` służy edytorowi i testom. Publiczna operacja zwraca nowy stan lub kod odmowy, a stan wejściowy pozostaje bez zmian. Moduły pomocnicze pracują na prywatnej kopii. W jednej serii kroków kopiowanie odbywa się raz. Obiekty Three.js, DOM, rekonstrukcja ścieżek i interpolacja ruchu pozostają poza zapisem.

## Przyjęte decyzje

### Sterowanie i oprawa

- Scena korzysta z Three.js i WebGL 2. Kamera ortograficzna zachowuje równoległość linii. Zaczyna pod kątem 45° względem ścian. Można obracać ją bez ograniczeń w poziomie i pochylać od 17° do 90°. Ściany od strony kamery są w 100% przezroczyste wraz z obramowaniami, oknami i drzwiami. Podczas obrotu pojawiają się płynnie dopiero po przejściu na dalszą stronę biura. W rzucie z góry widzisz cały plan. Kierunek światła i cienie budynku pozostają niezależne od obrotu kamery. Wskazania na podłodze są przeliczane względem aktualnej kamery na całym ekranie. Interfejs React i widok 3D korzystają z jednej symulacji TypeScript.
- [clearance.ts](src/scene/clearance.ts) wyznacza margines 0,02 jednostki od krawędzi pól zajętych przez mebel. Przy budowaniu modeli mierzymy m.in. ekspres razem z kolbą i rozpiętość liści. Po obróceniu poduszki jej najniższy punkt wyznacza wysokość, na której dotyka siedziska. Ściany i tablice mieszczą się na własnych polach poza podłogą.
- Kształt każdego stanowiska określa [seat.ts](src/scene/seat.ts). Prostokątny blat, klawiatura, monitor i fotel mają wspólną oś. Fotel obraca się w kierunku przejścia, a potem razem z pracownikiem wraca do blatu. Na kanapie pracownik zajmuje miejsce z lewej lub prawej strony poduszki, omijając stolik. Pracownik przy pisaniu porusza nadgarstkami i palcami. Na przerwie unosi kubek lub papierosa do ust. Widać też unoszącą się parę, żar i dym.
- [stride.ts](src/scene/stride.ts) synchronizuje kroki z przebytą drogą. W trakcie marszu stopa przetacza się od pięty do palców, a część kroku przypada na podparcie obiema stopami. Pozycja butów wyznacza zgięcie kolan i bioder. Animacja startu, hamowania i siadania nie zmienia czasu dojścia do celu w symulacji.
- Przy zamkniętych [drzwiach](src/scene/doors.ts) pracownik rezerwuje próg i przez 0,4 s sięga do klamki, naciska ją i zaczyna otwierać skrzydło. Gdy ciągnie je do siebie, robi krok w bok. Po zwolnieniu przejścia sprężyna domyka skrzydło z jednym lekkim odbiciem o około 8°. Pod koniec dnia pracownik płynnie znika podczas ostatniego kroku przez próg, co zajmuje 0,5 s.
- W trakcie obu rodzajów wizyt w WC postać [opuszcza spodnie i bokserki](src/scene/trousers.ts), siada i ubiera się przed odejściem. [Mozaika](src/scene/mosaic.ts) podąża za biodrami również w odbiciu w lustrze. Te ruchy mieszczą się w zwykłym czasie wizyty.
- Kierunek i barwa światła zależą od czasu w grze. Przez szyby w biurach i cztery okienka bramy widać niebo i roślinność z otoczenia budynku. Podłogi zachowują rysunek desek, fugi i cienie rzucane przez obiekty. Na światło w pokojach wpływają także lampy i monitory. Fasady, roślinność, meble i postacie powstają z geometrii opisanej w kodzie. Zasłanianie się powierzchni oraz głębia ostrości są obliczane z bufora głębokości. Liczba pikseli bufora jest ograniczona na ekranach o dużej gęstości.
- Trzy misje to prolog w garażu, rozdział 1 w małym biurze i rozdział 2 w dużym biurze. Każde miejsce ma własny model, wystrój, oświetlenie i działającą siatkę. Cztery osobne ilustracje fabularne i ich polecenia opisano w [ILUSTRACJE.md](ILUSTRACJE.md).
- Zakładki poniżej 900 px startują jako dolna karta, którą można rozwinąć strzałką lub pociągnięciem nagłówka. FAQ i informacje o grze otwierają się od razu szerzej. Przejście do innej zakładki zachowuje pracę zegara. Urządzanie biura wstrzymuje grę.
- Od 900 px szczegóły otwierają się po prawej. Od 960 px postęp projektu i zegar mieszczą się obok siebie, kiedy nie ma otwartej zakładki ani instrukcji samouczka. Od 1200 px widać też plan dnia. Na węższych komputerach plan użycza miejsca otwartym szczegółom, a od 1640 px obie kolumny mieszczą się obok siebie. Przy dużym zagęszczeniu pierwszeństwo mają zaznaczona osoba, stół i najważniejsze ostrzeżenia. Zbliżenie odsłania dalsze znaczniki.
- Jeśli przeglądarka nie uruchomi WebGL 2 lub utraci kontekst, gra zatrzyma zegar i spróbuje zapisać postęp. Wybierz **Spróbuj ponownie**, aby przywrócić widok biura w 3D. Kadr, podświetlenia i otwarte zakładki są ustawieniami bieżącej sesji. Zapis zachowuje fabułę, otwarty raport oddania i stan symulacji.
- Przyjąłem podpis autora „tmkznk” na podstawie podanego adresu „Postaw mi kawę”. Można zmienić go w [src/data/labels.ts](src/data/labels.ts). Link do kawy jest dobrowolny. Licencje użytych bibliotek, ikon i fontów są w [LICENCJE.txt](LICENCJE.txt) i w zakładce „O grze”.

### Symulacja i rozliczenia

- Tempo i ostatnie wybrane tempo są w sesji obok świata gry. Jedna sekunda symulacji to 10 kroków. Po wczytaniu i powrocie z tła trzeba ręcznie wznowić czas. Przy rozpatrywaniu zdarzenia, celu albo karty gra po wyborze przywraca zapamiętane tempo.
- Generator Mulberry32 korzysta z jednego ziarna w stanie. Nową misję inicjuje czas rozpoczęcia. Modele, animacje i konfetti nie pobierają liczb z generatora rozgrywki.
- Złotówki są całe. Jeden pp to 6 000 000 jednostek, punkt energii to 100 000 jednostek, punkt zadowolenia to 600 jednostek. Wydajność i ryzyko są zaokrąglane do jednostki obliczeniowej, a wkład w ryzyko do ukończenia fragmentu jest sumą ważoną wykonaną pracą. Zaokrąglenia do najbliższej liczby używają `Math.round`. Wskaźniki postępu obcinają część ułamkową, żeby pokazać 100% dopiero po ukończeniu.
- Pokrycie oznacza w pełni przetestowane fragmenty × rozmiar fragmentu podzielone przez wykonaną pracę techniczną. Częściowy test jest zachowany. Nowa naprawa może zacząć się w kroku po wykryciu. Nadwyżka pracy QA przechodzi do następnego niezajętego fragmentu. Współczynnik „praca” kart działa też na QA, a osobny współczynnik testów się do niego dodaje. Prawdopodobieństwo błędu jest ograniczone do 0–100%.
- Garaż zaczyna z reputacją 50, bez czynszu. Twoja postać i Paweł dostają dniówki. Drugie zlecenie wymaga wspólnego przydziału. Jeśli któreś z was odejdzie przed oddaniem projektu, wybierz **Powtórz prolog**. Zachowasz profil i zaczniesz od pierwszego kroku w garażu. Podsumowanie kampanii liczy dni od początku pierwszego prawdziwego biura.
- Kapitał początkowy jest wpisem księgi i nie podnosi dziennych przychodów. Koszty obciążają konto przy rozliczeniu. Po wykorzystaniu katalogu gra ponownie proponuje umowy w kolejności ich najdawniejszego ostatniego oddania. Nowe zlecenie dostaje własny identyfikator księgowy.
- Przy zatrudnianiu szukamy miejsca w promieniu trzech pól od wejścia. Pracownicy bez stanowiska mogą stać w biurze. Po przerwie zwalniają miejsce dla kolejki. Przy rozstawianiu z magazynu każde ustawienie można zmienić przed zatwierdzeniem. Proponowane pierwsze miejsce zwykłego biurka jest w open space, kanapy i ekspresu w pokoju relaksu, stołu w salce, o ile pozwala na to układ.
- Dojścia są sprawdzane przy założeniu, że wszystkie obowiązkowe miejsca korzystania są zajęte. [Siatka biura](src/engine/grid.ts) rozróżnia miejsca z fotelem i zwykłe pola dostępu. Przy zmianie fotela trzeba najpierw wyjść na podłogę. Pracownik rezerwuje oba końce kroku, więc na żadnym z nich nie można ustawić nowego mebla ani fotela.
- W ścisku może ustąpić kolejno kilka osób, po jednej, bez przesuwania siedzących. Po 4 s zablokowania pojawia się ostrzeżenie. Czekanie w kolejce zachowuje kolejność zgłoszeń. Przy kilku równorzędnych miejscach decyduje odległość po siatce, a potem kolejność mebli.
- Pory wyjść na papierosa wynikają z identyfikatora osoby i liczby przerw. Przyjście i wyjście nie zwiększają liczników warunków pracy. Liczniki zachowują ciągłość między dniami do chwili poprawy odpowiedniego warunku.
- Oba biura w kampanii mają łazienkę. W środku może przebywać jedna osoba. Siku trwa 4 s, kupa 12 s. Po skorzystaniu z toalety pracownik myje ręce przez 3 s, jeśli w pomieszczeniu jest umywalka. Kliknięcie znacznika WC przybliża widok. Zwykle pracownik wychodzi raz dziennie, gdy WC się zwolni, i odzyskuje 10 punktów energii. Zdarzenie „Jelitówka w pracy” przy co najmniej dwóch pracownikach zwiększa częstotliwość wizyt całego zespołu do końca dnia. Pracownicy ustawiają się wtedy w kolejce i nie dostają premii do energii.
- Rano losowane są szansa i czas zdarzenia. Kiedy nadchodzi wylosowana pora, silnik sprawdza aktualne warunki i losuje zdarzenie, a potem ewentualny projekt. Zmiany procentowe dotyczą bieżącego zakresu i bieżącej ceny. Awaria kawy wyłącza wszystkie ekspresy do końca dnia. Przestój blokuje pracę, a zegar i ruch pozostają aktywne.
- Cel sprintu wybiera się o 9:00 przed porannym wejściem zespołu. Kolejność zaproszeń to Scrum Master, potem osoby z przydziałami w kolejności zatrudnienia. Zaproszeni na przerwie mogą wrócić do zarezerwowanego miejsca. Dodatkowe miejsca stojące są używane tylko w bezpiecznych przejściach. Z kilku stołów spotkanie wykorzystuje pierwszy dostępny. Utrata ostatniego stołu lub Scrum Mastera wyłącza karty, zachowując ich zestaw na przyszłość. Długość ceremonii jest zaokrąglana do kroku 0,1 s. Rozliczenie celu poprzedza sprawdzenie zwycięstwa po zamknięciu dnia.

### Odporność zapisu

- Baza IndexedDB `januszsoft-office-3d`, struktura bazy 2, format zapisu 1. Osobne klucze przechowują bieżącą grę, poprzedni różny zapis i początek bieżącego rozdziału. Przeprowadzka zapisuje stan nowej siedziby i punkt wznowienia w jednej transakcji. Starsze zapisy rozdziału 1 bez takiej kopii można wczytać, ale nie da się z nich odtworzyć początku rozdziału.
- Zapis następuje po ważnych poleceniach, decyzjach, zmianach faz, co 15 sekund rzeczywistych i po ukryciu karty. Sprawdzane są suma kontrolna, typy, limity liczbowe i spójność zależności. Przy uszkodzeniu gracz podejmuje decyzję o użyciu kopii lub zaczęciu od nowa.
- Przy wczytywaniu starszej rozgrywki osoba odcięta za fotelem trafia na najbliższe wolne przejście. Jeśli zapisano krok wprost między dwoma fotelami, silnik wyznacza drogę ponownie, zachowując przydział stanowiska.
- Wyłączność zapisu kontroluje unikalny wpis właściciela w transakcji IndexedDB. Web Locks i BroadcastChannel pomagają przejąć sesję. Bez Web Locks znacznik aktywności jest ważny 60 sekund. W razie braku dostępu do bazy można świadomie wybrać grę w pamięci, z utratą postępu po zamknięciu.
