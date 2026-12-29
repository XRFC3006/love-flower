"use strict";
// Every sound is made here, from noise and sums. There are no recordings.
const sound = (() => {
  // ---- change these ----
  const VOLUME = 0.9;
  const THUNDER_LAG = 0.22;          // light first, then sound

  // The tune: time in the film, note (60 = middle C), how hard it is plucked
  const TUNE = [
    // one flower
    [0.30, 50, 0.50], [0.30, 74, 0.70], [1.10, 69, 0.55], [1.80, 72, 0.60], [2.50, 69, 0.45],
    [3.20, 55, 0.45], [3.20, 67, 0.55], [4.20, 63, 0.50], [5.00, 50, 0.45], [5.00, 62, 0.55],
    // the wind turns
    [6.20, 69, 0.45], [6.60, 75, 0.60], [7.30, 74, 0.55],
    // petals go
    [9.60, 75, 0.70], [9.77, 74, 0.68], [9.94, 72, 0.66], [10.11, 69, 0.64], [10.28, 67, 0.62], [10.45, 63, 0.60], [10.62, 62, 0.70],
    // bare stems
    [12.70, 62, 0.35], [13.60, 57, 0.30],
    // stems climb, and so does this
    [14.50, 50, 0.45], [14.70, 62, 0.40], [15.10, 67, 0.42], [15.50, 69, 0.45], [15.90, 72, 0.48],
    [16.30, 74, 0.52], [16.80, 75, 0.54], [17.20, 79, 0.58], [17.60, 81, 0.62], [18.05, 86, 0.60],
    // in flower again
    [18.70, 38, 0.60], [18.72, 50, 0.60], [18.76, 57, 0.55], [18.80, 62, 0.55], [18.84, 67, 0.55], [18.88, 69, 0.55], [18.92, 74, 0.70],
    [19.60, 81, 0.60], [20.20, 79, 0.52], [20.80, 75, 0.52], [21.40, 74, 0.58], [21.40, 55, 0.40],
    [22.30, 72, 0.50], [23.00, 69, 0.48], [23.00, 50, 0.40], [23.80, 72, 0.50], [24.50, 74, 0.55], [25.20, 69, 0.42],
  ];
  const DRUM = [[7.2, 0.35], [8.0, 0.50], [8.65, 0.62], [9.2, 0.72], [9.7, 0.80], [10.15, 0.86], [10.55, 0.92], [10.9, 1.0], [11.2, 0.7]];
  const BELL = [[0.0, 0.35], [14.3, 0.25], [18.7, 0.60], [22.3, 0.25]];
  const FILM = 26;

  let ctx = null, out, room, noise, beds, strings, last = 0, heard = 0, on = false;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  const ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  // ---- instruments ----
  function tape(seconds, write, channels = 1) {
    const n = Math.floor(seconds * ctx.sampleRate), b = ctx.createBuffer(channels, n, ctx.sampleRate);
    for (let c = 0; c < channels; c++) write(b.getChannelData(c), n, ctx.sampleRate);
    return b;
  }
  // A plucked string: a burst of noise chasing its own tail.
  const string = note => tape(3.2, (d, n, rate) => {
    const period = rate / hz(note) - 0.38;                   // the softening below is worth 0.38 of a sample
    const loop = new Float32Array(Math.ceil(period)), part = loop.length - period;
    let soft = 0;
    for (let i = 0; i < loop.length; i++) { soft += ((rnd() * 2 - 1) - soft) * 0.55; loop[i] = soft; }
    const lose = 0.5 ** (1 / (hz(note) * (note < 60 ? 0.95 : 0.62)));
    for (let i = 0, at = 0, was = 0; i < n; i++) {
      const next = (at + 1) % loop.length, x = loop[at] * (1 - part) + loop[next] * part;
      loop[at] = lose * (0.62 * x + 0.38 * was); was = x;
      d[i] = x * Math.min(1, (n - i) / (rate * 0.3)); at = next;
    }
  });
  function voice(buffer, at, level, { rate = 1, pan = 0, wet = 0.4 } = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain();
    s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = level; p.pan.value = pan; w.gain.value = wet;
    s.connect(g).connect(p).connect(out); p.connect(w).connect(room);
    s.start(at);
  }
  function drum(at, level) {
    const o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createGain();
    o.frequency.setValueAtTime(118, at); o.frequency.exponentialRampToValueAtTime(47, at + 0.16);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.55 * level, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.95); w.gain.value = 0.35;
    o.connect(g).connect(out); g.connect(w).connect(room); o.start(at); o.stop(at + 1);
    voice(beds.skin, at, 0.35 * level, { wet: 0.3 });
  }
  function bell(at, level) {
    [[587.3, 1, 4], [1174.7, 0.4, 2.6], [1621, 0.28, 1.8], [2489, 0.15, 1.1]].forEach(([f, a, long], i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createGain();
      o.frequency.value = f; w.gain.value = 0.7;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16 * a * level, at + 0.004 + i * 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, at + long);
      o.connect(g).connect(out); g.connect(w).connect(room); o.start(at); o.stop(at + long + 0.1);
    });
  }

  // ---- weather ----
  function bed(buffer, filters, pan = 0) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = buffer; s.loop = true; g.gain.value = 0; p.pan.value = pan;
    let end = s;
    const f = filters.map(([type, frequency, Q]) => {
      const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = frequency; x.Q.value = Q;
      end = end.connect(x); return x;
    });
    end.connect(g).connect(p).connect(out);
    s.start(0, rnd() * buffer.duration);
    return { gain: g.gain, tone: f[0] && f[0].frequency };
  }
  function pad(notes, colour) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(), w = ctx.createGain();
    f.type = "lowpass"; f.frequency.value = colour; f.Q.value = 0.4; g.gain.value = 0; w.gain.value = 0.8;
    for (const note of notes) for (const off of [-5, 4]) {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = hz(note); o.detune.value = off; a.gain.value = 0.10 / Math.sqrt(notes.length);
      o.connect(a).connect(f); o.start();
    }
    f.connect(g); g.connect(out); g.connect(w).connect(room);
    return { gain: g.gain, tone: f.frequency };
  }

  function build(context) {
    ctx = context;
    out = ctx.createGain(); out.gain.value = 0;
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.2;
    room = ctx.createConvolver();
    room.buffer = tape(2.8, (d, n) => { for (let i = 0, s = 0; i < n; i++) { s += ((rnd() * 2 - 1) - s) * 0.5; d[i] = s * (1 - i / n) ** 3.2; } }, 2);
    const back = ctx.createGain(); back.gain.value = 0.7;
    room.connect(back).connect(out); out.connect(press).connect(ctx.destination);

    noise = tape(5, (d, n) => { for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1; });
    const drops = tape(4, (d, n, rate) => {
      for (let k = 0; k < 900; k++) {
        const at = Math.floor(rnd() * (n - 900)), loud = rnd() ** 3, f = 1800 + rnd() * 4200;
        for (let i = 0; i < 500; i++) d[at + i] += loud * Math.sin(i / rate * 6.283 * f) * Math.exp(-i / 70);
      }
    });
    // Bell crickets: these flowers open in early autumn, when the crickets sing.
    const crickets = tape(6, (d, n, rate) => {
      for (const [f, gap, start] of [[4210, 1.5, 0.1], [4480, 2.0, 0.8]])
        for (let t0 = start; t0 < 5.2; t0 += gap) for (let k = 0; k < 11; k++) {
          const at = Math.floor((t0 + k * 0.062) * rate), loud = 0.5 * Math.sin((k + 1) / 12 * 3.1416);
          for (let i = 0; i < 0.045 * rate && at + i < n; i++)
            d[at + i] += loud * Math.sin(i / rate * 6.283 * f) * Math.sin(i / (0.045 * rate) * 3.1416);
        }
    });
    const thunder = tape(5, (d, n, rate) => {
      let low = 0, lower = 0, roll = 0.6, aim = 1;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        if (i % 3000 === 0) aim = 0.25 + rnd() * 0.95;
        roll += (aim - roll) * 0.0006;
        const open = 0.012 + 0.20 * Math.exp(-t * 7);           // the crack closes into a rumble
        low += ((rnd() * 2 - 1) - low) * open; lower += (low - lower) * 0.35;
        d[i] = Math.tanh(lower * 7) * roll * Math.min(1, t * 250) * Math.exp(-t * 0.75) * Math.min(1, (n - i) / rate);
      }
    });
    beds = {
      thunder,
      skin: tape(0.12, (d, n) => { for (let i = 0, s = 0; i < n; i++) { s += ((rnd() * 2 - 1) - s) * 0.2; d[i] = s * (1 - i / n) ** 4; } }),
      wind: bed(noise, [["bandpass", 260, 0.7]], -0.25),
      whistle: bed(noise, [["bandpass", 700, 6]], 0.35),
      petals: bed(noise, [["bandpass", 3600, 0.8]], 0.2),
      rain: bed(noise, [["highpass", 1500, 0.4], ["lowpass", 7500, 0.4]], -0.1),
      drops: bed(drops, [["highpass", 900, 0.5]], 0.15),
      crickets: bed(crickets, [["highpass", 3000, 0.5]], -0.3),
      calm: pad([50, 57, 62, 67], 520),
      dread: pad([26, 38, 39], 240),
      bloom: pad([50, 57, 62, 69, 74, 79], 900),
    };
    strings = {};
    for (const [, note] of TUNE) strings[note] = strings[note] || string(note);
  }

  // ---- follow the film ----
  // T is the time in the film, `at` the same moment on the speaker's clock.
  function follow(T, sky, at = ctx && ctx.currentTime) {
    if (!ctx || !on) return;
    const set = (param, value, ease = 0.12) => param.setTargetAtTime(value, at, ease);
    const gust = 0.75 + 0.25 * Math.sin(at * 1.9) * Math.sin(at * 0.83 + 1);
    const w = sky.wind, tear = ramp(8.3, 9.4, T) * (1 - ramp(11.0, 12.4, T));
    set(beds.wind.gain, 0.07 + 0.46 * w * gust); set(beds.wind.tone, 230 + 420 * w * gust);
    set(beds.whistle.gain, 0.26 * w * w * gust); set(beds.whistle.tone, 480 + 620 * w * gust);
    set(beds.petals.gain, 0.085 * tear * (0.6 + 0.4 * Math.sin(at * 23) * Math.sin(at * 9)), 0.03);
    set(beds.rain.gain, 0.070 * sky.storm); set(beds.drops.gain, 0.20 * sky.storm);
    set(beds.crickets.gain, 0.055 * (1 - ramp(4.8, 6.4, T) + ramp(20.0, 22.5, T)), 0.3);
    set(beds.calm.gain, 0.95 * (1 - ramp(5.5, 7.5, T) + ramp(22.0, 25.0, T)), 0.3);
    set(beds.dread.gain, 0.95 * ramp(6.2, 9.0, T) * (1 - ramp(11.0, 14.0, T)), 0.2);
    const rise = ramp(14.4, 19.0, T) * (1 - ramp(21.5, 25.0, T));
    set(beds.bloom.gain, 1.05 * rise, 0.2); set(beds.bloom.tone, 260 + 1100 * rise, 0.2);

    // notes are booked a moment early, so a slow frame never makes one late
    if (T < last - 1) heard -= FILM;
    if (Math.abs(heard - T) > 0.6) heard = T;
    last = T;
    const until = T + 0.18;
    const due = (list, act) => {
      for (const event of list) for (const x of [event[0], event[0] + FILM])
        if (x >= heard && x < until) act(at + Math.max(0, x - T), event);
    };
    due(TUNE, (when, [, note, hard]) => voice(strings[note], when, 1.25 * hard, { pan: (note - 66) / 45, wet: 0.45 }));
    due(DRUM, (when, [, hard]) => drum(when, hard));
    due(BELL, (when, [, hard]) => bell(when, hard));
    due(sky.strikes.map((s, i) => [s + THUNDER_LAG, i]), (when, [, i]) =>
      voice(beds.thunder, when, [0.72, 0.58, 0.80][i % 3], { rate: [1, 1.18, 0.84][i % 3], pan: [-0.3, 0.4, 0][i % 3], wet: 0.5 }));
    heard = Math.max(heard, until);
  }

  // Browsers only allow sound after a tap, so this is called from one.
  function turn(want) {
    on = want;
    if (on && !ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* older phones */ }
      build(new (window.AudioContext || window.webkitAudioContext)());
    }
    if (!ctx) return;
    if (on) { ctx.resume(); heard = -99; }
    hush(!on);
  }
  // When the film stops, the sound fades instead of hanging in the air.
  let quiet = true;
  function hush(yes) {
    if (!ctx || yes === quiet) return;
    quiet = yes;
    out.gain.setTargetAtTime(yes ? 0 : VOLUME, ctx.currentTime, yes ? 0.08 : 0.25);
  }
  document.addEventListener("visibilitychange", () => {
    if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume();
  });

  // The whole film's sound, rendered faster than it plays (used for testing).
  async function print(wind, storm, strikes, seconds = FILM) {
    build(new OfflineAudioContext(2, 44100 * seconds, 44100));
    out.gain.value = VOLUME; on = true; heard = 0;
    for (let t = 0; t < seconds; t += 0.05) follow(t % FILM, { wind: wind(t % FILM), storm: storm(t % FILM), strikes }, t);
    return ctx.startRendering();
  }
  return { turn, hush, follow, print, get on() { return on; } };
})();
