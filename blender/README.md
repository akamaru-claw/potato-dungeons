# Modelle

Alles entsteht mit Blender 4.5 LTS ohne Oberfläche, aus Code. Blender liegt portabel unter `~/.local/opt/blender-4.5.18-linux-x64` (anderer Ort: `BLENDER=…`).

```bash
blender/b.sh helden.py knolle vorschau   # Bogen zum Ansehen: build/vorschau/knolle.png
blender/b.sh gegner.py kaefer vorschau
blender/b.sh boss.py clips
blender/figuren_alle.sh                  # Helden, Gegner, Boss backen (rund 25 min)
blender/rest_alle.sh                     # Boden, Mauern, Requisiten, Turmteile, Waffen, Symbole, Turmkarte (rund 60 min)
blender/b.sh turm.py turm vorschau       # nur die Turmteile: Aufzug, Innenmauern, Öfen, Kessel, Rost, Klinge …
blender/b.sh turmbild.py turm            # Turmkarte (Querschnitt), braucht die fertigen .glb aus build/models
blender/b.sh turmbild.py koepfe          # Spielmarken der Helden für die Karte → client/quelle/koepfe
node tools/assets.mjs                    # verpacken: WebP, Meshopt → client/public/a
blender -b -P blender/klang.py           # Klänge aus build/fremd wandeln
```
- `lib.py` Formen, gemalte Materialien, Skelett, Clips, Backen (Farbe, ORM, Normalen), LOD, Export.
- Blickrichtung ist -Y, Boden z = 0, 1 Einheit = 1 m. Alle Knochen zeigen in Weltrichtung, Clips sind darum einfache Euler-Winkel.
- Leuchtende Stellen stecken im Alphakanal der Farbtextur (1 = aus).
- `waffe` in einem Clip gibt die Neigung der Waffe nach vorn an, das Handgelenk gleicht den Arm aus.

`build/` ist nicht im Repo. Die verpackten Ergebnisse schon (`client/public/a`, `client/quelle`), darum braucht `npm run build` kein Blender.
