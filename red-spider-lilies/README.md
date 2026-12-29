# Red spider lilies

A 3D field of red spider lilies (higanbana) under a red moon, drawn entirely with "I love you" in 20 languages. A storm tears the petals away, the bare stems sink, and the field blooms again. One life lasts 26 seconds and loops.

Tap **Tap for sound** and the button itself turns into a butterfly and joins the others in the field.

The code scrolling under the flowers is the page's own source.

- Drag to look around, pinch or scroll to zoom. Keys: **space** pause, **R** replay, **C** hide the code, **M** sound.
- `index.html` is the complete, self-contained page with no libraries. It opens in any browser with WebGL 2.
- `src/lily.js` holds the field, the camera and the timing. The words, the share of gold words, the number of flowers and lightning times are at the top, under "change these".
- `sound/mix.js` is the music, written as sums of pure tones and soft noise. The tune is a list of notes at the top. After changing it, run `python3 sound/render.py` to save a new `sound/sound.mp3`.
- `src/sound.js` plays that file and keeps the picture in step with it. Browsers only allow sound after a tap.
- `src/lily.glsl` holds the shapes and light of the petals, stems, sky and rain.
- After a change, run `python3 build.py` to rebuild `index.html`.
