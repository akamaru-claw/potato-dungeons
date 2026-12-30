# Änderungsprotokoll

## 30.12.2026: Querformat am Handy
- **Spielhalle, alle Schirme quer:** Aufstellung (allein, Gruppe, Raum), Einstellungen, Einladen, Spitzname, Rückfragen, Pause, Warten und Ergebnis passen ohne Rollen, auch wenn Chrome oben seine Adresse zeigt (330 Punkte Höhe). Die große Taste liegt unter dem rechten Daumen, die Namen stehen unter den Kartoffeln.
- **Beide Fassungen:** Beim Händler sind die Angebote samt Preis zu sehen, alle fünf Belohnungen passen auf einen Blick, Ausrüstung und Werte stehen in Spalten, die Turmkarte bekommt die ganze Höhe, Pause und Rückfragen haben ihre Tasten nebeneinander.
- **Drehen setzt nichts zurück:** gewählte Kartoffel, offene Fenster, Meldungen, Countdown und wo man in einer Liste stand.
- **Drehen trotz Drehsperre (nur Spielhalle):** Hält man das Handy quer und das Bild bleibt hochkant, erscheint „Quer spielen“, schon in Leserichtung gedreht. Ein Tipp macht Vollbild und quer, danach folgt das Bild der Hand von selbst.
- **Vollbild an und aus** in der Pause und quer in der Aufstellung.
- Das Programm von dungeon.example.org ist dabei Bit für Bit gleich geblieben, nur der Stil hat sich fürs Querformat geändert.
- Neu im Code: `client/src/ui/drehen.js`, `client/src/core/lage.js`, `tests/drehen.test.js`, `tools/halle-drehen.mjs`; `tools/halle-schirme.mjs` misst quer in drei Maßen und findet Überdecktes. Technik: `docs/TECHNIK.md`, Abschnitt „Querformat am Handy“.

## 30.12.2026, nachmittags: Falsche Meldung „Gerade keine Verbindung“, Einladen aus der Gruppe
- **Behoben: Auf langsamen Rechnern stand „Gerade keine Verbindung“, obwohl das Netz da war.** Die Leitung hatte sechs Sekunden Zeit, gemessen mit einer langen Uhr. Baut der Browser beim ersten Laden die 3D-Szene, kommt er so lange zu nichts anderem. Danach lief zuerst die Uhr ab und schloss eine Leitung, die längst angenommen war. Beim Anmelden (acht Sekunden) genauso. Nachgestellt mit neun Sekunden Stillstand. Jetzt zählen beide nur Zeit, in der der Browser drankommt (`frist()` in `shared/net/client.js`, gilt auch für dungeon.example.org).
- **Spielhalle versucht es still noch zwei- bis dreimal**, beim Raumlink, in der Gruppe, bei „Raum erstellen“, beim Anmelden und auch allein. So lange steht der Warteschirm. Vorher spielte man allein nach dem ersten Fehlversuch ohne XP. Ist wirklich kein Netz da, kommt die Meldung nach drei bis elf Sekunden, im Flugmodus sofort.
- Ein aufgegebener Versuch ist zu und hört nicht mehr zu, und bevor eine neue Leitung aufgeht, legt die alte auf. Es sind nie zwei zugleich unterwegs.
- **Behoben: In der Gruppe gab es kein „Einladen“**, weder in der Aufstellung noch in der Pause. Das Spiel holte die Freundesliste nur, wenn man allein ankam.
- **„Raum erstellen“ übernimmt die Einstellungen**, die im Spielfenster der Startseite zu sehen sind, „Mit Freunden“ die aus der Aufstellung.
- **Behoben:** Ein am Konto gemerkter Aufstieg fing ohne Netz heimlich von vorn an. Jetzt steht da, dass es dafür Netz braucht.
- **Behoben:** Zu mehreren mit Timer ragte beim Händler am Handy der Pausenknopf aus dem Bild, und die Uhr brach um.
- Neue Prüfungen: `tools/halle-weg.mjs --nur=langsam,einladen`, dazu acht Tests in `tests/spielhalle.test.js` mit blockiertem Browser und schlechten Leitungen.

## 30.12.2026: Zweite Fassung für die Spielhalle
Die eigenständige Seite bleibt genau, wie sie ist.
- **`node tools/build.mjs --ziel spielhalle`** baut die Fassung für spielhalle.example.org/pd/, `node tools/spielhalle.mjs <Ordner>` überträgt sie samt Simulation und Raum-Server und schreibt den Commit in `lib/pd/STAND.json`.
- **Aufstellung:** eine einzige Seite für allein, Gruppe und Raum. Kartoffel und Start-Artefakt mit einem Tipp, die anderen stehen daneben, eine Zeile sagt, wie gespielt wird. Nirgends „Bereit“. In der Gruppe läuft ein Countdown, „Jetzt los“ hat nur die Leitung.
- **Konto der Spielhalle:** Name und Stufe kommen von dort, mit Spitznamen läuft auch der Aufstieg allein auf dem Server. Wer über einen Link kommt und keinen hat, wird kurz gefragt. Der Tonschalter der Spielhalle gilt auch hier.
- **Ergebnis** mit XP, neuer Stufe, Erfolgen und Punkten für die Bestenliste. Leitung: „Nochmal“ und „Alle zurück zur Wiese“.
- **Einladen:** Freunde, die gerade da sind (sobald die Spielhalle das kann), sonst Link und QR-Code. Geht auch aus dem Pausemenü.
- **Alle Schwierigkeiten** sind dort von Anfang an wählbar.
- Neue Werkzeuge: `tools/halle-nachbau.mjs`, `tools/halle-schirme.mjs`, `tools/halle-weg.mjs`. Neue Tests: `tests/spielhalle.test.js`.

## 27.12.2026: Nach der ersten Runde zu dritt
Rückmeldung aus einer Runde zu dritt (Überleben, „Ernst“, rund 29 Minuten).
- **Waffen ließen sich nie verzaubern (Fehler seit der ersten Fassung vom 23.12.):** Die Auswahl je Fassung wurde erst auf einen eigenen Befehl hin gewürfelt, den nur die Bots schickten, nie die Oberfläche. Dort stand „eine Verzauberung wählen“ ohne etwas zum Antippen. Die Tests benutzten Waffen mit fertiger Auswahl und merkten es nicht. Jetzt bringt jede Waffe ihre Auswahl mit, alte Spielstände werden beim Laden ergänzt, und die Testwaffen entstehen mit derselben Funktion wie im Spiel.
- Zur Wahl steht nur, was bei der Waffe auch wirkt (Vielschuss, Durchschlag, Abprall, Wirbelnd und Echo passen nicht zu jeder), und nichts doppelt. Beim Verschmelzen, Verkaufen und Rüstungswechsel kommen eingesetzte Punkte zurück. Auf dem Handy stehen die Verzauberungen jetzt über den Werten.
- **Timer zwischen den Ebenen wählbar:** Der Gastgeber stellt im Raum „Mit Timer“ (100 Sekunden) oder „Ohne Timer“ ein. Ohne Timer geht es weiter, wenn alle bereit sind. Damit niemand die Gruppe festhält, kann der Gastgeber auch ohne die anderen weiter.
- **Händler nach jeder Ebene** statt nach jeder zweiten.
- **Weniger Rüstungen, dafür für alle:** Vorher bekam sie, wer sie aufhob, auf Ebene 11 im Schnitt sieben je Kopf. Jetzt gibt höchstens jede zweite gewöhnliche Ebene genau eine her, Bosse immer. Jeder bekommt dasselbe Stück angeboten, auch wer am Boden lag.
- **Stärkere Bosse:** Alle drei rufen von Anfang an und im Takt kleine Gegner, je mehr Kartoffeln, desto mehr. Der König wirft schon in der ersten Phase „Heiße Kartoffeln“ (rote Kreise unter jedem) und den Kernhagel, später kommt eine Kernsalve entlang roter Linien. Steht niemand in Reichweite, nimmt er einen Fernangriff, statt ins Leere zu stampfen. Der Blechkoloss wirft von Anfang an Dosen.
- **Bosse passen sich der Gruppe an:** Beim Überleben traf ein Boss zu dritt nur halb so hart wie beim Kämpfen (0,92 statt 1,95), weil der Schaden des Modus galt. Bossebenen haben jetzt eigene Werte, in beiden Modi gleich. Schaden je Kopf zu dritt auf „Ernst“, Überleben (Bots): Ebene 4 30 → 43 %, Ebene 8 39 → 105 %, Ebene 12 54 → 182 % der Lebenspunkte.
- Weil Verzauberungen und Händler die Gruppe stärker machen, werden auch die Gegner je Ebene etwas schneller stärker (`steigung` 1,6 → 1,75). Die gewöhnlichen Ebenen bleiben damit etwa so schwer wie vorher.
- **Laufbuch:** Der Server schreibt je Aufstieg in einem Raum Spielzahlen ohne Namen mit (`server/laufbuch.js`). Von der ersten Runde war nur noch wenig zu retten.
- `tools/bosse.mjs` misst Schaden, Umfallen, Rüstungen und Bossdauer je Ebene, auch im Vergleich zu einer älteren Fassung.

## 26.12.2026: Abnahme des Turms
- **Schatzkammer (Ebene 11) war an den Innenmauern pechschwarz** und sah aus wie ein Loch, genau dort, wo die Truhen stehen. Ursache: Die Kerzen auf den Mauerpfosten wurden von ihrer eigenen Mauer abgeschattet (`rechne()` in `boden.js`). Kerzen auf Mauern leuchten jetzt nach beiden Seiten, in der Schatzkammer brennt auf jedem Pfosten eine, und der Boden dort ist etwas heller (`kerzen` und `rand` in `stimmung.js`).
- Stufe Hoch: Passten mehr als 14 Lichter in ein Feld der Lichtberechnung, fehlten welche, zu sehen als eckige dunkle Flecken. Jetzt ist Platz für alle.
- Hinweis bei vollem Server: „Gerade sind alle Türme belegt“ statt „Keller“.
- **Der Abriss-Test der Live-Prüfung lief gar nicht:** Ein Kommentar mitten in der Zeile hatte ihn abgeschaltet, derselbe Fehler wie am 25.12. bei der Kamera. Repariert und gegen die Live-Seite nachgeholt: Reißt die Verbindung ab, wartet der Raum, das Pausemenü steht, und es geht weiter.
- `tests/quelltext.test.js` sucht jetzt in allen Quelldateien nach Code, der hinter einem Kommentar verschwunden ist. An der alten Fassung schlägt er an.
- `tools/namen.mjs` misst alle 174 Waffen, Gegenstände und Artefakte als Belohnungskarte in fünf Formaten: kein Name läuft in die Werte. Das Bild `docs/bilder/5-belohnung.jpg` stammte noch von vorher und ist ersetzt.

## 25.12.2026: Der Knollenturm (Teil A)
Vorbild ist der Turm in Minecraft Dungeons, dazu zwei Modi. Bauplan: `docs/TURM.md`.
- **Zwölf Ebenen statt zehn Wellen,** drei Abschnitte, Bosse auf Ebene 4, 8 und 12. Zwölf von Hand entworfene Räume mit eigenem Grundriss, eigener Gefahr und eigenen Gegnern (`shared/data/turm.js`), je Lauf zufällig gedreht und gespiegelt.
- **Zwei Modi, zur Wahl vor dem Start:** *Kämpfen* (zwei bis vier Wellen, alle müssen fallen) und *Überleben* (Uhr von 50 bis 90 Sekunden, Trupps werden größer und dichter).
- **Kartoffelaufzug** mit Kurbel, Seil und Gegengewicht. Zu mehreren wartet er höchstens zehn Sekunden auf Trödler und fährt nach einer Minute von selbst.
- **Turmkarte:** in Blender gerenderter Querschnitt mit den Bewohnern jeder Ebene. Sie fängt keine Eingaben ab und folgt allein der Uhr der Ankunft, kann also nichts aufhalten.
- **Nach jeder Ebene** ein Verzauberungspunkt und eine Belohnung: eins von fünf oder ein zweiter Punkt. Der Händler kommt nach jeder zweiten Ebene, mit sechs statt vier Waren. Aufstiege und Geld sind je Ebene normiert, im Schnitt eine Aufstiegskarte je Ebene, egal wie groß die Gruppe ist. Beim Überleben kommen 85 % des Lohns auch für die, die am Ende zerfallen. Der Aufzug heilt 20 %, vor einem Boss 50 %.
- **Innenmauern** halten Figuren, Geschosse, Blicke, Flächen, Beute und Rückstoß auf, im Browser und auf dem Server gleich. Gegner laufen darum herum (Flussfeld, `shared/sim/weg.js`).
- **Kein Gegner hält eine Ebene offen:** Die letzten fünf bekommen Pfeile, nach 45 Sekunden ohne besiegten Gegner werden alle wütend und tauchen bei den Kartoffeln auf, nach 100 Sekunden zerfallen sie. Zieht sich eine Ebene trotzdem (schwache Waffen auf „Brutal“, gemessen bis zu neun Minuten), werden alle nach 3½ Minuten müde und verlieren Leben, nach rund sechs Minuten ist jede Ebene geschafft.
- **Neue Zwischenbosse** Alter Schimmel und Blechkoloss (rennt er gegen eine Säule, ist er benommen).
- **Fairere Gegner:** Der Rankenwerfer zeigt erst, wohin er schlägt (vorher traf er immer), die Faulknolle spritzt nur noch schwach, wenn man sie rechtzeitig erledigt, der grabende Maulwurf ist als Erdhaufen zu sehen.
- **Alte Spielstände** laufen weiter: Welle n wird Ebene n im Modus Überleben, die Ausrüstung bleibt, wer im Lager stand, steht wieder beim Händler.
- **Behoben:** Nach einem Aussteiger baute der Browser den nächsten Raum anders groß als der Server (er zählte den Aussteiger noch mit), man lief gegen unsichtbare Wände. Zu sechst waren Gegner 5-mal so viele und zugleich 6,7-mal so zäh.
- **Hänger, die die neuen Prüfungen fanden, bevor jemand spielte:** Käfer steckten zwischen zwei Fässern, hinter einer Truhe an der Wand und in der Ecke hinter einer Kiste fest.
- **Gefahr ist jetzt wirklich immer rot:** Die Farbkurve hatte aus unserem Rot Orange gemacht, und der dunkle Rand fehlte. Warnflächen, Geschosse und Klingen haben jetzt reines Rot mit dunklem Rand, Orange und Gold bleiben Beute und Licht. Ruhender Rost ist dunkel, statt immer zu glühen. Böden mit viel Rot oder Orange sind neu gestimmt (Ebenen 5, 6, 7, 10, 12), Ebene 11 ist schwarzer Stein mit Gold und nicht mehr mit Ebene 4 zu verwechseln. `tools/gefahr.mjs` misst den Farbabstand der Warnflächen zum Boden: vorher 37 bis 71, jetzt 60 bis 93.
- **Kamera am Rand:** An Wand und Ecke zeigte das Bild bis zu 70 % Schwarz. Die Begrenzung gab es seit Etappe 1, ein Kommentar mitten in der Zeile hatte sie beim Turmbau abgeschaltet. Jetzt eigene Rechnung (`client/src/render/kamera.js`) mit Test für alle Räume, Größen und Bildformate: In der Ecke ist höchstens 28 Prozentpunkte mehr leer als in der Raummitte, im Hochformat liegen dort die Knöpfe. An den gemauerten Ecken in Hackstube und Pilzgrotte sind es höchstens 39 % (`freiraum`).
- Hinweise („Rüstung gefunden!“) liegen im Hochformat unter der Anzeige statt darauf.
- **Ausgewogenheit** neu eingestellt und gemessen (Tabelle in `docs/TECHNIK.md`): allein auf „Spaziergang“ 100 % (Kämpfen) und 94 % (Überleben) mit ungeübten Bots, auf „Ernst“ 78 und 68 %. Gruppen haben es beim Kämpfen nicht mehr geschenkt, der Aufschlag schrumpft ab „Brutal“. Ebenen 4, 7 und 11 sind keine Klippen mehr.
- **Schneller:** Gezeichnet wird nur, was im Bild steht, und Mauern brauchen auf Mittel und Niedrig kein Umgebungslicht mehr. Im Handyformat auf Mittel 56 bis 60 statt 46 bis 52 Bilder/s. Die Simulation braucht zu sechst in der vollsten Ebene 7,8 statt 50,5 ms je Takt (auf dem Laptop gemessen), auch weil Krautmagier nicht mehr über die Obergrenze hinaus Käfer rufen (vorher bis zu 490 Gegner, jetzt rund 290).
- **Schmale und breite Handys:** Auf 360 Pixeln ragte der Zwischenstopp rechts hinaus, lange Namen liefen in die Werte. Quer ab 900 Pixeln griff das PC-Layout, obwohl die Höhe nicht reicht. Beides behoben, `tools/schirme.mjs` prüft jetzt fünf Formate.
- **Prüfungen:** `tests/raum.test.js` (Räume, Wege, Mauern), Prüfbühne für beide Modi allein und zu zweit, `tools/weiter.mjs`, `wege.mjs`, `echterlauf.mjs` auf den Turm umgestellt, `tools/raeume.mjs` fotografiert alle Räume.

## 25.12.2026: Kein blindes Auswählen mehr
- Wer beim Wellenende noch auf dem Rollen-Knopf blieb, wählte beim Loslassen ungewollt die Aufstiegskarte, die inzwischen darunter lag. Ein Tipp zählt jetzt nur, wenn der Finger auf demselben Knopf aufgesetzt hat (`falscherTipp` in `client/src/ui/dom.js`). Beim Nachprüfen an der Live-Fassung gefunden, `tools/weiter.mjs` prüft es mit.
- Browserprüfungen laufen mit `--use-angle=gl-egl`, damit gehen sie auch ohne Desktop-Umgebung. Ohne Zugriff auf die Grafikkarte nehmen sie Software-Grafik und sagen das dazu.
- Nachgeholt: `tools/weiter.mjs` und `tools/wege.mjs` in Hoch, Quer und PC im echten Browser, alles grün.

## 24.12.2026 (früh): Lager-Hänger kam zurück, doppelter Schadensfaktor
Beim Gegenlesen der Überarbeitung gefunden, an der Live-Fassung mit echten Berührungen nachgestellt.
- **„Weiter geht’s“ hing wieder,** wenn der Finger in den letzten 1½ Sekunden vor dem Lager neu aufgesetzt wurde (Stick, Rolle). Der Schutz „nichts neu zeichnen, solange ein Finger liegt“ hielt auch das erste Zeichnen des Lagers auf; die Aufstiegskarten kamen zuerst, das Lager landete darüber. Jetzt dreifach gesichert: das erste Zeichnen wartet nie, das Lager legt sich immer unter offene Fenster (`unter`), und verdeckte Karten kommen von selbst wieder nach vorn.
- **Menü offen beim Spielen zu mehreren:** Das Lager geht jetzt darunter auf statt darüber.
- **Aufstiegskarten** nehmen in den ersten 0,3 s keinen Tipp an, damit niemand aus dem Kampf heraus blind wählt.
- **Schwierigkeit traf doppelt:** Der Schadensfaktor steckte im Gegner und wurde beim Treffer noch einmal gerechnet. „Ernst“ traf 1,44- statt 1,2-fach, „Brutal“ 2,1- statt 1,45-fach, „Fritteuse“ 3,2- statt 1,8-fach, „Albtraum“ 4,8- statt 2,2-fach. „Spaziergang“ war nie betroffen. Mit Test. (Stammt aus der alten Fassung, steckt dort noch.)
- „Welle 5/10“ ist auch vor hellen Wänden lesbar.
- **Neue Prüfbühne ohne Browser** (`tests/buehne.js`, `tests/oberflaeche.test.js`): echter Spielcode im nachgebauten Dokument, Finger, Zurück, Esc, App-Wechsel, Neuladen und zu zweit online durcheinander; aus jeder Lage muss man in die nächste Welle kommen. Läuft bei jedem `npm test` mit, lange Fassung mit `LAEUFE=200`. `tools/weiter.mjs` prüft den Finger-Fall zusätzlich im echten Browser.

## 24.12.2026: Keller überarbeitet, zweiter Teil
- **Rolle und Artefakt gingen verloren,** wenn in einem Bild kein Rechenschritt lief, also bei jedem Trefferstopp und auf 120-Hz-Handys. Nachgestellt: alte Fassung nahm im Trefferstopp 5 von 25 Drücken an, jetzt 25 von 25. Ein Druck gilt jetzt bis zu 0,2 s.
- **Der König rief endlos Käfer** (gemessen 147), der Kampf konnte ewig dauern. Jetzt höchstens 12 Helfer allein, 4 mehr je Mitspieler. Nach 2½ Minuten wird er müde und nimmt stetig mehr Schaden.
- **Ausgewogenheit:** Allein leichter, auf „Spaziergang“ steht man einmal je Lauf von selbst wieder auf. Ab vier Kartoffeln zäher. Zahlen in `docs/TECHNIK.md`.
- Hinweis beim Liegen verständlich, König bleicht bei Treffern nicht mehr aus, Hinweise liegen im Hochformat unter der Wellenzahl.

## 23.12.2026 (nachts): Keller überarbeitet, erster Teil
Bildsprache und Umfang bleiben, keine neuen Biome, Helden oder Bosse.
- **Zurück-Taste verließ mitten im Lauf die Seite.** Jeder Schirm hatte einen eigenen Verlaufseintrag, das verzögerte `history.go()` überholte den Eintrag des Laufs. Jetzt gibt es genau einen Wächter-Eintrag (`client/src/ui/dom.js`), Zurück pausiert, schließt Fenster und verlässt die Seite nur noch aus dem Hauptmenü.
- **Eigene Rückfragen** statt der Browserfenster (Lauf beenden, Raum verlassen, neu starten).
- **Knöpfe verschwinden nicht mehr unter dem Finger,** wenn das Lager im selben Moment neu gezeichnet wird.
- **Übersicht im Kampf:** Gefahr ist immer rot mit dunklem Rand (Geschosse, Warnflächen, feindliche Felder). Die eigene Kartoffel trägt einen goldenen Zeiger, der nie verdeckt ist, und zeichnet sich vor die Gegner. Effekte werden sparsamer, je voller das Feld ist, eigene Schadenszahlen laufen je Gegner zusammen, Lebensbalken nur noch bei Anführern, Besonderen und zähen Gegnern. Säulen, Fässer und Kisten werden durchsichtig, wenn jemand dahintersteht. Im Gewühl rückt die Kamera etwas ab.
- **Spielgefühl:** Gegner blenden weich zwischen Laufen und Angriff, kippen und stocken bei Treffern. Schwere Waffen stoßen die Kamera an, die Rolle zieht Streifen und landet mit Staub. Der König kündigt jeden Schlag mit Namen und Rat an.
- **Oberfläche:** Laden hinter Aufstiegskarten und Fund ausgeblendet, „Ohne Kratzer“ steht in der Wellenansage statt auf der Überschrift, Prozent mit Leerzeichen, „Krit“ statt „Crit“, keine doppelten Schriften beim Boss.
- **Boden:** Jede 5-Meter-Kachel wird zufällig gedreht oder gespiegelt, das Muster wiederholt sich nicht mehr sichtbar.
- **Leistung (Mittel, Handy hoch):** Fackeln als vorberechnete Lichtkarte, keine teure Nachbearbeitung, kleinere Texturen in Niedrig und Mittel. Zahlen in `docs/TECHNIK.md`.
- **Klang:** Die einzelnen Klänge lagen um 18 dB auseinander, sie werden beim Laden angeglichen. Dazu ein Begrenzer am Ausgang. Gemessen, nicht gehört.
- **Neue Prüfungen mit echten Tipps:** `tools/wege.mjs` (alle Wege), `tools/echterlauf.mjs` (ganzer Lauf ohne Abkürzung), `tools/zufall.mjs` (Zufalls-Tipper mit Hänger-Erkennung).

## 23.12.2026 (abends): „Weiter geht’s“ hing im Lager
Gemeldet: „Weiter geht’s“ reagiert nicht. Nachgestellt an der Live-Fassung.
- **Ursache:** Wurde das Lager neu gezeichnet, während ein Fenster darüberlag, landete es obenauf. Aufstiegskarten und Pausemenü lagen dann unsichtbar dahinter, und das Spiel wartete auf eine Wahl, die man nicht treffen konnte. Im ersten Lager mit Aufstieg passierte das jedes Mal, online auch, wenn ein Mitspieler bereit wurde.
- **Behoben:** Ein offener Schirm wird an seinem Platz im Stapel ausgetauscht (`schirm()` in `client/src/ui/dom.js`). Hängengebliebene Läufe gehen über „Weiterspielen“ weiter.
- **Aufstiegskarten im Querformat und am PC** waren auf ein Drittel der Breite gequetscht (Klassenname doppelt vergeben).
- **Warum es durchrutschte:** Die Browserprüfungen riefen die Lager-Befehle direkt auf, statt zu tippen. Neu: `tools/weiter.mjs` tippt wirklich (Handy hoch/quer, PC, Bots, Neuladen, online zu zweit, Pause). Vor jedem Ausliefern laufen lassen, wenn sich an der Oberfläche etwas ändert.

## 2026-12-23 – Etappe 1: neuer Unterbau, eigene Modelle, live
- Eigenes Repo. Simulation, Werte und Netzprotokoll aus der alten Fassung übernommen (`shared/`), Darstellung, Oberfläche und Server neu.
- PlayCanvas 2.25 ohne Cloud-Editor, WebGL2, drei Grafikstufen mit automatischer Anpassung.
- Modell-Werkstatt in Blender aus Code: drei Helden, elf Gegner, Kartoffelkönig mit Phasen, 27 Waffenfamilien, 12 Artefakte, Kellerbausatz. Farbe, Normalen und Umgebungsverdeckung gebacken, zwei Detailstufen.
- Massengegner: je Art ein Zeichenaufruf, Skelett-Animation aus einer Textur.
- Lokaler Lauf mit Bots, gespeichert je Welle („Weiterspielen“ nach Neuladen). Räume ohne Konto, Beitritt mitten in der Welle mit automatischem Einstieg im nächsten Lager.
- Live auf einer eigenen Adresse, für Suchmaschinen gesperrt.
- Beim Prüfen gefunden und behoben: Läufe blieben im Lager stecken, wenn ein Bot mehrere Aufstiege auf einmal hatte (mit Test); Wandstücke fehlten; Boss trat mit dem Rücken zur Kamera auf; Säulen verdeckten Figuren; Brandflecken sahen aus wie Haare; in der Stufe Niedrig bleichten Leuchtfarben aus.
- WebGPU bewusst nicht eingeschaltet, Begründung und Messwerte in `docs/TECHNIK.md`.
