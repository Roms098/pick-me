# Rotward anime

A 36 second opening film and a short scene with Corin. All the pictures, voices and music are made by code.

| File | What it does |
|---|---|
| `draw.js` | Draws the parts of Corin and the robot, the zombies and the fist. Writes `characters/<name>/raw/` |
| `characters/<name>/rig.config.json` | Small settings for each rig |
| `film.json`, `film.ts` | The film: times, lines and the scenes |
| `painted/` | Corin painted with Nano Banana from `prompt-corin.md` (shortened): avatar, full picture, webtoon style |
| `cut_painted.py` | Cuts the painted Corin into parts for the rig, and draws what the painting does not show |
| `pack_face.py` | Packs her talking head for the game: `www/js/face.js`. In the game she walks in 3D, sculpted after the same painting in `www/js/sculpt.js` |
| `make-painted.sh` | All of that, and the clip `out/corin-painted.mp4` |
| `shots/` | Single shots: `hello.json` (a wave), `corin.json` (the cherry-tree clearing) |
| `sound.py` | Made-up voices, sounds and music |
| `make.sh` | Does every step and writes `out/opening.mp4` and `out/corin.mp4` |
| `anime25/` | The 2.5D character engine, from the codeframes skill "anime-25d-character" (MIT, licence inside) |
| `hill/` | The green hill, from the codeframes skill "anime-scenes" (MIT, licence inside) |

`anime25/render/page.ts` has one added line so it can play a whole film. Some `import` lines in `hill/` are marked `type`.

To make it: `CHROME_PATH=<a Chrome program> bash make.sh`. Needs Node 22.13, Python with numpy and Pillow, FFmpeg and Playwright.

To use painted art in place of the code drawing, save the pictures from `prompt-corin.md` in `characters/corin/raw/` with the same names, then run the two `rig_` tools in `anime25/tools/`.
