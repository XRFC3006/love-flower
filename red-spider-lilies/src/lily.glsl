// === common
// Every shape here is a strip of paper with "I love you" written on it.
precision highp float;
precision highp int;
uniform mat4 VP;
uniform vec3 eye;
uniform float T, clock, wind, storm, flash, focus, aperture;

const float LOOP = 26.0;
const float TEAR = 8.4, SINK = 12.2, REST = 14.2, SPROUT = 14.2, OPEN = 16.4;
const vec3 GALE = vec3(0.96, 0.10, 0.26);
const vec3 UP = vec3(0.0, 1.0, 0.0);

// The guest is the butterfly that used to be a button.
uniform vec3 guestFrom, guestRight, guestUp;   // where the button was, facing you
uniform float guestAge, guestSize;             // seconds since take-off (below 0: not yet)
uniform float guestForm;                       // seconds since the tap (below 0: still a button)
const float FLIGHT = 4.6;
float eased(float a) { a = clamp(a / FLIGHT, 0.0, 1.0); return a * a * a * (a * (a * 6.0 - 15.0) + 10.0); }
vec3 orbit(vec4 r, float when) {
  float a = when * (0.32 + 0.2 * r.x) + r.y * 6.283;
  return vec3(sin(a) * (0.9 + 2.0 * r.z), 1.75 + 0.5 * r.w + 0.22 * sin(a * 3.1), cos(a * 1.3) * 1.1 - 0.9);
}
float wings(vec2 p) {                          // below 0 is inside
  return min(length((p - vec2(0.50, 0.38)) * vec2(1.0, 1.55)), length((p - vec2(0.32, -0.40)) * vec2(1.35, 1.1)) + 0.03) - 0.52;
}
float guestEdge(vec2 p) {                      // a button's edge melts, with a soft spring, into two wings
  float k = clamp((guestForm - 0.06) / 1.25, 0.0, 1.0);
  float form = 1.0 - exp(-5.0 * k) * cos(5.2 * k) * (1.0 - k);
  return mix(length(max(vec2(p.x - 1.0, abs(p.y)), 0.0)) - 0.478, wings(p), form);
}
const vec4 GUEST = vec4(0.35, 0.52, 0.08, 0.55);
vec3 guestPath(float age) {                    // one long curl, out of the glass and into the field
  float e = eased(age), curl = sin(3.14159 * e);
  vec3 p = mix(guestFrom, orbit(GUEST, clock + age - guestAge), e);
  float reach = distance(guestFrom, p);
  return p + curl * curl * reach * (guestUp * 0.16 * cos(e * 5.0) + guestRight * 0.26 * sin(e * 6.283))
           + 0.02 * smoothstep(0.0, 1.5, age) * guestUp * sin(age * 5.2) * (0.3 + e);
}

// === plant
// A red spider lily has no leaves when it blooms: bare stem, then fire.
layout(location=0) in vec2 aP;      // across (-1..1), along (0..1)
layout(location=1) in vec4 aRoot;   // x, y, z, height
layout(location=2) in vec4 aRnd;    // phase, delay, scale, tint
layout(location=3) in vec4 aFlo;    // azimuth, elevation, angle, random

float stemUp(float d) {
  return T < REST ? 1.0 - smoothstep(SINK, SINK + 1.4, T - d * 0.4)
                  : smoothstep(SPROUT, SPROUT + 2.3, T - d);
}
float budUp(float d)  { return T < REST ? 1.0 : smoothstep(SPROUT + 1.1, OPEN + 0.5, T - d); }
float opened(float d) { return T < REST ? 1.0 : smoothstep(OPEN, OPEN + 2.8, T - d); }

float sway(vec4 root, float phase) {
  return wind * (0.78 + 0.22 * sin(clock * 6.5 + phase - root.x * 1.4))
       + 0.045 * sin(clock * 1.2 + phase + root.x * 0.7);
}
vec3 stem(float s) {
  float h = aRoot.w * stemUp(aRnd.y);
  float a = sway(aRoot, aRnd.x) * 0.62 * h;
  vec3 lean = vec3(cos(aRnd.x), 0.0, sin(aRnd.x)) * 0.10 * h;
  vec3 p = aRoot.xyz + UP * h * s + (lean + GALE * a) * s * s;
  p.y -= a * a * 0.55 * s * s / max(h, 0.2);
  return p;
}

struct Floret { vec3 base, axis, x, y; float open, bud; };
Floret floret() {
  Floret f;
  float late = aRnd.y + 0.5 * fract(aFlo.x * 1.7);
  f.open = opened(late);
  f.bud = budUp(late);
  float e = mix(1.38, aFlo.y, f.open);
  vec3 a = vec3(cos(aFlo.x) * cos(e), sin(e), sin(aFlo.x) * cos(e));
  f.axis = normalize(a + GALE * wind * 0.75);
  f.x = normalize(cross(f.axis, vec3(0.13, 0.91, 0.39)));
  f.y = cross(f.x, f.axis);
  f.base = stem(1.0) + f.axis * 0.17 * aRnd.z * f.bud * stemUp(aRnd.y);
  return f;
}

// The storm pulls the windward flowers off first.
float torn(float r) {
  return T < REST ? max(0.0, T - (TEAR + 2.4 * r + 0.06 * (aRoot.x + 5.0))) : 0.0;
}
vec3 spin(vec3 p, vec3 k, float a) {
  return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a));
}
vec3 fly(vec3 p, vec3 c, float a, float r) {
  if (a <= 0.0) return p;
  vec3 k = normalize(vec3(sin(r * 91.0), cos(r * 57.0), sin(r * 23.0)) + 0.01);
  vec3 q = spin(p - c, k, a * (5.0 + 6.0 * r)) * (1.0 - smoothstep(1.7, 2.4, a));
  vec3 way = GALE * (1.2 * a + 2.6 * a * a);
  way.y += 0.35 * sin(a * 4.0 + r * 40.0) * a - 0.25 * a * a * fract(r * 7.0);
  way.z += (fract(r * 13.0) - 0.5) * 1.8 * a;
  return c + way + q;
}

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

// === petal.vert
// Six narrow petals per floret, rolled back so far they nearly touch the stem.
out vec2 vUv; out vec3 vPos, vN; out vec4 vTint;
void main() {
  float u = aP.x, v = aP.y, r = aFlo.w;
  Floret f = floret();
  float L = 0.47 * aRnd.z * (0.92 + 0.16 * r);
  float size = f.bud * mix(0.55, 1.0, f.open);
  vec3 rad = cos(aFlo.z) * f.x + sin(aFlo.z) * f.y;
  vec3 side = cross(f.axis, rad);

  float claw = 0.16;
  float th0 = mix(0.03, 0.50, f.open);
  float k = mix(0.06, 2.35 + 1.1 * r, f.open) / (1.0 - claw);
  float w = max(0.0, v - claw), th = th0 + k * w, m = min(v, claw);
  float a = m * cos(th0) + (sin(th) - sin(th0)) / k;
  float b = m * sin(th0) + (cos(th0) - cos(th)) / k + 0.02;
  vec3 tan_ = cos(th) * f.axis + sin(th) * rad;
  vec3 nor = cos(th) * rad - sin(th) * f.axis;

  float wide = 0.044 * aRnd.z * pow(sin(3.1416 * pow(0.05 + 0.945 * v, 0.72)), 0.75);
  float ruffle = 0.015 * sin(v * 24.0 + r * 30.0 + u * 1.3) * u * u * f.open;
  float flap = 0.05 * wind * v * v * sin(clock * 19.0 + r * 50.0);
  vec3 p = f.base + L * size * (a * f.axis + b * rad)
         + side * u * wide * size
         + nor * (ruffle + flap - 0.010 * (1.0 - u * u) * f.open);
  vec3 c = f.base + L * size * 0.35 * f.axis;
  float age = torn(fract(r * 3.7 + aFlo.z));
  p = fly(p, c, age, r);

  float slope = 0.35 * cos(v * 24.0 + r * 30.0) * u * u * f.open;
  vN = normalize(nor + side * u * 0.55 + tan_ * slope);
  vPos = p;
  vUv = vec2(r * 7.0 + v * L / 0.0205 / 64.0,
             (floor(r * 97.0) + 0.5 + u * wide / 0.0205) / 32.0);
  vTint = vec4(v, abs(u), aRnd.w, 1.0 - f.open);
  gl_Position = VP * vec4(p, 1.0);
}

// === petal.frag
in vec2 vUv; in vec3 vPos, vN; in vec4 vTint;
out vec4 frag;
void main() {
  vec2 t = ink(gl_FrontFacing ? vUv : vec2(-vUv.x, vUv.y));   // the back is written on too
  float v = vTint.x;
  vec3 red = mix(vec3(0.72, 0.01, 0.05), vec3(1.00, 0.075, 0.07), smoothstep(0.0, 0.45, v));
  red = mix(red, vec3(1.00, 0.36, 0.30), 0.75 * smoothstep(0.55, 1.0, v) + 0.18 * vTint.y);
  red = mix(red, vec3(0.95, 0.03, 0.17), vTint.z * 0.55);
  red = mix(red, vec3(1.00, 0.66, 0.42), vTint.w * 0.55);     // new letters are still hot
  vec3 n = normalize(vN), e = normalize(eye - vPos);
  if (dot(n, e) < 0.0) n = -n;
  float key = max(0.0, dot(n, normalize(vec3(-0.35, 0.80, 0.50))));
  float rim = pow(1.0 - max(0.0, dot(n, e)), 2.0);
  float light = 0.42 + 0.80 * key + 0.30 * rim;
  vec3 letter = mix(red, vec3(1.00, 0.70, 0.24), t.g * 0.9);
  vec3 c = mix(red * vec3(0.17, 0.10, 0.12), letter * 1.18, t.r) * light;
  c += flash * vec3(0.55, 0.60, 0.85) * (0.12 + 0.6 * t.r) * (0.3 + rim);
  frag = vec4(haze(c, vPos), blurOf(vPos));
}

// === strand.vert
// Stems, flower stalks and the long whiskers: one line of writing each.
uniform int kind;                    // 0 stem, 1 stalk, 2 whisker
out vec2 vUv; out vec3 vPos; out vec4 vTint;
vec3 whisker(Floret f, float s, float r) {
  float L = 0.70 * aRnd.z * (0.88 + 0.24 * r) * f.bud * mix(0.18, 1.0, f.open);
  vec3 rad = cos(aFlo.z) * f.x + sin(aFlo.z) * f.y;
  vec3 p1 = L * (0.72 * f.axis + 0.16 * f.open * rad - 0.16 * f.open * UP);
  vec3 p2 = L * (0.86 * f.axis + f.open * (0.30 * rad + 0.36 * UP));
  p2 += GALE * wind * L * 0.5 + 0.012 * sin(clock * 2.3 + r * 40.0) * rad;
  return f.base + 2.0 * s * (1.0 - s) * p1 + s * s * p2;
}
void main() {
  float u = aP.x, s = aP.y, r = aFlo.w, wide, row, len;
  vec3 p, q;
  float hot = 0.0;
  if (kind == 0) {
    p = stem(s); q = stem(s + 0.02);
    wide = 0.021 * aRnd.z * mix(1.25, 0.85, s); row = 0.021; len = aRoot.w;
    hot = T > REST ? smoothstep(0.75, 1.0, s) * (1.0 - smoothstep(0.7, 1.0, stemUp(aRnd.y))) : 0.0;
  } else {
    Floret f = floret();
    if (kind == 1) {
      vec3 t = stem(1.0);
      p = mix(t, f.base, s * 1.05); q = p + (f.base - t) * 0.1 + f.axis * 1e-4;
      wide = 0.012 * aRnd.z * mix(1.0, 1.5, s) * f.bud; row = 0.014; len = 0.1;
    } else {
      p = whisker(f, s, r); q = whisker(f, s + 0.02, r);
      vec3 c = f.base;
      float age = torn(0.25 + 0.75 * fract(r * 5.3 + aFlo.z)), swell = smoothstep(0.945, 0.965, s);
      p = fly(p, c, age, r); q = fly(q, c, age, r);
      wide = mix(0.0042, 0.0095 * sin(3.1416 * clamp((s - 0.94) / 0.06, 0.08, 0.95)), swell) * aRnd.z;
      row = 0.0100; len = 0.7;
      hot = swell;
    }
  }
  vec3 d = q - p, e = eye - p;
  vec3 side = normalize(cross(d, e) + 1e-6);
  p += side * u * wide;
  vPos = p;
  vUv = vec2(r * 5.0 + aRnd.x + s * len / row / 64.0, (floor(aRnd.x * 31.0 + r * 53.0) + 0.5 + asin(clamp(u, -1.0, 1.0)) / 1.571 * wide * 1.3 / row) / 32.0);
  vTint = vec4(u, s, hot, aRnd.w);
  gl_Position = VP * vec4(p, 1.0);
}

// === strand.frag
uniform int kind;
in vec2 vUv; in vec3 vPos; in vec4 vTint;
out vec4 frag;
void main() {
  vec2 t = ink(vUv);
  float s = vTint.y, round_ = sqrt(max(0.0, 1.0 - vTint.x * vTint.x));
  vec3 green = mix(vec3(0.16, 0.52, 0.26), vec3(0.50, 0.62, 0.27), smoothstep(0.4, 1.0, s));
  vec3 c = kind == 0 ? green : kind == 1 ? vec3(0.52, 0.50, 0.24)
         : mix(vec3(0.85, 0.02, 0.06), vec3(1.0, 0.20, 0.17), s);
  vec3 gold = vec3(1.0, 0.76, 0.28);
  c = mix(c, gold, vTint.z);
  float body = kind == 2 ? mix(0.36, 0.62, vTint.z) : 0.13;
  c = mix(c * body, c * 1.15, t.r) * (0.35 + 0.75 * round_);
  c += flash * vec3(0.5, 0.6, 0.9) * (0.1 + 0.5 * t.r) * (1.2 - round_);
  frag = vec4(haze(c, vPos), blurOf(vPos));
}

// === grass.vert
layout(location=0) in vec2 aP;
layout(location=1) in vec4 aRoot;   // x, y, z, height
layout(location=2) in vec4 aRnd;
out vec2 vUv; out vec3 vPos; out vec4 vTint;
void main() {
  float s = aP.y, h = aRoot.w;
  float gust = wind * (0.8 + 0.35 * sin(clock * 8.0 - aRoot.x * 1.6 + aRoot.z))
             + 0.08 * sin(clock * 1.3 + aRnd.x * 6.3 + aRoot.x);
  vec3 lean = vec3(cos(aRnd.x * 6.283), 0.0, sin(aRnd.x * 6.283)) * (0.25 + 0.5 * aRnd.y);
  vec3 p = aRoot.xyz + UP * h * s + (lean + GALE * gust * 1.3) * h * s * s;
  p.y -= h * s * s * min(0.7, abs(gust) * 0.6);
  vec3 side = normalize(cross(UP + lean * s, eye - p));
  p += side * aP.x * 0.0105 * (1.0 - 0.75 * s) * (1.0 + 0.10 * distance(eye, p));
  vPos = p;
  vUv = vec2(aRnd.z * 9.0 + s * h / 0.024 / 64.0, (floor(aRnd.w * 32.0) + 0.5 + aP.x * 0.42) / 32.0);
  vTint = vec4(aP.x, s, aRnd.y, aRnd.w);
  gl_Position = VP * vec4(p, 1.0);
}

// === grass.frag
in vec2 vUv; in vec3 vPos; in vec4 vTint;
out vec4 frag;
void main() {
  vec2 t = ink(vUv);
  vec3 c = mix(vec3(0.01, 0.12, 0.09), vec3(0.09, 0.44, 0.29), vTint.y * (0.5 + 0.7 * vTint.z));
  c = mix(c * 0.16, c * 1.2, t.r);
  c += flash * vec3(0.30, 0.45, 0.60) * t.r * vTint.y;
  frag = vec4(haze(c, vPos), blurOf(vPos));
}

// === ground.vert
layout(location=0) in vec3 aPos;
out vec3 vPos;
void main() { vPos = aPos; gl_Position = VP * vec4(aPos, 1.0); }

// === ground.frag
in vec3 vPos;
out vec4 frag;
void main() {
  vec2 t = ink(vec2(vPos.x / 0.05 / 64.0, vPos.z / 0.05 / 32.0));
  vec3 c = mix(vec3(0.003, 0.012, 0.010), vec3(0.03, 0.17, 0.12), t.r * 0.8);
  frag = vec4(haze(c, vPos), blurOf(vPos));
}

// === screen.vert
layout(location=0) in vec2 aP;
out vec2 vXy;
void main() { vXy = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }

// === clouds.frag
// The clouds and the moon, worked out once for each letter of the sky.
uniform vec2 size;
uniform float cell;
uniform vec3 right, upward, ahead, moon;
uniform float tanY;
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
float fbm(vec2 p) { return 0.55 * noise(p) + 0.29 * noise(p * 2.03 + 7.1) + 0.16 * noise(p * 4.1 + 3.7); }
void main() {
  vec2 q = (floor(gl_FragCoord.xy) + 0.5) * vec2(cell * 0.55, cell) / size * 2.0 - 1.0;
  q = q * vec2(size.x / size.y, 1.0) * tanY;
  vec3 ray = normalize(ahead + q.x * right + q.y * upward);
  vec2 d = vec2(atan(ray.x, -ray.z), ray.y) * 3.6;
  float slow = clock * 0.035;
  vec2 warp = vec2(fbm(d + slow), fbm(d + 5.2 - slow));
  float f = fbm(d * 1.15 + warp * 2.1 + vec2(storm * 0.9, 0.0));
  float edge = 0.55 - 0.09 * storm;
  float cloud = 0.20 * smoothstep(edge, edge + 0.03, f) + 1.25 * exp(-abs(f - edge) * 75.0)
              + 0.8 * exp(-abs(f - edge - 0.08) * 90.0);
  vec3 tone = mix(vec3(0.60, 0.05, 0.13), vec3(0.17, 0.32, 0.52), storm);
  vec3 c = tone * cloud * 0.72;

  float m = acos(clamp(dot(ray, moon), -1.0, 1.0)) / 0.150;
  float sea = fbm(ray.xy * 13.0 + 2.0);
  vec3 face = mix(vec3(1.00, 0.52, 0.40), vec3(0.62, 0.12, 0.13), smoothstep(0.40, 0.62, sea));
  float disc = smoothstep(1.02, 0.97, m);
  float veil = 1.0 - 0.80 * storm;
  c = mix(c, face * 1.05 * veil + c * 0.15, disc);
  c += vec3(0.42, 0.05, 0.07) * exp(-max(0.0, m - 1.0) * 2.6) * (1.0 - disc) * veil * 0.40;

  float near_ = exp(-max(0.0, -ray.y + 0.02) * 9.0);
  c += flash * vec3(0.32, 0.42, 0.62) * (0.35 + cloud);
  frag = vec4(sqrt(clamp(c * near_ * 0.5, 0.0, 1.0)), 1.0);
}

// === sky.frag
// Then the night is typed out, one letter at a time.
uniform sampler2D clouds;
uniform vec2 size, grid;
uniform float cell;
in vec2 vXy;
out vec4 frag;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  vec2 px = vXy * size;
  vec3 c = texture(clouds, (floor(px / vec2(cell * 0.55, cell)) + 0.5) / grid).rgb;
  float shift = hash(floor(px.y / cell) + 3.0);                // no two lines start alike
  vec2 t = texture(words, vec2(px.x / cell / 64.0 + shift, -px.y / cell / 32.0), -0.3).rg;
  frag = vec4(c * c * 2.0 * (0.10 + 1.25 * t.r), aperture * 0.55);
}

// === spark.vert
// Stars overhead, and embers that lift off the soil before the stems do.
layout(location=0) in vec4 aS;      // place, random
uniform float sparkScale, embers;
out float vA; flat out int vStar;
void main() {
  bool star = aS.w < 1.0, dust = aS.w >= 2.0;
  vec3 p = aS.xyz; float r = fract(aS.w);
  if (star) {
    p = eye + p * 40.0;
    vA = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(clock * (0.8 + r * 1.7) + r * 60.0), 3.0)) * (1.0 - 0.75 * storm);
    gl_PointSize = sparkScale * (7.0 + 15.0 * r * r);
  } else {
    float life = fract(clock * (0.10 + 0.10 * r) + r * 9.0);
    p += vec3(0.25 * sin(clock + r * 30.0), life * 2.3, 0.2 * cos(clock * 0.8 + r * 20.0));
    vA = embers * sin(3.1416 * life);
    gl_PointSize = sparkScale * 30.0 * (0.3 + 0.5 * r) / max(0.8, distance(eye, p));
  }
  if (dust) {                                  // gold shaken from the guest's wings
    float born = aS.x * (FLIGHT + 0.8), old = guestAge - born;
    p = guestPath(born) + (aS.y - 0.5) * 0.10 * guestRight * (0.4 + old) + (aS.z - 0.5) * 0.08 * guestUp - UP * 0.05 * old * old;
    float live = guestAge < 0.0 || old < 0.0 ? 0.0 : smoothstep(0.0, 0.12, old) * exp(-old * 1.7);
    vA = live * (0.65 + 0.35 * sin(old * 9.0 + r * 40.0)) * 1.5;
    gl_PointSize = live < 0.004 ? 0.0 : sparkScale * clamp(20.0 * (0.4 + r) / max(0.35, distance(eye, p)), 5.0, 30.0);
  }
  vStar = star ? 1 : dust ? 2 : 0;
  gl_Position = VP * vec4(p, 1.0);
}

// === spark.frag
in float vA; flat in int vStar;
out vec4 frag;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float core = exp(-dot(p, p) * (vStar == 1 ? 40.0 : 7.0));
  float rays = vStar == 1 ? (exp(-abs(p.x) * 26.0) + exp(-abs(p.y) * 26.0)) * max(0.0, 1.0 - length(p)) * 0.8 : 0.0;
  vec3 c = vStar == 1 ? vec3(1.0, 0.90, 0.86) : vStar == 2 ? vec3(1.0, 0.72, 0.28) : vec3(1.0, 0.36, 0.14);
  frag = vec4(c * (core + rays) * vA, 0.0);
}

// === rain.vert
layout(location=0) in vec2 aP;
layout(location=1) in vec4 aR;
out float vA;
void main() {
  vec3 dir = normalize(vec3(0.42, -1.0, 0.05));
  float y = 6.0 - fract(aR.y + clock * (1.25 + 0.5 * aR.w)) * 7.0;
  vec3 p = vec3((aR.x - 0.5) * 13.0 + (6.0 - y) * 0.42 - 1.4, y, 3.4 - aR.z * 10.0);
  p += dir * aP.y * (0.30 + 0.35 * aR.w);
  vec3 side = normalize(cross(dir, eye - p));
  p += side * aP.x * 0.0035 * (0.6 + 0.12 * distance(eye, p));
  vA = storm * (0.25 + 0.55 * aR.w) * aP.y;
  gl_Position = VP * vec4(p, 1.0);
}

// === rain.frag
in float vA;
out vec4 frag;
void main() { frag = vec4(vec3(0.42, 0.56, 0.86) * vA * (0.8 + 2.0 * flash), 0.0); }

// === bolt.vert
layout(location=0) in vec3 aPos;
void main() { gl_Position = VP * vec4(aPos, 1.0); }

// === bolt.frag
uniform float glow;
out vec4 frag;
void main() { frag = vec4(vec3(0.88, 0.92, 1.0) * glow, 0.0); }

// === moth.vert
// Swallowtails: the butterflies that really do visit these flowers.
layout(location=0) in vec2 aP;
layout(location=1) in vec4 aR;
uniform float calm;
uniform int solo;                    // 1 while drawing the guest
out vec2 vW; out vec2 vUv; out vec3 vPos; out float vNear;
void main() {
  bool guest = solo == 1;
  vec4 r = guest ? GUEST : aR;
  float a = clock * (0.32 + 0.2 * r.x) + r.y * 6.283;
  vec3 c = orbit(r, clock);
  vec3 go = normalize(vec3(cos(a), 0.25 * cos(a * 3.1), -sin(a * 1.3)));
  vec3 side = normalize(cross(go, UP)), top = cross(side, go);
  float flap = 0.35 + 0.95 * sin(clock * (11.0 + 4.0 * r.x) + r.y * 40.0);
  float w = 0.105 * calm;
  vec2 q = vec2(aP.x, aP.y * 2.0 - 1.0);
  vNear = 1.0;
  if (guest) {
    q *= vec2(2.0, 1.55);                                    // room for the button and its glow
    float e = eased(guestAge), turn = smoothstep(0.02, 0.55, e);
    c = guestPath(guestAge);
    vec3 ahead_ = guestPath(guestAge + 0.05) - c;
    vec3 way = normalize(mix(guestUp, normalize(ahead_ + 0.25 * length(ahead_) * UP + 1e-5), turn * 0.85));
    side = normalize(mix(guestRight, normalize(cross(way, UP) + 1e-4), turn));
    side = normalize(side - way * dot(side, way));
    go = way; top = cross(side, go);
    float t = max(guestAge + 0.45, 0.0), own = 0.60 * (1.0 - cos(t * 4.6 + 0.55 * min(t * t, 16.0)));   // slow, then quick
    flap = mix(own, flap, smoothstep(0.75, 1.0, e));
    w = mix(guestSize, 0.105 * mix(1.0, calm, smoothstep(0.92, 1.0, e)), e);
    vNear = smoothstep(0.1, 0.8, e);
  }
  vec3 wing = side * sign(q.x) * cos(flap) + top * sin(flap);
  vec3 p = c + (wing * abs(q.x) + go * q.y) * w;
  vW = vec2(abs(q.x), q.y);
  vUv = vec2(r.x * 3.0 + q.x * 0.105 / 0.022 / 64.0, (floor(r.y * 32.0) + 0.5 - q.y * 0.105 / 0.022) / 32.0);
  vPos = p;
  gl_Position = VP * vec4(p, 1.0);
}

// === moth.frag
uniform int solo;
in vec2 vW; in vec2 vUv; in vec3 vPos; in float vNear;
out vec4 frag;
void main() {
  vec2 t = ink(vUv);
  float d = wings(vW);
  vec3 gold = vec3(1.0, 0.70, 0.20) * mix(1.0, 0.30, smoothstep(-0.14, 0.0, d)) * (0.28 + 0.95 * t.r);
  if (solo == 0) {
    if (d > 0.0 || vW.x < 0.015) discard;
    frag = vec4(haze(gold, vPos), blurOf(vPos));
    return;
  }
  d = guestEdge(vW);
  float soft = max(fwidth(d), 0.004), body = smoothstep(soft, -soft, d);
  float warm = smoothstep(0.10, 0.75, guestForm);
  vec3 dark = vec3(0.055, 0.006, 0.013) + vec3(0.55, 0.05, 0.05) * smoothstep(-0.07, 0.0, d);
  vec3 c = mix(dark, gold * mix(1.25, 1.0, vNear), warm);
  float halo = exp(-max(d, 0.0) * 6.5) * smoothstep(1.0, 0.72, max(vW.x / 2.0, abs(vW.y) / 1.55));
  float glow = (0.10 + 0.55 * warm * exp(-max(0.0, guestForm - 0.75) * 0.9)) * (1.0 - vNear);
  c = c * body + vec3(1.0, 0.55, 0.18) * halo * glow * (1.0 - body);
  frag = vec4(haze(c, vPos), body);
}

// === mothfocus.frag
// Second pass for the guest: only says "keep this part sharp".
in vec2 vW; in vec3 vPos; in float vNear;
out vec4 frag;
void main() {
  if (guestEdge(vW) > 0.0) discard;
  frag = vec4(0.0, 0.0, 0.0, blurOf(vPos) * vNear);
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
