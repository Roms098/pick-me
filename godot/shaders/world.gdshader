// Walls, things and cars. Whatever stands between the camera and the robot melts away.
shader_type spatial;
render_mode cull_back;
uniform sampler2D tex : source_color, filter_nearest_mipmap, repeat_enable, hint_default_white;
uniform vec3 eye; // the robot, as the camera sees it
uniform bool cut = true;
uniform float shine = 0.35;
void fragment() {
	if (cut && !IN_SHADOW_PASS && VERTEX.z - eye.z > 0.9 && length(VERTEX.xy / -VERTEX.z - eye.xy / -eye.z) * -eye.z < 2.1) discard;
	vec3 up = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
	float wet = smoothstep(0.3, 0.9, up.y);
	ALBEDO = COLOR.rgb * COLOR.rgb * texture(tex, UV).rgb * mix(1.0, 0.72, wet);
	ROUGHNESS = mix(0.72, 0.28, wet * shine * 2.0);
	SPECULAR = 0.5;
}
