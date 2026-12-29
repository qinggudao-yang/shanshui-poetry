"""Turn the literary-theory handout into map cues and prose reading pages."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HANDOUT = ROOT / "editions" / "wenlun" / "handout.md"

GROUP_OF = {
    "一、先把整门课看成一条发展线索": "导读",
    "第一编名词解释题": "名词解释",
    "第二编名句解释题": "名句解释",
    "第三编简答题题库": "简答",
    "第四编比较题题库": "比较",
    "第五编论述题题库与作答示范": "论述",
    "第六编章节式背诵卡片": "章节卡片",
    "第七编最后背什么": "临考背诵",
    "第八编考场答题模板": "答题模板",
}
CHAPTER = {
    "第一章先秦时代": "先秦",
    "第二章两汉": "两汉",
    "第三章魏晋南北朝": "魏晋",
    "第四章隋唐五代": "隋唐",
    "第五章宋金元": "宋元",
    "第六章明代": "明代",
    "第七章清代": "清代",
    "第八章近代": "近代",
}
PUNCT = set("，。；：、？！“”‘’（）《》〈〉—…·,.;:!?\"'()[]【】")


def clean_title(text):
    text = re.sub(r"^#+\s*", "", text).strip()
    text = re.sub(r"^\d+\.\s*", "", text)
    if len(text) >= 2 and text[0] in "“\"" and text[-1] in "”\"":
        text = text[1:-1]
    return re.sub(r"\s+", "", text)


def plain(text):
    text = text.strip()
    text = re.sub(r"^>\s?", "", text)
    text = re.sub(r"^[-*]\s+", "", text)
    text = re.sub(r"^\d+\.\s+", "", text)
    text = text.replace("**", "").replace("`", "")
    return text.strip()


def cues(paragraphs):
    text = "".join(paragraphs)
    chars = [ch for ch in text if ch not in PUNCT and not ch.isspace()]
    return ["".join(chars[:8]) or "条目"]


ALIASES = {
    "中国古代文论中文学社会功能与审美功能的关系": "功能与审美",
    "中国古代文论中的情感理论": "情感理论",
    "刘勰文心雕龙的理论贡献": "文心雕龙",
    "中国古代诗歌理论中言外之意的发展": "言外之意",
    "中国古代文论中的继承与创新问题": "继承与创新",
    "中国古代文论中的作家个性与文学风格": "个性与风格",
    "中国古代文论中情景关系的发展": "情景关系",
    "中国古代文论的现代意义": "现代意义",
    "每个人只背一张卡片": "一人一卡",
    "近代·章太炎和鲁迅": "近代·章鲁",
    "儒家文论与道家文论": "儒家与道家",
}


def short_title(title):
    if title in ALIASES:
        return ALIASES[title]
    for prefix in ("简述", "比较", "论述"):
        if title.startswith(prefix):
            title = title[len(prefix):]
            break
    if title in ALIASES:
        return ALIASES[title]
    title = title.replace("“", "").replace("”", "").replace("《", "").replace("》", "")
    if title in ALIASES:
        return ALIASES[title]
    for mark in ("，", "、"):
        if len(title) > 8 and mark in title:
            title = title.split(mark)[0]
            break
    return title if len(title) <= 8 else title[:8]


def parse_handout(path=HANDOUT):
    lines = path.read_text(encoding="utf-8-sig").splitlines()
    groups = []
    current_group = None
    current = None
    chapter = ""

    def close_entry():
        nonlocal current
        if current and current["paragraphs"]:
            current_group["works"].append(current)
        current = None

    def open_group(name):
        nonlocal current_group
        close_entry()
        current_group = {"name": name, "works": []}
        groups.append(current_group)
        if name == "导读":
            open_entry("发展线索")

    def open_entry(title):
        nonlocal current
        close_entry()
        current = {"title": title, "paragraphs": []}

    for raw in lines:
        if raw.startswith("#"):
            level = len(raw) - len(raw.lstrip("#"))
            title = clean_title(raw)
            if level == 1 and title in GROUP_OF:
                open_group(GROUP_OF[title])
                chapter = ""
                continue
            if level == 2 and title in GROUP_OF:
                open_group(GROUP_OF[title])
                chapter = ""
                continue
            if current_group is None:
                continue
            if current_group["name"] == "导读" and level >= 2:
                open_entry(title)
                continue
            if current_group["name"] == "章节卡片" and level == 2:
                chapter = CHAPTER.get(title, title)
                close_entry()
                continue
            if current_group["name"] == "章节卡片" and level == 3:
                open_entry(f"{chapter}·{title}" if chapter else title)
                continue
            if level >= 2:
                open_entry(title)
            continue
        if current is None:
            continue
        text = plain(raw)
        if not text or text == "---":
            continue
        if text.startswith("下面的答案") or text.startswith("名句解释题不要"):
            continue
        current["paragraphs"].append(text)
    close_entry()
    return [group for group in groups if group["works"]]


def unique_titles(groups):
    seen = set()
    for group in groups:
        for work in group["works"]:
            full = work["title"]
            title = short_title(full)
            if title in seen:
                title = short_title(group["name"] + title)
            if title in seen:
                title = f"{group['name'][:2]}{len(seen)}"
            if title in seen:
                raise ValueError("篇名重复 " + title)
            seen.add(title)
            work["title"] = title
            if full != title:
                work["paragraphs"] = [full, *work["paragraphs"]]
    return seen


def books_from(groups):
    books = []
    for group in groups:
        works = []
        for work in group["works"]:
            lines = cues(work["paragraphs"])
            works.append([work["title"], lines, [0]])
        books.append([[group["name"], works, "讲义"]])
    return books


def prose_from(groups):
    return [work["paragraphs"] for group in groups for work in group["works"]]


def marks_for(books):
    marks = []
    for group in books:
        for _name, poems, _era in group:
            for _title, lines, *_opts in poems:
                marks.append([["。"] * len(lines), list(range(len(lines)))])
    return marks


def sources_for(books):
    rows, n = [], 1
    for group in books:
        for name, poems, _era in group:
            for title, _lines, *_opts in poems:
                rows.append([name, title, f"wl{n}", f"/wenlun/{n}"])
                n += 1
    return rows


def layout_for(books):
    authors = [author for group in books for author in group]
    views = []
    for tall in (False, True):
        width, height = (1380, 2640) if tall else (2640, 1360)
        cols, rows = 3, 3
        cell_w, cell_h = width / cols, height / rows
        view = []
        for index, (_name, poems, _era) in enumerate(authors):
            col, row = index % cols, index // cols
            left = col * cell_w
            top = row * cell_h
            ox = left + cell_w * 0.5
            oy = top + 54
            slots = [[round(ox, 2), round(oy, 2), 42, 0, round(ox - 96, 2), 108]]
            columns = 2
            row_pitch = 46 if not tall else 58
            usable = cell_h - 118
            while columns < 6 and ((len(poems) + columns - 1) // columns) * row_pitch > usable:
                columns += 1
            span = cell_w * 0.9
            for work_index, (_title, lines, *_opts) in enumerate(poems):
                wx = left + cell_w * 0.05 + ((work_index % columns) + 0.5) * (span / columns)
                wy = oy + 62 + (work_index // columns) * row_pitch
                slots.append([round(wx, 2), round(wy, 2), 13, 0])
                for line_index, _line in enumerate(lines):
                    slots.append([round(wx, 2), round(wy + 17 + line_index * 13, 2), 10, 0])
            view.append(slots)
        views.append(view)
    return views


def compile_wenlun():
    groups = parse_handout()
    unique_titles(groups)
    books = books_from(groups)
    return books, marks_for(books), layout_for(books), sources_for(books), prose_from(groups)


if __name__ == "__main__":
    books, marks, layout, sources, prose = compile_wenlun()
    authors = sum(books, [])
    print(len(authors), "groups", sum(len(a[1]) for a in authors), "works", len(prose), "prose")
    for name, poems, _era in authors:
        print(name, len(poems), poems[0][0], poems[-1][0])
