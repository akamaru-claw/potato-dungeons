// Stellschrauben des Turms an einer Stelle. Ausprobieren ohne Ändern: TURM='{"zahl":{"kaempfen":1}}' GRUPPE='{"hp":[…]}' node tools/balance.mjs

export const TURM = {
  steigung: 1.75,                      // Skalierwelle je Ebene: so schnell werden Gegner zäher und stärker (1,6, bis Waffen sich verzaubern ließen und der Händler nach jeder Ebene kam)
  zahl: { kaempfen: 0.95, ueberleben: 1.5 },   // Gegner je Ebene gegenüber der Grundkurve
  boss: { alterschimmel: 1.45, blechkoloss: 1.35, kartoffelkoenig: 1.6 },   // Lebenspunkte der Bosse
  lohn: { xp: 85, geld: [24, 5], durchhalten: 0.85 },   // je Ebene und Kopf: Erfahrung (eine Stufe kostet 100, siehe xpForLevel; beim Überleben gibt es diesen Anteil auch für nicht Besiegte), Knollen = geld[0] + geld[1] × Ebene, dazu Prämie, Truhen, Fässer
  erholung: 0.2, erholungBoss: 0.5,    // so viel Leben gibt der Aufzug zurück; vor einem Boss mehr, damit niemand angeschlagen oben ankommt
  wutNach: 45, muedeNach: 100,         // Sekunden ohne besiegten Gegner: erst wütend, dann zerfallen sie
  ruestung: 0.5,                       // so oft gibt eine gewöhnliche Ebene überhaupt eine Rüstung her, dann genau eine, für alle. Bosse lassen immer eine fallen
  zaehNach: 210,                       // Kämpfen: Dauert eine Ebene länger, verlieren alle Gegner nach und nach Leben. So zieht sie sich auch mit schwachen Waffen nie über rund sechs Minuten
};
export const skala = (ebene) => 1 + (ebene - 1) * TURM.steigung;
/** So viele Gegner stehen höchstens zugleich. Gilt auch für Beschwörer: Ohne Grenze riefen Krautmagier zu sechst bis zu 200 Käfer dazu. */
export const deckel = (W) => Math.round((26 + W.scaleWave * 2.6 + Math.max(0, W.scaleWave - 12) * 3) * (1 + 0.48 * (W.nAct - 1)));

/** Anpassung an die Gruppengröße (Index = Kartoffeln − 1). zahl: so viele Gegner, hp: so zäh ist jeder, sch: so hart trifft er.
 *  Allein fehlt jemand, der einen aufhebt, darum etwas weniger von allem. Beim Überleben sind viele zähe Gegner richtig, sie müssen ja nicht
 *  fallen. Beim Kämpfen muss jeder fallen: Zahl mal Zähigkeit wächst dort nur wenig schneller als die Gruppe, sonst dauerte eine Ebene zu sechst sechsmal so lang.
 *  Dafür trifft dort jeder härter: Eine Gruppe räumt schneller auf und hebt sich gegenseitig auf, sonst wäre es geschenkt (25.12.2026: 100 % Siege zu sechst auf „Ernst“). */
export const GRUPPE = {
  kaempfen: { zahl: [1, 1.6, 2.2, 2.8, 3.3, 3.8], hp: [0.82, 1.0, 1.18, 1.34, 1.48, 1.6], sch: [0.7, 1.45, 1.95, 2.55, 3.0, 3.4] },
  ueberleben: { zahl: [1, 1.7, 2.4, 3.1, 3.7, 4.3], hp: [0.82, 1.28, 1.7, 2.1, 2.5, 2.9], sch: [0.7, 0.84, 0.92, 1.0, 1.06, 1.12] },
  // Bossebenen, in beiden Modi gleich (Helfer wie beim Kämpfen): Besiegt werden muss er so oder so. Vorher galt hier der Schaden des Modus, und beim Überleben traf ein Boss zu dritt nur halb so hart wie beim Kämpfen (0,92 statt 1,95)
  boss: { hp: [0.82, 1.66, 2.6, 3.74, 5.04, 6.4], sch: [0.8, 1.3, 1.7, 1.85, 1.95, 2.05] },
};
/** D = Schwierigkeit (0 bis 4). Ab „Brutal“ schrumpft der Aufschlag auf den Schaden: Er gleicht aus, dass Gruppen sich aufhelfen, und je härter ein Treffer ist, desto seltener kommt man dazu. */
export function gruppe(n, modus, D = 0, boss = false) {
  const G = GRUPPE[boss ? 'kaempfen' : modus], i = Math.max(1, Math.min(6, n)) - 1, k = Math.max(0.2, 1 - 0.3 * Math.max(0, D - 1)), s = (boss ? GRUPPE.boss : G).sch[i];
  return { mpCount: G.zahl[i], mpHp: G.hp[i], mpDmg: s > 1 ? 1 + (s - 1) * k : s, bossHp: GRUPPE.boss.hp[i] };
}
