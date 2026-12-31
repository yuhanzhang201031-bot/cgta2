#version 300 es
precision highp float;
precision highp int;

uniform ivec2 frame;
uniform int cloudLayers;
uniform int samples;
uniform int stage;  // 0: sky texture, 1: final, 2: deliberate defect reference
uniform highp sampler2D sky;
out vec4 color;

const float horizon = 0.54; // fraction of height, bottom up
const vec2 sun = vec2(0.424, 0.085);
const mat2 turn = mat2(0.83205, 0.55470, -0.55470, 0.83205);

float randomAt(ivec2 point) {
    uvec2 k = uvec2(point) * uvec2(1597334677u, 3812015801u);
    uint h = (k.x ^ k.y) * 0x9e3779b9u;
    h = (h ^ (h >> 16)) * 0x85ebca6bu;
    return float(h ^ (h >> 13)) / 4294967296.0;
}

// Continuous value noise with independent integer lattice cells, no tile lookup.
float field(vec2 p) {
    ivec2 a = ivec2(floor(p));
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float s = mix(randomAt(a), randomAt(a + ivec2(1, 0)), f.x);
    float t = mix(randomAt(a + ivec2(0, 1)), randomAt(a + ivec2(1, 1)), f.x);
    return mix(s, t, f.y) - 0.5;
}

float cloud(vec2 p) {
    float sum = 0.0;
    float strength = 0.85;
    for (int i = 0; i < cloudLayers; ++i) {
        sum += strength * field(p);
        p = turn * p * 2.09 + vec2(19.3, 7.2);
        strength *= 0.57;
    }
    return sum;
}

float square(float x) {
    return x * x;
}

vec3 atmosphere(vec2 p) {
    float h = p.y;
    float lateral = abs(p.x - sun.x);
    float distanceToSun = length((p - sun) * vec2(0.71, 1.0));
    float warm = exp(-lateral * 1.48);
    vec3 mist = mix(vec3(0.75, 0.80, 0.82), vec3(1.04, 0.72, 0.47), warm);
    vec3 dusk = mix(vec3(0.50, 0.66, 0.77), vec3(1.0, 0.66, 0.49), warm);
    vec3 blue = mix(vec3(0.20, 0.40, 0.56), vec3(0.43, 0.59, 0.72), warm);
    vec3 c = mix(mist, dusk, smoothstep(0.0, 0.10, h));
    c = mix(c, blue, smoothstep(0.055, 0.35, h));
    c *= 1.0 - 0.41 * smoothstep(0.22, 0.72, h);

    // Thin, swept high cloud, then a backlit bank with a warm underside.
    vec2 streak = vec2(p.x * 2.9, h * 31.0 + p.x * 1.55);
    streak.y += 3.4 * field(streak * vec2(0.45, 0.11));
    float cirrus = smoothstep(-0.12, 0.48, cloud(streak));
    c = mix(c, mix(vec3(0.83, 0.67, 0.65), vec3(1.0, 0.80, 0.62), warm),
            cirrus * 0.68 * smoothstep(0.08, 0.28, h));
    vec2 body = vec2(2.32 * p.x, 7.0 * h) + vec2(4.5, 3.4);
    body.y += 0.44 * field(body * 1.3) + 0.15 * field(body * 5.0);
    float envelope = h - (0.24 + 0.035 * p.x + 0.055 * field(body * 0.66));
    float depth = cloud(body) + 0.19 - 0.42 * abs(envelope / 0.139);
    vec3 rim = mix(vec3(0.88, 0.62, 0.54), vec3(1.08, 0.76, 0.45), warm);
    vec3 shadow = mix(vec3(0.19, 0.275, 0.395), vec3(0.58, 0.43, 0.44), warm);
    shadow += cloud(body * vec2(3.7, 6.2)) * 0.098;
    vec3 bank = mix(rim, shadow, smoothstep(-0.025, 0.23, depth + envelope * 0.68));
    c = mix(c, bank, smoothstep(-0.095, 0.025, depth) * smoothstep(0.055, 0.15, h));

    // Sunset and a second layer of far-off low clouds in front of the disk.
    c += vec3(0.24, 0.16, 0.035) * exp(-distanceToSun * 5.5);
    c += vec3(0.65, 0.43, 0.16) * exp(-distanceToSun * 21.0);
    float disk = length(p - sun);
    c = mix(c, vec3(1.0, 1.0, 0.92), 1.0 - smoothstep(0.020, 0.0215, disk));
    vec2 low = vec2(p.x * 6.8, h * 51.0);
    low.y += field(low * vec2(0.55, 0.21)) * 1.6;
    float cover = cloud(low + vec2(9.1, 6.8)) + 0.06 - abs(h - 0.049) * 5.9;
    vec3 flanks = mix(vec3(0.35, 0.46, 0.58), vec3(0.92, 0.54, 0.39), warm);
    flanks += 0.17 * vec3(1.0, 0.6, 0.27) * exp(-lateral * 3.4);
    c = mix(c, flanks, smoothstep(-0.03, 0.20, cover) * 0.78);
    return mix(mist + vec3(0.08, 0.12, 0.10) * warm, c, smoothstep(0.0, 0.038, h));
}

vec3 reflectedSky(vec2 q, float lod) {
    float u = 0.5 + q.x * float(frame.y) / float(frame.x);
    return textureLod(sky, vec2(u, q.y), lod).rgb;
}

// Painterly facets in picture coordinates. There is no time or simulation state.
vec2 facets(vec2 p, float rough, float detail) {
    float v = 121.0 * log(1.0 + 10.0 * p.y);
    vec2 g = vec2(31.0 * p.x / (0.73 + p.y), v);
    g += vec2(1.25 * field(g * 0.22), 1.8 * field(g * vec2(0.16, 0.13)));
    float swell = field(g * vec2(0.32, 0.25));
    vec2 a = vec2(field(g), field(turn * g + vec2(47.0, 11.0)));
    vec2 b = vec2(field(1.91 * turn * g), field(2.18 * g + vec2(-7.0, 3.0)));
    vec2 c = vec2(field(4.45 * g), field(4.92 * turn * g));
    return rough * (0.72 * a + 0.49 * b + 0.38 * c * detail + vec2(0.0, swell * 0.35));
}

vec2 periodicReference(vec2 p) {
    vec2 phase = p * 6.2831853 * vec2(1080.0 / 384.0, 1080.0 / 96.0);
    float bend = 1.1 * sin(phase.x) + 0.5 * cos(phase.x * 3.0);
    float y = phase.y * 4.0 + bend;
    return vec2(0.25 * cos(phase.x * 2.0 + phase.y),
                0.25 * sin(y) + 0.11 * cos(phase.y * 9.0 + bend));
}

vec3 water(vec2 p) {
    float d = p.y;
    float band = smoothstep(0.0, 0.55, d);
    float wind = field(vec2(p.x * 4.2, d * 25.0)) +
                 0.55 * field(vec2(p.x * 12.0, d * 57.0));
    float rough = 0.76 + 0.59 * wind;
    float detail = smoothstep(0.10, 0.50, d);
    vec2 tilt = stage == 2 ? periodicReference(p) : facets(p, rough, detail);
    vec2 lookup = vec2(p.x, d * 0.83) + tilt * vec2(0.26, 0.35 + d * 0.68);
    lookup.y = abs(lookup.y);
    float lod = 2.7 + band + (stage == 2 ? 0.0 : wind);
    vec3 reflection = reflectedSky(lookup, lod);
    vec3 deep = mix(vec3(0.11, 0.25, 0.34), vec3(0.029, 0.13, 0.19), band);
    float strength = 0.82 - 0.36 * band - min(0.24, 0.56 * d);
    vec3 c = mix(deep, reflection, strength - 0.19 * tilt.y);
    vec2 delta = (lookup - sun) / vec2(0.027 + 0.05 * d, 0.021 + 0.025 * d);
    float glint = exp(-dot(delta, delta));
    float glow = exp(-abs(delta.x) * 0.32 - abs(delta.y) * 0.23);
    c += vec3(1.6, 1.24, 0.68) * glint + vec3(0.33, 0.16, 0.06) * glow;
    if (stage == 2) return c;
    float fog = 0.014 + 0.013 * field(vec2(p.x * 6.0, 2.1));
    vec3 haze = reflectedSky(vec2(p.x, 0.0), 2.5);
    return mix(haze, c, 1.0 - exp(-square(d / fog)));
}

void main() {
    float pixel = 1.0 / float(frame.y);
    vec2 p = gl_FragCoord.xy * pixel;
    p.x -= 0.5 * float(frame.x) * pixel;
    if (stage == 0) {
        color = vec4(atmosphere(p), 1.0);
        return;
    }
    p.y -= horizon;
    vec3 c;
    if (p.y >= 0.0) {
        c = reflectedSky(p, 0.0);
    } else {
        p.y = -p.y;
        const vec2 jitter[4] = vec2[4](vec2(0.13, 0.37), vec2(-0.13, -0.37),
                                       vec2(-0.37, 0.13), vec2(0.37, -0.13));
        c = vec3(0.0);
        for (int i = 0; i < samples; ++i)
            c += water(p + pixel * jitter[i]);
        c /= float(samples);
    }
    color = vec4(c, 1.0);
}
