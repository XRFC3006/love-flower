"use strict";
// Plays the soundtrack and keeps the picture in step with it.
// The music itself is written in sound/mix.js, and arrives here already finished.
const sound = (() => {
  const VOLUME = 0.95, FILM = 26, EDGE = 0.6;   // EDGE: the spare bit at each end of the file

  let speaker = null, reel = null, now = null, on = false, drift = 0, where = () => -1;
  const ready = (async () => {
    const text = atob(document.getElementById("sound.mp3").textContent.trim());
    const bytes = Uint8Array.from(text, c => c.charCodeAt(0));
    const Reader = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    reel = await new Promise((yes, no) => new Reader(2, 44100, 44100).decodeAudioData(bytes.buffer, yes, no));
  })();

  function start(T) {
    const s = speaker.createBufferSource(), g = speaker.createGain(), t = speaker.currentTime + 0.02;
    s.buffer = reel; s.loop = true; s.loopStart = EDGE; s.loopEnd = EDGE + FILM;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(VOLUME, t + 0.35);
    s.connect(g); g.connect(speaker.destination); s.start(t, EDGE + T);
    now = { s, g, t, T }; drift = 0;
  }
  function cue() {                     // stop with a short fade; the next lead() starts again
    if (!now) return;
    const { s, g } = now, t = speaker.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.04); s.stop(t + 0.4);
    now = null;
  }
  // How far the picture should move this frame. It leans gently towards the sound; if it has
  // fallen well behind it skips ahead. The sound itself is never interrupted.
  function lead(T, step, running) {
    if (!reel || !on || !running || speaker.state !== "running") { cue(); return step; }
    if (!now) { start(T); return step; }
    const late = Math.min(0.3, speaker.outputLatency || speaker.baseLatency || 0);
    const heard = now.T + speaker.currentTime - now.t - late;
    const off = ((((heard - T - step + 1.5 * FILM) % FILM) + FILM) % FILM) - FILM / 2;
    if (Math.abs(off) > 0.6) { drift = 0; return step + off; }
    drift += (off - drift) * 0.05;
    return step * (1 + Math.max(-0.06, Math.min(0.06, drift * 0.6)));
  }
  // Browsers only allow sound after a tap, so the speaker is made inside one.
  function turn(want, film) {
    on = want; where = film || where;
    if (!on) return cue();
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* older phones */ }
    speaker = speaker || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "playback" });
    wake();
  }
  // Start the moment both the speaker and the music are ready, without waiting for a frame.
  const begin = () => { if (on && reel && !now && speaker.state === "running" && where() >= 0) start(where()); };
  const wake = () => {
    if (!on || !speaker) return;
    if (speaker.state === "running") return begin();
    speaker.resume().then(() => ready).then(begin).catch(() => {});
  };
  for (const touch of ["pointerup", "touchend", "keydown"]) document.addEventListener(touch, wake);
  document.addEventListener("visibilitychange", () => document.hidden ? cue() : wake());
  return { ready, turn, cue, lead, get on() { return on; } };
})();
