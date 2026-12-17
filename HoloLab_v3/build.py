"""从同目录源码构建单文件离线演示，不依赖第三方库。"""
from pathlib import Path
import re

base = Path(__file__).resolve().parent
def read(name):
    return (base / name).read_text(encoding="utf8")

def inline():
    html = read("index.html")
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: "<style>\n"+read(m[1])+"\n</style>", html)
    return re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n"+read(m[1])+"\n</script>", html)

if __name__ == "__main__":
    out = base / "HoloLab.html"
    out.write_text(inline(), encoding="utf8")
    print(out)
