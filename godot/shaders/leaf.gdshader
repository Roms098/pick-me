shader_type spatial;
render_mode cull_disabled;
uniform sampler2D tex : source_color, filter_nearest_mipmap, repeat_enable;
void fragment() {
	vec4 t = texture(tex, UV);
	if (t.a < 0.5) discard;
	ALBEDO = COLOR.rgb * COLOR.rgb * t.rgb; ROUGHNESS = 0.9; SPECULAR = 0.1;
	NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz); // lit like the ground it grows from
}
