#!/bin/bash
# The painted Corin, from the picture to the game and the clip. Three pieces are rendered at a time.
set -e; cd "$(dirname "$0")"; mkdir -p out/bits
python3 cut_painted.py; python3 pack_face.py & python3 pack_walk.py & python3 anime25/tools/rig_build.py characters/corin-painted; wait
bit() { node anime25/render/render.mjs shots/corin-painted.json "out/bits/$1.mp4" --from "$2" --to "$3" --crf 17 --software > "out/bits/$1.log" 2>&1; }; export -f bit
printf '%s\n' 'k1 0 120' 'k2 120 240' 'k3 240 360' | xargs -P3 -L1 bash -c 'bit "$0" "$1" "$2"'
printf "file '%s.mp4'\n" k1 k2 k3 > out/bits/k.txt
ffmpeg -y -v error -f concat -i out/bits/k.txt -ss 24 -i film.wav -map 0:v -map 1:a -af "afade=t=in:d=0.5,afade=t=out:st=10:d=2" -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart out/corin-painted.mp4
