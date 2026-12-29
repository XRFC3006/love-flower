"""Mix the soundtrack and save it as sound.mp3:  python3 sound/render.py
Needs: pip install playwright, a Chrome or Chromium, and ffmpeg."""
import base64, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

here = Path(__file__).parent
WEATHER = """
const ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const sky = {   // the same storm as in lily.js
  storm: T => ramp(6.0, 8.2, T) * (1 - ramp(11.6, 14.0, T)),
  wind: T => 0.02 + 0.92 * ramp(6.6, 8.9, T) * (1 - ramp(11.0, 13.2, T)),
  strikes: [8.9, 9.25, 10.7],
};
window.print = async () => {
  const [L, R] = await mixer.mix(44100, sky), n = L.length, pad = 26460, o = new Int16Array((n + 2 * pad) * 2);
  for (let i = 0; i < n + 2 * pad; i++) {     // a little extra at both ends, so the loop has no seam
    const k = (i - pad + n) % n;
    o[2 * i] = L[k] * 32767; o[2 * i + 1] = R[k] * 32767;
  }
  const u = new Uint8Array(o.buffer); let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
};"""
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=sys.argv[1] if len(sys.argv) > 1 else None)
    page = browser.new_page()
    page.goto("about:blank")
    page.add_script_tag(content=(here / "mix.js").read_text("utf-8") + WEATHER)
    raw = base64.b64decode(page.evaluate("print()"))
    browser.close()
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", "44100", "-ac", "2", "-i", "-",
                "-c:a", "libmp3lame", "-b:a", "128k", str(here / "sound.mp3")], input=raw, check=True)
print("sound.mp3", (here / "sound.mp3").stat().st_size // 1024, "KB")
