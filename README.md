# Flower of my love

A cinematic 3D flower drawn entirely with the sentence "I love you" in 117 languages, each in its native script. Over about 30 seconds the words gather into a bud, grow on a stem and open into a full bloom above a mirror.

**Watch it:** https://xrfc3006.github.io/love-flower/

- The leaves are written only in Japanese, Chinese, Russian, English and Uzbek. The list is `LEAF_LANGS` in `source/src/utils/petalCoordinates.js`.
- Drag to orbit, scroll to zoom, press **R** to replay.
- `index.html` is the complete, self-contained page (fonts included). It opens in any browser.
- `source/` is the React + Three.js project it was built from. To rebuild it, run `cd source && npm install && npm run build:single`.
