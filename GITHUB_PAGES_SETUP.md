# GitHub Pages Setup

## Status

Die App ist als statische Seite vorbereitet.
Eine GitHub-Pages-Deployment-Workflow-Datei liegt unter:

- `.github/workflows/deploy-pages.yml`

## Was noch fehlt

Dieses Verzeichnis ist aktuell noch kein Git-Repository und hier ist keine GitHub-CLI installiert.
Deshalb konnte ich das Hosting nicht direkt fertig schalten.

## So wird die Seite live

1. Neues GitHub-Repository anlegen
2. Dieses Projekt in das Repository pushen
3. In GitHub unter `Settings -> Pages` als Source `GitHub Actions` wählen
4. Auf `main` pushen
5. Warten, bis der Workflow `Deploy To GitHub Pages` erfolgreich durchläuft
6. Die URL ist dann typischerweise:
   `https://<github-user>.github.io/<repo-name>/`

## Wichtiger Hinweis

Der Lernstand bleibt im Browser gespeichert.

Das bedeutet:

- auf dem Handy deines Vaters bleibt der Fortschritt erhalten
- auf einem anderen Gerät beginnt der Fortschritt separat

## Nächster sinnvoller Schritt

Sobald du mir sagst, ob ich hier ein lokales Git-Repo initialisieren soll oder du schon ein GitHub-Repo-Namen hast, bereite ich die letzten Schritte dafür vor.
