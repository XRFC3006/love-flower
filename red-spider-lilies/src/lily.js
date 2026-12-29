"use strict";
// A field of red spider lilies, written in "I love you".
// A storm takes every petal. The bare stems sink. Then it all blooms again.

// ---- change these ----
const LOVE = [
  "i love you", "seni sevaman", "я тебя люблю", "愛してる", "我爱你",
  "사랑해", "je t'aime", "te amo", "ich liebe dich", "ti amo",
  "σ'αγαπώ", "seni seviyorum", "kocham cię", "jag älskar dig", "eu te amo",
  "мен сені сүйемін", "ik hou van jou", "te iubesc", "miluji tě", "я тебе кохаю",
];
const GOLD_WORDS = 0.13;          // how many words are written in gold
const LILIES = 120;               // plants in the field
const GRASS = 8500;
const LOOP = 26;                  // seconds for one life
const STRIKES = [8.9, 9.25, 10.7]; // when the lightning comes
const MOON = [0.12, 0.095, -1];

// The camera's walk: time, target x y z, yaw, pitch, distance, roll
const PATH = [
  [ 0.0,  0.02, 1.66,  0.0,   10, 14, 1.45, -4],
  [ 1.8,  0.02, 1.66,  0.0,    5, 13, 1.62, -3],
  [ 3.8,  0.00, 1.70, -0.2,   -3, 12, 3.10,  0],
  [ 6.2,  0.00, 1.55, -1.2,   -7, 11, 5.90,  0],
  [ 9.6,  0.20, 1.55, -1.2,  -10,  9, 6.10,  2],
  [12.8,  0.00, 1.45, -1.0,   -5,  9, 5.40,  0],
  [16.2,  0.00, 1.45, -0.6,    4,  9, 4.40,  0],
  [19.6,  0.00, 1.66, -0.2,   12, 11, 3.70, -1],
  [22.8,  0.02, 1.66,  0.0,   15, 13, 2.30, -3],
];

// ---- small tools ----
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = id => document.getElementById(id);
const canvas = $("sky");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
if (!gl) { document.body.classList.add("nogl"); throw new Error("This page needs WebGL 2"); }

let seed = 20;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = (a, b) => a + (b - a) * rnd();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const unit = a => { const n = Math.hypot(...a); return a.map(x => x / n); };

// ---- shaders: lily.glsl is one file, cut at every "// === name" ----
const parts = {};
$("lily.glsl").textContent.split(/^\/\/ === /m).slice(1).forEach(s => {
  const cut = s.indexOf("\n");
  parts[s.slice(0, cut).trim()] = s.slice(cut + 1);
});
function compile(type, text) {
  const s = gl.createShader(type);
  gl.shaderSource(s, "#version 300 es\n" + text);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
    throw new Error(gl.getShaderInfoLog(s) + "\n" + text.slice(0, 80));
  return s;
}
function program(vert, frag, plant) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, parts.common + (plant ? parts.plant : "") + parts[vert]));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, parts.common + parts.ink + parts[frag]));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(vert + ": " + gl.getProgramInfoLog(p));
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(p, i).name;
    at[n] = gl.getUniformLocation(p, n);
  }
  return { p, at };
}
const petal  = program("petal.vert",  "petal.frag",  true);
const strand = program("strand.vert", "strand.frag", true);
const grass  = program("grass.vert",  "grass.frag");
const ground = program("ground.vert", "ground.frag");
const sky    = program("screen.vert", "sky.frag");
const spark  = program("spark.vert",  "spark.frag");
const rain   = program("rain.vert",   "rain.frag");
const bolt   = program("bolt.vert",   "bolt.frag");
const moth   = program("moth.vert",   "moth.frag");
const blur   = program("screen.vert", "blur.frag");
const lens   = program("screen.vert", "lens.frag");

// ---- the page of handwriting everything is cut from ----
function handwriting() {
  const c = document.createElement("canvas"), W = 2048, H = 1024, ROW = 32;
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";
  g.textBaseline = "middle";
  g.font = "700 27px ui-monospace, Menlo, Consolas, 'Droid Sans Mono', 'DejaVu Sans Mono', monospace";
  const space = 17;
  for (let y = 0, n = 0; y < H; y += ROW) {
    const line = []; let x = 0;
    for (n = Math.floor(rnd() * 1000); ; n += 1 + 2 * Math.floor(rnd() * 4)) {
      const say = LOVE[n % LOVE.length], w = g.measureText(say).width + space;
      if (x + w > W + 60) break;
      line.push([say, x]); x += w;
    }
    g.save(); g.scale(W / x, 1);       // the end of a line meets its beginning
    for (const [say, at] of line) {
      g.fillStyle = rnd() < GOLD_WORDS ? "#ff0" : "#f00";
      g.fillText(say, at, y + ROW / 2 + 1);
    }
    g.restore();
  }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const af = gl.getExtension("EXT_texture_filter_anisotropic");
  if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
const words = handwriting();

// ---- shapes ----
function buffer(data, target = gl.ARRAY_BUFFER) {
  const b = gl.createBuffer();
  gl.bindBuffer(target, b);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return b;
}
// A strip of paper: `across` cells wide, `along` cells long.
function paper(across, along) {
  const p = [], ix = [];
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) p.push(i / across * 2 - 1, j / along);
  for (let j = 0; j < along; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i, b = a + across + 1;
      ix.push(a, a + 1, b, a + 1, b + 1, b);
    }
  return { p: new Float32Array(p), ix: new Uint16Array(ix) };
}
// The same strip many times over, each copy with its own numbers (vec4s).
function copies(shape, rows, vec4s) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  buffer(shape.p);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  buffer(new Float32Array(rows.flat()));
  for (let i = 0; i < vec4s; i++) {
    gl.enableVertexAttribArray(i + 1);
    gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, vec4s * 16, i * 16);
    gl.vertexAttribDivisor(i + 1, 1);
  }
  buffer(shape.ix, gl.ELEMENT_ARRAY_BUFFER);
  gl.bindVertexArray(null);
  return () => {
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES, shape.ix.length, gl.UNSIGNED_SHORT, 0, rows.length);
  };
}
function plain(data, width, mode) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  buffer(new Float32Array(data));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, width, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return () => { gl.bindVertexArray(vao); gl.drawArrays(mode, 0, data.length / width); };
}

// ---- the field ----
const hill = (x, z) => 0.30 * Math.exp(-(x*x + z*z) / 26) - 0.015 * x*x * 0.4
  + 0.05 * Math.sin(x * 1.3 + z) + 0.04 * Math.cos(z * 1.1 - x * 0.4) - 0.012 * Math.max(0, -z - 4) ** 1.5;

const lilies = [{ x: 0, z: 0, h: 1.36, big: 1.08, late: 0.5, phase: 1.1 }];
for (let tries = 0; lilies.length < LILIES && tries < 20000; tries++) {
  const z = 1.5 - 14 * rnd() ** 1.1, x = between(-1, 1) * (2.6 + (1.5 - z) * 0.62);
  if (z > -0.8 && Math.abs(x) < 0.85 + Math.max(0, z) * 0.9) continue;   // leave the camera a path
  if (lilies.some(l => Math.hypot(l.x - x, l.z - z) < 0.78 + 0.01 * -z)) continue;
  lilies.push({ x, z, h: between(0.80, 1.50), big: between(0.74, 1.0), late: between(0, 1.4), phase: between(0, 6.283) });
}
lilies.sort((a, b) => b.z - a.z);

const near = { petals: [], whiskers: [], stalks: [], stems: [] };
const far  = { petals: [], whiskers: [], stalks: [], stems: [] };
for (const l of lilies) {
  const to = l.z > -1.7 ? near : far;
  const me = [l.x, hill(l.x, l.z) - 0.02, l.z, l.h, l.phase, l.late, l.big, rnd()];
  to.stems.push(me);
  const florets = l.h > 1.3 ? 7 : 6, turn = rnd() * 6.283;
  for (let i = 0; i < florets; i++) {
    const az = turn + i / florets * 6.283 + between(-0.15, 0.15), up = between(0.12, 0.62), roll = rnd() * 6.283;
    to.stalks.push([...me, az, up, 0, rnd()]);
    for (let k = 0; k < 6; k++) to.petals.push([...me, az, up, roll + k * 1.0472 + between(-0.12, 0.12), rnd()]);
    for (let k = 0; k < 7; k++) to.whiskers.push([...me, az, up, roll + 0.5 + k * 0.8976, rnd()]);
  }
}
const draw = [near, far].map((f, i) => ({
  petals:   copies(paper(i ? 2 : 6, i ? 11 : 26), f.petals, 3),
  whiskers: copies(paper(1, i ? 12 : 28), f.whiskers, 3),
  stalks:   copies(paper(1, 2), f.stalks, 3),
  stems:    copies(paper(i ? 1 : 4, i ? 8 : 20), f.stems.map(s => [...s, 0, 0, 0, rnd()]), 3),
}));

const blades = Array.from({ length: GRASS }, () => {
  const z = 3.2 - 13 * rnd() ** 1.35, x = between(-1, 1) * (2.4 + (3.2 - z) * 0.62);
  return [x, hill(x, z) - 0.02, z, between(0.12, 0.42) * (z > 1.2 ? 0.6 : 1), rnd(), rnd(), rnd(), rnd()];
});
const drawGrass = copies(paper(1, 4), blades, 2);

const soil = [];
for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
  const at = (a, b) => { const x = (a / 40 - 0.5) * 30, z = 5 - b / 40 * 22; return [x, hill(x, z), z]; };
  const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
  soil.push(...a, ...b, ...c, ...b, ...d, ...c);
}
const drawSoil = plain(soil, 3, gl.TRIANGLES);
const drawScreen = plain([-1, -1, 3, -1, -1, 3], 2, gl.TRIANGLES);

const sparks = [];
for (let i = 0; i < 46; i++) sparks.push(...unit([between(-1.1, 1.1), between(0.10, 0.95), -1]), rnd() * 0.99);
for (let i = 0; i < 150; i++) {
  const x = between(-4, 4), z = between(-5, 1);
  sparks.push(x, hill(x, z), z, 1 + rnd() * 0.99);
}
for (let i = 0; i < 90; i++) sparks.push(rnd(), rnd(), rnd(), 2 + rnd() * 0.99);     // the guest's gold dust
const drawSparks = plain(sparks, 4, gl.POINTS);
const four = n => Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()]);
const drawRain = copies(paper(1, 1), four(620), 1);
const drawMoths = copies(paper(2, 1), four(9), 1);

// Lightning is a random walk downhill that sometimes changes its mind.
function lightning(x, z) {
  const out = [];
  (function walk(x, y, wide, floor) {
    while (y > floor) {
      const nx = x + between(-0.42, 0.40), ny = y - between(0.18, 0.55);
      out.push(x - wide, y, z, x + wide, y, z, nx - wide, ny, z, x + wide, y, z, nx + wide, ny, z, nx - wide, ny, z);
      if (rnd() < 0.20 && wide > 0.02) walk(nx, ny, wide * 0.42, ny - between(0.8, 2.4));
      x = nx; y = ny;
    }
  })(x, 9.5, 0.036, -0.8);
  return plain(out, 3, gl.TRIANGLES);
}
const bolts = STRIKES.map((_, i) => lightning([-0.6, 3.4, 1.2][i % 3], -9));

// ---- film ----
let W = 0, H = 0, film = null, quality = 1;
function target(w, h) {
  const t = gl.createTexture(), f = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h };
}
function load() {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
  const w = Math.max(2, Math.round(box.width * dpr)), h = Math.max(2, Math.round(box.height * dpr));
  if (w === W && h === H && film) return;
  W = canvas.width = w; H = canvas.height = h;
  if (film) {
    for (const x of film.all) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
    film.rb.forEach(r => gl.deleteRenderbuffer(r)); gl.deleteFramebuffer(film.ms);
  }
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const ms = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()];
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([kind, where], i) => {
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, where, gl.RENDERBUFFER, rb[i]);
  });
  const small = n => target(Math.max(1, W / n | 0), Math.max(1, H / n | 0));
  const sharp = target(W, H), a = [small(2), small(2)], b = [small(4), small(4)], c = [small(16), small(16)];
  film = { ms, rb, sharp, a, b, c, all: [sharp, ...a, ...b, ...c] };
}

// ---- camera ----
let dragX = 0, dragY = 0, zoom = 1;
function walk(t) {
  const n = PATH.length, wrap = i => PATH[(i + n) % n];
  const when = i => wrap(i)[0] + Math.floor(i / n) * LOOP;
  let i = n - 1;
  while (i > 0 && PATH[i][0] > t) i--;
  const t0 = when(i), t1 = when(i + 1), k = (t - t0) / (t1 - t0), out = [];
  for (let c = 1; c < 8; c++) {
    const get = j => c === 6 ? Math.log(wrap(j)[c]) : wrap(j)[c];
    const m0 = (get(i + 1) - get(i - 1)) / (t1 - when(i - 1)) * (t1 - t0);
    const m1 = (get(i + 2) - get(i)) / (when(i + 2) - t0) * (t1 - t0);
    const k2 = k * k, k3 = k2 * k;
    out.push((2*k3 - 3*k2 + 1) * get(i) + (k3 - 2*k2 + k) * m0 + (3*k2 - 2*k3) * get(i + 1) + (k3 - k2) * m1);
  }
  return out;
}
function camera(t) {
  let [x, y, z, yaw, pitch, dist, roll] = walk(t);
  y += hill(0, 0) - 0.30;
  const rad = Math.PI / 180;
  yaw = yaw * rad + dragX; pitch = clamp(pitch * rad + dragY, -0.02, 1.2);
  const aspect = W / H;
  dist = Math.exp(dist) * zoom * (aspect < 0.8 ? 0.8 / aspect : 1) ** 0.6;
  const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const eye = [x + back[0] * dist, y + back[1] * dist, z + back[2] * dist];
  eye[1] = Math.max(eye[1], hill(eye[0], eye[2]) + 0.35);
  const ahead = unit(sub([x, y, z], eye));
  let right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead);
  const c = Math.cos(roll * rad), s = Math.sin(roll * rad);
  [right, up] = [right.map((v, i) => v * c + up[i] * s), up.map((v, i) => v * c - right[i] * s)];
  const tanY = Math.tan(20 * rad), n = 0.05, f = 80, A = (f + n) / (n - f), B = 2 * f * n / (n - f);
  const sx = 1 / (tanY * aspect), sy = 1 / tanY, m = new Float32Array(16);
  for (let i = 0; i < 3; i++) {
    m[i*4] = right[i] * sx; m[i*4 + 1] = up[i] * sy; m[i*4 + 2] = -ahead[i] * A; m[i*4 + 3] = ahead[i];
  }
  m[12] = -dot(right, eye) * sx; m[13] = -dot(up, eye) * sy; m[14] = dot(ahead, eye) * A + B; m[15] = -dot(ahead, eye);
  return { eye, right, up, ahead, m, tanY, dist };
}

// ---- the button that becomes a butterfly ----
const hint = $("hint"), wings = $("wings");
const WINGSPAN = 92;                 // on the glass, in pixels
const guest = {
  age: -1, x: 80, y: 36, called: false,
  // Hold it still against the glass at first: the shader carries it from there.
  seenBy(cam) {
    const box = canvas.getBoundingClientRect(), deep = 0.42, px = 2 * deep * cam.tanY / box.height;
    const right = (this.x - box.left - box.width / 2) * px, up = (box.top + box.height / 2 - this.y) * px;
    return {
      guestFrom: cam.eye.map((e, i) => e + cam.ahead[i] * deep + cam.right[i] * right + cam.up[i] * up),
      guestRight: cam.right, guestUp: cam.up, guestAge: this.age, guestSize: WINGSPAN / 2 * px,
    };
  },
  // Walk round a shape and note how far out its edge is, so any two shapes can blend.
  outline(inside) {
    const points = [];
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a);
      let r = 110;
      while (r > 5 && !inside(Math.abs(x * r), -y * r)) r -= 0.5;
      points.push([x * r, y * r]);
    }
    return points;
  },
  async wake() {
    if (this.called) return;
    this.called = true;
    const box = hint.getBoundingClientRect();
    if (still || !wings.animate || !box.width) { hint.hidden = true; this.age = 99; return; }
    this.x = box.left + box.width / 2; this.y = box.top + box.height / 2;
    const w = box.width / 2, h = box.height / 2, s = WINGSPAN / 2;
    const pill = this.outline((x, y) => Math.hypot(Math.max(0, x - (w - h)), y) <= h);
    const moth = this.outline((x, y) => {
      x /= s; y /= s;
      return Math.min(Math.hypot(x - 0.50, (y - 0.38) * 1.55), Math.hypot((x - 0.32) * 1.35, (y + 0.40) * 1.1) + 0.03) <= 0.52;
    });
    // blend by hand, with the wing tips leading and the waist following
    const blend = k => "polygon(" + pill.map(([x, y], i) => {
      const [u, v] = moth[i], late = 0.22 * (1 - Math.min(1, Math.hypot(u, v) / s));
      let t = clamp((k - late) / (1 - 0.22), 0, 1);
      t = 1 - Math.exp(-5.2 * t) * Math.cos(5.6 * t) * (1 - t);         // a soft spring
      return `${(100 + x + (u - x) * t).toFixed(1)}px ${(100 + y + (v - y) * t).toFixed(1)}px`;
    }).join() + ")";
    const steps = Array.from({ length: 41 }, (_, i) => ({ clipPath: blend(i / 40) }));
    wings.style.left = this.x - 100 + "px"; wings.style.top = this.y - 100 + "px";
    wings.hidden = false; hint.hidden = true;
    const [paper, label, love] = [wings.firstElementChild, ...wings.firstElementChild.children];
    const act = (what, frames, duration, delay = 0, easing = "ease-in-out") =>
      what.animate(frames, { duration, delay, easing, fill: "both" });
    act(paper, steps, 1050, 0, "linear");
    act(paper, { backgroundColor: ["#1a0509", "#8a4a1c", "#5b4712"] }, 700);
    act(label, { opacity: [1, 0], letterSpacing: ["0px", "4px"], filter: ["blur(0px)", "blur(4px)"] }, 420);
    act(love, { opacity: [0, 1] }, 560, 180);
    act(wings, { filter: ["drop-shadow(0 0 1px #ff5a3a)", "drop-shadow(0 0 14px #ffc04a)", "drop-shadow(0 0 7px #ffc04a99)"] }, 1100);
    // it peels off the glass, away from the edge of the screen
    const dx = Math.max(0, 84 - this.x) + 6, dy = Math.max(0, 74 - this.y) + 4;
    act(wings, { transform: ["translate(0px,0px)", `translate(${dx}px,${dy}px)`] }, 1500, 120, "cubic-bezier(.45,0,.25,1)");
    this.x += dx; this.y += dy;
    // one slow first beat, opening flat exactly as the real one takes over
    await act(paper, { transform: ["scaleX(1)", "scaleX(0.36)", "scaleX(1)"] }, 860, 820).finished;
    this.age = 0;
    await act(wings, { opacity: [1, 0] }, 220, 30, "linear").finished;
    wings.hidden = true;
  },
};
wings.querySelector("p").textContent = (LOVE.join(" ") + " ").repeat(3);

// ---- one frame ----
let now = null;
function use(prog, extra) {
  gl.useProgram(prog.p);
  const all = { ...now, ...extra };
  for (const name in prog.at) {
    const v = all[name], at = prog.at[name];
    if (v === undefined) continue;
    if (name === "VP") gl.uniformMatrix4fv(at, false, v);
    else if (name === "kind" || v.tex) gl.uniform1i(at, v.tex ? v.unit : v);
    else if (v.length === 3) gl.uniform3fv(at, v);
    else if (v.length === 2) gl.uniform2fv(at, v);
    else gl.uniform1f(at, v);
    if (v.tex) { gl.activeTexture(gl.TEXTURE0 + v.unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); }
  }
}
function pass(to, from, dx, dy) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
  gl.viewport(0, 0, to.w, to.h);
  use(blur, { src: { tex: from.t, unit: 1 }, dir: [dx / to.w, dy / to.h] });
  drawScreen();
}
const stormAt = T => smooth(6.0, 8.2, T) * (1 - smooth(11.6, 14.0, T));
const windAt = T => 0.02 + 0.92 * smooth(6.6, 8.9, T) * (1 - smooth(11.0, 13.2, T));
function frame(T, clock, dt) {
  load();
  const cam = camera(T);
  const strike = STRIKES.map(s => T < s ? 0 : Math.exp(-(T - s) * 5.5) * (0.65 + 0.35 * Math.sin((T - s) * 70)));
  const storm = stormAt(T);
  now = {
    VP: cam.m, eye: cam.eye, T, clock, storm,
    wind: windAt(T),
    flash: Math.max(...strike),
    focus: Math.max(0.4, cam.dist - 0.16),
    aperture: clamp(1.5 * Math.exp(-(cam.dist - 1) * 0.75), 0.10, 2.0),
    embers: smooth(12.6, 14.4, T) * (1 - smooth(18.0, 21.0, T)),
    calm: 1 - smooth(5.6, 6.8, T) + smooth(19.5, 21.5, T),
    words: { tex: words, unit: 0 },
    ...guest.seenBy(cam),
  };

  gl.bindFramebuffer(gl.FRAMEBUFFER, film.ms);
  gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);
  use(sky, { size: [W, H], cell: clamp(H / 92, 7, 20), right: cam.right, upward: cam.up, ahead: cam.ahead, moon: unit(MOON), tanY: cam.tanY });
  drawScreen();

  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
  STRIKES.forEach((_, i) => { if (strike[i] > 0.02) { use(bolt, { glow: strike[i] * 2.6 }); bolts[i](); } });
  gl.disable(gl.BLEND);

  gl.enable(gl.DEPTH_TEST);
  const flowers = T < 13.9 || T > 15;
  for (const d of draw) {
    if (flowers) { use(petal); d.petals(); use(strand, { kind: 2 }); d.whiskers(); }
    use(strand, { kind: 0 }); d.stems();
    use(strand, { kind: 1 }); d.stalks();
  }
  if (now.calm > 0.01 || guest.age >= 0) { use(moth); drawMoths(); }
  use(grass); drawGrass();
  use(ground); drawSoil();

  gl.enable(gl.BLEND);
  gl.depthMask(false);
  use(spark, { sparkScale: H / 640 }); drawSparks();
  if (storm > 0.01) { use(rain); drawRain(); }
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  // develop: resolve, three softer prints, then the lens
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.ms);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.sharp.f);
  gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  const { sharp, a, b, c } = film;
  pass(a[1], sharp, 1, 0); pass(a[0], a[1], 0, 1);
  pass(b[1], a[0], 1.3, 0); pass(b[0], b[1], 0, 1.3);
  pass(c[1], b[0], 1, 0); pass(c[0], c[1], 0, 1);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  // in the storm each frame keeps a little of the last one, so petals streak
  const keep = 0.62 * smooth(7.6, 9.0, T) * (1 - smooth(11.4, 12.6, T));
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ZERO);
  use(lens, { sharp: { tex: sharp.t, unit: 1 }, soft: { tex: a[0].t, unit: 2 }, softer: { tex: b[0].t, unit: 3 },
              glow: { tex: c[0].t, unit: 4 }, fade: 1 - Math.pow(keep, dt * 60) * (keep > 0 ? 1 : 0) });
  drawScreen();
}

// ---- the code under the flowers is this code ----
const KEYWORD = /^(const|let|function|return|for|if|else|while|of|in|new|throw|continue|break|uniform|out|void|layout|flat|struct|discard|bool|int|float|vec2|vec3|vec4|mat2|mat4|precision|highp|sampler2D)$/;
const TOKEN = /(\/\/.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+\.?\d*\b)|([A-Za-z_$][\w$]*)|([<>&])/g;
const escape_ = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const script = ["lily.js", "sound.js", "lily.glsl"].flatMap(file =>
  $(file).textContent.trim().split("\n").map((text, i) => ({
    file, html: `<i>${i + 1}</i>` + text.replace(TOKEN, (m, note, str, num, name) =>
      note ? `<em>${escape_(m)}</em>` : str ? `<q>${escape_(m)}</q>` : num ? `<b>${m}</b>`
      : name ? (KEYWORD.test(m) ? `<u>${m}</u>` : m) : escape_(m)),
  })));
// It reads slowly while you can read, and races when the wind does.
const pace = [0];
for (let i = 1; i <= 260; i++) {
  const t = i / 10;
  pace.push(pace[i - 1] + 0.10 + smooth(1.5, 4, t) * (1 - smooth(22, 25, t)) * 0.6 + 1.6 * smooth(6.5, 9, t) * (1 - smooth(11.5, 14, t)));
}
const lines = $("lines"), fileName = $("file");
let shownTop = -1, shownRows = 0;
function read(T) {
  const box = lines.parentElement.clientHeight;
  if (!box) return;
  const row = 19, i = Math.min(259, Math.floor(T * 10)), k = T * 10 - i;
  const at = (pace[i] + (pace[i + 1] - pace[i]) * k) / pace[260] * script.length;
  const top = Math.floor(at), rows = Math.ceil(box / row) + 1;
  if (top !== shownTop || rows !== shownRows) {
    shownTop = top; shownRows = rows;
    let html = "";
    for (let j = 0; j < rows; j++) html += `<div>${script[(top + j) % script.length].html}</div>`;
    lines.innerHTML = html;
    fileName.textContent = script[(top + 2) % script.length].file;
  }
  lines.style.transform = `translateY(${-(at - top) * row}px)`;
}

// ---- hands ----
const fingers = new Map(); let gap = 0, held = false;
canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; held = true; });
canvas.addEventListener("pointermove", e => {
  const was = fingers.get(e.pointerId);
  if (!was) return;
  if (fingers.size === 1) {
    dragX -= (e.clientX - was[0]) * 0.006;
    dragY = clamp(dragY + (e.clientY - was[1]) * 0.004, -0.3, 1.1);
  }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gap) zoom = clamp(zoom * gap / d, 0.55, 2.2);
    gap = d;
  }
});
for (const up of ["pointerup", "pointercancel"])
  canvas.addEventListener(up, e => { fingers.delete(e.pointerId); gap = 0; held = fingers.size > 0; });
canvas.addEventListener("wheel", e => { e.preventDefault(); zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.55, 2.2); }, { passive: false });

// ---- time ----
let time = still ? 5 : 0, clock = 0, last = 0, playing = !still, slow = 0, count = 0;
const playButton = $("play"), codeButton = $("code");
function play(on) { playing = on; playButton.textContent = on ? "Pause" : "Play"; }
const muteButton = $("mute");
function listen(on) {
  sound.turn(on);
  muteButton.textContent = on ? "Mute" : "Unmute";
  if (on) guest.wake();
  if (on && !playing) play(true);
}
muteButton.onclick = () => listen(!sound.on);
hint.onclick = () => listen(true);
playButton.onclick = () => play(!playing);
$("again").onclick = () => { sound.cue(); time = 0; dragX = dragY = 0; zoom = 1; play(true); };
codeButton.onclick = () => {
  const off = document.body.classList.toggle("nocode");
  codeButton.textContent = off ? "Show code" : "Hide code";
};
addEventListener("keydown", e => {
  if (e.target.closest("button")) return;
  if (e.key === " ") { e.preventDefault(); play(!playing); }
  if (e.key === "r") $("again").click();
  if (e.key === "c") codeButton.click();
  if (e.key === "m") muteButton.click();
});
play(playing);

function tick(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
  // a slow phone gets fewer pixels, not fewer flowers
  if (ms - last < 250) { slow += ms - last; count++; }
  if (count === 50) {
    if (slow / count > 27 && quality > 0.45) quality *= 0.82;
    slow = count = 0;
  }
  if (guest.age >= 0) guest.age += dt;
  last = ms;
  if (playing) { time = (time + dt) % LOOP; clock += dt; }
  time = sound.lead(time, playing);
  if (!held && playing) { const ease = Math.exp(-dt * 0.35); dragX *= ease; dragY *= ease; zoom = zoom ** ease; }
  frame(time, clock, dt);
  read(time);
  requestAnimationFrame(tick);
}
canvas.addEventListener("webglcontextlost", e => e.preventDefault());
canvas.addEventListener("webglcontextrestored", () => location.reload());
sound.prepare({ wind: windAt, storm: stormAt, strikes: STRIKES }).catch(() => { muteButton.hidden = hint.hidden = true; });
window.lily = { seek(t) { sound.cue(); time = t % LOOP; clock = t; play(false); frame(time, clock, 1); read(time); } };
requestAnimationFrame(tick);
