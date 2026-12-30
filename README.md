# Potato Dungeons (Neubau)

Roguelike im Browser: zwölf Ebenen im Knollenturm, auf jeder vierten ein Boss, ganz oben der Kartoffelkönig. Allein, mit Bots oder zu sechst, in den Modi „Kämpfen“ und „Überleben“.
Bauplan und Stand des Turms: `docs/TURM.md`, Technik und Messwerte: `docs/TECHNIK.md`.

Aus demselben Code entstehen zwei Fassungen: eine eigenständige Seite und eine Spielseite für die „Spielhalle“, eine Sammlung von Browserspielen, deren Code nicht öffentlich ist (siehe unten).

## Aufbau
- `shared/` Spielregeln, Werte, Simulation, Netzprotokoll. Räume in `data/turm.js`, Stellschrauben in `sim/werte.js`. Reines JS ohne Grafik, läuft im Browser und auf dem Server. Aus der alten Fassung übernommen und angepasst.
- `client/` PlayCanvas-Darstellung (`src/render`), Oberfläche (`src/ui`), Ton, Eingabe.
- `server/` Webserver und Räume (Node, WebSocket unter `/ws`). Speichert nichts, außer man schaltet das Laufbuch ein (Spielzahlen ohne Namen).
- `blender/` alle Modelle, Texturen und Animationen als Python-Skripte, siehe `blender/README.md`.
- `tools/` Build, Verpacken, Browser-Prüfungen, Ausliefern.

## Loslegen
```bash
npm install
npm run build
PORT=3100 npm start      # http://localhost:3100
npm test
```
Nützlich beim Ansehen: `?q=low|mid|high` erzwingt eine Grafikstufe, `?auto=1` lässt die eigene Kartoffel vom Bot steuern.

## Zweites Bauziel: die Spielhalle
```bash
node tools/build.mjs --ziel spielhalle                 # nach dist-spielhalle/
node tools/halle-nachbau.mjs                           # kleiner Nachbau der Spielhalle auf Port 3180, zum Ansehen und für Tests
```
Der Schalter heißt `__SPIELHALLE__` (esbuild `define`). Was nur dort gilt, steht in `client/src/halle.js`, `client/css/halle.css` und `client/halle-kopf.html`: Konto statt Spitznamenfeld, die Aufstellung als eine Seite für allein, Gruppe und Raum, Einladen, Ergebnis mit XP, Wege zurück zur Wiese. Das normale Bauziel liest `halle.js` gar nicht erst ein. Mehr dazu: `docs/TECHNIK.md`, Abschnitt „Spielhalle“.

## Betreiben
`npm run build`, dann `npm start` (Node ab 22). `deploy/Dockerfile` baut denselben Server als Container. Die Adressen unserer Seiten sind in diesem Repo durch `example.org` ersetzt.

## Rechte
Für den eigenen Code und die Modelle ist keine Lizenz vergeben. Fremde Bestandteile stehen in `CREDITS.md`, ihre Lizenztexte in `LIZENZEN.md`.
