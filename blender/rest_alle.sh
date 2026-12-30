#!/usr/bin/env bash
# Architektur, Requisiten, Boden, Waffen und Symbole backen
cd "$(dirname "$0")/.."
for w in boden mauer dinge; do LINES_MAX=20 blender/b.sh keller.py $w backen || exit 1; done
LINES_MAX=20 blender/b.sh turm.py turm backen || exit 1
LINES_MAX=20 blender/b.sh waffen.py backen && LINES_MAX=20 blender/b.sh waffen.py icons
# Turmkarte und Spielmarken entstehen aus den fertigen Teilen, darum zuletzt
LINES_MAX=20 blender/b.sh turmbild.py turm && LINES_MAX=20 blender/b.sh turmbild.py koepfe
echo FERTIG
