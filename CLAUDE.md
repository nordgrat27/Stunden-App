# Meine Stunden – Web-App (PWA) fürs iPhone
Stunden für zwei Jobs eintragen. Kein Build, keine Pakete, kein Server: nur HTML, CSS, JS. Sprache im Code: Deutsch.

## Dateien
- `index.html` Gerüst + Sicherheits-Sperre (CSP) · `style.css` Aussehen, Farben ganz oben · `app.js` alles andere (7 Abschnitte)
- `sw.js` offline · `manifest.webmanifest`, `icon-*.png` Home-Bildschirm

## Feste Regeln
- Privatsphäre: keine fremden Skripte, kein Tracking, kein Server. CSP nicht lockern. Keine persönlichen Daten (Gehalt, Firmennamen) in den Code.
- Daten liegen in localStorage unter `stunden-app-v1`. Format ändern = alte Daten umwandeln, nie verwerfen.
- Backups sind mit Passwort verschlüsselt (AES-GCM, PBKDF2). Passwort nie speichern. `RUNDEN` nicht ändern, sonst gehen alte Backups nicht mehr auf.
- Zeit intern in Minuten, Geld in Cent.
- Einfach halten: Eintragen in zwei Tipps, beide Jobs getrennt.

## Rechenregeln
- Job a (festes Gehalt): Soll je Woche, angebrochene Wochen anteilig nach Kalendertagen. Minus zählt erst nach Wochenende, Plus sofort. Startwert (`vorMin` bis `vorBis`) ist ein Block bis zum Sonntag jener Woche. Gehalt anteilig nach Kalendertagen.
- Job b (Minijob): Grenze pro Jahr in `GRENZE`. Was drüber liegt, wird Guthaben und füllt den nächsten Monat auf. Jeder Eintrag merkt sich seinen Stundenlohn.

- Übersicht: große Zahl = Gehalt + ausgezahlte Skischule im Monat; „noch offen“ = Wert der Plusstunden + Guthaben Job b. Kommende Monate zeigen 0, bis sie anfangen.
- Aufteilung alt/neu (`teileA`, `teileB`, Kasten `teile`): nur Anzeige, ändert nie Stunden oder Geld. Job a: Woche zählt zum Monat ihres Sonntags, Auszahlungen bauen die ältesten Monate zuerst ab. Job b: ältestes Guthaben wird zuerst ausgezahlt, der Balken zählt es im neuen Monat mit. `D.teileAuf` = Kasten offen oder zu.
- iPhone: Dateiauswahl muss fest im DOM hängen, sonst kommt kein `change`-Ereignis.

## Stempeluhr und Kalender
- `D.stempel` = Schalter pro Job. An: Start/Pause/Stopp, aus: Eintragen von Hand. `D.uhr` = laufende Uhr, nur Uhrzeiten in Minuten seit Mitternacht (App darf zu sein).
- `D.plan` = geplante Schichten, eine pro Job und Tag. Sie zählen nie bei Stunden oder Geld, erst ein Eintrag zählt.
- Uhr über Mitternacht: nie raten, nach dem Ende fragen.
- Übersicht zeigt oben nur eine Karte (Uhr, vergessene, heutige oder nächste Schicht) und pro Job einen Knopf. Seltenes steht auf der Job-Seite unter „Mehr“. So lassen, sonst wird es unübersichtlich.
- Stunden immer als h:mm zeigen (`std`), Eingabefelder nehmen 8:43 und 8,72.

## Stundenzettel (PDF)
- `pdf()` schreibt die Datei selbst, ohne Bibliothek (A4, Helvetica, WinAnsi). Nur ein Job pro Zettel, kein Gehalt. Job a: „aus Vormonaten“ = Endstand des letzten Zettels. Der Name (`D.name`) liegt nur in den Daten, nie im Code.

## Online
GitHub Pages, Branch `main`. Commit + Push = live. Alles im Repository ist öffentlich.

## Testen
`python3 -m http.server` im Ordner, dann http://localhost:8000
