// The robot and the dead. Alpha marks the parts that glow.
shader_type spatial;
uniform float lift = 0.06;
uniform float hit = 0.0;
uniform float gloss = 0.5;
uniform float hot = 2.2;
void fragment() {
	vec3 c = COLOR.rgb * COLOR.rgb;
	ALBEDO = mix(c, vec3(1.0, 0.5, 0.5), hit);
	ROUGHNESS = gloss; METALLIC = 0.0; SPECULAR = 0.6;
	EMISSION = c * COLOR.a * hot + c * vec3(0.84, 0.94, 1.0) * lift + vec3(0.8, 0.1, 0.1) * hit;
	RIM = 0.35; RIM_TINT = 0.4;
}
