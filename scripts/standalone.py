"""Optional offline review copy. Run from the project root after npm run build."""
import base64
import re
from pathlib import Path

dist = Path("dist")


def data(path, mime):
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def bundle(extension):
    # This small Vite project has one stylesheet and one entry script.
    path, = (dist / "assets").glob("*." + extension)
    return path.read_text(encoding="utf-8")


doc = (dist / "index.html").read_text(encoding="utf-8")
css = bundle("css")
js = bundle("js")
for font in dist.glob("assets/*.woff2"):
    css = css.replace("./" + font.name, data(font, "font/woff2"))
css = css.replace("../city.svg", data(dist / "city.svg", "image/svg+xml"))
mark = data(dist / "mark.svg", "image/svg+xml")
js = js.replace("./mark.svg", mark).replace("./filings.json", data(dist / "filings.json", "application/json"))
doc = doc.replace("./mark.svg", mark)
doc = re.sub(r'<link rel="stylesheet".*?>', lambda m: "<style>" + css + "</style>", doc)
doc = re.sub(r'<script type="module".*?></script>',
             lambda m: '<script type="module">' + js.replace("</script", "<\\/script") + "</script>", doc)
if "url(./" in css or "url(../" in css or doc.count("data:application/json;") != 2:
    raise ValueError("Asset paths have changed. Check the production build before sharing.")
Path("FileSure-reviewed.html").write_bytes(doc.encode("utf-8"))
