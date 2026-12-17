"""从同目录源码构建单文件离线演示，不依赖第三方库。"""
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

base = Path(__file__).resolve().parent
def read(name):
    return (base / name).read_text(encoding="utf8")

def inline():
    html = read("index.html")
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + read("style.css") + '\n</style>')
    return re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n"+read(m[1])+"\n</script>", html)

if __name__ == "__main__":
    out = base / "HoloLab.html"
    out.write_text(inline(), encoding="utf8")
    with ZipFile(base.parent / "HoloLab.zip", "w", ZIP_DEFLATED) as z:
        for file in sorted(base.iterdir()):
            if file.is_file() and file.suffix in {".md", ".py", ".js", ".html", ".css",".txt",".cmd"}:
                z.write(file, "HoloLab/" + file.name)
    print(out)
