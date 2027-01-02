// Signs, tubes, lit windows: they shine by themselves.
shader_type spatial;
render_mode unshaded, cull_back;
uniform sampler2D tex : source_color, filter_nearest_mipmap, repeat_enable, hint_default_white;
uniform vec3 eye;
uniform float power = 1.0;
uniform float buzz = 0.0;
void fragment() {
	if (!IN_SHADOW_PASS && VERTEX.z - eye.z > 0.9 && length(VERTEX.xy / -VERTEX.z - eye.xy / -eye.z) * -eye.z < 2.1) discard;
	float k = 1.0 - buzz * step(0.86, sin(TIME * 31.0 + UV.x * 9.0) * sin(TIME * 7.3 + UV.x * 40.0));
	ALBEDO = COLOR.rgb * COLOR.rgb * texture(tex, UV).rgb * power * k;
}
