"""把 base/ 下的内容、坐标与页面源码拼成一个可离线打开的单文件网页。"""
import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
SRC = ROOT / "src"

# 舞台坐标与原本的漫游地图一致：横向 2640、纵向 1360。
WORLD_W, WORLD_H = 2640, 1360
PAD = 0.07
MODULES = ("rivers.js", "terrain.js", "themes.js", "water.js", "ink.js", "content.js", "app.js")


def read(path):
    return path.read_text(encoding="utf-8-sig")


def load_content():
    """读取并检查 content.json：每一条都必须有标题、正文和位置。"""
    config = json.loads(read(ROOT / "content.json"))
    items = config.get("items")
    if not isinstance(items, list) or not items:
        raise ValueError("content.json 里需要一个非空的 items 列表")
    for index, item in enumerate(items, start=1):
        title = item.get("title")
        body = item.get("body")
        x, y = item.get("x"), item.get("y")
        if not isinstance(title, str) or not title.strip():
            raise ValueError(f"第 {index} 条内容缺少 title")
        if not isinstance(body, str) or not body.strip():
            raise ValueError(f"第 {index} 条内容缺少 body")
        if isinstance(x, bool) or isinstance(y, bool) or not isinstance(x, (int, float)) \
                or not isinstance(y, (int, float)) or not (math.isfinite(x) and math.isfinite(y)):
            raise ValueError(f"第 {index} 条内容的 x / y 必须是数字")
        if not (0 <= x <= WORLD_W and 0 <= y <= WORLD_H):
            raise ValueError(f"第 {index} 条内容落在舞台之外：x 应在 0–{WORLD_W}，y 应在 0–{WORLD_H}")
    return config


def stage():
    """从原项目 layout.json 取每家的落脚点，等比铺到舞台上，作为空的坐标骨架。"""
    layout = json.loads(read(REPO / "data" / "layout.json"))
    rows = layout[0]
    anchors = [row[0] for row in rows]
    xs = [a[0] for a in anchors]
    ys = [a[1] for a in anchors]
    left, right = min(xs), max(xs)
    top, bottom = min(ys), max(ys)
    if not (right > left and bottom > top):
        raise ValueError("layout.json 的落点无法铺开")
    spots = []
    for anchor in anchors:
        x, y, size = anchor[0], anchor[1], anchor[2]
        nx = PAD + (1 - 2 * PAD) * (x - left) / (right - left)
        ny = PAD + (1 - 2 * PAD) * (y - top) / (bottom - top)
        spots.append([round(nx * WORLD_W, 1), round(ny * WORLD_H, 1), round(size, 1)])
    return {"width": WORLD_W, "height": WORLD_H, "spots": spots}


def js_json(value):
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return text.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def build(content, board):
    html = read(SRC / "index.html")
    style = read(SRC / "style.css")
    script = "\n".join(read(SRC / name) for name in MODULES)
    parts = {
        "/*STYLE*/": style,
        "/*CONTENT_DATA*/": js_json(content),
        "/*STAGE_DATA*/": js_json(board),
        "/*APP*/": script,
    }
    for token, value in parts.items():
        if html.count(token) != 1:
            raise ValueError(f"index.html 里占位符 {token} 必须恰好出现一次")
        html = html.replace(token, value)
    return html.encode("utf-8")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("-o", "--output", type=Path, help="输出文件，默认 base/dist/index.html")
    args = cli.parse_args()
    content = load_content()
    board = stage()
    page = build(content, board)
    output = args.output or ROOT / "dist" / "index.html"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(page)
    print(f"{len(content['items'])} 处内容　{len(board['spots'])} 个舞台落点　{len(page) / 1024:.0f} KB")
    print(output)


if __name__ == "__main__":
    main()
