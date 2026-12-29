# usage: all.sh <python with bpy and pillow> <output folder> [names]
P=$1; O=$2; D=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d); mkdir -p "$O"
export P D T
one(){ s="480 480"; [ $1 = barbell ] && s="1000 660"; "$P" "$D/gear.py" $1 $s 32 "$T/$1.png" 1 >"$T/$1.log" 2>&1 || cat "$T/$1.log"; }
export -f one
A=${*:3}; printf '%s\n' ${A:-barbell dumbbell kettlebell cable machine bands bodyweight plate medicineball exerciseball suspension ezbar trapbar landmine smithmachine sandbag} | xargs -P4 -I{} bash -c 'one {}'
"$P" - "$T" "$O" <<'PY'
import sys, glob, os
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    i = Image.open(f); i.crop(i.getbbox()).save(os.path.join(sys.argv[2], os.path.basename(f)[:-3] + 'webp'), quality=88)
PY
