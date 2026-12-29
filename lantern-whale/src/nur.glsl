// === common
// Two bodies, one sheet of paper with the word "light" written all over it.
precision highp float;
precision highp int;
uniform mat4 VP;
uniform vec3 eye;
uniform float T, clock, open, flash, focus, aperture, mirror;
const float LEAVE = 5.4, HOME = 19.4, TRIP = 3.6;
const vec3 LAMP = vec3(0.0, 1.0, 0.0);
const vec3 AMBER = vec3(1.0, 0.60, 0.20);
const vec3 SEA = vec3(0.10, 0.78, 0.80);

vec3 floatWhale(vec3 p) {            // the whale climbs, then hangs in the air
  float up = smoothstep(8.5, 14.0, T), a = mix(0.42, 0.12, up) + 0.04 * sin(clock * 0.5);
  p.xy = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
  return p + vec3(0.0, mix(2.5, 3.15, up) + 0.14 * sin(clock * 0.6), 0.0);
}
vec3 bob(vec3 p) { return p + LAMP + vec3(0.0, 0.025 * sin(clock * 1.1), 0.0); }
vec3 heart() { return mix(bob(vec3(0.0)), floatWhale(vec3(0.75, -0.1, 0.0)), open); }

// === ink
// Reads the page of handwriting. r = letter, g = "this word is gold".
uniform sampler2D words;
vec2 ink(vec2 uv) {
  vec2 t = texture(words, uv, -0.6).rg;
  float far = length(fwidth(uv) * vec2(2048.0, 1024.0));
  return vec2(min(1.0, t.r * mix(1.15, 2.6, smoothstep(1.2, 7.0, far))), t.g);
}
float blurOf(vec3 p) {
  float d = distance(p, eye);
  return clamp((abs(d - focus) - 0.16 * focus) / d * aperture, 0.0, 1.0);
}
vec3 haze(vec3 c, vec3 p) {
  float d = distance(p, eye);
  return c * exp(-max(0.0, d - focus - 1.0) * 0.095);
}

// === scrap.vert
layout(location=0) in vec2 aP;      // across (-1..1), along (0..1)
layout(location=1) in vec4 aB;      // whale: part, u, v, side
layout(location=2) in vec4 aH;      // half a scrap: on the whale, on the lantern
layout(location=3) in vec4 aA;      // lantern: part, u, v, random
out vec2 vUvA, vUvB; out vec3 vPos; out vec4 vB, vA; out vec2 vGo;
const float LEN = 8.4, PI = 3.14159265;

vec3 spine(float s) {                // 0 = nose, 1 = root of the tail
  float q = s - 0.36, beat = clock * 1.35 - s * 3.0;
  float y = -1.15 * q * q + (0.03 + 0.55 * pow(max(0.0, s - 0.12), 2.0)) * sin(beat);
  return vec3(-q * LEN, y, 0.22 * sin(clock * 0.45 - s * 2.2) * s);
}
vec2 girth(float s) {                // half height, half width
  float front = pow(max(0.0, 1.0 - pow(1.0 - min(s / 0.40, 1.0), 2.1)), 0.72);
  float x = clamp((s - 0.30) / 0.70, 0.0, 1.0);
  float back = mix(1.0, 0.13, pow(x * x * (3.0 - 2.0 * x), 0.82));
  return vec2(0.88, 0.92) * front * back * vec2(1.0, mix(1.0, 0.62, x));
}
vec3 whale(vec2 c) {
  float part = aB.x, side = aB.w;
  if (part < 0.5) {
    float s = c.x, a = c.y * 2.0 * PI - 0.5 * PI, up = sin(a);
    vec2 g = girth(s);
    float flat_ = mix(0.58, 0.90, smoothstep(0.05, 0.42, s));                    // a long, low brow
    float y = up * g.x * (up < 0.0 ? 1.06 : flat_);
    y += 0.24 * exp(-pow((s - 0.66) * 22.0, 2.0)) * pow(max(0.0, up), 14.0);   // small back fin
    y -= 0.16 * (1.0 - smoothstep(0.0, 0.22, s));                              // the head dips
    return spine(s) + vec3(0.0, y, cos(a) * g.y);
  }
  float a = c.x, b = c.y;
  if (part < 1.5) {                                                            // tail
    float chord = 0.95 * pow(1.0 - a, 0.55) * (0.72 + 0.28 * smoothstep(0.0, 0.25, a)) + 0.02;
    float back = 0.62 * pow(a, 1.35) + b * chord;
    vec3 p = spine(0.965 + back / LEN);
    p.y -= 0.16 * a * a * cos(clock * 1.35 - 3.3);
    return p + vec3(0.0, 0.0, side * (0.03 + 1.62 * a));
  }
  float s = 0.31, beat = 0.42 * sin(clock * 1.35 - 0.9 - a * 0.9);             // long fins
  float th = -0.42 + beat * (0.4 + 0.8 * a);
  float chord = 0.66 * pow(max(0.0, 1.0 - pow(a, 2.4)), 0.7) + 0.02;
  vec3 root = spine(s) + vec3(0.0, -0.40, side * 0.80 * girth(s).y);
  float bump = 0.035 * sin(a * 34.0) * (1.0 - b);
  return root + vec3(0.35 - 0.95 * a * a - b * chord + bump, sin(th) * 2.7 * a, side * cos(th) * 2.7 * a);
}
vec3 lantern(vec2 c) {
  float kind = aA.x, side = aB.w, turn = PI + 0.45 * sin(clock * 0.24);
  vec3 p;
  if (kind < 0.5) {
    float a = c.x * 2.0 * PI + turn, h = 2.0 * c.y - 1.0;
    float r = 0.15 + 0.25 * sqrt(max(0.0, 1.0 - pow(abs(h), 2.7))) - 0.007 * abs(sin(c.y * PI * 15.0));
    p = vec3(sin(a) * r, h * 0.44, cos(a) * r);
  } else if (kind < 1.5) {
    float a = c.x * 2.0 * PI, r = 0.168 * min(1.0, c.y * 1.6);
    p = vec3(sin(a) * r, side * (0.485 - 0.07 * smoothstep(0.6, 1.0, c.y)), cos(a) * r);
  } else if (kind < 2.5) {
    float a = c.x * 2.0 * PI, sway_ = 0.03 * sin(clock * 1.7) * c.y;
    float r = 0.012 + 0.030 * smoothstep(0.16, 0.24, c.y) * (1.0 - 0.3 * c.y);
    p = vec3(sin(a) * r + sway_, -0.48 - 0.36 * c.y, cos(a) * r);
  } else {
    float a = c.y * PI, b = c.x * 2.0 * PI, r = 0.15 + 0.012 * cos(b);
    p = vec3(cos(a) * r, 0.47 + sin(a) * r * 1.35, 0.012 * sin(b));
  }
  return bob(p);
}
vec3 spin(vec3 p, vec3 k, float a) {
  return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a));
}
void main() {
  float r = aA.w, low = aA.x < 0.5 ? aA.z : 0.5;
  float out_ = clamp((T - LEAVE - 1.5 * (1.0 - low) - 0.9 * r) / TRIP, 0.0, 1.0);
  float home = clamp((T - HOME - 1.0 * aB.y - 0.6 * r) / (TRIP * 0.8), 0.0, 1.0);
  float k = out_ * (1.0 - home), e = k * k * (3.0 - 2.0 * k), air = sin(PI * k);

  vec2 q = vec2(aP.x, aP.y * 2.0 - 1.0), snug = q * mix(0.93, 1.0, 1.0 - e);
  vec3 a0 = lantern(aA.yz), b0 = floatWhale(whale(aB.yz));
  vec2 qa = aA.x > 1.5 ? q.yx : q;
  vec3 da = lantern(aA.yz + qa * aH.zw) - a0;
  vec3 db = floatWhale(whale(clamp(aB.yz + snug * aH.xy, vec2(0.0), vec2(1.0)))) - b0;

  // the way between: up and around, in one rising spiral
  vec3 c = mix(a0, b0, e);
  float turn = air * (2.6 + 1.6 * r) + 2.0 * PI * e;
  c.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * c.xz;
  vec2 away = vec2(cos(r * 91.0 + turn), sin(r * 91.0 + turn));
  c.xz += away * air * (0.25 + 1.5 * fract(r * 17.0)) * (0.4 + e);
  c.y += air * 0.9 * (fract(r * 29.0) - 0.35);
  vec3 axis = normalize(vec3(sin(r * 63.0), cos(r * 41.0), sin(r * 87.0)) + 0.01);
  vec3 p = c + spin(mix(da, db, e), axis, 2.0 * PI * e * (1.0 + floor(r * 3.0)));

  if (mirror < 0.0) p.x += 0.05 * sin(p.y * 9.0 + clock * 2.0) * min(1.0, p.y);
  p.y = max(p.y, 0.01) * mirror;

  vec2 la = aA.yz + qa * aH.zw, wb = aB.yz + snug * aH.xy;
  vUvA = vec2(la.x * 2.26 / 0.062 / 64.0, (0.5 - la.y * 0.92 / 0.062) / 32.0);
  float ang = wb.y * 2.0 * PI - 0.5 * PI, face = cos(aB.z * 2.0 * PI - 0.5 * PI) < 0.0 ? 1.0 : -1.0;
  vUvB = aB.x < 0.5 ? vec2(face * wb.x * LEN / 0.133 / 64.0, -asin(clamp(sin(ang), -1.0, 1.0)) * 0.95 / 0.133 / 32.0)
                    : vec2(wb.x * 2.2 / 0.095 / 64.0 + aB.w * 0.3, wb.y * 0.7 / 0.095 / 32.0);
  vB = vec4(aB.x, wb, aB.w);
  vA = vec4(aA.x, la, r);
  vGo = vec2(e, air);
  vPos = p;
  gl_Position = VP * vec4(p, 1.0);
}

// === scrap.frag
in vec2 vUvA, vUvB; in vec3 vPos; in vec4 vB, vA; in vec2 vGo;
out vec4 frag;
const float PI = 3.14159265;
void main() {
  vec2 ta = ink(vUvA), tb = ink(vUvB);
  vec3 e = normalize(eye - vPos), n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(n, e) < 0.0) n = -n;
  float rim = pow(1.0 - max(0.0, dot(n, e)), 2.2), top = 0.5 + 0.5 * n.y * mirror;

  // First form. The paper glows and the writing is dark.
  vec3 first;
  if (vA.x < 0.5) {
    float h = 2.0 * vA.z - 1.0, wake = smoothstep(3.6, 6.0, T) * (1.0 - vGo.x);
    float glow = 0.42 + 0.42 * exp(-h * h * 2.4) + 0.05 * sin(clock * 9.0) * sin(clock * 5.3);
    vec3 sheet = mix(vec3(1.0, 0.33, 0.07), vec3(1.0, 0.58, 0.20), exp(-h * h * 2.0)) * glow * (0.62 + 0.38 * dot(n, e));
    sheet *= 1.0 - 0.45 * smoothstep(0.90, 1.0, abs(cos(vA.z * PI * 15.0)));
    first = mix(sheet, mix(vec3(0.16, 0.03, 0.02), vec3(0.62, 0.05, 0.03), ta.g), min(1.0, ta.r * 1.1));
    first = mix(first, sheet * 0.45 + AMBER * 1.7 * ta.r, wake);         // the ink catches fire
  } else {
    vec3 tint = vA.x < 1.5 ? vec3(0.42, 0.20, 0.09) : vA.x < 2.5 ? vec3(0.80, 0.10, 0.07) : vec3(0.50, 0.27, 0.11);
    first = tint * (0.18 + 0.75 * ta.r + 0.8 * rim);
  }

  // Second form. The skin is dark and the writing glows.
  float belly = 0.0, mark = 1.0, eyeball = 0.0;
  if (vB.x < 0.5) {
    float s = vB.y, a = vB.z * 2.0 * PI - 0.5 * PI, up = sin(a);
    belly = smoothstep(0.02, -0.45, up + 0.35 * smoothstep(0.35, 0.8, s));
    float pleat = smoothstep(0.35, 0.75, abs(sin(a * 13.0)));
    mark = mix(1.0, 0.35 + 0.75 * pleat, belly * (1.0 - smoothstep(0.42, 0.55, s)));
    float lip = up + 0.02 + 2.6 * pow(max(0.0, s - 0.05), 1.7);
    mark *= 1.0 - 0.85 * smoothstep(0.050, 0.020, abs(lip)) * (1.0 - smoothstep(0.235, 0.255, s));
    vec2 d = vec2((s - 0.262) * 8.4, (up + 0.13) * 0.85);
    eyeball = smoothstep(0.058, 0.038, length(d));
    mark *= 1.0 - 0.7 * smoothstep(0.15, 0.10, length(d)) * (1.0 - eyeball);
  } else {
    belly = 0.35 + 0.4 * vB.y;
  }
  vec3 tone = mix(SEA, vec3(0.70, 0.96, 1.00), belly);
  tone = mix(tone, vec3(0.42, 0.40, 1.00), 0.55 * smoothstep(0.45, 1.0, vB.x < 0.5 ? vB.y : 0.85) * (1.0 - belly));
  float light = 0.42 + 0.62 * top + 0.75 * rim;
  vec3 h = vPos; h.y *= mirror;
  float warm = exp(-distance(h, heart()) * 1.05);
  vec3 letter = mix(tone, vec3(1.0, 0.74, 0.32), tb.g * 0.85);
  vec3 second = (tone * 0.11 + letter * tb.r * 1.05) * light * mark;
  second += AMBER * warm * (0.20 + 0.9 * tb.r) * mark;
  second += vec3(1.0, 0.85, 0.55) * eyeball * 1.4;
  second += tone * flash * (0.25 + tb.r);

  vec3 c = mix(first, second, smoothstep(0.25, 0.8, vGo.x));
  c += mix(AMBER, vec3(0.55, 0.95, 1.0), vGo.x) * vGo.y * 0.55;          // bright while it flies
  frag = vec4(haze(c, vPos), blurOf(vPos));
}

// === water.vert
layout(location=0) in vec3 aPos;
out vec3 vPos;
void main() { vPos = aPos; gl_Position = VP * vec4(aPos, 1.0); }

// === water.frag
in vec3 vPos;
out vec4 frag;
float ring(float d, float born, float speed) {
  float a = T - born;
  return a < 0.0 ? 0.0 : exp(-pow((d - a * speed) * 2.6, 2.0)) * exp(-a * 0.34);
}
void main() {
  float d = length(vPos.xz), far = distance(vPos, eye);
  vec2 t = ink(vec2(vPos.x + 0.03 * sin(vPos.z * 5.0 + clock), vPos.z) / 0.13 / vec2(64.0, 32.0));
  float idle = (0.5 + 0.5 * sin(d * 9.0 - clock * 2.2)) * exp(-d * 1.1) * (1.0 - open);
  float wave = ring(d, 6.0, 2.4) + ring(d, 6.9, 2.6) + 1.6 * ring(d, 11.3, 4.2) + ring(d, 12.0, 4.0) + 0.8 * ring(d, 23.6, 1.8);
  vec3 glow = mix(AMBER * exp(-d * 1.5) * 0.75, mix(SEA, vec3(0.3, 0.4, 1.0), 0.35) * exp(-d * 0.30) * 0.34, open);
  float lap = 0.55 + 0.45 * sin(vPos.x * 1.7 + vPos.z * 2.9 + clock * 0.9) * sin(vPos.z * 1.3 - clock * 0.6);
  vec3 c = vec3(0.002, 0.006, 0.012) + glow * (0.12 + t.r * lap * 1.3);
  c += mix(AMBER, vec3(0.5, 0.95, 1.0), open) * (wave * (0.18 + 1.1 * t.r) + idle * t.r * 0.8);
  c += vec3(0.02, 0.06, 0.08) * t.r * lap;
  float see = mix(0.50, 0.86, smoothstep(2.0, 40.0, far));
  frag = vec4(c * exp(-far * 0.03), see);
}

// === screen.vert
layout(location=0) in vec2 aP;
out vec2 vXy;
void main() { vXy = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }

// === sky.frag
// An aurora, typed one letter at a time. It only wakes for the second form.
uniform vec2 size;
uniform float cell, tanY;
uniform vec3 right, upward, ahead;
in vec2 vXy;
out vec4 frag;
float hash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float curtain(vec2 d, float base, float seed_) {
  float hem = base + 0.09 * noise(vec2(d.x * 1.8 + clock * 0.05, seed_)) + 0.055 * sin(d.x * 7.0 + clock * 0.16 + seed_ + 1.5 * sin(d.x * 3.0));
  float up = d.y - hem;
  float folds = 0.06 + 1.5 * pow(noise(vec2(d.x * 15.0 + 3.0 * noise(vec2(d.x * 3.0, clock * 0.10 + seed_)), seed_ + clock * 0.12)), 2.0);
  return smoothstep(-0.012, 0.012, up) * exp(-max(0.0, up) * 4.2) * folds;
}
void main() {
  vec2 px = vXy * size, g = vec2(cell * 0.55, cell);
  vec2 q = ((floor(px / g) + 0.5) * g / size * 2.0 - 1.0) * vec2(size.x / size.y, 1.0) * tanY;
  vec3 ray = normalize(ahead + q.x * right + q.y * upward);
  vec2 d = vec2(atan(ray.x, -ray.z), abs(ray.y));
  float one = curtain(d, 0.06, 2.0), two = curtain(d * vec2(1.3, 1.0), 0.20, 9.0);
  float wake = 0.10 + 0.90 * open;
  vec3 c = mix(vec3(0.04, 0.62, 0.50), vec3(0.34, 0.16, 0.72), smoothstep(0.05, 0.45, d.y)) * one * 0.75;
  c += mix(vec3(0.10, 0.36, 0.72), vec3(0.50, 0.14, 0.55), smoothstep(0.2, 0.6, d.y)) * two * 0.50;
  c = c * wake + vec3(0.010, 0.020, 0.045) * exp(-d.y * 3.0);
  c += vec3(0.25, 0.50, 0.60) * flash * exp(-d.y * 2.0) * 0.6;
  float shift = hash(vec2(floor(px.y / cell), 3.0));            // no two lines start alike
  vec2 t = texture(words, vec2(px.x / cell / 64.0 + shift, -px.y / cell / 32.0), -0.3).rg;
  frag = vec4(c * (0.12 + 1.35 * t.r), aperture * 0.5);
}

// === spark.vert
// Stars, the sparks that ride the spiral, and the one flame that never goes out.
layout(location=0) in vec4 aS;
uniform float sparkScale;
out float vA; out vec3 vC; flat out int vStar;
void main() {
  float r = fract(aS.w); vec3 p;
  vStar = 0;
  if (aS.w < 1.0) {
    vStar = 1;
    p = eye + aS.xyz * 70.0;
    vA = 0.30 + 0.70 * pow(0.5 + 0.5 * sin(clock * (0.6 + r * 1.5) + r * 60.0), 3.0);
    vC = vec3(0.86, 0.95, 1.0);
    gl_PointSize = sparkScale * (5.0 + 13.0 * r * r);
  } else if (aS.w < 2.0) {
    float fly = smoothstep(5.6, 7.4, T) * (1.0 - smoothstep(22.5, 24.5, T));
    float life = fract(clock * (0.05 + 0.10 * aS.z) + r * 7.0), turn = aS.x * 6.283 + clock * (0.35 + 0.5 * aS.z) + life * 3.0;
    float wide = mix(0.5, 0.8 + 3.6 * aS.y, open);
    p = vec3(cos(turn) * wide, 0.05 + life * mix(1.6, 6.0, open), sin(turn) * wide);
    vA = sin(3.1416 * life) * (0.12 + 0.88 * fly) * (0.4 + 0.6 * r);
    vC = mix(AMBER, vec3(0.40, 0.95, 1.0), step(0.35, aS.y) * open);
    gl_PointSize = sparkScale * mix(26.0, 70.0, open) * (0.25 + 0.6 * r * r) / max(0.8, distance(eye, p));
  } else {
    p = heart();
    p += normalize(eye - p) * mix(0.45, 1.3, open);
    vA = mix(0.20, 0.26, open) + 0.55 * smoothstep(4.2, 6.6, T) * (1.0 - smoothstep(7.5, 10.5, T)) + 0.35 * flash;
    vC = AMBER;
    gl_PointSize = min(900.0, sparkScale * mix(1150.0, 2700.0, open) / distance(eye, p));
  }
  gl_Position = VP * vec4(p, 1.0);
}

// === spark.frag
in float vA; in vec3 vC; flat in int vStar;
out vec4 frag;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float core = max(0.0, exp(-dot(p, p) * (vStar == 1 ? 40.0 : 5.0)) - (vStar == 1 ? 0.0 : 0.0067));
  float rays = vStar == 1 ? (exp(-abs(p.x) * 26.0) + exp(-abs(p.y) * 26.0)) * max(0.0, 1.0 - length(p)) * 0.8 : 0.0;
  frag = vec4(vC * (core + rays) * vA, 0.0);
}

// === blur.frag
uniform sampler2D src;
uniform vec2 dir;
in vec2 vXy;
out vec4 frag;
void main() {
  vec4 c = texture(src, vXy) * 0.227;
  c += (texture(src, vXy + dir * 1.385) + texture(src, vXy - dir * 1.385)) * 0.316;
  c += (texture(src, vXy + dir * 3.231) + texture(src, vXy - dir * 3.231)) * 0.0705;
  frag = c;
}

// === lens.frag
uniform sampler2D sharp, soft, softer, glow;
uniform float fade;
in vec2 vXy;
out vec4 frag;
void main() {
  vec4 s = texture(sharp, vXy);
  vec3 a = texture(soft, vXy).rgb, b = texture(softer, vXy).rgb, g = texture(glow, vXy).rgb;
  vec3 c = mix(s.rgb, a, smoothstep(0.02, 0.45, s.a));
  c = mix(c, b, smoothstep(0.40, 1.0, s.a));
  c += b * b * 0.40 + g * 0.26;
  c *= 1.0 - 0.42 * pow(length(vXy - 0.5) * 1.35, 2.6);
  c = 1.0 - exp(-c * 1.75);
  c = pow(c, vec3(1.06));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - 0.5) / 255.0;
  frag = vec4(c, fade);
}
