// A soft ball of light around a lamp, always facing the camera.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
uniform vec3 tint : source_color = vec3(1.0);
uniform float amount = 0.5;
void vertex() { MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]); }
void fragment() { float r = length(UV - 0.5) * 2.0; ALBEDO = tint * pow(max(0.0, 1.0 - r), 2.4) * amount; }
