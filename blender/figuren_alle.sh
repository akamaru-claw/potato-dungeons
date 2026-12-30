#!/usr/bin/env bash
# Alle Figuren backen und exportieren (rund 20 Minuten auf dem Laptop)
cd "$(dirname "$0")/.."; mkdir -p build
for h in knolle pommes suess; do LINES_MAX=20 blender/b.sh helden.py $h backen || exit 1; done
for g in kaefer floh schimmel schuetze stachel faul maulwurf ranke geist blech magier; do LINES_MAX=20 blender/b.sh gegner.py $g backen || exit 1; done
LINES_MAX=20 blender/b.sh boss.py backen
echo FERTIG
