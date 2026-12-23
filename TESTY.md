# Testy Sprint Happens!

## Jak odtworzyć sprawdzenia

Projekt był budowany na macOS, z Node.js 24.23.0, npm 11 i Playwright 1.66.1. Uruchom polecenia w katalogu źródłowym.

```sh
npm ci
npm run format:check
npm run typecheck
npm test
npm run portable
npm run test:e2e
```

`npm run portable` buduje też `dist/`. Testy przeglądarkowe uruchamiają własny serwer na interfejsie lokalnym, na porcie 5184 w Chrome i 5185 w WebKit. Używają pustych, izolowanych profili. Domyślnie potrzebny jest zainstalowany Google Chrome. W środowisku bez Chrome można zainstalować Chromium i wskazać je zmienną `PW_CHANNEL`. Dla WebKit dostępny jest osobny wariant mobilny.

```sh
npx playwright install chromium
PW_CHANNEL=chromium npm run test:e2e

npx playwright install webkit
PW_BROWSER=webkit npm run test:e2e
```

### Wybrane sprawdzenia

```sh
npm test -- replay foundation
npm test -- office needs scrum bathroom
npm test -- editor
PW_SCREEN=desktop SHOTS=1 npm run test:e2e -- editor.spec.ts
PW_SCREEN=pocket SHOTS=1 npm run test:e2e -- editor.spec.ts
PW_SCREEN=pocket npm run test:e2e -- layout.spec.ts office.spec.ts quality.spec.ts
BOARD_ONLY=1 BOT_LOG=1 npm run test:e2e -- route.spec.ts
BOARD_ONLY=0 PW_SCREEN=desktop npm run test:e2e -- route.spec.ts
BOARD_ONLY=1 PW_BROWSER=webkit PW_SCREEN=pocket npm run test:e2e -- route.spec.ts
PW_OFFLINE=1 BOARD_ONLY=1 PW_SCREEN=pocket BOT_LOG=1 npm run test:e2e -- route.spec.ts
PW_OFFLINE=1 BOARD_ONLY=1 PW_SCREEN=pocket PW_BROWSER=webkit BOT_LOG=1 npm run test:e2e -- route.spec.ts
PW_PORTABLE=1 PW_SCREEN=pocket BOT_LOG=1 npm run test:e2e -- route.spec.ts
PW_PORTABLE=1 PW_SCREEN=desktop BOT_LOG=1 npm run test:e2e -- route.spec.ts
PW_PORTABLE=1 PW_SCREEN=pocket PW_BROWSER=webkit BOT_LOG=1 npm run test:e2e -- route.spec.ts
npm test -- clearance mirror desk animation acting gestures viewport
SHOTS=1 npm run test:e2e -- locations.spec.ts orbit.spec.ts viewport.spec.ts tutorial.spec.ts
SERIES=72 npm run balance
```

`BOARD_ONLY=1` wybiera kampanię z poziomu biura, `BOARD_ONLY=0` ścieżkę przez zakładki. Domyślnie sprawdzane są obie. `BOT_LOG=1` wypisuje zgodność po każdym rozliczeniu. `SHOTS=1` zapisuje obrazy pod `test-results/views` lub `test-results-webkit/views`. Kolejne uruchomienie dla tej samej przeglądarki i rozmiaru czyści jej katalog wyników. Dodatkowe rozmiary kampanii, `PW_SCREEN=pocket` (320 × 568) i `PW_SCREEN=desktop` (1280 × 720), dodają do numeru portu 2 i mają osobne katalogi wyników.

## Edytor biur

- [editor.test.ts](tests/editor.test.ts) sprawdza zamykanie obrysów, marginesy przy działówkach i elewacjach, szablony obu biur, meble, rośliny, zmianę rozmiaru i odczyt plików. Symulacja obejmuje drogę pracownika do popielniczki i z powrotem.
- [editor3d.test.ts](tests/editor3d.test.ts) porównuje modele drzwi i podłoża z siatką, sprawdza prześwit, rośliny oraz kadr dla skrajnych proporcji działki. Dla każdego materiału mierzy wysokość działówek i elewacji, w tym skrzyżowania ścian i odcinki nad oknami oraz drzwiami. [clearance.test.ts](tests/clearance.test.ts) sprawdza również wysokości w obu gotowych biurach.
- W [editor.spec.ts](tests/browser/editor.spec.ts) kamera przechodzi przez kąt, przy którym górny fragment działówki znikał za tylną elewacją. Test śledzi ten sam punkt turkusowej ściany na trzech zrzutach z WebGL i porównuje kolor z tłem.
- [editor.spec.ts](tests/browser/editor.spec.ts) przechodzi od pustego trawnika przez ręcznie rysowane biuro w kształcie L do testu gry. Sprawdza też działki 5 × 5 i 48 × 48, wznowienie niezamkniętego obrysu, obsługę dotyku, cofanie, eksport JSON przy wyłączonej pamięci lokalnej, powrót do kampanii i działanie samodzielnego pliku HTML bez sieci.

## Łazienki

- [editor.test.ts](tests/editor.test.ts) sprawdza ręczne wydzielanie pokoju, przesuwanie i obracanie urządzeń, montaż lustra na wolnej ścianie, działanie bez umywalki oraz zachowanie planu po zmianie wymiarów i imporcie.
- [bathroom.test.ts](tests/bathroom.test.ts) obejmuje czas wizyt, mycie rąk, powrót do pracy, obsługę dwóch łazienek, ruch w wąskich przejściach i wznowienie kolejki w trakcie jelitówki. [vault.test.ts](tests/vault.test.ts) sprawdza odczyt starych zapisów z meblami przy dawnej ścianie.
- [clearance.test.ts](tests/clearance.test.ts) mierzy modele urządzeń po czterech obrotach, ostatni krok pracownika i położenie dłoni pod kranem w obu biurach. Promienie sprawdzają białe dno umywalki, wysokość odpływu i środek zamkniętej klapy. Dla obu rodzajów wizyt test śledzi ruch klapy, pauzę, wznowienie wizyty i niezależność drugiej toalety. Osobny test sprawdza odstęp między długimi włosami a klapą oraz płynność wstawania i obrotu w stronę umywalki.
- [editor3d.test.ts](tests/editor3d.test.ts) sprawdza przyleganie ceramiki i ramy lustra do obu stron działówki z każdego materiału.
- [mirror.test.ts](tests/mirror.test.ts) sprawdza geometrię odbicia w czterech kierunkach, oddzielne obrazy kilku luster, pomijanie niewidocznych tafli i wybieranie obiektów przed lustrem.
- [editor.spec.ts](tests/browser/editor.spec.ts) przechodzi od postawienia ścian i urządzeń do symulacji kolejki i mycia rąk. Wariant bez umywalki korzysta z tych samych drzwi. Osobny scenariusz porównuje widok 3D przed kliknięciem lustra, w zbliżeniu i po powrocie do poprzedniego kadru.
- W obu biurach kampanii [clearance.test.ts](tests/clearance.test.ts) sprawdza materiał i położenie kafelków przy podłodze, na wysokości lustra, w miejscu dawnej listwy i tuż pod sufitem.

### Wyniki po dodaniu łazienek, odbić i poprawkach widoczności działówek

Po przedłużeniu kafelków do sufitu przeszło 268 testów Vitest w 24 plikach oraz 10 scenariuszy Playwright dotyczących biur i kamery w Chrome.

Wcześniej przeszło 76 scenariuszy Playwright w Chrome. Na ekranach 320 × 568 i 1280 × 720 sprawdziliśmy dodatkowo po 17 scenariuszy edytora, lokacji i obsługi ekspresu.

W serii `SERIES=72 npm run balance` gracz testowy ukończył i wygrał wszystkie 72 kampanie. Mediana dnia zakończenia wyniosła 55. Silnik odczytał 5 843 zapisy. Przy ocenie kolejnych zleceń [gracz testowy](tests/player.ts) zostawia dzień odbioru na poprawki i nieplanowane przerwy zespołu. To wynik tej strategii dla ziaren od 1 do 72.

## Sprawdzenie kolizji

- [clearance.test.ts](tests/clearance.test.ts) mierzy wierzchołki widocznych brył Three.js. Sprawdza obrys pięciu rodzajów mebli po czterech obrotach, wyposażenie ścian i prześwit nad polami podłogi, drzwi i tarasu w trzech lokacjach. Pomija cienie, parę i poświaty.
- Przy drzwiach test mierzy położenie dłoni względem obu klamek przed ruszeniem skrzydła. Sprawdza też pauzę, pojedyncze odbicie sprężyny przy domykaniu i przejście przy prędkościach 1×, 2× i 4×. [office.test.ts](tests/office.test.ts) sprawdza wznowienie gestu po zapisie oraz wejście kolejnej osoby przez otwarte drzwi.
- Testy wykorzystują te same [sceny](tools/podglad/moments.json) co podgląd biur. Obejmują m.in. osiem sekund gestów przy tablicy, podnoszenie kubka po dojściu z boku, poduszkę między dwiema osobami oraz wstawanie i siadanie przy stoliku, biurku i stole konferencyjnym. Na trasie od stołu do ośmiu biurek i z powrotem co krok symulacji sprawdzamy odstępy między postaciami na różnych wysokościach.
- [office.test.ts](tests/office.test.ts) sprawdza zakaz przechodzenia przez fotel, rezerwację obu końców kroku i wyjście z ciasnej wnęki. [vault.test.ts](tests/vault.test.ts) odtwarza dawne zapisy z osobą odciętą za fotelem i krokiem bezpośrednio między fotelami.

### Wyniki po zmianach w kolizjach, przed dodaniem łazienek

Przeszły 162 testy Vitest w 20 plikach, w tym 27 testów geometrii i ruchu w `clearance.test.ts`. W serii `SERIES=72 npm run balance` gracz testowy wygrał wszystkie 72 kampanie. Silnik odczytał 6 372 zapisy. Najdłuższy zaobserwowany odcinek drogi do tego samego celu wynosił 30 s. Bot sprawdza ruch co 10 s czasu gry, więc wynik jest dolną granicą czasu dojścia.

W Chrome przeszło 66 scenariuszy Playwright. Dodatkowo kampania 3D z pliku `portable/Sprint Happens!.html` przy rozdzielczości 1280 × 720 i ziarnie 123 zakończyła się offline w 60. dniu. Wszystkie 61 rozliczeń, w tym jedno w garażu, zgadzało się ze stanem silnika. W `portable/Biura-3D.html` bez sieci otworzyły się wszystkie trzy lokacje.

## Wyniki wydania 1.4.0 sprzed zmian w kolizjach

Poniższe wyniki i [BALANS.csv](BALANS.csv) opisują pierwotne wydanie. Zmiana tras pracowników może wpływać na daty i wyniki finansowe kampanii.

| Sprawdzenie | Wynik |
| --- | --- |
| TypeScript w trybie ścisłym | Bez błędów |
| Vitest | 130 zaliczonych testów w 19 plikach |
| Playwright w Chrome | 66 z 66 scenariuszy |
| Playwright w mobilnym WebKit | 66 z 66 scenariuszy |
| Seria symulacji | 71 zwycięstw i 1 bankructwo. Wczytano 5 492 zapisy. |
| Pakiet | Wersja HTML działa bez sieci. W rozpakowanej PWA działają także adres w podkatalogu i odczyt 23 plików offline. |

### Przejście z gałęzi classic na main

Poza scenariuszami Playwright z tabeli powyżej sprawdzono zmianę wydania w Chrome i mobilnym WebKit. W obu przeglądarkach przeszły dwa warianty aktualizacji. Do powtórzenia tej próby potrzebne są produkcyjne pakiety z obu gałęzi i jeden adres serwera lokalnego.

1. Udostępnij pod `/` zawartość `dist/` z gałęzi [classic](https://github.com/tmkznk/sprint-happens/tree/classic) i zaczekaj, aż gra będzie gotowa offline.
2. Bez zmiany adresu, portu ani profilu przeglądarki podmień udostępniany pakiet na `dist/` z `main`. Odśwież kartę, aby przeglądarka wykryła aktualizację.
3. W pierwszej próbie wybierz **Zapisz i zaktualizuj**. W drugiej, zaczynając od czystego profilu, wybierz **Później**, zamknij wszystkie karty gry, a potem otwórz ją ponownie.
4. W obu próbach z menu głównego wybierz **Nowa gra**, a w kreatorze postaci **Załóż firmę**, żeby otworzyć prolog. Przyjmij pierwsze zlecenie, zapisz grę i po komunikacie **Gra gotowa offline** odłącz sieć. Po odświeżeniu i wybraniu **Kontynuuj** widoczny jest krok 2/8. Nowa gra używa własnej bazy zapisów.

### Menu główne

- [menu.spec.ts](tests/browser/menu.spec.ts) sprawdza pierwszą wizytę, FAQ, informacje o grze i powrót z kreatora bez utworzenia zapisu. Porównuje układ z zapisem i bez niego w pionie i poziomie. Na telefonie sprawdza, czy menu wypełnia ekran i nie uruchamia WebGL nawet po obrocie urządzenia. Na dużym ekranie sprawdza podgląd garażu i obu biur.
- Po powrocie z działającej symulacji test porównuje pełny zapis przed pobytem w menu i po nim. Sprawdza też błąd zapisu, ponowienie próby, edycję profilu i anulowanie nowej kampanii z zachowaniem kopii początku rozdziału.
- [tour.spec.ts](tests/browser/tour.spec.ts) sprawdza wycieczkę z menu głównego, także offline i bez dostępu do pamięci witryny. [update.spec.ts](tests/browser/update.spec.ts) sprawdza aktualizację ze stopki oraz odmowę przełączenia wersji po błędzie zapisu.

### Widok biura i samouczek

- [profile.spec.ts](tests/browser/profile.spec.ts) sprawdza brak opcji pominięcia prologu na ekranie startowym, w celu misji i menu gry. Po rozpoczęciu nowej gry, odświeżeniu strony i wybraniu **Kontynuuj** wraca pierwszy krok z wybranym profilem. [chapter.spec.ts](tests/browser/chapter.spec.ts) sprawdza też nową grę po bankructwie w starszym zapisie bez kopii, ponowienie rozdziału 2 i nową grę po epilogu.
- [garage.test.ts](tests/garage.test.ts) sprawdza, czy odejście którejkolwiek osoby przed oddaniem gotowego projektu uniemożliwia przeprowadzkę. [garage.spec.ts](tests/browser/garage.spec.ts) powtarza prolog po odejściu Pawła i sprawdza zachowanie imienia oraz nazwy firmy.
- Testy samego małego biura wczytują przygotowany zapis. [route.spec.ts](tests/browser/route.spec.ts) zaczyna od **Nowa gra** w menu głównym i przechodzi przez kreator postaci oraz wszystkie osiem kroków w garażu przed wejściem do biura.
- [tutorial.spec.ts](tests/browser/tutorial.spec.ts) rozwija i zwija opis pierwszej umowy w zakładce „Projekty” i na tablicy w biurze, a następnie otwiera opis Janusza. Na ekranach 320 × 568, 390 × 844 i 1280 × 800 porównuje położenie czterech krawędzi ramki z przyciskiem, także po przewinięciu. Porównuje też piksele tego samego fragmentu tekstu przed rozjaśnieniem sceny i po nim.
- [locations.spec.ts](tests/browser/locations.spec.ts) sprawdza widoczność zegara, brak banera w trzech lokacjach oraz nazwę spotkania nad stołem. [office.spec.ts](tests/browser/office.spec.ts) weryfikuje powiadomienie o odejściu, termin spłaty i przejście z salda do finansów. [quality.spec.ts](tests/browser/quality.spec.ts) sprawdza opis napraw i dostęp do odpowiedniej roli.

### Co sprawdzono w 3D

- [profile.spec.ts](tests/browser/profile.spec.ts) wybiera imię, nazwę firmy i wygląd postaci, odświeża grę w trakcie samouczka i sprawdza edycję profilu. Osobna próba sprawdza odczyt starego zapisu, anulowanie edycji i domyślne wartości pustych pól.
- [no-webgl.spec.ts](tests/browser/no-webgl.spec.ts) sprawdza komunikat i ponowienie próby po uruchomieniu gry bez WebGL 2. [graphics.spec.ts](tests/browser/graphics.spec.ts) sprawdza wczytanie gry w 3D oraz pauzę i odtworzenie biura z zachowaniem przydziałów po utracie kontekstu WebGL.
- [viewport.test.ts](tests/viewport.test.ts) sprawdza promieniami prześwit przez każdą kwaterę okna biurowego, garażowego oraz cztery szybki w bramie. Za szybami nie może być żadnej płyty ani ilustracji. Test śledzi cztery ściany i ich okna co 5° podczas pełnego obrotu. Sprawdza stałą wysokość, kolejność rysowania, zerowe krycie ścian od strony kamery, płynne odsłonięcie ścian w tle, przejście przez 0° oraz rzut z góry. Sprawdza też położenie zawiasów drzwi wewnętrznych, trafianie w pola poza środkowym kadrem i zachowanie wybranego zbliżenia przy zmianie orientacji telefonu.
- [viewport.spec.ts](tests/browser/viewport.spec.ts) przesuwa ekspres poza dawną krawędź widoku i otwiera go dotykiem. Sprawdza wymiary płótna pod interfejsem, dostęp do przycisków po zbliżeniu, ułożenie karty projektu i zegara oraz dostęp do oferty w poziomie na ekranach 844 × 390, 667 × 375 i 568 × 320.
- Test tła renderuje [clouds.svg](public/clouds.svg) i sprawdza, czy wszystkie widoczne piksele mają co najmniej osiem pikseli odstępu od granic ilustracji. W przeglądarce testuję też wyłączenie powielania tła.
- [desk.test.ts](tests/desk.test.ts) buduje model stanowiska i mierzy skrajne wierzchołki jego blatu, położenie klawiatury oraz kierunek fotela, pracownika i monitora. Sprawdza wspólną oś, prostokątny obrys wraz z drobną fazą krawędzi i styk klawiatury z blatem dla 0°, 90°, 180° i 270°. Osobny test sprawdza pięć rzędów klawiszy.
- [acting.test.ts](tests/acting.test.ts) sprawdza kontakt podeszew z podłogą w 240 kolejnych pozach modelu. Mierzy maksymalny ruch głowy, wysokość uniesienia buta i czas podparcia obiema stopami. Obejmuje start, zatrzymanie, zmianę kierunku oraz pauzę przy tempach 1×, 2× i 4×. Osobno kontroluje trajektorię i położenie kubka oraz papierosa względem ust.
- Przy obu długościach wizyty w WC test sprawdza chwyt paska, ruch ubrania i czas wyświetlania mozaiki. Przy wyjściu sprawdza krycie postaci na kolejnych etapach ostatniego kroku, na pauzie i po powrocie do biura.
- [animation.test.ts](tests/animation.test.ts) mierzy położenie stóp i stawów, sprawdza zmianę pozycji przy siadaniu i wstawaniu oraz ekrany dla różnych zadań. Obejmuje także wybór miejsca na znaczniki i ograniczenie rozdzielczości na dużych ekranach.
- [gestures.test.ts](tests/gestures.test.ts) i [orbit.spec.ts](tests/browser/orbit.spec.ts) sprawdzają obrót o pełne koło, pochylenie i rzut pionowy, gesty dwoma palcami, wybór postaci i mebli, oddzielenie przeciągania od dotknięcia oraz powrót do poprzedniego widoku. W trybie „Tylko biuro” sprawdzają przełączanie głębi ostrości, chowanie przycisków i odtwarzanie kamery na ekranach 320 × 568, 390 × 844, 844 × 390 i 1420 × 875.
- W oddzielnej próbie na komputerze z Apple M6 widok dużego biura w Chrome przy 1120 × 735 i skali 1× wyświetlił średnio około 60 klatek/s w dwóch seriach po 80 odrysowań (60,3 i 60,1 klatek/s). To pomiar wymuszonego odrysowania z aktywnym efektem głębi ostrości. Na ekranie 60 Hz gra może odświeżać animację marszu przy każdym odświeżeniu ekranu. Gdy wszyscy stoją lub siedzą, odrysowuje zwykle co drugą klatkę. Przy ograniczonym ruchu stosuje odstęp 95 ms. Pomija zbędne odrysowania na pauzie. Pomiar nie obejmuje telefonów.
- Do sprawdzenia aktualizacji użyłem też oryginalnego pakietu 1.3.0 i nowego pakietu 1.4.0 pod jednym adresem lokalnym. W obu przeglądarkach po odświeżeniu strony pojawiła się opcja aktualizacji w Ustawieniach. Gra zachowała zapis z planowania w 20. dniu (52 900 zł, 8 pracowników i 3 projekty) oraz kopię z przeprowadzki. W obu przeglądarkach sprawdziłem rozmiar sceny po aktualizacji, a po odłączeniu sieci otworzyłem „Tylko biuro” i widok z góry.

### Odtwarzanie paczki i podgląd lokacji

Z rozpakowanego archiwum projektu wykonałem czystą instalację pakietów z lokalnej pamięci npm, następnie `npm run portable` i `npm test`. Porównałem bajt po bajcie cały katalog `dist` i oba pliki `portable`. PWA z osobnego archiwum działała w lokalnym podkatalogu `/gry/sprint/`. Test obu przeglądarek po odłączeniu sieci sprawdził rozmiar i kod odpowiedzi dla każdego z 23 plików zapisanych w pamięci, wczytał zapis i przeszedł do następnego kroku samouczka.

Po wykonaniu `npm run portable` otworzyłem plik `portable/Biura-3D.html` w odizolowanych profilach bez dostępu do sieci. Sprawdziłem przełączanie lokacji i zbliżeń, obrót, pauzę, ukrycie i powrót sterowania, przysłonę, suwak pory dnia i kadr stanowiska (`Biura-3D.html#biurko`) po zmianie orientacji. Sprawdzane rozmiary obejmują 320 × 568, 568 × 320, 390 × 844 i 1396 × 890.

### Filmy w dokumentacji wizualnej

W sekcji „Prosto z biura” dostępne jest nagranie z prologu, `Prolog.mp4` (18 s, 450 klatek, 780 × 1688). Pokazuje rozwijanie i zwijanie zlecenia, przejście do karty Janusza i przydzielenie go do projektu. Jasny krąg oznacza dotknięcie ekranu.

W sekcji „Zespół w ruchu” odtworzyłem cały film i cztery ujęcia do wyboru. W Chrome i WebKit sprawdziłem rozmiar 1920 × 1080, czas trwania, zatrzymanie pozostałych nagrań, zapętlanie i przejście do samodzielnego pliku MP4. Dekoder H.264 sprawdził czasy i kolejność wszystkich 3120 klatek w pięciu plikach z animacjami. Nagrania pochodzą z silnika gry, ze sterowaną kamerą i kontrolowanym zegarem. Zbliżenie stóp od 3,5 do 7 s wykorzystuje połowę tempa symulacji.

| Nagranie | Czas | Klatki przy 60 kl./s |
| --- | ---: | ---: |
| `Animacje.mp4` | 26 s | 1560 |
| `Chod.mp4` | 7 s | 420 |
| `Kawa.mp4` | 6 s | 360 |
| `Praca.mp4` | 7 s | 420 |
| `Papieros.mp4` | 6 s | 360 |

### Czy biuro wystarcza do wygranej?

Test [route.spec.ts](tests/browser/route.spec.ts) wykonuje całą drogę od pierwszego włączenia po epilog. Powtarza decyzje testowego gracza przez przyciski i dotyk. Przeglądarka korzysta z kontrolowanego zegara z ograniczeniem 250 ms na klatkę. Test ustala powtarzalne ziarno 123. Nie wstawia zapisu do gry i nie zmienia stanu firmy. Po każdym rozliczeniu sprawdza w IndexedDB wszystkie pola świata, pauzę i zapamiętane tempo.

**Przy sterowaniu z biura obserwator DOM nie wykrył ani jednego otwarcia zakładki zarządzania.** Trasa prowadzi przez kopertę ze zleceniami, role na pasku projektu, „Skład”, „Dobierz”, ustawianie mebli po dotknięciu podłogi, rozpakowanie magazynu i oddawanie z paska. Po drodze pojawiają się krótkie karty wyboru, potwierdzenia, decyzje w zdarzeniach i Scrumie, podsumowania oraz przerywniki.

| Etap | Dzień | Saldo po kosztach | Reputacja | Projekty w tym etapie |
| --- | ---: | ---: | ---: | ---: |
| Garaż | 2 | — | — | 2 |
| Małe biuro | 12 | 93 100 zł | 67 | 6 |
| Duże biuro | 51 | 235 600 zł | 95 | 10 |

Po garażu licznik dni rusza od początku. W Chrome offline porównano 52 rozliczenia, w tym pierwszy dzień w garażu. Drugi dzień w garażu kończy się oddaniem projektu, bez kolejnego rozliczenia. W małym biurze Janusz i Paweł dostają biurka z garażu. [Test przeprowadzki](tests/browser/garage.spec.ts) sprawdza też własny profil gracza, wczytanie przed rozpakowaniem i po nim, przełączanie między sklepem a magazynem oraz bezpłatny przydział stanowisk. [Test kampanii](tests/campaign.test.ts) sprawdza, czy nierozpakowany ekspres dotrze do dużego biura.

### Pełna kampania offline

Wariant `PW_OFFLINE=1` dotyczy ścieżki z widoku biura. Test czeka na instalację pakietu PWA, odłącza sieć dla testowej przeglądarki jeszcze przed naciśnięciem „Do garażu” i ponownie otwiera stronę. Powtarza wczytanie przy obu przeprowadzkach i po wybraniu epilogu. Przy każdym otwarciu sprawdza tytuł właściwej karty fabularnej i odczyt ilustracji. Przed każdym odświeżeniem sprawdza również liczbę otwartych paneli. Wszystkie rozliczenia porównuje z silnikiem.

Przy ekranie 320 × 568 Chrome i mobilny WebKit dotarły do epilogu bez sieci. W każdym silniku wczytano cztery karty fabularne i potwierdzono zgodność wszystkich rozliczeń. Wariant `PW_PORTABLE=1` otwiera plik HTML bez serwera i powtarza tę samą trasę bez dostępu do sieci. Podczas tej partii liczba żądań HTTP i HTTPS wyniosła zero w obu przeglądarkach. W dodatkowej próbie w Chrome na ekranie 1280 × 720 gra z pliku HTML również dotarła do epilogu bez sieci. Całą kampanię rozegrano z widoku biura, z kartą projektu obok zegara.

### Zakres sprawdzeń

[route.spec.ts](tests/browser/route.spec.ts) porównuje punkty wznowienia po obu przeprowadzkach ze stanem silnika. W osobnej próbie gracz kończy prolog, urządza małe biuro, edytuje profil i bankrutuje. Po zamknięciu karty i ponownym otwarciu gry dwukrotnie korzysta z **Ponów rozdział 1**. Test sprawdza cały stan po wznowieniu oraz usunięcie kopii po rozpoczęciu nowej gry. [save.spec.ts](tests/browser/save.spec.ts) sprawdza odzyskanie obu rozdziałów po uszkodzeniu głównego zapisu.

| Obszar | Szczegóły |
| --- | --- |
| Czas i zapis | [foundation](tests/foundation.test.ts), [replay](tests/replay.test.ts) i [runtime](tests/runtime.test.ts) porównują wyniki przy 1×, 2× i 4×, wczytanie o 13:00, spotkanie, wybór karty, pauzę w tle i powrót bez naliczania czasu. |
| Ruch | [office](tests/office.test.ts) kontroluje współrzędne, obrót, wolne miejsca, dostęp i rezerwacje pól źródłowych oraz docelowych w każdym kroku całego dnia w zatłoczonym biurze. Są też próby mijania się w drzwiach, ustępowania kilku osób i omijania siedzących. |
| Ludzie i produkcja | [needs](tests/needs.test.ts) i [production](tests/production.test.ts) sprawdzają stawki, wydajność, ważenie ryzyka, testy, naprawy, premię PM, progi energii, kolejki, palenie, zmiany nastroju i odejścia. |
| Ekonomia | [foundation](tests/foundation.test.ts), [bot](tests/bot.test.ts) i [campaign](tests/campaign.test.ts) sprawdzają m.in. stawki, kary, reputację, rozliczenia, próg D+3, zachowanie firmy przy przeprowadzce i ponowienie rozdziału. Bot bez oddań bankrutuje. |
| Zdarzenia, samouczek i Scrum | [events](tests/events.test.ts), [garage](tests/garage.test.ts) i [scrum](tests/scrum.test.ts) obejmują 15 zdarzeń i 31 odpowiedzi, blokady, wszystkie kroki, miejsca przy stole, czas dojścia, cele sprintu, premie i 11 kart. |
| Treści | [content](tests/content.test.ts) sprawdza m.in. kompletność grup postaci, ofert i FAQ. Osobno porównano z oryginalnym dokumentem 864 wartości tekstowe z danych dodatków A–H, z pominięciem wewnętrznych identyfikatorów ról. Wszystkie znaleziono w oryginale. |
| Odtwarzanie i aktualizacja | [vault](tests/vault.test.ts), [save](tests/browser/save.spec.ts) i [update](tests/browser/update.spec.ts) sprawdzają błąd bazy, odzyskanie kopii, przejęcie drugiej karty, uruchomienie offline oraz przełączenie pakietu po zgodzie i udanym zapisie. |
| Dotyk, grafika, układ | [gestures](tests/gestures.test.ts) oraz scenariusze w [tests/browser](tests/browser/) sprawdzają gesty, wybór obiektów, odzyskanie widoku 3D po utracie WebGL i rozmiary od 320 × 568 do 1920 × 1080. Na ekranie 320 × 568 sprawdzono położenie znaczników, dostępność przycisku ustawień przy reputacji 100 i siedmiu saldach od −1 330 000 do 1 018 000 zł, przyjmowanie wszystkich 19 ofert bez przewijania oraz pojedyncze dotknięcie ekspresu, gdy karta otwiera się pod palcem. |

[quality.spec.ts](tests/browser/quality.spec.ts) ustawia osobną sytuację testową z czterema rolami technicznymi. Każda ma jeden błąd wykryty i jeden nadal ukryty. Dotknięcie licznika błędów pokazuje pracownika przy stanowisku i umożliwia uzupełnienie brakującej roli. Po usunięciu ostatniego znanego błędu znika oznaczenie, również po wczytaniu. Wskaźnik napraw uwzględnia wcześniej ukończone poprawki. [layout.spec.ts](tests/browser/layout.spec.ts) sprawdza przeniesienie podświetlenia z zakładki na przycisk skrótu w biurze, a następnie odzyskanie miejsca na grę po włączeniu zegara.

## Jak czytać wyniki balansu

Obecna seria `SERIES=72 npm run balance` zaczyna każdą kampanię w garażu. Test odczytuje zapis przed pierwszą przeprowadzką i po niej, a następnie rozstawia meble z magazynu. Przy planowaniu równoległych zleceń bot zakłada 78 pp DevOps dziennie. Jeśli Paweł ma w zespole backendowca z częstymi przerwami, przy obciążeniu powyżej 600 pp bot zatrudnia trzecią osobę do tej roli. Te decyzje dotyczą wyłącznie gracza testowego.

We wszystkich 72 próbach po wczytaniu do małego biura trafili założyciel i Paweł oraz komplet mebli. Bot wygrał 72 kampanie między 39. a 161. dniem, z medianą 54 dni. Test odczytał 6 086 zapisów. W próbie 35 odbudowa reputacji zajęła ponad 120 dni w dużym biurze, dlatego test daje na rozdział 2 do 180 dni. W samej grze nie ma limitu dni.

### Wcześniejsza seria od małego biura

[Wyniki 72 partii w CSV](BALANS.csv) są zapisem działania jednego algorytmu dla kolejnych ziaren od 1 do 72, zaczynając od małego biura. Gracz testowy zatrudnia specjalistów dla przyjętych ról, przenosi ich między umowami według terminów, korzysta z QA, unika zbyt wielu równoległych projektów i uruchamia Scrum. Nie widzi ukrytych błędów. Szczegóły zawierają [player.ts](tests/player.ts) i [series.test.ts](tests/series.test.ts).

- Zaliczył małe biuro 72 razy, w dniach 9–38. Mediana wyniosła 14 dni.
- Zakończył całą kampanię zwycięstwem w 71 z 72 partii. W wygranych partiach dzień zakończenia mieścił się w przedziale 39–73, z medianą 52 dni.
- W partii 54 firma zbankrutowała w dniu 37 z saldem −23 500 zł. Trzy projekty były nadal w toku. W tym sprawdzeniu bankructwo jest dozwolonym wynikiem ekonomicznym.
- Łącznie rozegrano 3 723 dni. Stan był sprawdzany po kolejnych dniach, w chwilach decyzji i podczas wybranych spotkań. Najdłuższy obserwowany odcinek drogi do jednego celu trwał 371 kroków, czyli 37,1 s. Próbkowanie co około 100 kroków daje dolną granicę czasu dojścia.

**Ograniczenia.** Wynik bota zależy od jednej strategii i nie przewiduje szans początkującego gracza. Testy dotyku i małych ekranów wykonano w przeglądarkach na komputerze. Pozostaje sprawdzenie na fizycznych telefonach, w tym wydajności i instalacji z właściwego docelowego adresu HTTPS. Testy PWA działały na lokalnych serwerach. Gra nie była publikowana w domenie produkcyjnej.
