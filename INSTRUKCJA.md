# BALANCE. 1.6.0

Osobisty asystent finansowy na iPhone'a. Działa bez konta, bez serwera i po instalacji także bez internetu.

## Wdrożenie na GitHub Pages

1. Utwórz na GitHubie publiczne repozytorium, na przykład `balance`.
2. Wgraj do niego całą zawartość paczki z zachowaniem folderów `css`, `fonts`, `icons`, `img`, `js`, `ocr` i `pdf`.
3. Wejdź w Settings, potem Pages. Jako źródło wybierz gałąź `main` i folder `/ (root)`.
4. Po kilku minutach aplikacja będzie dostępna pod adresem `https://nazwa-konta.github.io/balance/`.

W repozytorium jest tylko kod. Transakcje i salda nigdy tam nie trafiają.

## Instalacja na iPhonie

1. Otwórz adres aplikacji w Safari.
2. Dotknij ikony udostępniania i wybierz „Do ekranu początkowego”.
3. Otwórz aplikację z ikony i dopiero wtedy wpisz swoje dane. Safari i zainstalowana aplikacja mają osobne dane.

## Historia z banku

1. Pobierz w banku historię konta jako CSV lub PDF.
2. W aplikacji otwórz Transakcje i dotknij ikony pliku ze strzałką.
3. Wybierz konto i plik, sprawdź listę i saldo, a potem zapisz.

Aplikacja porównuje pozycje z wpisami ręcznymi, wcześniejszymi plikami, przelewami i płatnościami cyklicznymi. Gdy nie ma pewności, pyta. Możesz też wczytać zrzuty ekranu z listą transakcji, także kilka naraz. Odczyt ze zdjęcia bywa mniej dokładny, dlatego każdą pozycję można poprawić przed zapisaniem.

Wszystko jest odczytywane tylko w telefonie. Skany PDF i pliki Excela nie są obsługiwane.

## Kopia zapasowa

1. Wejdź w Ustawienia, a potem w „Dane i kopie zapasowe”.
2. Wybierz „Zapisz kopię” albo „Kopia z hasłem” i zapisz plik w aplikacji Pliki lub w iCloud.
3. Aby odtworzyć dane, wybierz „Wczytaj kopię”. Zobaczysz zawartość pliku, zanim cokolwiek się zmieni.

Zapisuj kopię co najmniej raz w miesiącu. Usunięcie ikony aplikacji usuwa też jej dane.

## Aktualizacja

Po wgraniu nowych plików aplikacja pokaże komunikat „Jest nowa wersja”. Aktualizacja zmienia tylko kod, a dane zostają w telefonie.

## Co działa

- **Transakcje:** wydatki, przychody, zwroty, przelewy, wpłaty i wypłaty z oszczędności, podział na kategorie, tagi, wyszukiwanie, filtry, zbiorcza zmiana kategorii.
- **Szybkie dodawanie:** tekst (na przykład „Wczoraj paliwo 200 zł”) oraz odczyt paragonu ze zdjęcia.
- **Plan:** portfele, budżety, cele, płatności cykliczne, kalendarz, lista zakupów.
- **Analiza:** wykresy, zmiany w zachowaniach, prognozy w trzech scenariuszach, osiem symulatorów, raporty tygodniowe, miesięczne i roczne.
- **Asystent lokalny:** rekomendacje z faktem, liczbami, znaczeniem, działaniem, efektem i ograniczeniami.
- **Wspólne wydatki:** podział kosztów i rozliczenie z partnerem.
- **Bezpieczeństwo:** blokada PIN, ukrywanie kwot, kopie szyfrowane hasłem, automatyczne kopie przed nadpisaniem.

Budżet dzienny, charakter wydatków, ocena zakupów i pytanie „Czy mogę sobie pozwolić?” są domyślnie wyłączone. Włączysz je w Ustawieniach, w sekcji „Dodatkowe funkcje”.

## Ograniczenia

- Aplikacja nie wysyła powiadomień, gdy jest zamknięta. Alerty są widoczne po jej otwarciu.
- PIN zasłania ekran, ale nie szyfruje bazy danych w telefonie.
- Dane są na jednym urządzeniu i nie synchronizują się.
- Salda są poprawne tylko wtedy, gdy zapisujesz wszystkie transakcje.
- Rozmowa z Claude nie działa w zainstalowanej aplikacji. Zamiast niej można skopiować zanonimizowany raport.
- Pierwszy odczyt paragonu wymaga internetu, a wynik trzeba sprawdzić.
- Prognozy są szacunkami. Wiarygodne stają się po około 12 tygodniach zapisywania transakcji.

## Budowa

| Plik | Zadanie |
|---|---|
| `js/core.js` | kwoty w groszach, daty, teksty |
| `js/db.js` | baza IndexedDB, wersje i migracje |
| `js/calc.js` | wszystkie obliczenia finansowe |
| `js/assist.js` | lokalny asystent i alerty |
| `js/state.js` | stan aplikacji, zapis i cofanie zmian |
| `js/views-*.js` | ekrany |
| `js/backup.js` | kopie JSON, szyfrowanie, CSV |
| `sw.js` | praca bez internetu i aktualizacje |

Odczyt paragonów korzysta z programu Tesseract (licencja w folderze `ocr`), kroju Figtree i ikon Phosphor.
