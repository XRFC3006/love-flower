"use strict";
// Every sound is made here, from sums of pure tones and soft noise. No recordings.
// The whole film's sound is mixed once, before it is needed, then simply played.
const sound = (() => {
  // ---- change these ----
  const VOLUME = 0.85;
  const FILM = 26;
  const THUNDER_LAG = 0.25;          // light first, then sound

  // The tune: time in the film, note (60 = middle C), how hard it is plucked.
  // Five notes only (D F G A C), so nothing in it can clash.
  const TUNE = [
    // one flower
    [0.30, 50, 0.55], [0.30, 74, 0.70], [1.10, 69, 0.55], [1.80, 72, 0.60], [2.50, 69, 0.45],
    [3.20, 55, 0.45], [3.20, 67, 0.55], [4.20, 65, 0.50], [5.00, 50, 0.45], [5.00, 62, 0.55],
    // the wind turns
    [6.20, 69, 0.45], [6.60, 77, 0.55], [7.30, 74, 0.55],
    // petals go
    [9.60, 77, 0.62], [9.80, 74, 0.60], [10.00, 72, 0.58], [10.20, 69, 0.58], [10.40, 67, 0.56], [10.60, 65, 0.56], [10.80, 62, 0.62],
    // bare stems
    [12.90, 62, 0.40], [13.70, 57, 0.35],
    // stems climb, and so does this
    [14.50, 50, 0.45], [14.70, 62, 0.42], [15.10, 65, 0.42], [15.50, 67, 0.45], [15.90, 69, 0.48],
    [16.30, 72, 0.50], [16.80, 74, 0.52], [17.20, 77, 0.55], [17.60, 81, 0.58], [18.05, 86, 0.50],
    // in flower again
    [18.70, 38, 0.60], [18.73, 50, 0.55], [18.78, 57, 0.50], [18.83, 62, 0.50], [18.88, 69, 0.50], [18.93, 74, 0.65],
    [19.60, 81, 0.52], [20.20, 79, 0.48], [20.80, 77, 0.48], [21.40, 74, 0.55], [21.40, 53, 0.40],
    [22.30, 72, 0.50], [23.00, 69, 0.48], [23.00, 50, 0.42], [23.80, 72, 0.48], [24.50, 74, 0.52], [25.20, 69, 0.42],
  ];
  const DRUM = [[7.2, 0.35], [8.0, 0.48], [8.7, 0.58], [9.3, 0.66], [9.85, 0.74], [10.35, 0.80], [10.8, 0.90]];
  const BELL = [[0.0, 0.4], [14.3, 0.3], [18.7, 0.6], [22.3, 0.3]];

  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  const ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const breath = () => new Promise(r => setTimeout(r, 0));   // let the picture draw

  // ---- instruments ----
  // A tone that rings and fades: [frequency, loudness, seconds to fade by half]
  function ring(rate, seconds, partials, attack) {
    const n = Math.floor(seconds * rate), d = new Float32Array(n);
    for (const [f, loud, half] of partials) {
      if (f > 9000) continue;
      const w = 2 * Math.PI * f / rate, r = 0.5 ** (1 / (half * rate));
      const a = 2 * r * Math.cos(w), b = r * r;
      let y1 = 0, y2 = -loud * Math.sin(w) / r;               // starts at zero, so no click
      for (let i = 0; i < n; i++) { d[i] += y1; const y = a * y1 - b * y2; y2 = y1; y1 = y; }
    }
    const up = attack * rate, down = 0.4 * rate;
    for (let i = 0; i < up; i++) d[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / up);
    for (let i = 0; i < down; i++) d[n - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / down);
    return d;
  }
  // Plucked a third of the way along: that is what shapes the harmonics.
  const string = (rate, note) => {
    const f = hz(note), long = 1.15 * 2 ** ((57 - note) / 26);
    return ring(rate, 3.8, Array.from({ length: 10 }, (_, i) => {
      const k = i + 1;
      return [f * k * Math.sqrt(1 + 0.00012 * k * k), 0.55 * Math.sin(k * 1.08) / k ** 1.55, long / (1 + 0.55 * i)];
    }), 0.004);
  };
  const bell = rate => ring(rate, 4, [[587.33, 0.5, 0.9], [1174.66, 0.22, 0.6], [1760, 0.10, 0.35]], 0.012);
  function drum(rate) {
    const n = Math.floor(1.2 * rate), d = new Float32Array(n);
    for (let i = 0, turn = 0; i < n; i++) {
      const t = i / rate;
      turn += 2 * Math.PI * (52 + 46 * Math.exp(-t * 22)) / rate;
      d[i] = Math.sin(turn) * Math.min(1, t / 0.006) * Math.exp(-t * 5.5) * Math.min(1, (n - i) / (0.2 * rate));
    }
    return d;
  }
  function thunder(rate) {
    const n = Math.floor(5 * rate), d = new Float32Array(n), dark = 1 - Math.exp(-2 * Math.PI * 150 / rate);
    const rolls = Array.from({ length: 12 }, () => 0.35 + 0.65 * rnd());
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, x = t * 2.2, k = Math.floor(x), m = ramp(0, 1, x - k);
      a += ((rnd() * 2 - 1) - a) * dark; b += (a - b) * dark;
      d[i] = 9 * b * (rolls[k] * (1 - m) + rolls[k + 1] * m) * ramp(0, 0.07, t) * Math.exp(-t * 0.8) * ramp(0, 1.2, 5 - t);
    }
    return d;
  }

  // ---- the mix ----
  async function mix(rate, sky) {
    const LEAD = 4, JOIN = 0.4;      // start early so the loop's end rings into its beginning
    const ctx = new OfflineAudioContext(2, Math.ceil((LEAD + FILM + JOIN) * rate), rate);
    const film = at => (at - LEAD + FILM) % FILM;
    const sheet = (...tracks) => {
      const b = ctx.createBuffer(tracks.length, tracks[0].length, rate);
      tracks.forEach((t, i) => b.copyToChannel(t, i)); return b;
    };
    const filter = (type, f, Q = 0.5) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; return x; };
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };

    const out = gain(1), room = ctx.createConvolver();
    out.connect(filter("highpass", 38)).connect(filter("lowpass", 9000)).connect(ctx.destination);
    const hall = () => {
      const n = Math.floor(2.6 * rate), d = new Float32Array(n);
      for (let i = 0, s = 0; i < n; i++) { s += ((rnd() * 2 - 1) - s) * 0.28; d[i] = s * ramp(0, 0.02, i / rate) * (1 - i / n) ** 3; }
      return d;
    };
    room.buffer = sheet(hall(), hall());
    room.connect(gain(0.55)).connect(out);
    await breath();

    // a value that follows the film in smooth straight lines
    const move = (param, value) => {
      param.setValueAtTime(value(film(0)), 0);
      for (let at = 0.1; at < LEAD + FILM + JOIN; at += 0.1) param.linearRampToValueAtTime(value(film(at)), at);
    };
    const strike = (buffer, when, level, pan, wet, speed = 1) => {
      for (const at of [when + LEAD, when + LEAD - FILM, when + LEAD + FILM]) {
        if (at < 0 || at > LEAD + FILM + JOIN) continue;
        const s = ctx.createBufferSource(), g = gain(level), p = ctx.createStereoPanner();
        s.buffer = buffer; s.playbackRate.value = speed; p.pan.value = pan;
        s.connect(g).connect(p).connect(out); p.connect(gain(wet)).connect(room);
        s.start(at);
      }
    };
    const strings = {};
    for (const [when, note, hard] of TUNE) {
      if (!strings[note]) { strings[note] = sheet(string(rate, note)); await breath(); }
      strike(strings[note], when, 0.62 * hard, (note - 66) / 60, 0.40);
    }
    const skin = sheet(drum(rate)), bronze = sheet(bell(rate)), sky_ = sheet(thunder(rate));
    for (const [when, hard] of DRUM) strike(skin, when, 0.42 * hard, 0, 0.18);
    for (const [when, hard] of BELL) strike(bronze, when, 0.24 * hard, 0.15, 0.6);
    sky.strikes.forEach((when, i) => strike(sky_, when + THUNDER_LAG, [0.62, 0.40, 0.70][i % 3], [-0.25, 0.3, 0][i % 3], 0.25, [1, 1.15, 0.88][i % 3]));
    await breath();

    // Wind and rain: soft noise, different in each ear, with nothing that whistles.
    const hush = () => {
      const n = Math.floor(7 * rate), over = Math.floor(rate), d = new Float32Array(n), x = new Float32Array(n + over);
      for (let i = 0, a = 0, b = 0, c = 0; i < x.length; i++) {
        const w = rnd() * 2 - 1;
        a = 0.997 * a + 0.030 * w; b = 0.963 * b + 0.075 * w; c = 0.57 * c + 0.27 * w;
        x[i] = (a + b + c + 0.05 * w) * 0.6;
      }
      d.set(x.subarray(0, n));
      for (let i = 0; i < over; i++) { const k = i / over; d[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); }
      return d;
    };
    const air = sheet(hush(), hush());
    await breath();
    const bed = (level, filters) => {
      const s = ctx.createBufferSource(), g = gain(0);
      s.buffer = air; s.loop = true;
      filters.reduce((a, b) => a.connect(b), s).connect(g).connect(out);
      move(g.gain, level); s.start(0, rnd() * 6);
    };
    const gust = T => 0.80 + 0.12 * Math.sin(T * 2 * Math.PI * 7 / FILM) + 0.08 * Math.sin(T * 2 * Math.PI * 12 / FILM + 1);
    const tone = filter("lowpass", 400, 0.3);
    move(tone.frequency, T => 320 + 520 * sky.wind(T) * gust(T));
    bed(T => 0.05 + 0.55 * sky.wind(T) * gust(T), [filter("highpass", 90), tone]);
    bed(T => 0.20 * sky.storm(T), [filter("highpass", 1100), filter("lowpass", 4800)]);

    // Pads: pure sine voices, a hair apart, breathing in and out.
    const pad = (notes, level) => {
      const g = gain(0);
      notes.forEach((note, i) => [-2, 2].forEach(off => {
        for (const [k, loud] of [[1, 1], [2, 0.16], [3, 0.05]]) {
          const o = ctx.createOscillator(), a = gain(0.11 * loud / Math.sqrt(notes.length) * 2 ** (-i / 5)), p = ctx.createStereoPanner();
          o.frequency.value = hz(note) * k; o.detune.value = off; p.pan.value = off * 0.25;
          o.connect(a).connect(p).connect(g); o.start(0);
        }
      }));
      g.connect(out); g.connect(gain(0.5)).connect(room);
      move(g.gain, level);
    };
    pad([50, 57, 62], T => 0.75 * (1 - ramp(5.5, 7.5, T) + ramp(21.5, 25.0, T)));
    pad([38, 45, 50], T => 0.75 * ramp(6.2, 9.0, T) * (1 - ramp(11.0, 14.0, T)));
    pad([50, 57, 62, 65, 69, 74], T => 1.05 * ramp(14.4, 19.0, T) * (1 - ramp(21.5, 25.0, T)));

    // keep one loop, melt its end into its beginning, and leave headroom
    const long = await ctx.startRendering();
    const n = Math.round(FILM * rate), from = Math.round(LEAD * rate), over = Math.floor(JOIN * rate);
    let peak = 0;
    const ears = [0, 1].map(c => {
      const x = long.getChannelData(c), d = x.slice(from, from + n);
      for (let i = 0; i < over; i++) { const k = ramp(0, 1, i / over); d[i] = d[i] * k + x[from + n + i] * (1 - k); }
      for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
      return d;
    });
    for (const d of ears) for (let i = 0; i < n; i++) d[i] *= 0.89 / peak;
    return ears;
  }

  // ---- playing it ----
  let speaker = null, reel = null, now = null, on = false;
  async function prepare(sky) {
    const Speaker = window.AudioContext || window.webkitAudioContext;
    speaker = new Speaker({ latencyHint: "playback" });
    const ears = await mix(speaker.sampleRate, sky);
    reel = speaker.createBuffer(2, ears[0].length, speaker.sampleRate);
    ears.forEach((d, i) => reel.copyToChannel(d, i));
  }
  function start(T) {
    const s = speaker.createBufferSource(), g = speaker.createGain(), t = speaker.currentTime;
    s.buffer = reel; s.loop = true;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(VOLUME, t + 0.25);
    s.connect(g).connect(speaker.destination); s.start(t, T);
    now = { s, g, t, T };
  }
  function cue() {                     // stop with a short fade; the next lead() starts again
    if (!now) return;
    const { s, g } = now, t = speaker.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.04); s.stop(t + 0.4);
    now = null;
  }
  // While there is sound the picture keeps time with it, never the other way round.
  function lead(T, running) {
    if (!reel || !on || !running || speaker.state !== "running") { cue(); return T; }
    if (!now) start(T);
    const late = Math.min(0.3, speaker.outputLatency || speaker.baseLatency || 0);
    const heard = (((now.T + speaker.currentTime - now.t - late) % FILM) + FILM) % FILM;
    const off = ((heard - T + 1.5 * FILM) % FILM) - FILM / 2;
    return Math.abs(off) > 0.3 ? heard : (T + off * 0.1 + FILM) % FILM;
  }
  // Browsers only allow sound after a tap, so this is called from one.
  function turn(want) {
    on = want;
    if (!on || !speaker) return cue();
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* older phones */ }
    speaker.resume();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) cue(); else if (on && speaker) speaker.resume(); });
  return { prepare, turn, cue, lead, mix, get on() { return on; }, get ready() { return !!reel; } };
})();
