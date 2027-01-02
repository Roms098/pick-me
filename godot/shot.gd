extends "res://main.gd"
# Takes a picture after some seconds: godot res://shot.tscn -- bot=fight at=6 to=/tmp/a.png [pos=x,y]
func _ready() -> void:
	super(); var t := 3.0; var to := "/tmp/shot.png"
	for a in OS.get_cmdline_user_args():
		if a.begins_with("at="): t = float(a.substr(3))
		if a.begins_with("to="): to = a.substr(3)
		if a.begins_with("pos="): var q := a.substr(4).split(","); me.p = Vector2(float(q[0]), float(q[1])); look = at(me.p)
	# Nothing is drawn while it waits. Needs --fixed-fps 60; take this out if the scene ever gets GPU particles.
	if "look=light" in OS.get_cmdline_user_args(): looks(false)
	RenderingServer.render_loop_enabled = false
	for i in int(t * 60): await get_tree().process_frame
	RenderingServer.render_loop_enabled = true
	for i in 5: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	print('torch ', torch.visible, torch.global_position, torch.global_basis.z, ' beam ', beam.global_position, ' face ', me.face, ' eye ', me.o.position)
	get_viewport().get_texture().get_image().save_png(to); print("saved ", to, " hp ", hp, " kills ", kills, " at ", me.p); get_tree().quit()
