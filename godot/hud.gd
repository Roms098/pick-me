extends Control
# Health, a thumb stick and three buttons, drawn by hand.
const INK := Color("dbe6ee")
const DIM := Color("8796a8")
const CYAN := Color("5fe9f2")
const PINK := Color("ff4f9a")
var main: Node
var font: Font = preload("res://assets/jersey10.woff2")
var stick := -1
var from := Vector2.ZERO
var knob := Vector2.ZERO
var held := {}
var touch := false
var u := 1.0
var fps := 60.0

func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT); mouse_filter = MOUSE_FILTER_IGNORE; touch = DisplayServer.is_touchscreen_available()

func spots() -> Dictionary: # middle and radius of each round button
	return {hit = [size - Vector2(78, 92) * u, 46.0 * u], light = [size - Vector2(170, 58) * u, 31.0 * u], look = [size - Vector2(40, 190) * u, 27.0 * u]}

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		touch = true
		if e.pressed:
			var b := spots()
			for k in b:
				if e.position.distance_to(b[k][0]) < b[k][1] * 1.25:
					held[e.index] = k
					if k == "hit": main.attack()
					elif k == "look": swap()
					else: main.light_on = not main.light_on
					return
			if stick < 0 and e.position.x < size.x * 0.6: stick = e.index; from = e.position; knob = Vector2.ZERO
		else:
			held.erase(e.index)
			if e.index == stick: stick = -1; main.move = Vector2.ZERO
	elif e is InputEventScreenDrag and e.index == stick:
		knob = (e.position - from).limit_length(58.0 * u); main.move = knob / (58.0 * u)
	elif e is InputEventMouseButton and e.pressed and not touch:
		if e.position.distance_to(spots().light[0]) < 40.0 * u: main.light_on = not main.light_on
		elif e.position.distance_to(spots().look[0]) < 34.0 * u: swap()
		else: main.attack()

func swap() -> void: main.looks(not main.full); main.slow = 99.0 # chosen by hand, so leave it alone

func _process(dt: float) -> void:
	u = clampf(minf(size.x, size.y) / 430.0, 1.0, 4.0); fps = lerpf(fps, 1.0 / maxf(dt, 0.001), 0.05)
	if "hit" in held.values(): main.attack()
	queue_redraw()

func words(at: Vector2, s: String, px: float, c: Color, al := HORIZONTAL_ALIGNMENT_LEFT, w := -1.0) -> void:
	draw_string_outline(font, at, s, al, w, int(px * u), int(5 * u), Color(0.03, 0.04, 0.07, 0.9)); draw_string(font, at, s, al, w, int(px * u), c)

func _draw() -> void:
	var m := 16.0 * u
	draw_rect(Rect2(m, m, 168 * u, 14 * u), Color("0b1019d0")); draw_rect(Rect2(m + 2 * u, m + 2 * u, 164 * u * main.hp / 100.0, 10 * u), CYAN if main.hp > 35 else PINK); draw_rect(Rect2(m, m, 168 * u, 14 * u), Color("3b5268"), false, maxf(1.0, u))
	words(Vector2(m, m + 36 * u), "Wave %d   Zombies down %d" % [main.wave, main.kills], 20, INK)
	words(Vector2(0, m + 15 * u), "Godot test   %d frames a second" % roundi(fps), 18, DIM, HORIZONTAL_ALIGNMENT_RIGHT, size.x - m)
	var b := spots(); disc(b.hit[0], b.hit[1], "Hit", held.values().has("hit"), PINK); disc(b.light[0], b.light[1], "Torch", main.light_on, CYAN); disc(b.look[0], b.look[1], "Full" if main.full else "Lite", main.full, CYAN)
	if stick >= 0: draw_circle(from, 58 * u, Color(0.05, 0.07, 0.11, 0.45)); draw_arc(from, 58 * u, 0, TAU, 40, Color(CYAN, 0.5), 2 * u); draw_circle(from + knob, 23 * u, Color(CYAN, 0.7))
	elif touch and main.clock < 9.0: words(Vector2(0, size.y - 34 * u), "Drag here to walk, further to run", 19, INK, HORIZONTAL_ALIGNMENT_CENTER, size.x * 0.56)
	elif not touch: words(Vector2(m, size.y - m), "WASD move   Shift run   Space hit   F torch", 19, DIM)
	if main.over > 0.0: words(Vector2(0, size.y * 0.42), "Scrapped", 54, PINK, HORIZONTAL_ALIGNMENT_CENTER, size.x); words(Vector2(0, size.y * 0.42 + 30 * u), "Starting again", 22, INK, HORIZONTAL_ALIGNMENT_CENTER, size.x)

func disc(at: Vector2, r: float, s: String, on: bool, c: Color) -> void:
	draw_circle(at, r, Color(0.06, 0.09, 0.14, 0.72)); draw_arc(at, r, 0, TAU, 40, c if on else Color("3b5268"), 2.5 * u); words(at + Vector2(-r, 7 * u), s, 22, INK if on or s == "Hit" else DIM, HORIZONTAL_ALIGNMENT_CENTER, r * 2)
