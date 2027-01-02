extends Node
# A small test: one street of Rotward, the scrap robot and the dead, drawn by Godot.
const YAW := 0.6
const PITCH := 0.86
const FOV := 26.0
const NEON := ["3fe8f0", "ff3fa0", "ffb35a"]
enum { WALK, WIND, BITE, HURT, DEAD }

var info: Dictionary
var grid: AStarGrid2D
var view: SubViewport
var box: SubViewportContainer
var cam: Camera3D
var hud: Control
var mats := {}
var seen: Array[ShaderMaterial] = [] # those that must know where the robot is
var houses := {}
var dist := 28.0
var look := Vector3.ZERO
var shake := 0.0
var me: Dictionary
var dead: Array[Dictionary] = []
var torch: SpotLight3D
var beam: MeshInstance3D
var flash: OmniLight3D
var near: OmniLight3D # a little light that stays with the robot, so it never gets lost
var rain: ShaderMaterial
var lamps: Array[OmniLight3D] = []
var kills := 0
var wave := 1
var hp := 100.0
var safe := 0.0
var over := 0.0
var light_on := true
var move := Vector2.ZERO # from the thumb stick
var clock := 0.0
var full := true # the full look, or the light one for slower phones
var slow := 0.0
var moon: DirectionalLight3D
var sky: Environment
var mist: Array[MeshInstance3D] = []
var floor_mat: ShaderMaterial
var floors := {}
var bot := "" # a test drives the robot by itself

func shader(n: String, more := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/%s.gdshader" % n)
	for k in more: m.set_shader_parameter(k, more[k])
	return m

func _ready() -> void:
	info = JSON.parse_string(FileAccess.get_file_as_string("res://assets/street.json"))
	box = SubViewportContainer.new(); box.stretch = true; box.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST; box.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); box.mouse_filter = Control.MOUSE_FILTER_IGNORE; add_child(box)
	view = SubViewport.new(); view.positional_shadow_atlas_size = 2048; view.msaa_3d = Viewport.MSAA_DISABLED; view.use_hdr_2d = true; box.add_child(view)
	air(); street(); people()
	hud = preload("res://hud.gd").new(); hud.main = self; add_child(hud)
	get_window().size_changed.connect(fit); fit()
	for a in OS.get_cmdline_user_args():
		if a.begins_with("bot="): bot = a.substr(4)

func fit() -> void:
	var s := get_window().size; var q: int = maxi(1, roundi(minf(s.x, s.y) / 440.0)); box.stretch_shrink = q
	var t := tan(deg_to_rad(FOV) / 2.0); dist = maxf(14.5 / (2.0 * t), 11.0 / (2.0 * t * s.x / s.y))

func noise() -> NoiseTexture2D:
	var n := FastNoiseLite.new(); n.frequency = 0.012; n.fractal_octaves = 4; n.seed = 7
	var t := NoiseTexture2D.new(); t.noise = n; t.seamless = true; t.width = 256; t.height = 256; t.generate_mipmaps = true; return t

func air() -> void:
	var e := Environment.new(); e.background_mode = Environment.BG_COLOR; e.background_color = Color("0a0c16")
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; e.ambient_light_color = Color("6a7cb8"); e.ambient_light_energy = 0.55
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC; e.tonemap_exposure = 1.15; e.tonemap_white = 4.0
	e.glow_enabled = true; e.glow_intensity = 0.9; e.glow_strength = 1.05; e.glow_bloom = 0.04; e.glow_hdr_threshold = 0.95; e.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	e.fog_enabled = true; e.fog_light_color = Color("2a2450"); e.fog_light_energy = 0.9; e.fog_density = 0.0045; e.fog_height = 1.2; e.fog_height_density = 0.05
	var w := WorldEnvironment.new(); w.environment = e; view.add_child(w)
	sky = e; moon = DirectionalLight3D.new(); moon.light_color = Color("8fa4ff"); moon.light_energy = 0.38; moon.rotation = Vector3(-1.0, -0.7, 0); moon.shadow_enabled = true; moon.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL; moon.directional_shadow_max_distance = 60.0; moon.shadow_blur = 0.6; view.add_child(moon)
	cam = Camera3D.new(); cam.fov = FOV; cam.near = 4.0; cam.far = 90.0; view.add_child(cam)
	# Mist in sheets, and rain.
	var nt := noise()
	for q in [[0.25, 0.34, 1.0, "3a3468"], [0.9, 0.24, -1.4, "2f4a6e"], [1.9, 0.14, 0.8, "5a2f5e"]]:
		var s := MeshInstance3D.new(); var p := PlaneMesh.new(); p.size = Vector2(90, 74); s.mesh = p; s.position = Vector3(32, q[0], 24); s.material_override = shader("mist", {noise = nt, amount = q[1], way = q[2], tint = Color(q[3])}); s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; view.add_child(s); mist.append(s)
	rain = shader("rain"); var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; var d := QuadMesh.new(); d.size = Vector2(0.022, 0.62); mm.mesh = d; mm.instance_count = 420
	for i in mm.instance_count: mm.set_instance_transform(i, Transform3D()); mm.set_instance_custom_data(i, Color(randf(), randf(), randf(), randf()))
	mm.custom_aabb = AABB(Vector3(-20, -2, -20), Vector3(110, 20, 90)); var r := MultiMeshInstance3D.new(); r.multimesh = mm; r.material_override = rain; r.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; view.add_child(r)
	var under := MeshInstance3D.new(); var big := PlaneMesh.new(); big.size = Vector2(300, 300); under.mesh = big; under.position = Vector3(32, -0.08, 24); var um := StandardMaterial3D.new(); um.albedo_color = Color("0b0d18"); under.material_override = um; view.add_child(under)
	# The ground, in squares, so that each one meets only its own lamps.
	var g := shader("ground", {ground = load("res://assets/ground.png"), wet = load("res://assets/wet.png"), noise = nt}); g.render_priority = -10; floor_mat = g; floors[true] = g.shader; var dull := Shader.new(); dull.code = g.shader.code.replace("#define MIRROR", ""); floors[false] = dull
	for y in 4: for x in 6:
		var s := MeshInstance3D.new(); var p := PlaneMesh.new(); p.size = Vector2(64.0 / 6.0, 12.0); s.mesh = p; s.position = Vector3((x + 0.5) * 64.0 / 6.0, 0, y * 12.0 + 6.0); s.material_override = g; s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; view.add_child(s)

func looks(f: bool) -> void:
	full = f; slow = 0.0; floor_mat.shader = floors[f]; moon.shadow_enabled = f; sky.glow_enabled = f; torch.shadow_enabled = f
	for m in mist: m.visible = f

func picture(n: String) -> Texture2D:
	for e in ["png", "webp"]:
		if ResourceLoader.exists("res://assets/t_%s.%s" % [n, e]): return load("res://assets/t_%s.%s" % [n, e])
	return null

func mat_for(n: String) -> ShaderMaterial:
	if mats.has(n): return mats[n]
	var m: ShaderMaterial
	match n:
		"neon": m = shader("glow", {power = 2.6, buzz = 0.5})
		"screen": m = shader("glow", {power = 1.8})
		"tube", "lamp": m = shader("glow", {power = 2.4})
		"glass": m = shader("glow", {power = 1.25})
		"plant", "leaf", "grass": m = shader("leaf")
		"flat", "thing": m = shader("world", {cut = false})
		_: m = shader("world")
	var t := picture(n)
	if t: m.set_shader_parameter("tex", t)
	mats[n] = m; seen.append(m); return m

func street() -> void:
	var s: Node3D = load("res://assets/street.glb").instantiate(); view.add_child(s)
	for o: MeshInstance3D in s.find_children("*", "MeshInstance3D", true, false):
		var bits := o.name.split("_"); o.material_override = mat_for(bits[0])
		if bits[0] in ["neon", "screen", "tube", "lamp", "glass", "plant", "leaf", "grass"]: o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if bits.size() > 1 and bits[1].begins_with("h"):
			var k := int(bits[1].substr(1)); if not houses.has(k): houses[k] = []
			houses[k].append(o)
	grid = AStarGrid2D.new(); grid.region = Rect2i(0, 0, info.w, info.h); grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES; grid.update()
	for y in int(info.h): for x in int(info.w): if info.grid[y][x] == "#": grid.set_point_solid(Vector2i(x, y))
	for l in info.neon: lamp(Vector3(l[0], l[1], l[2] + 0.5), Color(l[3]), 2.6, 8.0, 3.2, false)
	for i in info.lamps.size(): var l: Array = info.lamps[i]; lamp(Vector3(l[0], l[1], l[2]), Color(NEON[i % 3]), 3.4, 9.0, 2.2, true)

func lamp(at: Vector3, c: Color, power: float, reach: float, halo: float, cone: bool) -> void:
	var l := OmniLight3D.new(); l.position = at; l.light_color = c; l.light_energy = power; l.omni_range = reach; l.omni_attenuation = 1.1; l.light_specular = 1.6; view.add_child(l); lamps.append(l); l.set_meta("e", power); l.set_meta("bad", lamps.size() % 5 == 0)
	var h := MeshInstance3D.new(); var q := QuadMesh.new(); q.size = Vector2(halo, halo) * 1.6; h.mesh = q; h.material_override = shader("halo", {tint = c, amount = 0.5}); h.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; l.add_child(h)
	if cone:
		var b := MeshInstance3D.new(); b.mesh = cone_mesh(0.12, 1.9, at.y); b.material_override = shader("beam", {tint = c, amount = 0.20}); b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; l.add_child(b); b.position.y = -at.y / 2.0

func cone_mesh(top: float, bottom: float, h: float) -> ArrayMesh: # UV.y runs from the lamp to the far end
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES); var n := 20
	for i in n:
		var a := TAU * i / n; var b := TAU * (i + 1) / n
		for v in [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]:
			var r: float = lerpf(top, bottom, v[1]); st.set_normal(Vector3(cos(v[0]), (bottom - top) / h, sin(v[0])).normalized()); st.set_uv(Vector2(v[0] / TAU, v[1])); st.add_vertex(Vector3(cos(v[0]) * r, h * (0.5 - v[1]), sin(v[0]) * r))
	return st.commit()

func person(file: String, more: Dictionary) -> Dictionary:
	var o: Node3D = load("res://assets/%s.glb" % file).instantiate(); var m := shader("skin", more)
	for q: MeshInstance3D in o.find_children("*", "MeshInstance3D", true, false): q.material_override = m; q.extra_cull_margin = 1.0
	var a: AnimationPlayer = o.find_children("*", "AnimationPlayer", true, false)[0]
	for c in ["idle", "walk", "run"]: if a.has_animation(c): a.get_animation(c).loop_mode = Animation.LOOP_LINEAR
	a.playback_default_blend_time = 0.14; view.add_child(o)
	return {o = o, m = m, a = a, p = Vector2.ZERO, face = 0.0, hit = 0.0, t = 0.0}

func people() -> void:
	me = person("robot", {gloss = 0.42, lift = 1.0, hot = 2.6}); me.p = Vector2(info.start[0] + 0.5, info.start[1] + 0.5); me.swing = 0.0; me.fell = false
	var bulb := shader("glow", {power = 3.0}); mats["bulb"] = bulb; seen.append(bulb)
	for q: MeshInstance3D in me.o.find_children("bulb*", "MeshInstance3D", true, false): q.material_override = bulb
	torch = SpotLight3D.new(); torch.spot_range = 17.0; torch.spot_angle = 27.0; torch.spot_attenuation = 0.9; torch.light_energy = 62.0; torch.light_color = Color("dff1ff"); torch.shadow_enabled = true; torch.shadow_bias = 0.06; view.add_child(torch)
	beam = MeshInstance3D.new(); beam.mesh = cone_mesh(0.05, 2.1, 6.5); beam.material_override = shader("beam", {tint = Color("bfe4ff"), amount = 0.2}); beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; view.add_child(beam)
	flash = OmniLight3D.new(); flash.light_color = Color("6af0ff"); flash.omni_range = 6.0; flash.light_energy = 0.0; view.add_child(flash)
	near = OmniLight3D.new(); near.light_color = Color("cfe2ff"); near.omni_range = 4.5; near.light_energy = 1.6; near.light_specular = 0.0; view.add_child(near)
	look = at(me.p); spawn(5)

func at(p: Vector2, y := 0.0) -> Vector3: return Vector3(p.x, y, p.y)

func clear_at(p: Vector2) -> bool:
	var c := Vector2i(floori(p.x), floori(p.y)); return grid.region.has_point(c) and not grid.is_point_solid(c) and p.x > 1.0 and p.y > 1.0 and p.x < info.w - 1.0 and p.y < info.h - 1.0

func push(w: Dictionary, d: Vector2, r := 0.28) -> void:
	for v in [Vector2(d.x, 0), Vector2(0, d.y)]:
		var q: Vector2 = w.p + v
		if clear_at(q + Vector2(r, r)) and clear_at(q + Vector2(-r, r)) and clear_at(q + Vector2(r, -r)) and clear_at(q + Vector2(-r, -r)): w.p = q

func spawn(n: int) -> void:
	var tries := 0
	while n > 0 and tries < 900:
		tries += 1; var p := Vector2(randf_range(3, info.w - 3), randf_range(3, info.h - 3)); var d: float = p.distance_to(me.p)
		if d < 9.0 or d > 20.0 or not clear_at(p) or grid.get_id_path(Vector2i(p), Vector2i(me.p)).is_empty(): continue
		var z := person("walker", {gloss = 0.7, lift = 0.42, hot = 3.0}); z.p = Vector2(floorf(p.x) + 0.5, floorf(p.y) + 0.5); z.hp = 90.0; z.does = WALK; z.path = PackedVector2Array(); z.next = randf(); z.face = randf() * TAU; z.pace = randf_range(0.8, 1.1); dead.append(z); n -= 1

func play(w: Dictionary, n: String, speed := 1.0, again := false) -> void:
	if again: w.a.stop()
	if w.a.current_animation != n or again: w.a.play(n, -1, speed)
	w.a.speed_scale = 1.0

func attack() -> void:
	if over > 0.0 or me.swing > 0.0: return
	me.swing = 0.42; play(me, "swing", 1.0, true); var best: Dictionary = {}; var near := 2.4 # lean toward whoever is closest
	for z in dead:
		if z.does != DEAD and z.p.distance_to(me.p) < near: near = z.p.distance_to(me.p); best = z
	if not best.is_empty(): me.face = (best.p - me.p).angle()
	await get_tree().create_timer(0.15).timeout
	if over > 0.0: return
	var struck := false
	for z in dead:
		var d: Vector2 = z.p - me.p
		if z.does == DEAD or d.length() > 1.75 or absf(angle_difference(d.angle(), me.face)) > 1.1: continue
		struck = true; z.hp -= randf_range(26, 34); z.hit = 1.0; z.t = 0.0; push(z, d.normalized() * 0.5); z.does = HURT; play(z, "hurt", 1.0, true)
		if z.hp <= 0.0: z.does = DEAD; kills += 1; play(z, "fall", 1.0, true)
	if struck: shake = 0.16; flash.position = at(me.p + Vector2.from_angle(me.face) * 1.0, 1.2); flash.light_energy = 7.0; sparks(flash.position)

func sparks(p: Vector3) -> void:
	var s := CPUParticles3D.new(); s.one_shot = true; s.explosiveness = 1.0; s.amount = 18; s.lifetime = 0.4; s.direction = Vector3.UP; s.spread = 80.0; s.initial_velocity_min = 2.0; s.initial_velocity_max = 5.5; var b := BoxMesh.new(); b.size = Vector3.ONE * 0.05; s.mesh = b
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.albedo_color = Color(1.2, 3.4, 3.8); s.mesh.material = m; s.position = p; view.add_child(s); s.emitting = true; get_tree().create_timer(0.7).timeout.connect(s.queue_free)

func wish() -> Vector2:
	if bot == "stand" or bot == "back": return Vector2.ZERO
	if bot == "fight":
		for z in dead: if z.does != DEAD and z.p.distance_to(me.p) < 1.5: attack()
		return Vector2.ZERO
	if bot == "walk": return Vector2(0.55 * sin(clock * 0.5), -0.55 * cos(clock * 0.5))
	var k := Vector2(float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT)) - float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT)), float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN)) - float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP)))
	if k != Vector2.ZERO: return k.normalized() * (1.0 if Input.is_physical_key_pressed(KEY_SHIFT) else 0.55)
	return move

func _unhandled_key_input(e: InputEvent) -> void:
	if not e.pressed or e.echo: return
	match e.physical_keycode:
		KEY_SPACE, KEY_J: attack()
		KEY_F: light_on = not light_on

func _process(dt: float) -> void:
	# Three slow seconds in a row, and it takes the light look by itself, once.
	if clock > 4.0 and full and slow < 90.0 and bot == "":
		slow = slow + dt if dt > 0.036 else maxf(0.0, slow - dt * 2.0)
		if slow > 3.0: looks(false)
	dt = minf(dt, 0.1); clock += dt
	if over > 0.0:
		over -= dt
		if over <= 0.0: again()
	else: walk(dt)
	for z in dead.duplicate(): think(z, dt)
	if dead.is_empty() or dead.all(func(z: Dictionary) -> bool: return z.does == DEAD):
		if over <= 0.0: wave += 1; spawn(mini(4 + wave, 10))
	show_all(dt)

func again() -> void:
	for z in dead: z.o.queue_free()
	dead.clear(); hp = 100.0; kills = 0; wave = 1; me.p = Vector2(info.start[0] + 0.5, info.start[1] + 0.5); me.swing = 0.0; play(me, "idle"); spawn(5)

func walk(dt: float) -> void:
	var w := wish(); var go := w.length(); me.swing = maxf(0.0, me.swing - dt); safe += dt
	if safe > 5.0: hp = minf(100.0, hp + 5.0 * dt)
	if go > 0.12:
		var run := go > 0.8; var d := Vector2(w.x * cos(YAW) + w.y * sin(YAW), -w.x * sin(YAW) + w.y * cos(YAW)).normalized()
		var sp: float = (info.speed.run if run else info.speed.walk) * (0.45 if me.swing > 0.0 else 1.0); push(me, d * sp * dt)
		if me.swing <= 0.0: me.face = lerp_angle(me.face, d.angle(), 1.0 - exp(-12.0 * dt)); play(me, "run" if run else "walk")
	elif me.swing <= 0.0: play(me, "idle")

func think(z: Dictionary, dt: float) -> void:
	z.t += dt; z.hit = maxf(0.0, z.hit - dt * 5.0); var d: Vector2 = me.p - z.p; var far := d.length()
	match z.does:
		DEAD:
			if z.t > 6.0: dead.erase(z); z.o.queue_free()
			return
		HURT: if z.t > 0.45: z.does = WALK
		WIND:
			z.face = lerp_angle(z.face, d.angle(), 1.0 - exp(-6.0 * dt))
			if z.t > 0.5:
				z.does = BITE; z.t = 0.0; play(z, "bite")
				if far < 1.25 and over <= 0.0: bitten(18.0)
		BITE: if z.t > 0.6: z.does = WALK
		WALK:
			if over > 0.0 or far > 22.0: play(z, "idle"); return
			if far < 0.95: z.does = WIND; z.t = 0.0; play(z, "wind"); return
			z.next -= dt
			if z.next <= 0.0 or z.path.is_empty():
				z.next = randf_range(0.4, 0.7); z.path = PackedVector2Array()
				for c in grid.get_id_path(Vector2i(z.p), Vector2i(me.p)).slice(1): z.path.append(Vector2(c) + Vector2(0.5, 0.5))
			var aim: Vector2 = z.path[0] if z.path.size() > 1 else me.p
			if z.path.size() > 1 and z.p.distance_to(aim) < 0.35: z.path.remove_at(0)
			var go: Vector2 = (aim - z.p).normalized()
			for o in dead: if o != z and o.does != DEAD and o.p.distance_to(z.p) < 0.8: go += (z.p - o.p).normalized() * 0.7
			push(z, go.normalized() * info.speed.dead * z.pace * dt, 0.2); z.face = lerp_angle(z.face, go.angle(), 1.0 - exp(-7.0 * dt)); play(z, "walk", z.pace)

func bitten(n: float) -> void:
	if bot != "": n = 0.0
	hp -= n; safe = 0.0; me.hit = 1.0; shake = 0.25
	if hp <= 0.0: hp = 0.0; over = 3.4; play(me, "fall", 1.0, true)
	elif me.swing <= 0.0: me.swing = 0.22; play(me, "hurt", 1.0, true)

func show_all(dt: float) -> void:
	me.hit = maxf(0.0, me.hit - dt * 4.0)
	for w in [me] + dead: w.o.position = at(w.p); w.o.rotation.y = PI / 2.0 - w.face; w.m.set_shader_parameter("hit", w.hit * 0.55)
	# camera
	shake = maxf(0.0, shake - dt * 0.7); var mid := Vector3(clampf(me.p.x, 13.0, info.w - 13.0), 0.8, clampf(me.p.y, 10.0, info.h - 9.0)); look = look.lerp(mid, 1.0 - exp(-6.0 * dt)); look.y = 0.8
	var l := look + Vector3(randf() - 0.5, 0, randf() - 0.5) * shake; var c := cos(PITCH) * dist; cam.position = l + Vector3(sin(YAW) * c, sin(PITCH) * dist, cos(YAW) * c); cam.look_at(l)
	var eye := cam.global_transform.affine_inverse() * at(me.p, 1.0)
	for m in seen: m.set_shader_parameter("eye", eye)
	rain.set_shader_parameter("middle", look)
	# torch: in the left hand, as in the game
	var f := Vector2.from_angle(me.face); var h: Vector2 = me.p + f * 0.62 + Vector2(f.y, -f.x) * 0.2; var on := light_on and over <= 0.0
	torch.visible = on; beam.visible = on; mats["bulb"].set_shader_parameter("power", 3.0 if on else 0.15); torch.position = at(h, 1.12); var to := at(me.p + f * 5.2, 0.15); torch.look_at(to); var dir := (to - torch.position).normalized()
	beam.position = torch.position + dir * 3.25; beam.quaternion = Quaternion(Vector3.DOWN, dir)
	near.position = at(me.p, 2.0) + Vector3(sin(YAW), 0, cos(YAW)) * 1.2
	flash.light_energy = maxf(0.0, flash.light_energy - dt * 30.0)
	for q in lamps: q.visible = q.position.distance_squared_to(look) < 380.0; q.light_energy = q.get_meta("e") * (0.25 if q.get_meta("bad") and sin(clock * 23.0 + q.position.x) * sin(clock * 5.1) > 0.55 else 1.0)
	# a house opens when you are in it, a tall one also when you are behind it
	for q in info.houses:
		var k := int(q[0]); if not houses.has(k): continue
		var open: bool = me.p.x > q[1] and me.p.x < q[1] + q[3] and me.p.y > q[2] and me.p.y < q[2] + q[4] - 0.2; var s := 0.6
		while not open and s < q[5] * 0.86: var u: Vector2 = me.p + Vector2(sin(YAW), cos(YAW)) * s; open = u.x > q[1] - 1.5 and u.x < q[1] + q[3] + 1.5 and u.y > q[2] - 1.0 and u.y < q[2] + q[4]; s += 0.6
		for o: MeshInstance3D in houses[k]: o.visible = not open
