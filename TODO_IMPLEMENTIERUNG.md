# TODO Implementierung

## Phase A: Fundament

- Fortschrittsmodell von `box` auf `level` umstellen
- Migrationslogik fuer bestehende `localStorage`-Daten bauen
- neue Felder einfuehren:
  - `level`
  - `lastAnsweredAt`
  - `lastResult`
  - `correctCount`
  - `wrongCount`
  - `lastLevelChangeAt`
- verstecktes 7-Tage-Reset entfernen

## Phase B: Lernlogik

- verbindliche 5-Stufen-Regeln einbauen
- Filtermodell definieren und im Code abbilden
- Queue nach Prioritaet statt Rotation aufbauen
- nach jeder Antwort Queue neu berechnen
- falsche Fragen in derselben Session schneller wiederkommen lassen

## Phase C: UI-Struktur

- Modus-Dropdown durch klare Lernbereichsauswahl ersetzen oder stark vereinfachen
- klickbare Filter-Chips/Kacheln fuer:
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
- aktive Auswahl klar markieren

## Phase D: Fragekarte

- `Stufe` prominent anzeigen
- Antwortfeedback aufwerten:
  - `Richtig. Stufe X -> Y`
  - `Falsch. Stufe X -> 0`
- letzte Antwort sichtbar machen
- optional Anzahl richtig/falsch pro Frage anzeigen

## Phase E: Statistik und Hilfebereiche

- Statistik auf Stufen 0 bis 5 umstellen
- Kennzahlen `Offen`, `Im Aufbau`, `Sicher` ergaenzen
- Bereich `Zuletzt falsch` einbauen
- Eintraege in `Zuletzt falsch` klickbar machen

## Phase F: Sprache und Mobile

- technische Begriffe ersetzen:
  - `Box` -> `Stufe`
  - `Faellig` -> einfache Begriffe
- Buttons und Antworten mobilfreundlich vergroessern
- Layout fuer kleine Displays pruefen und schliessen

## Phase G: Tests

- Stufenwechsel manuell pruefen
- Filter pruefen
- `Zuletzt falsch` pruefen
- Migration alter Lernstaende pruefen
- Reset pruefen
- Handy-Ansicht pruefen

## Phase H: Hosting

- Projekt fuer statisches Deployment bereithalten
- GitHub-Repo fuer Deployment verwenden
- GitHub Pages aktivieren
- oeffentliche URL testen
- URL an den Vater weitergeben

