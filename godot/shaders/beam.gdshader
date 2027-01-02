// Light you can see hanging in wet air: brightest at the lamp, gone at the far end and at the rim.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform vec3 tint : source_color = vec3(1.0);
uniform float amount = 0.2;
void fragment() { float e = abs(dot(normalize(NORMAL), VIEW)); ALBEDO = tint * pow(1.0 - UV.y, 1.6) * smoothstep(0.0, 0.7, e) * amount; }
