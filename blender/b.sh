#!/usr/bin/env bash
# Blender-Aufruf mit Speicherprüfung und knapper Ausgabe:  blender/b.sh helden.py knolle vorschau
B=${BLENDER:-$HOME/.local/opt/blender-4.5.18-linux-x64/blender}
frei=$(free -m | awk 'NR==2{print $7}'); [ "$frei" -lt 700 ] && { echo "Zu wenig Speicher frei: $frei MB"; exit 9; }
S=$1; shift; cd "$(dirname "$0")/.."
nice -n 5 "$B" -b --python-exit-code 1 -P "blender/$S" -- "$@" 2>&1 | grep -v -E '^Fra:|^Saved:|^Time:|^$|Blender 4.5|Blender quit|INFO|^Info: Baking|DeprecationWarn' | tail -${LINES_MAX:-40}
exit ${PIPESTATUS[0]}
