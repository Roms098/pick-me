extends "res://main.gd"
# How long a frame takes with each effect left out.
func _ready() -> void:
	super(); bot = "stand"; for i in 20: await get_tree().process_frame
	await time("full"); looks(false); await time("light"); looks(true); await time("full"); looks(false); await time("light"); get_tree().quit()
func time(s: String) -> void:
	for i in 3: await get_tree().process_frame
	var t := Time.get_ticks_usec(); for i in 12: await get_tree().process_frame
	print("%-26s %6.1f ms  %d draw calls" % [s, (Time.get_ticks_usec() - t) / 12000.0, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)])
