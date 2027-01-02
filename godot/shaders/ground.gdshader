// The street after rain: puddles that mirror what the camera can see.
shader_type spatial;
render_mode depth_draw_always;
#define MIRROR
uniform sampler2D ground : source_color, filter_nearest_mipmap, repeat_disable;
uniform sampler2D wet : filter_linear, repeat_disable;
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
#ifdef MIRROR
uniform sampler2D screen : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D depth : hint_depth_texture, filter_nearest, repeat_disable;
#endif
uniform vec2 size = vec2(64.0, 48.0);
uniform float rain = 1.0;
varying vec3 w;
void vertex() { w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
vec2 drop(vec2 p, float t) { // rings where rain lands
	vec2 c = floor(p); float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5), a = fract(t * 1.3 + h);
	vec2 d = fract(p) - 0.5 - 0.25 * vec2(sin(h * 40.0 + floor(t * 1.3 + h)), cos(h * 70.0 + floor(t * 1.3 + h)));
	float r = length(d); return d / max(r, 0.01) * sin((r - a * 0.4) * 50.0) * smoothstep(0.07, 0.0, abs(r - a * 0.4)) * (1.0 - a);
}
#ifdef MIRROR
float far(vec2 uv, mat4 inv) { vec4 q = inv * vec4(vec3(uv, textureLod(depth, uv, 0.0).r) * 2.0 - 1.0, 1.0); return q.z / q.w; }
#endif
void fragment() {
	vec2 uv = w.xz / size;
	float hard = texture(wet, uv).r;
	float n = texture(noise, w.xz * 0.045).r * 0.7 + texture(noise, w.zx * 0.17).r * 0.3;
	float pool = smoothstep(0.50, 0.60, n + (hard - 0.5) * 0.16) * smoothstep(0.1, 0.5, hard);
	float damp = smoothstep(0.1, 0.9, hard);
	vec2 rip = (drop(w.xz * 1.7, TIME) + drop(w.xz * 2.3 + 7.0, TIME * 1.1)) * rain * pool * 0.10 + (texture(noise, w.xz * 0.6 + TIME * 0.02).rg - 0.5) * mix(0.10, 0.02, pool);
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(rip.x, 1.0, rip.y)), 0.0)).xyz);
	ALBEDO = texture(ground, uv).rgb * mix(0.95, 0.58, max(pool, damp * 0.3));
	ROUGHNESS = mix(mix(0.85, 0.42, damp), 0.13, pool); SPECULAR = mix(0.4, 0.75, pool);
#ifdef MIRROR
	float want = max(pool, damp * 0.28);
	if (want > 0.04) {
		vec3 r = reflect(-VIEW, NORMAL), p = VERTEX; float st = 0.45; vec3 got = vec3(0.0); float ok = 0.0; const vec3 sky = vec3(0.050, 0.045, 0.11);
		for (int i = 0; i < 14; i++) {
			p += r * st; st *= 1.15; vec4 c = PROJECTION_MATRIX * vec4(p, 1.0); vec2 s = c.xy / c.w * 0.5 + 0.5;
			if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) break;
			float d = far(s, INV_PROJECTION_MATRIX) - p.z;
			if (d > 0.0 && d < st * 2.5 + 0.3) { vec2 e = smoothstep(vec2(0.0), vec2(0.12), s) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - s); ok = e.x * e.y; got = textureLod(screen, s, mix(3.2, 1.0, pool)).rgb; break; }
		}
		float f = 0.30 + 0.70 * pow(1.0 - max(dot(NORMAL, VIEW), 0.0), 3.0);
		EMISSION = mix(sky, got, ok) * want * f * 1.25;
	}
#endif
}
