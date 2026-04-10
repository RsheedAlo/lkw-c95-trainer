# Issue: Lernmodus auf 5 Stufen umstellen und Fehler transparent machen

## Kontext

Das aktuelle Tool ist eine kleine Offline-Web-App mit lokalem Fortschritt in `localStorage`. Der Fragenkatalog umfasst derzeit 248 Fragen in 15 Themenbereichen (`data/questions_C.json`).

Die bestehende Lernlogik verwendet bereits eine Art Box-System, ist aber aus Nutzersicht nicht klar genug sichtbar und nicht gut auf einen einfachen, motivierenden Lernablauf ausgerichtet.

Gerade fuer einen Nutzer, der gezielt fuer die LKW-Theorie lernen will, fehlt die wichtigste Rueckmeldung:

- Welche Fragen wurden schon sicher beherrscht?
- Welche Fragen wurden falsch beantwortet?
- Welche Fragen muessen sofort nochmal geuebt werden?
- Auf welcher Stufe befindet sich eine Frage gerade?

## Analyse des aktuellen Zustands

### Bestehende Logik

- Der Fortschritt wird pro Frage in `localStorage` gespeichert (`app.js:3`, `app.js:34`).
- Es gibt aktuell ein Box-System mit `box: 0..5` und festen Wiederholintervallen (`app.js:28-31`).
- Bei richtiger Antwort wird die Box um 1 erhoeht, bei falscher Antwort auf 0 gesetzt (`app.js:191-203`).
- In der UI wird die aktuelle Box nur klein in der Metazeile der Frage angezeigt (`app.js:158-159`).
- Es gibt die Modi `Faellig`, `Alle`, `Boxen` (`index.html:25-31`, `app.js:123-133`).

### Aktuelle Probleme

1. Der Lernstatus ist nicht sichtbar genug.
   Die App zeigt nicht klar an, welche Fragen zuletzt richtig oder falsch waren. Es gibt keine Liste, keine Uebersicht und keine visuelle Aufbereitung pro Stufe.

2. Das Box-System ist technisch vorhanden, aber UX-seitig nicht als Lernmodell erklaert.
   Fuer den Nutzer ist nicht klar:
   - was Box 0 bis 5 bedeuten
   - warum eine Frage gerade erscheint
   - was passiert, wenn eine Frage falsch beantwortet wird

3. Es gibt keinen gezielten Lernmodus nach Stufen.
   Man kann aktuell nicht direkt sagen:
   - "zeige mir nur Stufe 0"
   - "zeige mir nur Stufe 1"
   - "zeige mir Stufe 0 bis 2"
   - "ich will heute nur falsche/offene Fragen lernen"

4. Fehler werden nur momentbezogen angezeigt.
   Nach einer falschen Antwort sieht man zwar die korrekte Loesung im Feedback (`app.js:206-209`), aber danach gibt es keine dauerhafte, leicht auffindbare Fehlerhistorie.

5. Die Queue passt sich nach einer Antwort nicht sinnvoll an den Lernfluss an.
   Nach dem Beantworten wird zwar der Status gespeichert, aber die Reihenfolge/Selektion der aktuellen Session wird nicht intelligent aktualisiert. `Naechste` rotiert nur durch die bestehende Queue (`app.js:214-219`).

6. Das automatische 7-Tage-Reset ist fuer den Nutzer nicht transparent.
   Fragen werden derzeit still auf Box 0 zurueckgesetzt, wenn sie aelter als 7 Tage sind (`app.js:25-26`, `app.js:60-69`). Das kann verwirrend wirken, weil Fortschritt scheinbar "verschwindet".

7. Die Statistik ist zu grob.
   Aktuell gibt es nur:
   - Fragen im Filter
   - Faellig
   - >= Box 3
   - Box 0

   Es fehlt die eigentliche Lernuebersicht ueber alle Stufen.

8. Die Begriffe sind nicht optimal fuer einen einfachen Lernalltag.
   "Boxen" und "Faellig" sind technisch korrekt, aber fuer einen alltagsnahen Lernmodus weniger intuitiv als "Stufe", "Wiederholen", "Falsch", "Fast geschafft", "Sicher".

## Zielbild

Das Tool soll einen klaren, einfachen 5-Stufen-Lernmodus erhalten, der fuer den Nutzer sofort verstaendlich ist:

- Jede Frage hat sichtbar eine Stufe von 0 bis 5.
- Neue oder falsch beantwortete Fragen sind auf Stufe 0.
- Wird eine Frage richtig beantwortet, steigt sie genau um 1 Stufe.
- Wird eine Frage auf einer hoeheren Stufe falsch beantwortet, faellt sie auf Stufe 0 zurueck.
- Der Nutzer kann gezielt nach Stufen lernen.
- Der Nutzer sieht jederzeit, wie viele Fragen sich in welcher Stufe befinden.
- Falsch beantwortete Fragen muessen einfach wieder auffindbar sein.

## User Story

Als Lernender fuer den LKW-Fuehrerschein
moechte ich meine Fragen in klaren Lernstufen sehen und gezielt nach Stufe lernen koennen,
damit ich sofort erkenne, welche Fragen ich noch nicht kann, welche ich gerade aufbaue und welche ich schon sicher beherrsche.

## Fachliche Anforderungen

### 1. Stufenmodell

Es gibt 6 Zustaende: Stufe 0 bis Stufe 5.

- Stufe 0: noch nicht sicher / falsch beantwortet / neu
- Stufe 1: einmal richtig
- Stufe 2: zweimal hintereinander richtig
- Stufe 3: dreimal hintereinander richtig
- Stufe 4: viermal hintereinander richtig
- Stufe 5: sicher beherrscht

Regeln:

- Start jeder Frage: Stufe 0
- Richtige Antwort auf Stufe 0 -> Stufe 1
- Richtige Antwort auf Stufe 1 -> Stufe 2
- Richtige Antwort auf Stufe 2 -> Stufe 3
- Richtige Antwort auf Stufe 3 -> Stufe 4
- Richtige Antwort auf Stufe 4 -> Stufe 5
- Richtige Antwort auf Stufe 5 -> bleibt Stufe 5
- Falsche Antwort auf Stufe 1 bis 5 -> zurueck auf Stufe 0
- Falsche Antwort auf Stufe 0 -> bleibt Stufe 0

Wichtig:
Die Stufe ist das zentrale Lernsignal und muss in der UI prominent sichtbar sein, nicht nur in einer kleinen Metazeile.

### 2. Filter-/Auswahlmoeglichkeiten fuer den Lernmodus

Der Nutzer soll die zu lernenden Fragen einfach eingrenzen koennen.

Mindestens notwendig:

- Alle Fragen
- Nur Stufe 0
- Nur Stufe 1
- Nur Stufe 2
- Nur Stufe 3
- Nur Stufe 4
- Nur Stufe 5
- Stufe 0 bis 2
- Stufe 3 bis 5
- Nur falsch/offen

Empfehlung fuer einfache UX:

- Nicht nur ein technisches Dropdown
- Stattdessen klickbare Stufen-Chips oder Tabs mit Anzahl pro Stufe, z. B.:
  - `Stufe 0 (64)`
  - `Stufe 1 (31)`
  - `Stufe 2 (18)`
  - ...

### 3. Sichtbarkeit von richtigen und falschen Fragen

Die App muss nachvollziehbar machen, was zuletzt passiert ist.

Pro Frage sollten gespeichert und nutzbar sein:

- aktuelle Stufe
- letzte Antwort richtig/falsch
- Zeitstempel der letzten Antwort
- Anzahl richtiger Antworten
- Anzahl falscher Antworten

Mindestens in der UI sichtbar:

- Ob die aktuelle Frage zuletzt richtig oder falsch beantwortet wurde
- Auf welche Stufe sie nach der aktuellen Antwort gewechselt ist
- Welche Fragen zuletzt falsch waren

Empfohlene Darstellung:

- eigener Bereich `Zuletzt falsch beantwortet`
- eigener Bereich `Zuletzt richtig beantwortet`
- alternativ ein kleiner Session-Block mit:
  - heute richtig
  - heute falsch
  - zuletzt falsch

### 4. Session-Verhalten / Lernfluss

Der Ablauf muss sich fuer Lernen besser anfuehlen als eine starre Rotation.

Gewuenscht:

- Falsch beantwortete Fragen sollen in derselben Session zeitnah wiederkommen
- Richtig beantwortete Fragen koennen weiter nach hinten wandern
- Fragen aus niedrigen Stufen sollen bevorzugt gezeigt werden
- Wenn ein Stufenfilter aktiv ist, darf die Session nur Fragen aus diesem Filter enthalten

Sinnvolle Standardlogik:

- Bei Filter `Stufe 0`: offene/falsche Fragen intensiv wiederholen
- Bei Filter `Alle`: niedrige Stufen priorisieren
- Nach einer falschen Antwort wird die Frage nach wenigen anderen Fragen erneut angezeigt

### 5. Fortschrittsanzeige

Die Hauptstatistik soll das Stufenmodell erklaeren statt nur technische Kennzahlen zu zeigen.

Statt der jetzigen Statistik sollten sichtbar sein:

- Gesamtfragen im aktuellen Filter
- Anzahl je Stufe 0-5
- Anteil bereits sicherer Fragen (Stufe 5)
- Anteil kritischer Fragen (Stufe 0)

Empfehlung:

- horizontale Fortschrittsleiste oder Stufenbalken
- farbliche Kennzeichnung, aber nicht nur ueber Farbe
- jede Stufe mit Label und Anzahl

### 6. Fragekarte / Detailanzeige

Die aktuelle Frage sollte deutlich mehr Lernkontext anzeigen.

Erforderlich:

- sichtbares Stufen-Badge, z. B. `Stufe 2`
- nach Antwort klares Feedback:
  - `Richtig: Stufe 2 -> Stufe 3`
  - `Falsch: Stufe 3 -> Stufe 0`
- optional kleiner Hinweis:
  - `Schon 2x richtig beantwortet`
  - `Zuletzt falsch am ...`

### 7. Reset und Transparenz

Wenn es ein automatisches Zuruecksetzen oder zeitbasiertes Wiederholen gibt, muss das fuer den Nutzer sichtbar und verstaendlich sein.

Empfehlung:

- Entweder das bisherige 7-Tage-Reset komplett entfernen
- Oder in ein explizites System fuer Wiederholung umwandeln, das in der UI erklaert wird

Fuer die erste Verbesserung ist Entfernen wahrscheinlich besser, weil es das mentale Modell einfach haelt:

- richtig = +1 Stufe
- falsch = zurueck auf 0

### 8. Einfache, vaterfreundliche UX

Der Nutzer ist kein Power-User. Die App soll ruhig, gross und eindeutig sein.

Deshalb sinnvoll:

- grosse klickbare Buttons
- klare Sprache: `Stufe`, `Richtig`, `Falsch`, `Nochmal ueben`
- keine technischen Begriffe wie `Box`
- gut sichtbare Farben und zusaetzliche Textlabels
- wenig UI-Chaos
- mobil gut nutzbar

## Nichtfunktionale Anforderungen

- Offline weiterhin nutzbar
- Fortschritt weiterhin lokal gespeichert
- bestehende Fragenbasis bleibt unveraendert
- Performance bleibt bei ~250 Fragen sofort reaktionsfaehig
- Datenmigration fuer bestehende `box`-Eintraege sinnvoll behandeln

## Vorschlag fuer Datenmodell

Aktuell:

```js
{
  box: number,
  lastAnswered: timestamp,
  lastResult: "ok" | "bad"
}
```

Empfohlen:

```js
{
  level: number,              // 0..5
  lastAnsweredAt: number,     // timestamp
  lastResult: "correct" | "wrong" | null,
  correctCount: number,
  wrongCount: number,
  lastLevelChangeAt: number
}
```

Optional zusaetzlich:

```js
{
  streakCorrect: number
}
```

Falls bestehende Daten migriert werden:

- `box` kann direkt nach `level` uebernommen werden
- `lastAnswered` -> `lastAnsweredAt`
- `ok/bad` -> `correct/wrong`

## UX-Vorschlag fuer die Startansicht

### Oberer Bereich

- Thema waehlen
- Lernbereich/Stufe waehlen
- Reset

### Darunter: Lernuebersicht

- Kachel oder Balken fuer Stufe 0 bis 5
- jede Stufe klickbar
- aktuelle Auswahl klar hervorgehoben

### Darunter: aktuelle Frage

- Frage
- Antworten
- direktes Feedback
- sichtbare Stufenaenderung

### Darunter: Hilfreiche Wiederholungsbereiche

- `Zuletzt falsch`
- `Heute gelernt`
- `Fast geschafft` (Stufe 4)

## Sinnvolle Zusatzideen fuer den Lernnutzen

Diese Punkte sind nicht zwingend fuer Version 1, aber fachlich sehr sinnvoll:

1. Wiederholen-Modus fuer Fehler
   Ein eigener Schnellzugang `Nur falsche Fragen wiederholen`.

2. Tagesziel
   Z. B. `Heute 20 Fragen` oder `10 Fragen aus Stufe 0`.

3. Session-Zusammenfassung
   Nach 10 oder 20 Fragen:
   - richtig
   - falsch
   - neu in Stufe 1
   - auf Stufe 0 zurueckgefallen

4. Merken statt nur zaehlen
   Optional spaeter:
   - Frage markieren als `schwer`
   - extra Filter `schwierige Fragen`

5. Motivierende Sprache
   Statt technischer Labels eher:
   - `Neu`
   - `Im Aufbau`
   - `Fast sicher`
   - `Sicher`

   Intern kann weiter mit Stufen gearbeitet werden.

## Abgrenzung fuer Version 1

Version 1 sollte sich auf den Kern konzentrieren:

- sichtbares 5-Stufen-System
- Stufenfilter
- klare Anzeige richtig/falsch
- Fehlerfragen leicht wiederfinden
- bessere Statistik
- einfache Session-Logik

Nicht zwingend fuer V1:

- komplexe spaced-repetition-Zeitlogik
- Benutzerkonten
- Cloud-Sync
- Audio
- mehrere Pruefungsmodi

## Akzeptanzkriterien

1. Jede Frage besitzt sichtbar eine Stufe von 0 bis 5.
2. Neue Fragen starten auf Stufe 0.
3. Bei richtiger Antwort steigt die Frage genau um 1 Stufe, maximal bis 5.
4. Bei falscher Antwort faellt die Frage auf Stufe 0 zurueck.
5. Die UI zeigt nach jeder Antwort den Wechsel der Stufe klar an.
6. Der Nutzer kann gezielt mindestens eine einzelne Stufe auswaehlen.
7. Der Nutzer kann Fragen der Stufe 0 separat lernen.
8. Der Nutzer sieht die Anzahl der Fragen pro Stufe.
9. Der Nutzer kann zuletzt falsch beantwortete Fragen leicht wiederfinden.
10. Die Lernansicht ist mobil gut bedienbar und verwendet verstaendliche Begriffe statt `Box`.
11. Bestehender lokaler Fortschritt wird nicht unnoetig verloren.
12. Das System ist fuer den Nutzer transparent und ohne versteckte Ruecksetzungen nachvollziehbar.

## Technische Hinweise fuer die Umsetzung

- `Box` in Code und UI konsequent in `Level`/`Stufe` umbenennen
- Queue-Logik nach Antworten neu aufbauen statt nur weiterzurotieren
- Statistik nicht nur aus `faellig`, sondern primaer aus Stufenverteilung berechnen
- Session-Status getrennt vom Langzeit-Fortschritt betrachten
- Das bestehende 7-Tage-Reset vorerst entfernen oder explizit neu definieren

## Priorisierung

### Muss

- 5-Stufen-Logik sichtbar machen
- Stufenfilter
- Richtig/Falsch historisch sichtbar machen
- bessere Lernqueue
- klare Statistik pro Stufe

### Sollte

- Session-Zusammenfassung
- Bereich `Zuletzt falsch`
- vereinfachte, seniorenfreundliche Begriffe

### Kann

- Tagesziel
- Markierung `schwierige Frage`
- spaetere Zeitlogik fuer Wiederholungsabstaende

