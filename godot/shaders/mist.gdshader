shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled;
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
uniform vec3 tint : source_color = vec3(0.3, 0.25, 0.5);
uniform float amount = 0.2;
uniform float way = 1.0;
varying vec3 w;
void vertex() { w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float a = texture(noise, w.xz * 0.022 + vec2(TIME * 0.006 * way, TIME * 0.003)).r, b = texture(noise, w.zx * 0.05 - vec2(TIME * 0.009, 0.0)).r;
	ALBEDO = tint; ALPHA = smoothstep(0.42, 0.85, a * 0.65 + b * 0.35) * amount;
}
