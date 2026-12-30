# Der Knollenturm – Bauplan

Vorbild (nachgelesen, nicht kopieren): Im Turm von Minecraft Dungeons wechseln sich Kampf-, Händler- und Bossebenen ab. Nach jeder Kampf- und Bossebene gibt es einen Verzauberungspunkt und dazu eines von fünf Teilen oder einen zweiten Punkt.

## Entscheidungen
- **Der Turm ist ab jetzt das Spiel.** Er ersetzt den 10-Wellen-Lauf im Menü. Zwölf Ebenen, drei Abschnitte zu je vier, am Ende jedes Abschnitts ein Boss. Ein ganzer Aufstieg dauert 15 bis 20 Minuten und wird unterwegs gespeichert.
- **Moduswahl vor dem Start,** zwei große Karten mit je einem Satz, genau so benannt:
  - **Kämpfen:** Jede Ebene hat zwei bis vier Wellen. Die nächste kommt, wenn die vorige besiegt ist, der Weg nach oben öffnet sich, wenn alle liegen. Anzeige „Welle 2/3 · noch 14“.
  - **Überleben:** Jede Ebene hat eine Uhr (etwa 50 s unten, 90 s oben). Die Wellen kommen im Takt und werden dichter, egal wie viele noch stehen. Läuft die Uhr ab, zerfallen die Gegner und der Weg öffnet sich. Anzeige: die Uhr groß.
  - Bossebenen sind in beiden Modi: Boss besiegen.
- **Kartoffelaufzug:** Holzplattform mit Kurbel, Seil und Gegengewicht (neues Blender-Modell). Man kommt damit in jeden Raum hinein. Ist die Ebene geschafft, fährt er wieder herunter, ein Pfeil zeigt hin, man läuft drauf und fährt hoch. Zu mehreren: Steht der Erste drauf, läuft ein Zähler von 10 s, dann fahren alle mit. Niemand kann die Gruppe festhalten.
- **Turmkarte:** gemalter Querschnitt mit allen zwölf Ebenen, Abschnitten, Händlern, Bossen und der eigenen Kartoffel, die eine Ebene höher rückt. Kurz zwischen den Ebenen, per Tipp überspringbar, blockiert nie.
- **Zwischen den Ebenen:** erst Aufstiegskarten (XP so einstellen, dass es im Schnitt eine je Ebene ist), dann **Belohnung: eines von fünf** (Waffe, Gegenstand, Rüstung, Artefakt gemischt) **oder ein zweiter Verzauberungspunkt**. Einen Punkt gibt es immer. Vor dem Wählen ist die eigene Ausrüstung einsehbar, verzaubern und verschmelzen geht dort auch.
- **Händler nach jeder Ebene** (seit 27.12., vorher nach jeder zweiten): das bisherige Lager mit größerer Auswahl. Knollen sammelt man in den Ebenen. Nach Bossen gibt es zusätzlich eine bessere Belohnung.
- **Zwölf verschiedene Räume,** von Hand entworfen, mit Namen („Fasslager“), eigenem Grundriss, eigener Gefahr oder Besonderheit und eigener Gegnermischung. Mindestens sechs mit Innenwänden (Gänge, Kreuz, Ring um eine Grube, zwei Räume mit Durchgang …). Gleicher Raum, aber zufällig gedreht/gespiegelt und mit wechselnden Requisiten, damit sich Läufe unterscheiden.
- **Gegner finden den Weg** um Wände (Flussfeld auf grobem Raster, Flieger ausgenommen). Verstecken geht nicht: Die letzten fünf Gegner bekommen Pfeile am Rand, nach 45 s ohne Fortschritt werden sie wütend und kommen.
- **Fallen und Scheitern:** Gefallene stehen in der nächsten Ebene mit halben Lebenspunkten wieder auf, liegen alle, ist der Aufstieg vorbei. Endschirm mit erreichter Ebene. Gemerkt werden je Modus höchste Ebene und schnellster ganzer Aufstieg.
- **Alte Spielstände** (`pdn.lauf`, v 1) werden übernommen: Welle n wird Ebene n im Modus Überleben, Ausrüstung bleibt.
- **Online** wie bisher 1 bis 6, der Gastgeber wählt den Modus, Beitritt mitten in einer Ebene bringt einen mit der nächsten hinein.

## Teile
- **Teil A (jetzt):** alles oben, gebaut mit dem vorhandenen Kellerbausatz. Die drei Abschnitte unterscheiden sich schon klar durch Licht, Farbe und Requisiten. Ebene 4 und 8 bekommen Zwischenbosse aus vergrößerten vorhandenen Gegnern mit Bossbalken und eigenen Schlägen („Alter Schimmel“, „Blechkoloss“; die Boss-Schläge in `shared/sim/ai.js` gibt es schon). Ebene 12: der Kartoffelkönig.
- **Teil B (danach):** eigene Bausätze für Schlossküche (5 bis 8) und Thronsaal (9 bis 12), eigene Bossmodelle Schimmelmoloch und Große Fritteuse, die drei noch nicht modellierten Gegner (Feuerzwiebel, Frostrübe, Kompostwespe).

## Abweichungen und Ergänzungen in Teil A
- **Turmkarte** läuft während der Fahrt in die nächste Ebene statt auf einem eigenen Schirm davor. So kostet sie keine Zeit und kann nichts aufhalten. Unter „Pause“ und beim Zwischenstopp ist sie jederzeit in Ruhe zu sehen.
- **Der Aufzug fährt nach 60 s von selbst,** auch allein. Kein Raum kann einen festhalten.
- **Zusätzliche Bauteile aus Blender** (`blender/turm.py`): nicht nur der Aufzug, auch niedrige Innenmauern, Regale, Öfen, Kessel, Rost, Klinge und Goldhaufen. Ohne sie sahen Küche und Königsgemächer dem Keller zu ähnlich.
- **Der dritte Abschnitt heißt „Königsgemächer“,** „Thronsaal“ ist nur die oberste Ebene.
- **Der Aufzug heilt 20 %** der Lebenspunkte, vor einem Boss 50 %. Erfahrung und Geld sind je Ebene festgelegt, unabhängig von Gruppengröße und Gegnerzahl.
- **Beim Überleben gibt es Lohn fürs Durchhalten:** 85 % der Erfahrung und Knollen, die einem entgangen sind.
- **Nichts zieht sich endlos:** Bosse werden nach 2½ Minuten müde, normale Ebenen nach 3½.
- **Fairere Gegner:** Rankenwerfer kündigt an, Faulknolle spritzt schwächer, wenn man sie früh erledigt, grabender Maulwurf ist zu sehen.

## Nach der ersten Runde zu dritt (27.12.2026)
Alles umgesetzt, Einzelheiten im `CHANGELOG.md`. Regeln daraus: Bosse rufen verlässlich Verstärkung (`ruf` in `shared/data/enemies.js`), Bossebenen haben eigene Gruppenwerte (`GRUPPE.boss` in `shared/sim/werte.js`), Rüstungsfunde gehören immer allen.

## Stand (26.12.2026, Teil A ist live)
**Fertig und geprüft:** alles aus „Entscheidungen“ oben.
- `npm test`: Räume, Wege, Mauern, ganze Aufstiege in beiden Modi mit 1 bis 6 Kartoffeln, Aufzug, Spielstände in jeder Phase, alte Spielstände, Server, Kamera, Prüfbühne. Lange Prüfbühne mit 60 Zufallsläufen je Modus, allein und zu zweit online.
- Im echten Browser mit echten Tipps: je ein ganzer Aufstieg bis zum Sieg in Hoch (Kämpfen), Quer (Überleben) und PC (Kämpfen), dazu einer an der Live-Adresse (Hoch, Überleben), dazu `weiter.mjs` in fünf Formaten und `wege.mjs` in dreien.
- Messwerte und Siegquoten: `docs/TECHNIK.md`.

**Bilder** in `docs/bilder/`: 2, 3, 5 und 6 stammen aus den ganzen Aufstiegen im echten Browser. 1 (Moduswahl) und 4 (Turmkarte) hat `tools/schirme.mjs` aufgenommen.

**Als Nächstes:** Teil B. Dazu passt: eigene Mauerstücke für Küche und Thronsaal (bisher Kellersteine, anders beleuchtet) und eigene Bossmodelle (bisher vergrößerte Gegner mit Ausstattung).
