// Wie wird das Handy gerade gehalten? Reine Rechnung aus den Winkeln des Lagesensors (deviceorientation), damit tests/drehen.test.js sie nachrechnen kann.

/** Winkel in Grad, um den das Handy aus der aufrechten Haltung gedreht ist: 0 = aufrecht, 90 = die rechte Kante ist oben, -90 = die linke Kante ist oben, 180 = auf dem Kopf.
 *  null, wenn es zu flach liegt, um das zu sagen. Gerechnet wird mit der Richtung, in der oben ist. Darum ist egal, wohin man schaut und wie weit man das Handy zu sich neigt. */
export function lage(beta, gamma) {
  if (beta == null || gamma == null) return null;
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b);
  /* flacher als rund 20 Grad: liegt auf dem Tisch oder fast */
  return Math.hypot(x, y) < 0.34 ? null : Math.atan2(x, y) * 180 / Math.PI;
}

/** Aus diesem Winkel und dem des Bildes (screen.orientation.angle) die Haltung: 0 = Bild steht richtig herum, 90 oder -90 = es liegt auf der Seite. null = dazwischen, dann bleibt alles, wie es war. */
export function haltung(winkel, bildwinkel) {
  if (winkel == null) return null;
  const d = ((winkel - bildwinkel) % 360 + 540) % 360 - 180, a = Math.abs(d);
  return a < 30 ? 0 : a > 60 && a < 120 ? (d > 0 ? 90 : -90) : null;
}
