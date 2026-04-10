# Phase 1: Schritte 1 bis 5 ausgearbeitet

Diese Datei konkretisiert die ersten 5 Arbeitsschritte vor der eigentlichen Implementierung.

## 1. Bestehende Daten- und Statuslogik sauber aufnehmen

### Aktueller Stand im Code

Die App speichert den Lernfortschritt pro Frage in `localStorage` unter:

- `lkwTrainer.progress.v1`

Das aktuelle Objekt pro Frage hat faktisch diese Struktur:

```js
{
  box: number,
  lastAnswered: number,
  lastResult: "ok" | "bad" | null
}
```

Relevante Fundstellen:

- Laden des Fortschritts: `app.js`
- Update nach Antwort: `app.js`
- 7-Tage-Reset: `app.js`

### Aktuelles Verhalten

- Neue Fragen haben implizit `box = 0`
- Richtige Antwort erhoeht `box` um 1 bis max. 5
- Falsche Antwort setzt `box` auf 0
- `lastAnswered` wird bei jeder Antwort aktualisiert
- `lastResult` wird mit `ok` oder `bad` gesetzt
- Nach mehr als 7 Tagen wird eine Frage beim Laden still auf `box = 0` gesetzt

### Probleme im aktuellen Modell

1. `box` ist fachlich ok, aber UI-seitig der falsche Begriff.
2. Es fehlen Lernmetriken wie:
   - Anzahl richtig
   - Anzahl falsch
   - Verlauf/letzte Aenderung
3. Fehlerfragen sind nur indirekt ueber `lastResult` erkennbar und nicht als eigener Lernbereich nutzbar.
4. Die Datenstruktur ist zu knapp, um eine gute Lernhistorie und klare UI zu bauen.

### Entscheidung fuer Schritt 1

Der bestehende Status bleibt die Migrationsbasis, wird aber fachlich ersetzt durch ein klareres Modell mit `level` statt `box`.

## 2. Ziel-Datenmodell fuer den Lernfortschritt festlegen

### Ziel

Der Fortschritt pro Frage soll so gespeichert werden, dass die App damit:

- die aktuelle Stufe anzeigen kann
- richtige/falsche Historie sichtbar machen kann
- Fehlerfragen filtern kann
- Statistiken je Stufe bauen kann
- kuenftig eine bessere Session-Logik steuern kann

### Neues Zielmodell

```js
{
  level: number,                  // 0..5
  lastAnsweredAt: number,         // Unix timestamp in ms
  lastResult: "correct" | "wrong" | null,
  correctCount: number,           // gesamte richtige Antworten
  wrongCount: number,             // gesamte falsche Antworten
  lastLevelChangeAt: number       // wann die Stufe zuletzt geaendert wurde
}
```

### Begruendung je Feld

- `level`
  Zentrale Lernstufe fuer die UI und Filterung.

- `lastAnsweredAt`
  Noetig fuer Sortierung, "zuletzt falsch", "zuletzt gelernt" und spaetere Auswertungen.

- `lastResult`
  Einfaches Signal fuer die letzte Antwort.

- `correctCount`
  Hilfreich fuer Motivation, Statistik und moegliche spaetere Hinweise wie "schon 4x richtig".

- `wrongCount`
  Wichtig, um schwere Fragen erkennbar zu machen.

- `lastLevelChangeAt`
  Saubere Basis, falls wir spaeter Session-Hinweise oder Sortierung nach frischen Aenderungen brauchen.

### Nicht in Phase 1 aufnehmen

Diese Felder sind moeglich, aber fuer jetzt nicht notwendig:

- `streakCorrect`
- `isHard`
- `sessionCorrect`
- `sessionWrong`

### Migrationsregel

Wenn ein alter Fortschrittseintrag vorliegt:

```js
{
  box,
  lastAnswered,
  lastResult
}
```

wird er in folgendes Modell uebernommen:

```js
{
  level: clamp(box, 0, 5),
  lastAnsweredAt: lastAnswered || 0,
  lastResult: lastResult === "ok" ? "correct" : lastResult === "bad" ? "wrong" : null,
  correctCount: lastResult === "ok" ? 1 : 0,
  wrongCount: lastResult === "bad" ? 1 : 0,
  lastLevelChangeAt: lastAnswered || 0
}
```

### Wichtige Einschraenkung der Migration

Alte Daten enthalten keine echte Historie. Deshalb koennen `correctCount` und `wrongCount` nicht rueckwirkend korrekt rekonstruiert werden. Fuer migrierte Altfaelle akzeptieren wir bewusst eine minimale Startabbildung.

## 3. Alte Box-Logik fachlich auf das neue Stufenmodell abbilden

### Verbindliche Lernlogik

Es gibt 6 Stufen:

- Stufe 0
- Stufe 1
- Stufe 2
- Stufe 3
- Stufe 4
- Stufe 5

### Regeln

- Jede neue Frage startet auf Stufe 0
- Richtig auf Stufe 0 -> Stufe 1
- Richtig auf Stufe 1 -> Stufe 2
- Richtig auf Stufe 2 -> Stufe 3
- Richtig auf Stufe 3 -> Stufe 4
- Richtig auf Stufe 4 -> Stufe 5
- Richtig auf Stufe 5 -> bleibt Stufe 5
- Falsch auf Stufe 0 -> bleibt Stufe 0
- Falsch auf Stufe 1 bis 5 -> Stufe 0

### Fachliche Interpretation der Stufen

- `0`: neu oder unsicher
- `1`: einmal richtig
- `2`: im Aufbau
- `3`: schon recht stabil
- `4`: fast sicher
- `5`: sicher

### UI-Regel

Intern darf der Code mit `level` arbeiten. In der sichtbaren UI wird immer `Stufe` gesagt, nicht `Box`.

### Antwortfeedback-Regel

Nach jeder Antwort muss die UI fachlich genau anzeigen:

- vorherige Stufe
- neue Stufe
- richtig oder falsch

Beispiele:

- `Richtig. Stufe 0 -> 1`
- `Falsch. Stufe 3 -> 0`

## 4. Versteckte oder verwirrende Logik entfernen/ersetzen

### Aktuelle Sonderlogik

Beim Laden der App werden Fragen nach mehr als 7 Tagen automatisch auf `box = 0` zurueckgesetzt.

### Problem

Das ist fuer den Nutzer nicht sichtbar und fuehrt zu einem unklaren Lernmodell:

- Frage war gestern scheinbar "gut gelernt"
- heute ist der Fortschritt ohne klare Erklaerung weg

Gerade fuer deinen Vater ist das unnoetige Komplexitaet.

### Entscheidung fuer Version 1

Das automatische 7-Tage-Reset wird entfernt.

### Begruendung

Version 1 braucht ein einfaches mentales Modell:

- richtig = +1 Stufe
- falsch = zurueck auf 0

Ohne versteckte Zeitlogik ist der Fortschritt besser nachvollziehbar.

### Hinweis fuer spaeter

Wenn wir spaeter echte Wiederholungsabstaende wollen, sollte das als sichtbares Feature gebaut werden, nicht als stilles Zuruecksetzen.

## 5. Neue Filter- und Auswahlregeln definieren

### Ziel

Der Nutzer soll steuern koennen, welche Fragen er gerade lernen will.

Nicht technisch, sondern lernorientiert.

### Pflicht-Filter fuer V1

Diese Lernansichten werden in Phase 1 fest definiert:

1. `Alle`
   Zeigt alle Fragen des gewaehlten Themas.

2. `Stufe 0`
   Nur neue/unsichere Fragen.

3. `Stufe 1`
   Nur Fragen mit einer richtigen Antwort.

4. `Stufe 2`
   Nur Fragen mit zwei aufeinanderfolgenden Erfolgen.

5. `Stufe 3`
   Nur Fragen auf mittlerem Stabilitaetsniveau.

6. `Stufe 4`
   Nur fast sichere Fragen.

7. `Stufe 5`
   Nur sichere Fragen.

8. `Stufe 0-2`
   Kritischer Bereich, gut fuer intensives Lernen.

9. `Stufe 3-5`
   Stabilere Fragen, gut fuer Wiederholung.

10. `Zuletzt falsch`
   Fragen, deren `lastResult` aktuell `wrong` ist, sortiert nach `lastAnsweredAt` absteigend.

### Filterlogik

Die Filter gelten immer innerhalb des gewaehlten Themas.

Beispiel:

- Thema `1a`
- Filter `Stufe 0`

=> Es erscheinen nur Fragen aus Thema `1a`, die auf Stufe 0 stehen.

### Sortierregeln innerhalb der Filter

Fachlich festgezogen fuer die spaetere Implementierung:

- `Alle`
  Sortierung: niedrige Stufen zuerst, innerhalb gleicher Stufe juengst falsch zuerst, sonst aeltere unbeantwortete zuerst.

- `Stufe 0` bis `Stufe 5`
  Sortierung: juengst falsch zuerst, sonst aelteste `lastAnsweredAt` zuerst.

- `Stufe 0-2`
  Sortierung: Stufe 0 vor 1 vor 2, innerhalb der Stufe juengst falsch zuerst.

- `Stufe 3-5`
  Sortierung: Stufe 3 vor 4 vor 5, innerhalb der Stufe aelteste zuerst.

- `Zuletzt falsch`
  Sortierung: neueste Fehler zuerst.

### UI-Empfehlung fuer spaeteren Bau

Nicht wieder nur ein generisches Dropdown.

Stattdessen:

- klickbare Stufen-Chips
- jede Stufe mit Anzahl
- aktive Auswahl optisch klar markiert

Beispiel:

- `Alle (248)`
- `Stufe 0 (97)`
- `Stufe 1 (42)`
- `Stufe 2 (33)`
- ...

## Offene Frage an dich

Bei Filter `Zuletzt falsch` gibt es zwei sinnvolle Varianten. Ich brauche dafuer deine Entscheidung:

1. Nur Fragen zeigen, deren letzte Antwort falsch war
2. Eine echte Fehlerliste fuehren, also Fragen sammeln, die irgendwann falsch waren, bis sie spaeter wieder korrekt beantwortet wurden

Meine Empfehlung fuer V1 ist Variante 1, weil sie einfacher und klarer ist.

