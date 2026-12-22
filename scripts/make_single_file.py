"""Pack the whole tool into one offline HTML file: dist/ASI_Assistant.html

    python scripts/make_single_file.py
"""
import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
read = lambda p: (ROOT / p).read_text(encoding="utf-8")
page = read("index.html")


def swap(old, new):
    global page
    if page.count(old) != 1:
        raise SystemExit(f"index.html has changed: expected one {old!r}")
    page = page.replace(old, new)


def script(p):
    t = read(p)
    if "</script" in t.lower():
        raise SystemExit(f"{p} contains a closing script tag")
    return f"<script>{t}</script>\n"


logo = base64.b64encode((ROOT / "logo-dark-text.png").read_bytes()).decode()
swap('src="logo-dark-text.png"', f'src="data:image/png;base64,{logo}"')
swap("await js('data/'+f+'.js');", "")
swap('<script src="charts.js"></script>', script("charts.js"))
swap('<script src="engine.js"></script>', script("vendor/xlsx.full.min.js") + script("engine.js")
     + "".join(script(f"data/{p.name}") for p in sorted((ROOT / "data").glob("*.js"))))
(ROOT / "dist").mkdir(exist_ok=True)
out = ROOT / "dist" / "ASI_Assistant.html"
out.write_text(page, encoding="utf-8")
print(out, f"{out.stat().st_size / 1e6:.1f} MB")
