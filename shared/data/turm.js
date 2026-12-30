// Der Knollenturm: zwölf Ebenen, von Hand entworfen. Reine Daten, keine Regeln (die stehen in shared/sim/world.js).
//
// Maße in Metern (40 px = 1 m) für EINE Kartoffel, Ursprung ist die Raummitte, x nach rechts, y nach vorn (zur Kamera).
// Mit mehr Kartoffeln wird der ganze Grundriss größer (RAUM_JE), nur Mauerdicke, Säulen und Aufzug bleiben gleich.
// Jeder Raum kommt gedreht und gespiegelt vor, außer „lage“ sagt etwas anderes:
//   lage: 'frei' (vier Drehungen, spiegelbar) | 'spiegel' (nur links/rechts vertauscht)
//
// mauern: [x1, y1, x2, y2] dünne Innenmauer entlang einer Linie · massen: [x1, y1, x2, y2] gemauerter Block, Ecke oder Insel
// gruben: [x1, y1, x2, y2] Loch: niemand kann hinein, Geschosse und Blicke gehen darüber
// saeulen: [x, y, Halbmesser, Art] · kisten: feste Plätze für Fässer und Kisten, lose: dazu so viele zufällig verteilt
// zahl: Faktor auf die Gegnerzahl, wo die Mischung besonders zäh ist · truhen: mögliche Plätze, truhenZahl: wie viele davon · gefahr: { art, orte, zahl }

export const EBENEN = 12;
export const RAUM_JE = 0.14;           // je weitere Kartoffel 14 % größer
export const MAUER_DICKE = 1.1;
export const AUFZUG = { halb: 1.55, zeitDa: 1.7, zeitWeg: 1.35, zaehler: 10, spaetestens: 60, ankunft: 3.4 };

export const ABSCHNITTE = [
  { id: 'keller', name: 'Kartoffelkeller', von: 1, bis: 4 },
  { id: 'kueche', name: 'Schlossküche', von: 5, bis: 8 },
  { id: 'koenig', name: 'Königsgemächer', von: 9, bis: 12 },
];

export const MODI = {
  kaempfen: { id: 'kaempfen', name: 'Kämpfen', satz: 'Besiege alle Wellen einer Ebene, dann kommt der Aufzug.' },
  ueberleben: { id: 'ueberleben', name: 'Überleben', satz: 'Halte durch, bis die Uhr abläuft, dann kommt der Aufzug.' },
};
export const MODUS_IDS = Object.keys(MODI);

/** Zeit im Zwischenstopp, wenn mehrere Menschen mit Timer spielen (Sekunden). */
export const TIMER = 100;

export const RAEUME = [
  {
    id: 'fasslager', name: 'Fasslager', satz: 'In den Fässern steckt Beute.', groesse: [14, 13], lage: 'frei', aufzug: [0, 4.6],
    saeulen: [[-7.5, -4.5, 1.15, 'faesser'], [7.5, -4.5, 1.15, 'faesser'], [-7.5, 3.5, 1.15, 'faesser'], [7.5, 3.5, 1.15, 'faesser']],
    kisten: [[-11.6, -10.8], [-10.1, -11], [-8.5, -10.7], [8.6, -10.8], [10.2, -11], [11.7, -10.6], [-1, -7.6], [0.7, -8], [-12, 9.8], [-11.8, 11.2], [12, 9.9], [11.7, 11.3], [-2.9, -1.6], [3, -1.2]], kistenArt: ['fass'], lose: [1, 3],
    truhen: [], truhenZahl: 0, gefahr: null, wellen: 2, zeit: 50,
    gegner: [['kaefer', 10], ['floh', 3]],
  },
  {
    id: 'vorratsgang', name: 'Vorratsgang', satz: 'Schau in die Nischen.', groesse: [17.5, 9.2], lage: 'frei', aufzug: [-13, 0],
    mauern: [[-10.5, -9.2, -10.5, -4.7], [-3.5, -9.2, -3.5, -4.7], [3.5, -9.2, 3.5, -4.7], [10.5, -9.2, 10.5, -4.7], [-10.5, 4.7, -10.5, 9.2], [-3.5, 4.7, -3.5, 9.2], [3.5, 4.7, 3.5, 9.2], [10.5, 4.7, 10.5, 9.2]],
    kisten: [[-8.6, -7.6], [-5.4, 7.6], [1.8, -7.8], [5.4, 7.7], [8.7, -7.7], [14, 7.4], [14.6, -7.2]], kistenArt: ['kiste', 'kiste', 'fass'], lose: [0, 1],
    truhen: [[-7, -7.4], [0, -7.4], [7, -7.4], [-7, 7.2], [0, 7.2], [7, 7.2]], truhenZahl: 2, gefahr: null, wellen: 2, zeit: 55,
    gegner: [['kaefer', 7], ['floh', 6], ['schimmel', 2]],
  },
  {
    id: 'pilzgrotte', name: 'Pilzgrotte', satz: 'Halt Abstand, wenn die Pilze pusten.', groesse: [15, 14.5], lage: 'frei', aufzug: [0, 7.4],
    massen: [[-15, -14.5, -9, -10], [-15, -10, -11.6, -5.4], [9.4, -14.5, 15, -8], [-15, 8.4, -9.8, 14.5], [7.6, 10.4, 15, 14.5], [11.8, 5.4, 15, 10.4], [-2.6, -2.4, 2.6, 1.2]],
    saeulen: [[-6.6, -6.4, 0.8, 'pilz'], [6.2, -6, 0.8, 'pilz'], [-7.4, 4, 0.8, 'pilz'], [7.2, 3.4, 0.8, 'pilz']], kisten: [], kistenArt: ['kiste'], lose: [2, 4],
    truhen: [[0, -12.2], [-12.4, 0], [12.6, -1]], truhenZahl: 1, gefahr: { art: 'sporen', orte: [[-6.6, -6.4, 2.7], [6.2, -6, 2.7], [-7.4, 4, 2.7], [7.2, 3.4, 2.7]], zahl: 4 }, wellen: 3, zeit: 60,
    gegner: [['schimmel', 5], ['faul', 5], ['floh', 4], ['kaefer', 5]],
  },
  {
    id: 'gaerkeller', name: 'Gärkeller', satz: 'Der Alte Schimmel ist aufgewacht.', groesse: [16, 14], lage: 'spiegel', aufzug: [0, 6.2], boss: 'alterschimmel', bossOrt: [0, -5],
    saeulen: [[-9.4, -6.4, 1.15, 'rund'], [9.4, -6.4, 1.15, 'rund'], [-9.4, 6.2, 1.15, 'faesser'], [9.4, 6.2, 1.15, 'faesser']],
    kisten: [[-13.8, 0.4], [13.8, 0.6]], kistenArt: ['fass'], lose: [1, 2], truhen: [], truhenZahl: 0, gefahr: { art: 'poison', orte: [[-13.2, -11, 1.9], [13.2, -10.8, 1.9], [-13, 11, 1.8]], zahl: 3 }, wellen: 1, zeit: 0,
    gegner: [['schimmel', 1]],
  },
  {
    id: 'hackstube', name: 'Hackstube', satz: 'Die Klingen fahren hin und her.', groesse: [16.5, 16.5], lage: 'frei', aufzug: [0, 9.6],
    massen: [[-16.5, -16.5, -6.4, -6.4], [6.4, -16.5, 16.5, -6.4], [-16.5, 6.4, -6.4, 16.5], [6.4, 6.4, 16.5, 16.5]],
    kisten: [[-14.8, -4.8], [14.8, 4.8], [-4.8, -14.9], [4.9, -14.9]], kistenArt: ['kiste'], lose: [0, 2],
    truhen: [[-14, 0], [14, 0], [0, -14]], truhenZahl: 1, gefahr: { art: 'saw', orte: [[-14.4, -3.1, 14.4, -3.1, 6.4], [3.1, -14.4, 3.1, 8, 5.6]], zahl: 2 }, wellen: 3, zeit: 65,
    gegner: [['stachel', 5], ['schuetze', 5], ['kaefer', 6], ['floh', 3]],
  },
  {
    id: 'ofenkammer', name: 'Ofenkammer', satz: 'Glüht der Rost, geh runter.', groesse: [18, 11.5], lage: 'frei', aufzug: [-11.5, 4.6],
    mauern: [[0, -11.5, 0, -8.6], [0, -3.9, 0, 3.9], [0, 8.6, 0, 11.5]],
    kisten: [[-16.2, -9.8], [16.2, 9.8], [16.3, -9.6], [2, 0]], kistenArt: ['kiste', 'fass'], lose: [1, 3],
    truhen: [[15.4, 0], [9, -9.6]], truhenZahl: 1, gefahr: { art: 'rost', orte: [[0, -6.2, 1.7], [0, 6.2, 1.7], [-8, -3, 1.9], [8.6, 3, 1.9], [8, -4.6, 1.9]], zahl: 5 }, wellen: 3, zeit: 70,
    gegner: [['faul', 5], ['stachel', 4], ['blech', 2], ['kaefer', 7]],
  },
  {
    id: 'fettgrube', name: 'Fettgrube', satz: 'Schüsse fliegen über die Grube.', groesse: [15.5, 14.5], lage: 'frei', aufzug: [0, 9.9],
    gruben: [[-7.8, -6.8, -1.9, 6.4], [1.9, -6.8, 7.8, 6.4]],
    kisten: [[-13.8, -12.8], [13.8, -12.8], [-13.6, 12.6]], kistenArt: ['fass', 'kiste'], lose: [1, 2],
    truhen: [[13.2, 12], [-13, 0], [0, -12.4]], truhenZahl: 1, gefahr: { art: 'oil', orte: [[-11.4, -9.8, 1.8], [11.6, 2, 1.7], [-11.6, 6, 1.7], [4.6, -10.8, 1.7]], zahl: 3 }, wellen: 3, zeit: 75, zahl: 0.92,
    gegner: [['schuetze', 5], ['ranke', 2], ['maulwurf', 4], ['floh', 6]],
  },
  {
    id: 'kesselhaus', name: 'Kesselhaus', satz: 'Lock den Koloss gegen eine Säule.', groesse: [17, 14.5], lage: 'spiegel', aufzug: [0, 6.6], boss: 'blechkoloss', bossOrt: [0, -5.5],
    saeulen: [[-8.6, -5.2, 1.25, 'rund'], [8.6, -5.2, 1.25, 'rund'], [-8.6, 4.8, 1.25, 'rund'], [8.6, 4.8, 1.25, 'rund']],
    kisten: [[-15, -12], [15, -12]], kistenArt: ['kiste'], lose: [1, 2], truhen: [], truhenZahl: 0, gefahr: { art: 'rost', orte: [[-14, 0, 1.8], [14, 0, 1.8]], zahl: 2 }, wellen: 1, zeit: 0,
    gegner: [['kaefer', 1]],
  },
  {
    id: 'bibliothek', name: 'Bibliothek', satz: 'Geister gehen durch die Regale.', groesse: [16.5, 14], lage: 'frei', aufzug: [0, 3.4],
    mauern: [[-12.4, -7, -2.6, -7], [2.6, -7, 12.4, -7], [-7.8, 0, 7.8, 0], [-12.4, 6.6, -3, 6.6], [3, 6.6, 12.4, 6.6]],
    kisten: [[-15, -12.4], [15, -12.4], [15, 12.4], [-15, 12.4]], kistenArt: ['kiste'], lose: [0, 2],
    truhen: [[0, -12], [-14.4, 0], [14.4, 0]], truhenZahl: 1, gefahr: null, wellen: 3, zeit: 80,
    gegner: [['geist', 6], ['magier', 2], ['floh', 5], ['kaefer', 5]],
  },
  {
    id: 'klingenflur', name: 'Klingenflur', satz: 'Warte, bis die Klinge vorbei ist.', groesse: [19.5, 9.8], lage: 'frei', aufzug: [-16, 0],
    saeulen: [[-12.4, -4.6, 0.95, 'rund'], [-12.4, 4.6, 0.95, 'rund'], [-5, -4.6, 0.95, 'rund'], [-5, 4.6, 0.95, 'rund'], [5, -4.6, 0.95, 'rund'], [5, 4.6, 0.95, 'rund'], [12.4, -4.6, 0.95, 'rund'], [12.4, 4.6, 0.95, 'rund']],
    kisten: [[17.8, -8], [17.8, 8]], kistenArt: ['kiste'], lose: [1, 3],
    truhen: [[17, 0], [0, -8]], truhenZahl: 1, gefahr: { art: 'saw', orte: [[-8.7, -8, -8.7, 8, 4.4], [0, -8, 0, 8, 5], [8.7, -8, 8.7, 8, 4]], zahl: 3 }, wellen: 4, zeit: 85,
    gegner: [['stachel', 5], ['schuetze', 4], ['blech', 3], ['faul', 3], ['kaefer', 4]],
  },
  {
    id: 'schatzkammer', name: 'Schatzkammer', satz: 'Drei Truhen, gut bewacht.', groesse: [16.5, 16], lage: 'frei', aufzug: [0, 10.4],
    mauern: [[-7.4, -7, -2.5, -7], [2.5, -7, 7.4, -7], [-7.4, 7, -2.5, 7], [2.5, 7, 7.4, 7], [-7.4, -7, -7.4, -2.5], [-7.4, 2.5, -7.4, 7], [7.4, -7, 7.4, -2.5], [7.4, 2.5, 7.4, 7]],
    kisten: [[-14.6, -14], [14.6, -14], [-14.6, 14], [14.6, 14]], kistenArt: ['kiste'], lose: [1, 3],
    truhen: [[-4.6, -4.4], [4.6, -4.4], [0, 3.6]], truhenZahl: 3, gefahr: null, wellen: 4, zeit: 90, gold: 0.5, zahl: 0.85,
    gegner: [['blech', 3], ['magier', 2], ['ranke', 2], ['geist', 3], ['stachel', 3], ['kaefer', 7]],
  },
  {
    id: 'thronsaal', name: 'Thronsaal', satz: 'Der Kartoffelkönig wartet.', groesse: [18.5, 16.5], lage: 'spiegel', aufzug: [0, 7.6], boss: 'kartoffelkoenig', bossOrt: [0, -7],
    saeulen: [[-10.6, -9.4, 1.15, 'kerze'], [10.6, -9.4, 1.15, 'kerze'], [-10.6, 8.4, 1.15, 'kerze'], [10.6, 8.4, 1.15, 'kerze']],
    kisten: [[-16.6, 1], [16.6, 1.4]], kistenArt: ['kiste', 'fass'], lose: [0, 2], truhen: [], truhenZahl: 0, gefahr: null, wellen: 1, zeit: 0,
    gegner: [['kaefer', 1]],
  },
];

export const raumVon = (ebene) => RAEUME[Math.max(1, Math.min(EBENEN, ebene | 0)) - 1];
export const istBossEbene = (ebene) => !!raumVon(ebene).boss;
export const abschnittVon = (ebene) => ABSCHNITTE.findIndex((a) => ebene >= a.von && ebene <= a.bis);
