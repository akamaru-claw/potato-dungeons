# Quellen und Lizenzen

## Selbst gemacht
- Alle Figuren, Gegner, der Boss, Waffen, Artefakte, Kellerteile, Requisiten, Texturen und Animationen: aus Code erzeugt (`blender/*.py`), keine fremden Modelle.
- Waffen- und Artefaktsymbole: Bilder dieser Modelle. Partikelbilder und Ziffern: beim Start gemalt (`client/src/render/atlas.js`).
- Kurze Tonfolgen (Aufstieg, Sieg, Niederlage): synthetisch (`client/src/core/ton.js`).

## Fremd
| Was | Dateien im Spiel | Quelle | Lizenz |
|---|---|---|---|
| Engine PlayCanvas 2.25.0 | im Bündel `spiel-….js` | https://github.com/playcanvas/engine | MIT |
| Meshopt-Decoder (meshoptimizer) | im Bündel `spiel-….js` | https://github.com/zeux/meshoptimizer | MIT |
| ws | nur Server | https://github.com/websockets/ws | MIT |
| QR Code Generator | `qrcode-….js` | Kazuhiko Arase, https://github.com/kazuhikoarase/qrcode-generator | MIT |
| Schrift Bagel Fat One | `bagel-….woff2` | The Bagel Fat Project Authors, https://github.com/JAMO-TYPEFACE/BagelFat (über Fontsource) | SIL OFL 1.1 |
| Schrift Figtree | `figtree-….woff2` | The Figtree Project Authors, https://github.com/erikdkennedy/figtree (über Fontsource) | SIL OFL 1.1 |
| Symbole für Gegenstände und Aufstiegskarten | `bilder-….webp` (Teil) | Microsoft Fluent Emoji 3D, https://github.com/microsoft/fluentui-emoji (über @lobehub/fluent-emoji-3d) | MIT |
| Geräusche | `klang-….bin` (Teil) | Kenney, „50 RPG sound effects“, https://opengameart.org/content/50-rpg-sound-effects | CC0 1.0 |
| Geräusche | `klang-….bin` (Teil) | rubberduck, „100 CC0 SFX“, https://opengameart.org/content/100-cc0-sfx | CC0 1.0 |
| Geräusche | `klang-….bin` (Teil) | rubberduck, „80 CC0 RPG SFX“, https://opengameart.org/content/80-cc0-rpg-sfx | CC0 1.0 |
| Musik in den Wellen, im Lager und im Menü | `musik-keller-….mp3` | MintoDog, „Great Labyrinth“, https://opengameart.org/content/great-labyrinthorchestral-dungeon-music | CC0 1.0 |
| Musik beim Boss | `musik-boss-….mp3` | MintoDog, „Heavy Dungeon“, https://opengameart.org/content/heavy-dungeon | CC0 1.0 |

Welche Einzeldatei in welchem Klang steckt, steht in `blender/klang.py`.
