// Every streak falls by itself and starts again at the top; nothing for the processor to do.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled;
uniform vec3 middle;
void vertex() {
	float h = INSTANCE_CUSTOM.x, sp = 13.0 + INSTANCE_CUSTOM.y * 5.0; vec3 o = vec3(INSTANCE_CUSTOM.z, 0.0, INSTANCE_CUSTOM.w) * 34.0;
	o.xz = mod(o.xz - middle.xz, 34.0) - 17.0 + middle.xz; o.y = 11.0 - mod(TIME * sp + h * 11.0, 11.0); o.x += o.y * 0.09;
	VERTEX = o + INV_VIEW_MATRIX[0].xyz * VERTEX.x + vec3(0.09, 1.0, 0.0) * VERTEX.y;
}
void fragment() { ALBEDO = vec3(0.30, 0.42, 0.55) * 0.34; }
