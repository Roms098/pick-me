#!/bin/bash
# Every step, from drawing to the finished videos. Three pieces are rendered at a time.
set -e; cd "$(dirname "$0")"; mkdir -p out/bits fonts; cp ../www/fonts/saira*.woff2 fonts/
node draw.js; for c in corin robot; do python3 anime25/tools/rig_build.py characters/$c; done; python3 sound.py
bit() { node anime25/render/render.mjs "$1" "out/bits/$2.mp4" --from "$3" --to "$4" --crf 17 --software > "out/bits/$2.log" 2>&1; }; export -f bit
printf '%s\n' 'film.json a5 756 966' 'film.json a1 0 306' 'film.json a2 306 522' 'film.json a3 522 756' 'shots/corin.json c1 0 180' 'shots/corin.json c2 180 360' 'film.json a6 966 1080' | xargs -P3 -L1 bash -c 'bit "$0" "$1" "$2" "$3"'
printf "file '%s.mp4'\n" a1 a2 a3 a5 a6 > out/bits/a.txt; printf "file '%s.mp4'\n" c1 c2 > out/bits/c.txt
ffmpeg -y -v error -f concat -i out/bits/a.txt -i film.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/opening.mp4
ffmpeg -y -v error -f concat -i out/bits/c.txt -ss 24.9 -i film.wav -map 0:v -map 1:a -af "afade=t=in:d=0.5,afade=t=out:st=10:d=1" -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart out/corin.mp4
