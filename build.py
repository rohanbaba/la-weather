"""Bundle the site into one HTML file that opens without a web server."""
from pathlib import Path

root = Path(__file__).parent
read = lambda p: (root / p).read_text(encoding="utf-8")
html = read("index.html")
for css in ("vendor/leaflet/leaflet.css", "style.css"):
    html = html.replace(f'<link rel="stylesheet" href="{css}">', f"<style>{read(css)}</style>")
for js in ("vendor/leaflet/leaflet.js", "app.js"):
    html = html.replace(f'<script src="{js}"></script>', f"<script>{read(js)}</script>")
out = root / "dist" / "la-live-weather-map.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(out)
