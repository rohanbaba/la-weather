"""Run after editing style.css or app.js.

Stamps index.html so browsers fetch the new files, then bundles the site
into one HTML file that opens without a web server.
"""
import hashlib
import re
from pathlib import Path

root = Path(__file__).parent
read = lambda p: (root / p).read_text(encoding="utf-8")
html = read("index.html")
for name in ("style.css", "app.js"):
    stamp = hashlib.sha256(read(name).encode()).hexdigest()[:8]
    html = re.sub(rf'"{re.escape(name)}(\?v=\w+)?"', f'"{name}?v={stamp}"', html)
(root / "index.html").write_text(html, encoding="utf-8")

html = re.sub(r'<link rel="stylesheet" href="([^"?]+)[^"]*">', lambda m: f"<style>{read(m[1])}</style>", html)
html = re.sub(r'<script src="([^"?]+)[^"]*"></script>', lambda m: f"<script>{read(m[1])}</script>", html)
html = re.sub(r'<link rel="manifest"[^>]*>\n?', "", html)
out = root / "dist" / "rimjhim.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(out)
