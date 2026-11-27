"""Build one self-contained HTML file for Hostinger (or any static host).

Takes index.html and inlines style.css, templates.js, clients.js and app.js, and embeds every
local image (logos, signature, cover photos, icons) and the app manifest as data URIs. The
docx and Supabase libraries stay on their CDN, as in index.html (they need internet anyway).

Usage:  python build_single.py   ->  ../hostinger/index.html   (upload that one file)
"""
import base64, json, pathlib, re

APP = pathlib.Path(__file__).parent
OUT_DIR = APP.parent / "hostinger"

MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}
def data_uri(name):
    return f"data:{MIME[pathlib.Path(name).suffix]};base64," + base64.b64encode((APP / name).read_bytes()).decode()

def read(name):
    return (APP / name).read_text(encoding="utf-8")

def inline_script(name):
    js = read(name)
    if "</script" in js.lower():
        raise SystemExit(f"{name} contains '</script', which would end the inline script early")
    return f"<script>\n{js}\n</script>"

html = read("index.html")

# ---- styles and scripts inline (a ?v=N cache-buster on the src/href is dropped) ----
html, n = re.subn(r'<link rel="stylesheet" href="style\.css[^"]*">', lambda m: f"<style>\n{read('style.css')}\n</style>", html)
if n != 1:
    raise SystemExit(f"expected one style.css link in index.html, found {n}")
for name in ("templates.js", "clients.js", "app.js"):
    html, n = re.subn(rf'<script src="{re.escape(name)}[^"]*"></script>', lambda m, name=name: inline_script(name), html)
    if n != 1:
        raise SystemExit(f"expected one <script src=\"{name}\"> in index.html, found {n}")

# ---- the manifest, with its icons embedded ----
manifest = json.loads(read("manifest.webmanifest"))
for icon in manifest.get("icons", []):
    icon["src"] = data_uri(icon["src"])
manifest_uri = "data:application/manifest+json," + json.dumps(manifest).replace("#", "%23")
html = html.replace('href="manifest.webmanifest"', f"href='{manifest_uri}'")

# ---- every quoted reference to a local image becomes its data URI ----
# Longest names first, so "header-logo.png" is replaced before "logo.png" could match inside it.
for name in sorted((p.name for p in APP.iterdir() if p.suffix in MIME), key=len, reverse=True):
    uri = data_uri(name)
    html = re.sub(rf'(["\']){re.escape(name)}(?=["\'])', lambda m: m.group(1) + uri, html)

leftover = re.findall(r'["\'][\w.-]+\.(?:png|jpe?g|webmanifest|css|js)(?:\?[^"\']*)?["\']', html)
if leftover:
    raise SystemExit(f"Unhandled local file references remain: {sorted(set(leftover))}")

OUT_DIR.mkdir(exist_ok=True)
out = OUT_DIR / "index.html"
out.write_text(html, encoding="utf-8")
print(f"Wrote {out}  ({out.stat().st_size / 1024:.0f} KB)")
