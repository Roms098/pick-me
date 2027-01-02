# Godot test

One street of Rotward in Godot 4.8, to compare the look and speed with the main game in `www/`. It is not the whole game.

- `node tools/godot.js` (from the repository root) takes the street, the robot and a walker out of the real game into `assets/`.
- `godot --headless --path godot --import`, then `godot --headless --path godot --export-release Web build/index.html` makes the browser version. Create `build/` first.
- `shot.tscn` saves a picture, `bench.tscn` times the full and the light look.
