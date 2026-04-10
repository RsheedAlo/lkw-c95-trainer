# Phase 2: Schritte 6 bis Ende ausgearbeitet

Diese Datei konkretisiert die restlichen Punkte nach den bereits definierten Schritten 1 bis 5.

## 6. Neue Lern-Queue fachlich definieren

### Ziel

Der Lernfluss soll sich nach echtem Lernen anfuehlen:

- unsichere Fragen kommen frueher
- falsche Fragen kommen bald nochmal
- sichere Fragen stoeren nicht dauernd
- der aktive Filter wird strikt eingehalten

### Grundprinzip

Die Queue ist keine starre Rotation mehr. Nach jeder Antwort wird sie fachlich neu bewertet.

### Session-Regeln fuer V1

1. Der aktive Filter bestimmt den Fragenpool.
2. Innerhalb dieses Pools werden Fragen nach Prioritaet sortiert.
3. Nach jeder Antwort wird die Prioritaet der aktuellen Frage neu berechnet.
4. Nach einer falschen Antwort soll dieselbe Frage nach wenigen anderen Fragen erneut erscheinen.
5. Nach einer richtigen Antwort soll die Frage weiter nach hinten wandern.

### Prioritaetsmodell

Fuer V1 reicht eine einfache, gut kontrollierbare Logik:

- hoechste Prioritaet:
  - Fragen aus niedrigen Stufen
  - Fragen mit letzter Antwort `wrong`
  - Fragen, die noch nie beantwortet wurden

- mittlere Prioritaet:
  - Fragen aus Stufe 1 bis 3 mit aelterer letzter Bearbeitung

- niedrige Prioritaet:
  - Fragen aus Stufe 4 und 5

### Verhalten nach Antwort

#### Bei richtiger Antwort

- Stufe steigt um 1
- Frage wird in der aktuellen Session weiter nach hinten einsortiert
- Wenn der aktuelle Filter die neue Stufe nicht mehr enthaelt, verschwindet die Frage sofort aus dieser Session

Beispiel:

- Filter `Stufe 0`
- Frage war Stufe 0 und wird richtig beantwortet -> Stufe 1
- Die Frage verschwindet aus dem aktuellen Pool

#### Bei falscher Antwort

- Stufe geht auf 0
- Wenn der aktuelle Filter Stufe 0 enthaelt, soll die Frage nach 2 bis 4 anderen Fragen wiederkommen
- Wenn der aktuelle Filter Stufe 0 nicht enthaelt, wird die Frage aus diesem Filter entfernt

### Konkrete Session-Regeln pro Filter

#### Filter `Alle`

- Reihenfolge:
  1. Stufe 0
  2. Stufe 1
  3. Stufe 2
  4. Stufe 3
  5. Stufe 4
  6. Stufe 5

- Innerhalb gleicher Stufe:
  - zuletzt falsch zuerst
  - dann nie beantwortete
  - dann aelteste `lastAnsweredAt`

#### Filter `Stufe 0`

- nur offene/unsichere Fragen
- zuletzt falsch zuerst
- danach nie beantwortete
- danach aelteste zuerst

#### Filter `Stufe 1` bis `Stufe 5`

- nur Fragen exakt dieser Stufe
- zuletzt falsch zuerst, falls fachlich noch moeglich
- sonst aelteste zuerst

#### Filter `Stufe 0-2`

- Stufe 0 vor 1 vor 2
- innerhalb der Stufe: zuletzt falsch zuerst, dann aelteste

#### Filter `Stufe 3-5`

- Stufe 3 vor 4 vor 5
- innerhalb der Stufe: aelteste zuerst

#### Filter `Zuletzt falsch`

- nur Fragen mit `lastResult = wrong`
- neueste Fehler zuerst
- wird eine Frage spaeter richtig beantwortet, faellt sie aus dieser Ansicht heraus

### Naechste-Frage-Regel

Die App soll nicht mehr einfach zyklisch rotieren.

Stattdessen:

- Nach Antwort wird die Queue neu aufgebaut
- Die naechste Frage ist immer das Element mit der hoechsten Prioritaet im aktuellen Filter

### Zusatz fuer spaeter

Moeglicher spaeterer Ausbau:

- kurze Session-Ziele
- adaptiver Zufallsanteil
- haeufiger Fehlerfokus

## 7. Neue UI-Struktur planen

### Ziel

Die App soll einfach, klar und mobil benutzbar sein.
Die aktuelle Karte bleibt als Kern bestehen, aber die Struktur wird lernorientierter.

### Zielaufbau der Startansicht

#### Bereich A: Kopfzeile

- Titel `LKW Trainer`
- kleiner Untertitel
- Thema-Auswahl
- Reset

Der bisherige Modus-Dropdown wird spaeter zugunsten eines klareren Lernbereichs ersetzt oder deutlich vereinfacht.

#### Bereich B: Lernbereich / Stufenwahl

- klickbare Filter-Chips oder Kacheln
- mindestens:
  - `Alle`
  - `Stufe 0`
  - `Stufe 1`
  - `Stufe 2`
  - `Stufe 3`
  - `Stufe 4`
  - `Stufe 5`
  - `Stufe 0-2`
  - `Stufe 3-5`
  - `Zuletzt falsch`

- jede Auswahl zeigt die Anzahl der Fragen
- aktive Auswahl klar markiert

#### Bereich C: Lernuebersicht

- sichtbare Verteilung ueber Stufe 0 bis 5
- z. B. als Kacheln oder kompakte Balken
- optional ein Progress-Bereich `Sicher` vs `Offen`

#### Bereich D: Fragekarte

- klare Frage
- sichtbares Stufen-Badge
- Antworten gross klickbar
- direktes Feedback nach Antwort
- sichtbare Stufenveraenderung

#### Bereich E: Hilfebereich

- `Zuletzt falsch`
- spaeter optional `Heute gelernt`

### Grundsatz fuer die UI

Weniger Dropdowns, mehr direkte Auswahl.

## 8. Statusanzeige pro Frage definieren

### Ziel

Jede aktuelle Frage soll sofort einordenbar sein.

### Muss sichtbar sein

- `Frage X`
- `Thema/Ziffer`
- `Stufe N`

### Nach Antwort muss sichtbar sein

- `Richtig` oder `Falsch`
- alte Stufe -> neue Stufe
- korrekte Antwort

Beispiele:

- `Richtig. Stufe 2 -> 3`
- `Falsch. Stufe 4 -> 0`

### Soll sichtbar sein

- `Zuletzt falsch` oder `Zuletzt richtig`
- `Richtig beantwortet: N`
- `Falsch beantwortet: M`

### Nice-to-have

- `Noch nie beantwortet`
- `Schon 3x richtig`

## 9. Statistikbereich neu spezifizieren

### Ziel

Die Statistik soll Lernstatus zeigen, nicht nur technische Zahlen.

### Pflichtwerte fuer V1

- Fragen im aktuellen Filter
- Anzahl Stufe 0
- Anzahl Stufe 1
- Anzahl Stufe 2
- Anzahl Stufe 3
- Anzahl Stufe 4
- Anzahl Stufe 5

### Zusammenfassende Kennzahlen

- `Offen`: Anzahl Stufe 0
- `Im Aufbau`: Anzahl Stufe 1 bis 3
- `Sicher`: Anzahl Stufe 4 bis 5

### Darstellungsregeln

- Stufen immer als Zahl plus Label
- nicht nur Farben verwenden
- Zahlen gross, Labels klar

### Statistik im Filterkontext

Empfehlung fuer V1:

- Die Hauptzahlen beziehen sich auf das aktuell gewaehlte Thema
- Die Stufenverteilung zeigt den Zustand innerhalb dieses Themas

Optional spaeter:

- zusaetzlich globale Gesamtstatistik

## 10. Bereich `Zuletzt falsch` und optionale Wiederholungsbereiche planen

### Pflichtbereich fuer V1

`Zuletzt falsch`

### Inhalt

- Liste der Fragen, deren letzte Antwort `wrong` war
- sortiert nach `lastAnsweredAt` absteigend
- Anzeige von:
  - Fragennummer
  - kurzer Fragetext-Ausschnitt
  - Stufe

### Verhalten

- Ein Klick auf einen Listeneintrag laedt genau diese Frage
- Wird die Frage spaeter richtig beantwortet, verschwindet sie aus dieser Liste

### Listenlaenge

Empfehlung:

- auf 5 bis 10 Eintraege begrenzen
- bei Bedarf `Mehr anzeigen` spaeter

### Optional fuer spaeter

- `Heute gelernt`
- `Fast geschafft` fuer Stufe 4

## 11. Begriffe fuer deinen Vater vereinfachen

### Ziel

Die App muss ohne technische Sprache funktionieren.

### Verbindliche Begriffe fuer die UI

- `Box` wird komplett ersetzt durch `Stufe`
- `bad`/`ok` wird nie sichtbar
- `Faellig` wird fuer V1 nicht als Hauptbegriff verwendet

### Empfohlene sichtbare Labels

- `Neu`
- `Im Aufbau`
- `Fast sicher`
- `Sicher`
- `Zuletzt falsch`
- `Jetzt lernen`
- `Nochmal ueben`

### Sprachstil

- kurze Saetze
- grosse Klarheit
- kein Fachjargon

## 12. Mobile Bedienung mitdenken

### Ziel

Dein Vater soll die App gut am Handy nutzen koennen.

### Pflichtanforderungen

- grosse Touch-Flaechen
- deutliche Abstaende zwischen Buttons
- gute Schriftgroesse
- keine ueberladenen Bereiche
- horizontale Filter muessen umbrechen oder scrollen, aber bedienbar bleiben
- Feedback muss ohne Scrollen moeglichst direkt sichtbar sein

### Speziell fuer die Fragekarte

- Antwortbuttons vollbreit
- klare visuelle Trennung zwischen Antworten
- sichtbare Farben plus Text

## 13. Umsetzungsreihenfolge fuer den Code festlegen

### Reihenfolge

1. Datenmodell und Migrationsfunktion bauen
2. Alte `box`-Verwendung durch `level` ersetzen
3. 7-Tage-Reset entfernen
4. Filtermodell und Filter-UI einbauen
5. neue Queue-/Session-Logik bauen
6. Statistikbereich auf Stufen umstellen
7. Fragekarte um Stufen- und Statusinfos erweitern
8. Bereich `Zuletzt falsch` einbauen
9. UI-Texte vereinfachen
10. Mobile und visuelle Feinarbeit
11. manuelle Tests und Bugfixes

### Warum diese Reihenfolge

- Erst die Daten und Regeln
- dann die Navigation und Queue
- dann Sichtbarkeit und UX

## 14. Testfaelle vorab definieren

### Pflicht-Testfaelle

1. Neue Frage startet auf Stufe 0
2. Richtige Antwort auf Stufe 0 macht Stufe 1
3. Richtige Antwort auf Stufe 4 macht Stufe 5
4. Richtige Antwort auf Stufe 5 bleibt Stufe 5
5. Falsche Antwort auf Stufe 3 macht Stufe 0
6. Falsche Antwort auf Stufe 0 bleibt Stufe 0
7. Filter `Stufe 0` zeigt nur Stufe-0-Fragen
8. Filter `Stufe 3-5` zeigt nur 3 bis 5
9. Filter `Zuletzt falsch` zeigt nur Fragen mit letzter falscher Antwort
10. Frage verschwindet aus `Zuletzt falsch`, wenn sie spaeter richtig beantwortet wird
11. Bei Filter `Stufe 0` verschwindet eine richtig beantwortete Frage nach dem Aufstieg auf Stufe 1
12. Bei falscher Antwort wird die Frage im passenden Filter schnell wieder relevant
13. Bestehender Altfortschritt wird migriert statt verworfen
14. Reset loescht nur Lernstaende, nicht die Fragedaten
15. Mobile Darstellung bleibt benutzbar

### Manuelle Pruefung

- Chrome Desktop
- Chrome/Android DevTools Mobile View
- falls moeglich echtes Handy

## 15. Hosting-Entscheidung als eigener Schritt einplanen

### Ziel

Die App soll gratis unter einer URL verfuegbar sein, damit dein Vater sie direkt im Browser oeffnen kann.

### Anforderungen an das Hosting

- kostenlos
- statische Website ausreichend
- einfaches Update
- HTTPS
- funktioniert mit lokalem `localStorage`
- moeglichst wenig Wartung

### Beste Option fuer dieses Projekt

Empfehlung: `GitHub Pages`

### Warum GitHub Pages hier gut passt

- gratis
- perfekt fuer statische HTML/CSS/JS-Projekte
- einfache URL
- Updates direkt aus dem Repo moeglich
- kein Backend noetig

### Alternative

`Cloudflare Pages`

Auch gut, aber fuer dieses Projekt bringt es aktuell keinen klaren Vorteil gegenueber GitHub Pages.

### Entscheidung

Fuer V1 planen wir Deployment auf `GitHub Pages`.

## 16. Deployment-Vorgehen festlegen

### Empfohlenes Vorgehen

1. Code im bestehenden Repo fertigstellen
2. pruefen, ob alles als statische Seite laeuft
3. Repo zu GitHub pushen
4. `GitHub Pages` auf den Hauptbranch oder `docs`/`root` aktivieren
5. oeffentliche URL testen
6. URL an deinen Vater geben

### Wichtiger Hinweis zu lokalem Fortschritt

Der Lernstand bleibt im Browser deines Vaters gespeichert.

Das bedeutet:

- auf seinem Handy bleibt sein Fortschritt erhalten
- auf einem anderen Geraet waere der Fortschritt getrennt

Das ist fuer V1 voellig ok und spart uns Backend-Kosten.

## 17. Umsetzungsphasen nach Prioritaet

### Muss fuer Version 1

- neues Stufenmodell sichtbar
- Migration von Altfortschritt
- Filter fuer Stufen
- bessere Queue
- sichtbares Feedback mit Stufenwechsel
- Statistik je Stufe
- Bereich `Zuletzt falsch`
- mobile Nutzbarkeit

### Sollte

- freundlichere Labels je Stufe
- klickbare Fehlerliste
- kompakter Bereich `Sicher / Offen`

### Kann

- Tagesziel
- `Heute gelernt`
- Markierung `schwierig`
- spaetere Wiederholungslogik mit Zeitabstaenden

## Zusammenfassung der finalen Richtung

Die App wird von einer einfachen Fragenanzeige mit technischer Box-Logik zu einem klaren Lerntrainer mit:

- sichtbaren Stufen 0 bis 5
- gezielter Auswahl nach Lernstand
- nachvollziehbarer Fehleranzeige
- besserem Session-Fluss
- einfacher Sprache
- kostenloser URL ueber GitHub Pages

