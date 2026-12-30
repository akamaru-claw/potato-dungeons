# Technik und Messwerte

## Entscheidungen
- **WebGL2 statt WebGPU.** PlayCanvas kann beides. Unsere Shader-Bausteine (Leuchtmaske, Randlicht, Massengegner, Boden, Effekte) sind nur in GLSL geschrieben, und auf dem Prüfrechner liefert das normale Chrome keinen WebGPU-Adapter. Ohne Messung kein Einschalten. Für WebGPU fehlen die WGSL-Fassungen in `client/src/render/{shader,quads,arena}.js`.
- **Massengegner:** ein Zeichenaufruf je Art. Die Clips werden beim Laden abgetastet, die Knochenmatrizen liegen in einer Textur, je Instanz gehen 16 Zahlen an die Grafikkarte.
- **Helden und Boss:** normales Skinning, Clips aus eigener Tabelle, bis zu drei Ebenen (Laufen, Angriff nur oben, Treffer).
- **Effekte:** zwei Zeichenaufrufe. Alle Partikel, Zahlen und Balken in einem, alle Bodenflächen im anderen.
- **Allein spielen läuft im Browser**, auch ohne Netz (Service Worker). Nur Räume mit Freunden laufen auf dem Server.
- **Spielstand:** `localStorage`, Fassung 2. Gesichert am Anfang jeder Ebene, wenn sie geschafft ist, und nach jedem Schritt beim Zwischenstopp. Wer mitten im Kampf neu lädt, beginnt diese Ebene neu. Stände von vor dem Turm (v 1) wandelt `umziehen()` in `shared/sim/world.js` um.
- **Raum steht still**, wenn kein Mensch mehr verbunden ist, und wartet 3 Minuten.

## Der Turm (seit 25.12.2026)
- **Ein Raum entsteht aus drei Zahlen:** Startwert, Ebene, Zahl der Kartoffeln (`generateArena`). Server und Browser bauen ihn unabhängig und kommen auf dasselbe Ergebnis. Der Server schickt die Zahl der Kartoffeln mit (`rf`), denn in der Spielerliste stehen Aussteiger noch drin.
- **Baupläne** in `shared/data/turm.js`, Meter für eine Kartoffel. Je weitere Kartoffel wächst der Grundriss um 14 %, Mauerdicke und Säulen bleiben. Vier Drehungen, spiegelbar.
- **Innenmauern** kennt nur `shared/sim/arena.js`: `collideCircle` (Figuren, Beute), `schieb` (schnelle Bewegungen in Schritten von 12 Pixeln, sonst überspringt eine Rolle bei 10 Bildern/s eine Mauer), `obstacleAt` (Geschosse), `sicht`/`strahl` (Blicke, Hiebe, Flächen). Gruben halten nur Figuren auf. Alle Flächen enden an Mauern: getroffen wird, was man von der Mitte aus sieht.
- **Wege** (`shared/sim/weg.js`): Raster mit 1 m, je Kartoffel ein Flussfeld, höchstens alle 0,2 s neu und nur, wenn sie die Zelle wechselt. Gegner laufen geradeaus, solange der Weg frei ist, sonst dem Feld nach. Zuschauer-Browser bauen das Raster nie.
- **Aufzug, Ankunft, Abfahrt** sind Zustände der Simulation (`W.lift`, `W.ankunft`). Turmkarte, Abdunkeln und die Bewegung im Bild folgen nur daraus. Es gibt keine eigene Uhr der Oberfläche, die hängen bleiben könnte.
- **Boden, Lichtfeld, Gruben** in `client/src/render/boden.js`: Fliesen und Teppiche rechnet der Boden-Shader, Gruben sind eine flache Öffnung, hinter der der Shader Wände und Grund aus dem Blickwinkel rechnet. Der Alphakanal des Lichtfelds sagt, wo Leere ist und wo Innenmauern den Rand abdunkeln.
- **Aussehen** je Raum nur als Daten in `client/src/render/stimmung.js`. Rot, Orange und Gold bleiben Gefahr und Beute vorbehalten, Böden sind kühl oder gedämpft.
- **Gefahrenrot** steht einmal in `client/src/render/quads.js` (`GEFAHR`). Es hat fast kein Grün: Die Farbkurve (ACES) macht aus hellem Rot mit etwas Grün sonst Orange. Jede Warnfläche hat einen dunklen Rand. Ob sie auf jedem Boden auffällt, misst `tools/gefahr.mjs`.
- **Kamera** (`client/src/render/kamera.js`): reine Rechnung, damit Tests nachmessen können, wie viel vom Bild leer ist. Am Rand bleibt der Blickpunkt im Raum und die eigene Kartoffel rückt aus der Mitte, aber nie unter Anzeige oder Daumen. Gemauerte Ecken zählen wie Außenwände, gemittelt über 15 Stellen, damit das Bild gleitet.
- **Stellschrauben** in `shared/sim/werte.js`: Steigung, Gegnerzahl je Modus, Lohn je Ebene, Gruppengrößen.

## Spielhalle (zweites Bauziel, seit 30.12.2026)
- **Eine Quelle, zwei Fassungen.** `__SPIELHALLE__` steht nur in `client/`, nie in `shared/` oder `server/`, denn die laufen auch in Node. Verzweigt wird mit `if (__SPIELHALLE__) { …; return; }` am Anfang der alten Funktion. Dass sich für dungeon.example.org dabei nichts ändert, lässt sich beweisen: Mit ungekürzten Namen (`minifyIdentifiers: false`) ist das normale Bündel Bit für Bit gleich wie im Commit davor.
- **Aufstellung** (`aufstellung()` in `halle.js`): Welche der drei Formen man sieht, folgt allein aus dem Raum, den der Server meldet: kein Raum = allein, `room.gruppe` = von der Wiese gestartet, sonst Raum mit Code. Es gibt keinen eigenen Zustand der Oberfläche, der davon abweichen könnte.
- **Die Kartoffeln stehen immer ganz auf der freien Fläche** zwischen Kopf und Wahl: `szene()` misst die Fläche (`.buehne`) und den Punkt unter den Füßen (`toScreen`) und schiebt die Kamera so, dass beides passt. Darum darf darunter mehr oder weniger stehen.
- **Allein mit Spitznamen läuft auf dem Server** (`create` mit `go`), sonst gäbe es keine XP. Ohne Spitznamen, ohne Netz oder wenn kein Raum frei ist, läuft der Aufstieg wie im Neubau im Browser. `solo` in `halle.js` heißt: Der Raum gehört nur mir. Kommt über „Einladen“ jemand dazu, ist es ab da ein gewöhnlicher Raum.
- **Weiterspielen** kann an drei Orten liegen: am Konto (`/api/me/potato`), in einem Raum, der noch offen ist, oder im Browser. Der jüngste zählt.
- **Countdown:** Der Server schickt `room` dabei jede Sekunde. Neu gezeichnet wird nur, wenn sich außer der Zahl etwas geändert hat, sonst verschwände der Knopf unter dem Finger.
- **Geduld mit dem Netz:** `frist()` (`shared/net/client.js`) zählt kurze Takte statt einer langen Uhr, also nur Zeit, in der der Browser drankommt. `hin()` in `halle.js` ist der einzige Weg zum Server: Leitung auf, `create` oder `join` sagen, Antwort abwarten, sonst still neu (`geduldig()`: 6 s, danach je 2 s, höchstens vier Anläufe). `verbinden()` legt vorher eine ältere Leitung auf, es sind nie zwei zugleich unterwegs.
- **Service Worker** liegt unter `/pd/sw.js`, gilt nur dort und nennt seinen Vorrat `potato-…`. Der Service Worker der Spielhalle lässt `/pd/` und diesen Vorrat in Ruhe.
- **Schlüssel im Browser:** `potatodungeons.stand`, `.lauf`, `.raum`, damit „Alles auf diesem Gerät löschen“ der Spielhalle sie mitnimmt. Aus der Spielhalle gelesen: `play.token`, `play.mute`, `spielhalle.solo.potato`, `spielhalle.gruppe.potato`.
- **Andere Spiele** der Spielhalle (Boxhead, Lochfresser) benutzten bis dahin three.js und Texturen aus dem alten Ordner. `tools/spielhalle.mjs` bricht ab, wenn dort wieder jemand etwas aus `public/pd` einbindet.

### Querformat am Handy (seit 30.12.2026)
- **Eine Grenze für alles:** `(max-height:480px) and (min-width:560px)`. Sie steht in `halle.css`, `stil.css` und als `QUER` in `client/src/ui/drehen.js`. Gerechnet ist für **330 Punkte Höhe**, so viel lässt Chrome auf Android mit seiner Adresszeile übrig. Feinere Stufen bei 352 und 376 machen die Karten größer, sobald Platz ist.
- **`100vh` ist auf Android zu groß**, solange die Adresszeile zu sehen ist. Wo eine Höhe vom Bildschirm abhängt, `dvh` nehmen. Bildgrenzen (`max-height`) rechnen dagegen mit der Höhe samt Adresszeile.
- **Aufstellung:** außen die Knöpfe, daneben die Wahl, rechts die Kartoffeln und unter dem Daumen die große Taste. Das macht fast nur CSS (`.blech` ist quer `display:contents`), im Aufbau unterscheiden sich nur die Namen (quer unter den Kartoffeln) und „Weiterspielen“ (quer unten rechts). Gedreht wird mit `aufstellung({ gedreht: true })`, das lässt alles offen, was darüber liegt.
- **Kamera:** `szene()` rechnet quer aus, wie breit die Reihe der Kartoffeln in Metern ist, damit sechs nebeneinander auf die schmale Bühne passen.
- **Drehen trotz Drehsperre** (`ui/drehen.js`, Rechnung in `core/lage.js`): Der Lagesensor sagt, welche Kante oben ist. Liegt das Handy 1,1 s quer und das Bild bleibt hochkant, kommt „Quer spielen“, an einer Stelle, an der es keine Taste verdeckt. Im Kampf bleibt nach 6 s nur das Symbol. Ein Tipp macht Vollbild und `screen.orientation.lock('landscape')`, danach folgt das Bild der Hand (0,45 s) ohne weiteren Tipp. Verlässt man das Vollbild, ist die Sperre weg. Klappt die Sperre nicht, sagt ein Satz, was hilft, und der Knopf kommt nicht wieder.
- **Merkmal für „kann das“** ist Vollbild plus `lock`, nicht das Betriebssystem. `DeviceOrientationEvent.requestPermission` taugt nicht, um iPhones zu erkennen: Chrome 159 hat es auch (gemessen). Die Kopfzeilen der Spielhalle verbieten Lagesensor und Vollbild nicht, die Voreinstellung der Browser reicht.
- **Rollstand:** Jede Liste merkt sich je Lage, wo sie stand. Ohne das schiebt der Browser sie beim Drehen irgendwohin.

**Geprüft wird** mit `tests/spielhalle.test.js` (ohne Browser, gegen den Nachbau), `tests/drehen.test.js` (Drehen, Drehsperre, Vollbild mit nachgestelltem Handy), `tools/halle-drehen.mjs` (dasselbe im echten Browser mit echten Tipps und echten Sensor-Ereignissen), `tools/halle-schirme.mjs` (alle Schirme in 390×844, 1280×800 und quer in 844×390, 844×330, 740×360, misst Rollen, Überdecken, Knopfgrößen und ob es genau eine gelbe Taste gibt; `--kerbe=1` mit Kerbe, `--fest=1` und `--vergleich=` zeigen, was sich zwischen zwei Fassungen geändert hat) und `tools/halle-weg.mjs --halle=<Ordner>` (ganzer Weg mit echten Tipps gegen den echten Server der Spielhalle).

## Grafik der Stufen Niedrig und Mittel (seit 24.12.2026)
- **Lichtkarte statt Einzellichter:** Fackeln, Kerzen und Fenster werden je Arena einmal in zwei 96×96-Karten gerechnet (Farbe, Hauptrichtung). Ein Zugriff ersetzt die Schleife über bis zu 14 Lichter je Bildpunkt. Eigenlicht und Lichtblitze bleiben echt. In „Hoch“ sind alle Lichter echt.
- **Keine Nachbearbeitung:** Kontrast und Sättigung stecken in der Tonkurve, die Randabdunklung ist CSS.
- **Texturen** werden beim Entpacken verkleinert (Farbe 2048 → 1024, Relief und Rauheit halbiert). Wer im Spiel auf „Hoch“ wechselt, bekommt die feinen Texturen erst nach dem nächsten Laden.
- **Bodenkachel:** alle vier Ränder sind Fugen, darum würfelt jede 5-m-Zelle eine von acht Lagen.
- **Massengegner:** zweite Texturzeile und Mischanteil je Instanz, damit Laufen und Angriff überblenden.

## Gemessen am 25.12.2026 (Turm)
Gerät wie unten (MacBook 12″ 2015, Intel HD 5300, lüfterlos), sonst lief nichts (Load 1,4). Werkzeug `tools/zeiten.mjs`, Handy hoch, Stufe Mittel (585×1266), Überleben, 45 s nach Beginn der Ebene bzw. im Bosskampf, zwei Runden, Regler aus.

| Ebene | Grafikkarte je Bild vorher → nachher | Bilder/s vorher → nachher |
|---|---|---|
| 3 Pilzgrotte | 14,4 → 11,8 ms | 49 → 57 |
| 7 Fettgrube | 13,2 → 11,0 ms | 52 → 60 |
| 11 Schatzkammer | 15,7 → 12,6 ms | 46 → 56 |
| 12 Thronsaal | 14,9 → 12,2 ms | 47 → 56 |

„Vorher“ ist der Turm vor zwei Änderungen am selben Abend:
- **Nur zeichnen, was im Bild steht.** Feste Töpfe (`Pool.schneide`) und Massengegner laden nur Instanzen hoch, die im Kasten der Kamera liegen (`bodenKasten` in `kamera.js`). Vorher ging immer der ganze Raum an die Grafikkarte, in der Schatzkammer 264.000 Dreiecke, davon 129.000 für Goldhaufen. `tools/zuschnitt.mjs` vergleicht das Bild mit und ohne Zuschnitt: in 24 Szenen kein Bildpunkt Unterschied.
- **Kein Umgebungslicht für Mauern und Dinge** auf Niedrig und Mittel, dafür eine einfache Grundhelligkeit wie beim Boden. An der Rückwand (`tools/wand.mjs`) 15,4 → 12,5 ms auf Ebene 6, 14,8 → 11,1 ms auf Ebene 9, die Helligkeit bleibt gleich.
- **Achtung beim Messen:** Der Laptop drosselt seine Grafikkarte ab rund 85 °C von 850 auf 550 bis 700 MHz. Nach langen Läufen erst abkühlen lassen.

**Ladegröße:** an der Live-Adresse mit leerem Zwischenspeicher 6,92 MB bis zum Menü (Grenze 7), 7,37 MB mit allem, was gleich danach nachlädt. Alles zusammen 12,7 MB, der Rest kommt erst bei Bedarf.
**Simulation zu sechst:** Ebene 11 im Überleben mit Startwaffen, also so voll wie möglich: 50,5 → 7,8 ms je Takt auf dem Laptop unter Volllast (erlaubt sind 33). Die Abstoßung der Gegner untereinander prüft jetzt nur noch Nachbarn (nach x sortiert), und Beschwörer halten die Obergrenze ein (`deckel` in `werte.js`).

**Ganze Aufstiege im echten Browser** (`tools/echterlauf.mjs`, ohne Abkürzung, Stufe Mittel, Spaziergang, allein, alle Menü-Eingaben echte Tipps bzw. Klicks, gelaufen wird über Stick oder Tasten nach dem Rat des Bots), jeder im ersten Versuch gewonnen, kein Hänger, keine Konsolenfehler. Die ersten drei liefen kurz vor den letzten Änderungen an Werten, Kamera und Darstellung, der vierte mit der ausgelieferten Fassung:

| Format | Modus | Dauer mit Auswahl | davon in den Ebenen | Menü-Eingaben |
|---|---|---|---|---|
| Hoch | Kämpfen | 17:43 | 14:55 | 127 |
| Quer | Überleben | 17:57 | 14:01 | 128 |
| PC | Kämpfen | 20:29 | 18:37 | 133 |
| Hoch, Live-Adresse, ausgelieferte Fassung | Überleben | 17:55 | 14:58 | 128 |

## Gemessen am 24.12.2026 (vor dem Turm)
Gerät: MacBook 12″ 2015 (Core M-5Y31, Intel HD 5300, lüfterlos), Linux, Chrome headless mit echter GPU. **Fremdlast durch andere Projekte (Load 5 bis 6)**, darum steht die reine Zeit der Grafikkarte dabei, sie schwankt weniger. Werkzeug `tools/zeiten.mjs`, alte und neue Fassung im Wechsel, gleicher Startwert, 6 s je Wert, Regler aus.

| Ansicht, Stufe | Welle | Grafikkarte vorher → nachher | Bilder/s vorher → nachher |
|---|---|---|---|
| Handy hoch, Mittel (585×1266) | 3 | 15,1 → 10,8 ms | 41 → 59 |
| Handy hoch, Mittel | 8 | 19,9 → 11,4 ms | 33 → 54 |
| Handy hoch, Mittel | König | 15,6 → 11,2 ms | 46 → 46 |
| PC 1366×768, Mittel | 8 | 31,3 → 19,7 ms | 26 → 34 |
| Handy hoch, Niedrig | 8 | 11,7 → 9,9 ms | 56 → 59 |
| Handy hoch, Hoch | 8 | 62,1 → 63,2 ms | 15 → 14 |

- **Grafikspeicher:** Mittel 186 → 95 MB, Niedrig 178 → 91 MB, Hoch unverändert 207 MB.
- **Ladegröße** (live, leerer Zwischenspeicher): 5,94 MB bis zum Menü, 6,95 MB mit allem außer Bossmusik.
- **Server:** Takt im Mittel unter 1 ms je Raum bei sechs Kartoffeln und bis zu 284 Gegnern (23.12.).

## Ausgewogenheit (25./26.12.2026)
`tools/balance.mjs` mit `TRAEGE=0.35 FEHLER=0.25`: Bots, die nur alle 0,35 s neu entscheiden und in einem Viertel der Fälle irgendwohin laufen, also ungeübt spielen. Sie nehmen immer die erste Karte und das Teuerste. Gut zum Vergleichen, keine Vorhersage für Menschen. Siegquote für den ganzen Aufstieg:

| Kartoffeln (Läufe) | Kämpfen: Spaziergang | Ernst | Überleben: Ernst | Brutal |
|---|---|---|---|---|
| 1 (20) | 95 % | 90 % | 70 % | – |
| 2 (16) | – | – | 75 % | – |
| 3 (24) | 100 % (12) | 92 % | 75 % | 42 % (12) |
| 6 (8) | – | 100 % | 88 % | – |

Stand 27.12.2026, nach Verzauberungen für Waffen, Händler nach jeder Ebene und den stärkeren Bossen (`tools/bosse.mjs`). Allein auf „Ernst“ (Kämpfen) und zu dritt auf „Spaziergang“ sind kurz vor der letzten Feineinstellung der Bosse gemessen. Vorher, mit Waffen ohne Verzauberung wie in der ersten Runde: zu dritt auf „Ernst“ 29 % (Überleben) und 50 % (Kämpfen).

- **Unsicherheit:** allein ±7 bis 14 Punkte, ab vier Kartoffeln ±19 bis 37. Unterschiede zwischen benachbarten Gruppengrößen sind dort nicht belastbar.
- **Dauer:** 12 bis 19 Minuten in den Ebenen, dazu kommen Fahrten und Auswahl.
- **Bosse zu dritt auf „Ernst“, Überleben:** Schaden je Kopf in % der Lebenspunkte 43 / 105 / 182 (Ebene 4 / 8 / 12), vorher 30 / 39 / 54. Kampfdauer 32 / 60 / 95 s. Die Bots fallen dabei selten um (je Bosskampf rund 0,3-mal), Menschen vermutlich öfter.
- **Fritteuse und Albtraum** sind nicht gemessen.

Stellschrauben stehen in `shared/sim/werte.js` (`TURM`, `GRUPPE`), ausprobieren mit `GRUPPE='{"kaempfen":{"sch":[…]}}' node tools/balance.mjs`.
Zwei Lehren daraus: Verhält sich ein Modus unerklärlich anders, zuerst den Bot prüfen. (Im Überleben lief er nicht auf den Boss zu, wenn ein Helfer näher stand, das sah aus wie ein zu starker Boss.) Und auf einem ruhigen Rechner messen lohnt nur bei Bildraten, die Siegquoten hängen nicht von der Last ab.

## Klang (gemessen, nicht gehört)
`tools/klangmessung.mjs`: Die Klänge lagen zwischen −23,9 und −6,0 LUFS (lauteste 0,1 s) und werden beim Laden angeglichen. Fertiger Mix: Welle 2 −25,0 → −25,5 LUFS, Welle 9 −20,9 → −24,2, König −22,2 → −23,4, lauteste 0,4 s beim König −11,6 → −16,7, höchste Spitze −1,2 → −2,5 dBFS. Übersteuert: vorher und nachher 0 %.

## Prüfwerkzeuge
**Bedienung nur mit echten Tipps prüfen** (`tools/echt.mjs`): Ein Knopf zählt nur, wenn er im Bild liegt, obenauf ist und nicht gesperrt ist. Gelaufen wird mit dem Stick bzw. den Tasten.
- `npm test`: `tests/raum.test.js` (Räume zusammenhängend, Wege, Mauern), `tests/sim.test.js` (ganze Aufstiege, Aufzug, Belohnung, Spielstände), `tests/server.test.js` (Räume im Netz, Vorhersage an Mauern), `tests/kamera.test.js` (Bild an Wand und Ecke), `tests/oberflaeche.test.js` (Prüfbühne ohne Browser: echtes `main.js`, eigene Uhr, Zufallstipper mit Hänger-Erkennung in beiden Modi, lang mit `LAEUFE=60`). Die Bühne kennt kein Layout, ersetzt also `weiter.mjs` und `wege.mjs` nicht.
- Vor jedem Ausliefern im echten Browser: `tools/weiter.mjs --netz=1`, `tools/wege.mjs` (alle Wege, `--ansicht=hoch,quer,pc`), `tools/altstand.mjs` (Spielstände von vor dem Turm), `tools/steuerung.mjs`.
- `tools/namen.mjs` misst, ob jeder Name auf seine Belohnungskarte passt.
- Kommentare nie mitten in eine Codezeile setzen, hinter ihnen verschwindet der Rest still (zweimal passiert). `tests/quelltext.test.js` passt darauf auf.
- `tools/echterlauf.mjs` (ganzer Aufstieg ohne Abkürzung), `tools/zufall.mjs` (Zufalls-Tipper im echten Browser).
- Messen: `tools/gefahr.mjs` (fällt Gefahr auf jedem Boden auf?), `tools/zuschnitt.mjs` (fehlt am Bildrand etwas?), `tools/wand.mjs` (feste Szene zum Vergleich zweier Fassungen), `tools/zeiten.mjs`, `tools/profil.mjs`, `tools/balance.mjs`, `tools/klangmessung.mjs`. Fotografieren: `tools/raeume.mjs` (alle Räume, mit `--ecke=-1,1` am Rand), `tools/schirme.mjs` (alle Schirme, misst Trefferflächen, Schriftgrößen, Überlappungen), `tools/vergleich.mjs`, `tools/zeitlupe.mjs`.
- Lange Läufe nicht neben Browserprüfungen starten: Rechnet die Messreihe mit, fallen Bildrate und Reaktion des Steuer-Bots, und er verliert Läufe, die er sonst gewinnt.
- Auf dem Laptop teilen sich mehrere Projekte den Speicher: Browserprüfungen mit `flock /tmp/spielhalle.lock …` einreihen, sonst beendet die Speicherwache fremde Browser.

## Betrieb
Der Server läuft als kleiner Container (`deploy/Dockerfile`), 256 MB und ein Kern reichen.
**Laufbuch:** Ist `LAUFBUCH` auf einen Ordner gesetzt, schreibt der Server je Aufstieg in einem Raum eine Zeile Spielzahlen (`server/laufbuch.js`): Dauer, Schaden, wer trifft, Umfallen, Ausrüstung, übrige Punkte. Keine Namen, keine Adressen, kein Raumcode. Allein gespielte Aufstiege laufen im Browser und stehen nicht darin.
