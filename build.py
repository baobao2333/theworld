"""Build the public index and, optionally, a self-contained copy."""
from pathlib import Path
from html import escape as esc
from html.parser import HTMLParser
from itertools import groupby
import argparse
import base64
import json
import os
import re

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)


def read(path):
    return Path(path).read_text(encoding="utf-8")


def write(path, content):
    dest = Path(path)
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(content, encoding="utf-8")


cat = json.loads(read("src/catalog.json"))
letters = json.loads(read("src/letters.json"))
groups = ["one", "shelf1", "two", "shelf2", "else"]
order = sum([cat[g] for g in groups], [])
serial = cat["one"] + cat["two"]
shelves = cat["shelf1"] + cat["shelf2"]
meta, texts = {}, {}
for f in sorted(Path("works").glob("*.txt")):
    header, body = read(f).strip().split("\n", 1)
    code, title, form, time, who, deck = header.removeprefix("@@ ").split("|")
    assert code == f.stem and re.fullmatch("[a-z][a-z0-9-]+", code), f
    meta[code] = tuple(map(esc, (title, form, time, who, deck)))
    texts[code] = body.strip()
meta["letters"] = ("寄往窗下的信", "幕间", "2214 — 40353", "宁", "两百封信中选出十五封。一把会开花的椅子，一张初中志愿表，还有一封留在膝头的信。")
assert len(set(order)) == len(order) and set(order) == set(meta)
assert set(shelves) == set(cat["connection"])
assert set(cat["see"]) == set(meta)
assert len(letters) == 15 and letters[-1][0] == 200
assert "return" in serial and serial[serial.index("wake") + 1] == "return"


def ordinal(date):
    # Proleptic Gregorian dates exceed datetime's maximum year.
    year, month, day = map(int, date.split("."))
    leap = year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)
    lengths = [31, 28 + leap, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    assert 1 <= month <= 12 and 1 <= day <= lengths[month-1]
    y = year - 1
    return 365*y + y//4 - y//100 + y//400 + sum(lengths[:month-1]) + day


for number, date, text in letters:
    assert ordinal(date) - ordinal("2022.07.07") + 1 == 70000 * number, date


def correspondence():
    opening = """<p>第七万天，宁带着发夹去了沈阳。她敲过三下，石缝里只传来艾朵早早留下的一句话。</p>
<blockquote><p>我还困。你先去玩吧。</p></blockquote>
<p>雨停了，宁回家写第一封信。此后每过七万天，她就往窗下的口袋里添一封。下面是夜航留下的十五张抄件。长信只摘开头。</p>"""
    for n, date, line in letters:
        block = f'<div class="noteBox"><small>第 {n} 封　 ·　 公元 {esc(date)}</small>{esc(line)}</div>'
        if n in (125, 152, 199):
            ref = {125: "hearing", 152: "clipper", 199: "clock"}[n]
            block += f'<p class="sub"><a href="#{ref}">随信查阅　{meta[ref][0]} ↗</a></p>'
        if n == 200:
            block = f'<details><summary>拆开最后一封　/　宁亲自带来</summary>{block}</details>'
        opening += block
    return opening


def body_html(code):
    if code == "letters":
        return correspondence()
    out = []
    lines = [s.strip() for s in texts[code].splitlines() if s.strip()]
    def mark(s):
        return s[:2] if s[:2] in ("= ", "> ") else ""
    for key, group in groupby(lines, key=mark):
        if key == "> ":
            out.append("<blockquote>" + "".join("<p>" + esc(v[2:]) + "</p>" for v in group) + "</blockquote>")
        elif key == "= ":
            out.append("<dl>")
            for row in group:
                k, value = row[2:].split("|", 1)
                out.append(f"<dt>{esc(k)}</dt><dd>{esc(value)}</dd>")
            out.append("</dl>")
        else:
            for row in group:
                if row.startswith("# "):
                    out.append(f"<h2>{esc(row[2:])}</h2>")
                elif row.startswith("! "):
                    out.append(f'<p class="notice">{esc(row[2:])}</p>')
                elif row == "~":
                    out.append('<p class="aster" aria-hidden="true">✦</p>')
                else:
                    out.append(f"<p>{esc(row)}</p>")
    body = "\n".join(out)
    for phrase, path in cat["margins"].get(code, {}).items():
        s = esc(phrase)
        assert s in body, (code, phrase)
        body = body.replace(s, f'<a class="crossref" href="#{path}" title="另读《{meta[path][0]}》">{s}</a>', 1)
    return body


def category(code):
    if code in serial:
        return "seq"
    return "ref" if code in shelves else "alt"


def item(code, number=0, full=False):
    title, form, time, who, deck = meta[code]
    cat_id = category(code)
    num = f'<span class="no">{number:02}</span>' if number else ""
    desc = f"<small>{deck}</small>" if number or full or cat_id == "alt" else ""
    label = "" if number else f'<span class="kind">{form}　/　{time}</span>'
    return f'<a class="item" data-cat="{cat_id}" href="#{code}">{num}<span class="grow">{label}<b>{title}</b>{desc}</span><span class="tip" aria-hidden="true">↗</span></a>'


def columns(group, shelf):
    rows = "".join(item(c, i) for i, c in enumerate(cat[group], 1))
    notes = "".join(item(c) for c in cat[shelf])
    return f"""<div class="cols">
<div class="rows"><div class="label">正篇<small>按顺序阅读　 /　 {len(cat[group])} 篇</small></div>{rows}</div>
<div class="short"><div class="label">相关文档<small>随篇查阅　 /　 {len(cat[shelf])} 份</small></div>{notes}</div></div>"""


def article(code):
    title, form, time, who, deck = meta[code]
    group = next(g for g in groups if code in cat[g])
    where = {"shelf1":"one", "shelf2":"two"}.get(group,group)
    loc = {"one":"七万日 · 第一季", "two":"七万日 · 第二季", "else":"别处的艾朵"}[where]
    if code in shelves:
        loc += " · 相关文档"
    seq = serial if code in serial else cat[group]
    idx = seq.index(code)
    sections = []
    if code in shelves:
        label = "直接关联" if code in {"staff", "clip", "hem", "doors", "clipper"} else "间接关联"
        sections.append(f'<div class="context"><b>{label}</b>{esc(cat["connection"][code])}</div>')
    links = "".join(f'<a href="#{c}">{meta[c][0]} ↗</a>' for c in cat["see"][code])
    sections.append('<div class="titlelinks">'+links+'</div>')
    prev = seq[idx-1] if idx else None
    nxt = seq[idx+1] if idx+1 < len(seq) else None
    back = f'<a href="#{prev}"><small>← 上一篇</small>{meta[prev][0]}</a>' if prev else f'<a href="#{where}"><small>← 返回</small>本组目录</a>'
    forward = f'<a rel="next" href="#{nxt}"><small>下一篇 →</small>{meta[nxt][0]}</a>' if nxt else f'<a href="#{where}"><small>读完了 ↗</small>回到本组</a>'
    if group != "else" and time[0].isdigit():
        time = "公元 "+time
    return f"""
<section class="article work" id="{code}">
<nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
<h1>{title}</h1><div class="slug"><span>{form}　 /　 {time}</span><span>{idx+1:02}　/　{len(seq):02}</span></div>
<div class="prose">{body_html(code)}</div>
<div class="endmark">✧</div>
{''.join(sections)}
<div class="actions">{back}{forward}</div>
</section>"""


def uri(asset, offline):
    path = Path("assets") / (asset + ".png")
    if not offline:
        return path.as_posix()
    return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def render(offline=False):
    images = []
    for k, caption in (("human", "人类时期　 /　 梦境魔法使"), ("lich", "第二百封信　 /　 大巫妖")):
        images.append(f'<figure><button class="imagebtn"><img src="{uri(k,offline)}" loading="lazy" alt="{caption}"></button><figcaption>{caption}</figcaption></figure>')
    if offline:
        css = "<style>" + read("src/style.css").replace("../assets/aido.png",uri("aido", True)) + "</style>"
        js = "<script>" + read("src/reader.js") + "</script>"
    else:
        css = '<link rel="stylesheet" href="src/style.css">'
        js = '<script src="src/reader.js"></script>'
    extra = read("src/guide.html").replace("%%ART%%", "".join(images)) + read("src/editor.html")
    if not offline:
        values_link = '<p class="notice"><a href="assets/homecoming.pdf">阅读《大归乡》PDF 单行本 ↗</a></p>'
    else:
        values_link = ""
    revision = ""
    if "return" in order:
        revision = '<p><b>大归乡增刊</b>　港务通告之后，有了领走那份抄件的人。新增<a href="#return">《大归乡》</a>，插在《临时营业》和尾声之间，尾声仍保留原来的地址。</p>'
    values = dict(CSS=css, JS=js, ONE=columns("one","shelf1"), TWO=columns("two","shelf2"),
                  ELSE="".join(item(c) for c in cat["else"]), SEARCH="".join(item(c, full=True) for c in order),
                  ARTICLES="\n".join(article(c).replace('<div class="endmark">', values_link+'<div class="endmark">') if c == "return" else article(c) for c in order), ABOUT=extra.replace("%%REVISION%%", revision))
    page = read("src/template.html")
    for key,value in values.items():
        page = page.replace("%%"+key+"%%",value)
    return page


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.paths = set(), []
    def handle_starttag(self, tag, attrs):
        kv = dict(attrs)
        if "id" in kv:
            assert kv["id"] not in self.ids, kv["id"]
            self.ids.add(kv["id"])
        for attr in ("href","src"):
            if attr in kv:
                self.paths.append(kv[attr])
    def verify(self, page):
        self.feed(page)
        for path in self.paths:
            if path.startswith("#"):
                assert path[1:] in self.ids, path
            elif not path.startswith("https://"):
                assert Path(path).is_file(), path
        assert "%%" not in page


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    page = render()
    Check().verify(page)
    if args.check:
        assert page == read("index.html"), "首页尚未更新，请运行 python build.py"
    else:
        write("index.html",page)
    if args.offline:
        write("offline/艾朵中心页.html",render(True))
    print(f"{len(order)} 篇 / 正篇 {len(serial)} / 文档 {len(shelves)} / 独立故事 {len(cat['else'])}")
