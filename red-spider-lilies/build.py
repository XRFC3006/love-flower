"""Fold src/ and the soundtrack into one self-contained index.html:  python3 build.py"""
from base64 import b64encode
from pathlib import Path

here = Path(__file__).parent
page = (here / "src/page.html").read_text("utf-8")
for mark, name in (("/*GLSL*/", "lily.glsl"), ("/*SOUND*/", "sound.js"), ("/*JS*/", "lily.js")):
    page = page.replace(mark, (here / "src" / name).read_text("utf-8").strip(), 1)
page = page.replace("/*MP3*/", b64encode((here / "sound/sound.mp3").read_bytes()).decode(), 1)
(here / "index.html").write_text(page, "utf-8")
print("index.html", len(page) // 1024, "KB")
