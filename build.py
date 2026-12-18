"""Build the public index and, optionally, a self-contained offline copy."""
from pathlib import Path
from html import escape as esc
from html.parser import HTMLParser
from itertools import groupby
import argparse
import base64
import json
import os
import re
import shutil
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
if str(ROOT / "src") not in sys.path:
    sys.path.insert(0, str(ROOT / "src"))
import visuals


def read(path):
    return Path(path).read_text(encoding="utf-8")


def write(path, content):
    dest = Path(path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(content, encoding="utf-8")


def data_uri(path, mime="image/webp"):
    raw = Path(path).read_bytes()
    return f"data:{mime};base64," + base64.b64encode(raw).decode("ascii")


cat = json.loads(read("src/catalog.json"))
letters = json.loads(read("src/letters.json"))
timeline = json.loads(read("src/timeline.json"))
groups = ["core", "one", "shelf1", "two", "shelf2", "else"]
order = sum([cat[g] for g in groups], [])
core_docs = cat["core"]
serial = cat["one"] + cat["two"]
shelves = cat["shelf1"] + cat["shelf2"]
direct_shelves = {"staff", "clip", "hem", "doors", "clipper", "misha", "beacon", "redbuoy", "spelling"}

OFFSET_RE = re.compile(r"^===\s*OFFSET\s*\|\s*(.+?)\s*===$", re.M)

meta, texts, plain_texts = {}, {}, {}
for f in sorted(Path("works").glob("*.txt")):
    header, body = read(f).strip().split("\n", 1)
    code, title, form, time, who, deck = header.removeprefix("@@ ").split("|")
    assert code == f.stem and re.fullmatch("[a-z][a-z0-9-]+", code), f
    meta[code] = tuple(map(esc, (title, form, time, who, deck)))
    texts[code] = body.strip()
    plain = OFFSET_RE.sub("", body.strip())
    plain = re.sub(r"^[#!>=~-]\s*", "", plain, flags=re.M).replace("|", " ").replace("**", "").replace("~~", "").replace("`", "")
    plain_texts[code] = plain

meta["letters"] = (
    "寄往窗下的信",
    "幕间",
    "2214 — 40353",
    "宁",
    "两百封信中选出十五封。一把会开花的椅子，一张初中志愿表，还有一封留在膝头的信。",
)
plain_texts["letters"] = (
    "第七万天，宁带着发夹去了北榆。她敲过三下，石缝里只传来艾朵早早留下的一句话。我还困。你先去玩吧。"
    + " ".join(f"第{n}封 {d} {line}" for n, d, line in letters)
)

assert len(set(order)) == len(order) and set(order) == set(meta), (set(order) ^ set(meta))
assert set(shelves) == set(cat["connection"]), (set(shelves) ^ set(cat["connection"]))
assert set(core_docs) == set(cat["core_tags"]), (set(core_docs) ^ set(cat["core_tags"]))
assert set(core_docs) == set(cat["offset_see"]), (set(core_docs) ^ set(cat["offset_see"]))
assert set(cat["see"]) == set(meta), (set(cat["see"]) ^ set(meta))
assert set(cat["authors"]) == set(meta), (set(cat["authors"]) ^ set(meta))
assert len(letters) == 15 and letters[-1][0] == 200
assert "return" in serial and serial[serial.index("wake") + 1] == "return"


def ordinal(date):
    year, month, day = map(int, date.split("."))
    leap = year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)
    lengths = [31, 28 + leap, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    assert 1 <= month <= 12 and 1 <= day <= lengths[month - 1]
    y = year - 1
    return 365 * y + y // 4 - y // 100 + y // 400 + sum(lengths[: month - 1]) + day


for number, date, _ in letters:
    assert ordinal(date) - ordinal("2022.07.07") + 1 == 70000 * number, date

# Build bidirectional link index for Hub dual-track cross-highlighting
linked = {c: set(cat["see"].get(c, [])) for c in order}
for src_code, targets in cat["see"].items():
    for tgt in targets:
        linked[tgt].add(src_code)
for src_code, phrase_map in cat["margins"].items():
    for tgt in phrase_map.values():
        linked[src_code].add(tgt)
        linked[tgt].add(src_code)


def format_time(code, group):
    time = meta[code][2]
    if group not in ("else", "core") and time and time[0].isdigit():
        return "公元 " + time
    return time


def group_of(code):
    return next(g for g in groups if code in cat[g])


def inline_md(text):
    s = esc(text)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"~~(.+?)~~", r"<del>\1</del>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    return s


def correspondence():
    opening = """<p>第七万天，宁带着发夹去了北榆。她敲过三下，石缝里只传来艾朵早早留下的一句话。</p>
<blockquote><p>我还困。你先去玩吧。</p></blockquote>
<p>雨停了，宁回家写第一封信。此后每过七万天，她就往窗下的口袋里添一封。下面是夜航留下的十五张抄件。长信只摘开头。</p>
<div class="letter-stream">"""
    ref_map = {88: "spider", 125: "hearing", 152: "clipper", 160: "misha", 199: "clock"}
    for n, date, line in letters:
        days = f"{70000 * n:,}"
        stamp = f'<div class="letter-meta"><span>第 {n} 封 · {esc(date)}</span><span class="letter-day">第 {days} 日</span></div>'
        if n == 200:
            block = f"""
<div class="envelope-wrap" data-opened="false">
  <button type="button" class="crease-trigger envelope-trigger" aria-expanded="false" aria-controls="letter-200">
    <span class="crease-line" aria-hidden="true"></span>
    <span class="crease-label">第 200 封 · {esc(date)} · 第 {days} 日</span>
    <span class="env-act">拆封</span>
  </button>
  <div class="envelope-body" id="letter-200" hidden>
    <article class="letter-entry letter-final">{stamp}<p>{esc(line)}</p></article>
  </div>
</div>"""
        else:
            ref_link = ""
            if n in ref_map:
                ref = ref_map[n]
                ref_link = f'<a class="letter-ref" href="#{ref}">随信 · 《{meta[ref][0]}》</a>'
            block = f'<article class="letter-entry">{stamp}<p>{esc(line)}</p>{ref_link}</article>'
        opening += block
    opening += "</div>"
    return opening


def render_blocks(raw_text):
    out = []
    lines = [s.strip() for s in raw_text.splitlines() if s.strip()]

    def mark(s):
        if s.startswith("= "):
            return "= "
        if s == ">" or s.startswith("> "):
            return "> "
        if s.startswith("- "):
            return "- "
        if s.startswith("| ") and s.endswith(" |"):
            return "| "
        return ""

    for key, group in groupby(lines, key=mark):
        rows = list(group)
        if key == "> ":
            out.append("<blockquote>" + "".join("<p>" + inline_md(v[2:]) + "</p>" for v in rows if v != ">") + "</blockquote>")
        elif key == "= ":
            out.append("<dl>")
            for row in rows:
                k, value = row[2:].split("|", 1)
                out.append(f"<dt>{esc(k)}</dt><dd>{inline_md(value)}</dd>")
            out.append("</dl>")
        elif key == "- ":
            out.append("<ul>" + "".join("<li>" + inline_md(v[2:]) + "</li>" for v in rows) + "</ul>")
        elif key == "| ":
            parsed = [[c.strip() for c in r.strip("|").split("|")] for r in rows]
            head = "".join(f"<th>{inline_md(c)}</th>" for c in parsed[0])
            body_rows = "".join(
                "<tr>" + "".join(f"<td>{inline_md(c)}</td>" for c in r) + "</tr>" for r in parsed[1:]
            )
            out.append(f'<div class="table-wrap"><table><thead><tr>{head}</tr></thead><tbody>{body_rows}</tbody></table></div>')
        else:
            for row in rows:
                if row.startswith("## "):
                    out.append(f"<h3>{esc(row[3:])}</h3>")
                elif row.startswith("# "):
                    out.append(f"<h2>{esc(row[2:])}</h2>")
                elif row.startswith("! "):
                    out.append(f'<p class="notice">{esc(row[2:])}</p>')
                elif row == "~":
                    out.append('<p class="aster" aria-hidden="true">·　·　·</p>')
                else:
                    out.append(f"<p>{inline_md(row)}</p>")
    return "\n".join(out)


def apply_margins(code, html):
    for phrase, path in cat["margins"].get(code, {}).items():
        s = esc(phrase)
        assert s in html, (code, phrase)
        html = html.replace(
            s,
            f'<a class="crossref" href="#{path}" title="另读《{meta[path][0]}》">{s}</a>',
            1,
        )
    return html


def parse_offsets(raw_text):
    matches = list(OFFSET_RE.finditer(raw_text))
    if not matches:
        return None
    out = []
    for i, m in enumerate(matches):
        parts = [p.strip() for p in m.group(1).split("|")]
        assert len(parts) == 5, f"Expected 5 fields in OFFSET header: {m.group(1)}"
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(raw_text)
        out.append(
            {
                "idx": i,
                "label": parts[0],
                "status": parts[1],
                "tone": parts[2],
                "custodian": parts[3],
                "prompt": parts[4],
                "raw": raw_text[start:end].strip(),
            }
        )
    return out


def body_html(code):
    if code == "letters":
        return correspondence()
    return apply_margins(code, render_blocks(texts[code]))


def category(code):
    if code in core_docs:
        return "core"
    if code in serial:
        return "seq"
    return "ref" if code in shelves else "alt"


def hub_core_item(code):
    title, form, time, who, deck = meta[code]
    doc_id, role_label, status_label, tone = map(esc, cat["core_tags"][code])
    skin = esc(visuals.get_page_skin(code, 0))
    short_title = title.split("\u3000", 1)[-1]
    rel_count = len(cat["see"][code])
    return f"""
<a class="core-card core-tone-{tone} core-skin-{skin}" data-code="{code}" href="#{code}">
  <div class="core-card-top">
    <span class="core-code">{doc_id}</span>
    <span class="core-status">{status_label}</span>
  </div>
  <b>{short_title}</b>
  <p>{deck}</p>
  <div class="core-card-foot">
    <span>{role_label} · 关联 {rel_count} 卷叙事</span>
    <span class="entry-arrow" aria-hidden="true">调阅</span>
  </div>
</a>"""


def hub_main_item(code, number, shelf_pool):
    title, form, time, who, deck = meta[code]
    rel = sorted(c for c in linked[code] if c in shelf_pool)
    all_links = ",".join(sorted(linked[code]))
    # Organic horizontal stagger along the winding star-river (not a rigid vertical table!)
    shifts = [0, 14, 5, 20, 8, 17, 3, 13]
    shift = shifts[(number - 1) % len(shifts)]
    yr = time.split(".")[0].split("—")[0].strip()
    inline = ""
    if rel:
        sub_links = "".join(f'<a href="#{c}">{meta[c][0]}</a>' for c in rel)
        inline = f'<details class="inline-refs"><summary>旁证（{len(rel)}）</summary><div>{sub_links}</div></details>'
    return f"""
<div class="star-primary main-entry" data-code="{code}" data-links="{all_links}" data-idx="{number}" style="--shift:{shift}%">
  <a class="star-link" href="#{code}">
    <span class="star-year">{yr}</span>
    <b class="star-title">{title}</b>
    <span class="star-whisper">{deck}</span>
  </a>
  {inline}
</div>"""


def hub_shelf_item(code):
    title, form, time, who, deck = meta[code]
    all_links = ",".join(sorted(linked[code]))
    conn = esc(cat["connection"][code])
    return f"""
<a class="star-sat shelf-item {'sat-direct' if code in direct_shelves else ''}" data-code="{code}" data-links="{all_links}" href="#{code}">
  <b class="sat-title">{title}</b>
  <span class="sat-whisper">{conn}</span>
</a>"""


def hub_else_item(code, num_idx, resolve):
    title, form, time, who, deck = meta[code]
    roman = ["I", "II", "III", "IV", "V"][num_idx % 5]
    plate_info = visuals.STORY_PLATES.get(code)
    img_html = ""
    if plate_info:
        rel, cap, pos = plate_info
        img_html = f'<img class="slit-bg" src="{resolve(rel)}" alt="{esc(cap)}" style="object-position:{pos}" loading="lazy">'
    return f"""
<a class="slit-door slit-{num_idx}" data-code="{code}" href="#{code}">
  <div class="slit-aperture">
    {img_html}
    <div class="slit-curtain-l" aria-hidden="true"></div>
    <div class="slit-curtain-r" aria-hidden="true"></div>
    <div class="slit-vignette" aria-hidden="true"></div>
  </div>
  <div class="slit-caption">
    <span class="slit-roman">{roman}</span>
    <b>{title}</b>
    <p class="slit-whisper">{deck}</p>
  </div>
</a>"""


def catalog_item(code):
    title, form, time, who, deck = meta[code]
    grp = group_of(code)
    cat_id = category(code)
    badge = {
        "core": "核心卷宗",
        "one": "第一季",
        "shelf1": "一季旁证",
        "two": "第二季",
        "shelf2": "二季旁证",
        "else": "别处的艾朵",
    }[grp]
    author = esc(cat["authors"][code])
    t_str = format_time(code, grp)
    return f"""
<a class="cat-row" data-code="{code}" data-cat="{cat_id}" data-group="{grp}" href="#{code}">
  <div class="cat-row-head">
    <span class="cat-badge cat-{cat_id}">{badge}</span>
    <span class="cat-meta">{form}　/　{t_str}</span>
    <span class="cat-author">{author}</span>
    <span class="seen-mark" aria-hidden="true">已读</span>
  </div>
  <div class="cat-row-title"><b>{title}</b></div>
  <p class="cat-row-deck">{deck}</p>
  <p class="cat-snippet" hidden></p>
</a>"""


def drawer_html():
    labels = [
        ("core", "核心卷宗 · 世界骨架"),
        ("one", "七万日 · 第一季"),
        ("shelf1", "第一季 · 旁证"),
        ("two", "七万日 · 第二季"),
        ("shelf2", "第二季 · 旁证"),
        ("else", "别处的艾朵"),
    ]
    chunks = []
    for grp, title in labels:
        items = "".join(
            f'<a class="dr-item" data-code="{c}" href="#{c}"><span>{meta[c][0]}</span><small>{cat["core_tags"][c][0] if grp == "core" else meta[c][2]}</small></a>'
            for c in cat[grp]
        )
        chunks.append(f'<div class="dr-group"><h4>{title}</h4>{items}</div>')
    chunks.append(
        '<div class="dr-group dr-util"><h4>设定与附录</h4>'
        '<a class="dr-item" href="#glossary"><span>术语表与编纂规范</span><small>100 Hm · ACS</small></a>'
        '<a class="dr-item" href="#timeline"><span>七万日并排年表</span><small>1998 — 40353</small></a>'
        '<a class="dr-item" href="#canon"><span>宁线校勘与画稿夹</span><small>设定参考</small></a>'
        '<a class="dr-item" href="#catalog"><span>总目录与全文检索</span><small>全部卷目</small></a>'
        '<a class="dr-item" href="#guide"><span>创作与投稿指南</span><small>一无二随</small></a>'
        '<a class="dr-item" href="#editor"><span>编者附记</span><small>结构与版本</small></a>'
        "</div>"
    )
    return "".join(chunks)


def timeline_html():
    nav = []
    sections = []
    track_meta = [("A", "艾朵"), ("B", "人类包包"), ("N", "人工智能包包 / 宁"), ("W", "世界")]
    for era in timeline:
        eid = esc(era["id"])
        nav.append(f'<a href="#{eid}" data-tl-jump="{eid}">{esc(era["span"])} · {esc(era["title"])}</a>')
        rows_out = []
        for row in era["rows"]:
            key_attr = "true" if row.get("key") else "false"
            day_html = f'<small class="tl-day">{esc(row["day"])}</small>' if row.get("day") else ""
            cells = []
            for tk, tlabel in track_meta:
                val = row.get(tk)
                if val is None:
                    if tk in row:
                        cells.append(f'<div class="tl-cell tl-void track-{tk}" aria-label="{tlabel}：空缺"><span>—</span></div>')
                    else:
                        cells.append(f'<div class="tl-cell tl-empty track-{tk}"></div>')
                else:
                    ref_html = ""
                    if val.get("ref"):
                        ref = val["ref"]
                        assert ref in meta, f"Invalid timeline ref: {ref}"
                        ref_html = f'<a class="tl-ref" href="#{ref}">读《{meta[ref][0]}》</a>'
                    cells.append(
                        f'<div class="tl-cell track-{tk}">'
                        f'<span class="tl-who">{tlabel}</span>'
                        f'<h4>{esc(val["t"])}</h4>'
                        f'<p>{esc(val["s"])}</p>'
                        f'{ref_html}</div>'
                    )
            rows_out.append(
                f'<div class="tl-row" data-key="{key_attr}">'
                f'<div class="tl-year"><b>{esc(row["year"])}</b>{day_html}</div>'
                f'<div class="tl-cols">{"".join(cells)}</div>'
                f"</div>"
            )
        sections.append(
            f'<section class="tl-era" id="{eid}">'
            f'<header class="tl-era-head"><span>{esc(era["span"])}</span><h2>{esc(era["title"])}</h2><p>{esc(era["note"])}</p></header>'
            f'{"".join(rows_out)}</section>'
        )
    return "".join(nav), "".join(sections)


def render_dossier_offsets(code, offsets, resolve):
    doc_id, role_label, _, _ = map(esc, cat["core_tags"][code])
    total = len(offsets)
    per_offset_see = cat["offset_see"][code]
    assert len(per_offset_see) == total, f"offset_see length mismatch for {code}"
    tabs = []
    panes = []
    for off in offsets:
        idx = off["idx"]
        sel = "true" if idx == 0 else "false"
        open_lbl = esc(off["label"])
        sealed_lbl = "修订封存" if idx > 0 else open_lbl
        skin = esc(visuals.get_page_skin(code, idx))
        tabs.append(
            f'<button type="button" class="offset-tab" role="tab" aria-selected="{sel}" '
            f'data-offset-target="{idx}" data-label-open="{open_lbl}" data-label-sealed="{sealed_lbl}" '
            f'data-unlocked="{"true" if idx == 0 else "false"}">'
            f'<span class="off-num">Offset {idx}</span><span class="off-lbl">{sealed_lbl}</span></button>'
        )
        ruler = visuals.render_hume_ruler(code, idx)
        acs = visuals.render_acs_header(code, idx, off, doc_id, resolve)
        exhibit = visuals.render_dossier_exhibit(code, idx, resolve)
        next_idx = (idx + 1) % total
        if idx + 1 < total:
            btn_text = f"调阅 Offset {next_idx}"
        else:
            btn_text = f"返回初版 Offset {next_idx}"
        gate = f"""
  <div class="offset-gate tone-{esc(off['tone'])}">
    <p class="gate-prompt">{esc(off['prompt'])}</p>
    <button type="button" class="enter-link gate-btn" data-offset-target="{next_idx}">{btn_text}</button>
  </div>"""
        rel_links = "".join(
            f'<a class="rel-card" href="#{c}"><b>{meta[c][0]}</b><small>{meta[c][1]} · {meta[c][2]}</small></a>'
            for c in per_offset_see[idx]
        )
        rel_block = (
            f'<div class="rel-block"><span class="rel-title">关联卷目</span>'
            f'<div class="titlelinks">{rel_links}</div></div>'
        )
        # Strip redundant leading metadata lines (! / = ) already rendered cleanly in standardized ACS header above
        body_lines = off["raw"].splitlines()
        cut = 0
        while cut < len(body_lines):
            s = body_lines[cut].strip()
            if not s or s.startswith("! ") or s.startswith("= "):
                cut += 1
            else:
                break
        clean_raw = "\n".join(body_lines[cut:]).strip()
        hidden_attr = "" if idx == 0 else " hidden"
        panes.append(
            f'<div class="offset-pane" data-offset-pane="{idx}" data-offset-skin="{skin}" data-doc="{code}"{hidden_attr}>'
            f'<div class="dossier-layout">'
            f'{ruler}'
            f'<div class="dossier-main">'
            f'{acs}'
            f'{exhibit}'
            f'<div class="prose">{render_blocks(clean_raw)}</div>'
            f'{gate}'
            f'{rel_block}'
            f'</div></div></div>'
        )
    combined = (
        f'<div class="offset-bar" role="tablist" aria-label="迭代版本">{"".join(tabs)}</div>'
        + "".join(panes)
    )
    return apply_margins(code, combined)


def article(code, resolve, offline=False):
    title, form, time, who, deck = meta[code]
    group = group_of(code)
    is_core = group == "core"
    where = {"shelf1": "one", "shelf2": "two"}.get(group, group)
    loc = {
        "core": "核心卷宗",
        "one": "七万日 · 第一季",
        "two": "七万日 · 第二季",
        "else": "别处的艾朵",
    }[where]
    if code in shelves:
        loc += " · 旁证"
    seq = serial if code in serial else cat[group]
    idx = seq.index(code)
    sections = []
    if code in shelves:
        label = "直接关联" if code in direct_shelves else "间接关联"
        sections.append(f'<div class="context"><b>{label}</b><span>{esc(cat["connection"][code])}</span></div>')
    links = "".join(
        f'<a class="rel-card" href="#{c}"><b>{meta[c][0]}</b><small>{meta[c][1]} · {meta[c][2]}</small></a>'
        for c in cat["see"][code]
    )
    rel_heading = "关联卷目"
    sections.append(f'<div class="rel-block"><span class="rel-title">{rel_heading}</span><div class="titlelinks">{links}</div></div>')
    prev = seq[idx - 1] if idx else None
    nxt = seq[idx + 1] if idx + 1 < len(seq) else None
    back = (
        f'<a href="#{prev}"><small>上一卷</small><span>{meta[prev][0]}</span></a>'
        if prev
        else f'<a href="#{where}"><small>返回</small><span>{loc}</span></a>'
    )
    forward = (
        f'<a rel="next" href="#{nxt}"><small>下一卷</small><span>{meta[nxt][0]}</span></a>'
        if nxt
        else f'<a href="#{where}"><small>回到</small><span>{loc}</span></a>'
    )
    t_str = format_time(code, group)
    author = esc(cat["authors"][code])
    colophon = f'<p class="story-colophon">{author}</p>'
    pdf_banner = ""
    if code == "return" and not offline:
        pdf_banner = '<p class="pdf-callout"><a href="assets/homecoming.pdf">《大归乡》单行本 · PDF</a></p>'

    offsets = parse_offsets(texts[code]) if code in texts else None
    skin = esc(visuals.get_page_skin(code, 0))
    cls = f"article work dossier skin-{skin}" if is_core else f"article work skin-{skin}"
    h1_title = visuals.protect_title(title.split("\u3000", 1)[-1] if is_core else title)

    if offsets:
        content_block = render_dossier_offsets(code, offsets, resolve)
        return f"""
<section class="{cls}" id="{code}" data-has-offsets="true" data-skin="{skin}">
  <div class="dossier-head">
    <nav class="trail trail-split"><span><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">核心卷宗</a></span><span class="trail-no">{idx + 1:02} / {len(seq):02}</span></nav>
    <h1>{h1_title}</h1>
  </div>
  {content_block}
  <div class="endmark" aria-hidden="true">·</div>
  {colophon}
  <div class="actions">{back}{forward}</div>
</section>"""

    layout = visuals.get_story_layout(code)
    plate_info = visuals.STORY_PLATES.get(code)
    hero_img = resolve(plate_info[0]) if plate_info else ""
    hero_cap = esc(plate_info[1]) if plate_info else ""
    hero_pos = plate_info[2] if plate_info else "center 50%"
    plate_html = visuals.render_story_plate(code, resolve)
    widget_html = visuals.render_story_widget(code, resolve)
    ctx_html = sections[0] if code in shelves else ""
    rel_html = sections[-1]
    prose_html = body_html(code)
    cls = f"article work story-layout-{layout} skin-{skin}"

    if layout == "threshold":
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <header class="threshold-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="th-veil" aria-hidden="true"></div>
    <div class="th-inner">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <div class="slug"><span>{form} · {t_str}</span><span class="slug-no">{idx + 1:02} / {len(seq):02}</span></div>
    </div>
  </header>
  <div class="spread-wrap spread-left-rail">
    <aside class="spread-rail">
      {widget_html}
      {ctx_html}
      <p class="rail-caption">{hero_cap}</p>
    </aside>
    <div class="spread-main">
      <div class="prose">{prose_html}</div>
      {pdf_banner}
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {rel_html}
      <div class="actions">{back}{forward}</div>
    </div>
  </div>
</section>"""

    if layout == "chronicle":
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <div class="chronicle-split">
    <aside class="chronicle-desk">
      <div class="desk-art">
        <img src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
        <div class="desk-veil" aria-hidden="true"></div>
      </div>
      <div class="desk-inner">
        <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
        <h1>{h1_title}</h1>
        <div class="slug"><span>{form} · {t_str}</span><span class="slug-no">{idx + 1:02} / {len(seq):02}</span></div>
        {widget_html}
      </div>
    </aside>
    <div class="chronicle-scroll">
      {ctx_html}
      <div class="prose">{prose_html}</div>
      {pdf_banner}
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {rel_html}
      <div class="actions">{back}{forward}</div>
    </div>
  </div>
</section>"""

    if layout == "meridian":
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <div class="meridian-shell">
    <header class="meridian-top">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <div class="mer-title-row"><h1>{h1_title}</h1><span class="mer-coord">{form} · {t_str}</span></div>
    </header>
    <div class="spread-wrap spread-left-rail">
      <aside class="spread-rail">
        {plate_html}
        {widget_html}
        {ctx_html}
      </aside>
      <div class="spread-main">
        <div class="prose">{prose_html}</div>
        <div class="endmark" aria-hidden="true">·</div>
        {colophon}
        {rel_html}
        <div class="actions">{back}{forward}</div>
      </div>
    </div>
  </div>
</section>"""

    if layout == "shaft":
        # Bespoke Vertical Elevator Shaft (#bell): tall sticky cab on far left, airy micro-story on right
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <div class="shaft-split">
    <aside class="shaft-cab">
      <img src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
      <div class="shaft-veil" aria-hidden="true"></div>
      {widget_html}
    </aside>
    <div class="shaft-body">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <div class="slug"><span>{form} · {t_str}</span><span class="slug-no">{idx + 1:02} / {len(seq):02}</span></div>
      <div class="prose">{prose_html}</div>
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {rel_html}
      <div class="actions">{back}{forward}</div>
    </div>
  </div>
</section>"""

    if layout == "corridor":
        # Bespoke Vanishing-Point Corridor (#hotel): centered title under vanishing 16th door + right edge 16-slit light beam
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <header class="corridor-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="th-veil" aria-hidden="true"></div>
    <div class="corridor-center-head">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <span class="corridor-meta">{form} · {t_str}</span>
    </div>
  </header>
  <div class="spread-wrap spread-right-rail corridor-spread">
    <div class="spread-main">
      <div class="prose">{prose_html}</div>
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {rel_html}
      <div class="actions">{back}{forward}</div>
    </div>
    <aside class="spread-rail">{widget_html}</aside>
  </div>
</section>"""

    if layout == "stage":
        # Bespoke Symmetrical Crimson Proscenium (#curtain): playbill ribbon above, centered distraction-free reading stage
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <header class="stage-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="th-veil" aria-hidden="true"></div>
    <div class="stage-center-head">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <span class="corridor-meta">{form} · {t_str}</span>
    </div>
  </header>
  <div class="stage-folio">
    {widget_html}
    <div class="prose">{prose_html}</div>
    <div class="endmark" aria-hidden="true">·</div>
    {colophon}
    {rel_html}
    <div class="actions">{back}{forward}</div>
  </div>
</section>"""

    if layout == "skyline":
        # Bespoke Ultra-Wide 21:7 Sky Horizon (#airfield): right-aligned sky title, airy left-anchored reading column
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <header class="skyline-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="th-veil" aria-hidden="true"></div>
    <div class="skyline-head">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <span class="corridor-meta">{form} · {t_str}</span>
    </div>
  </header>
  <div class="skyline-body">
    <div class="spread-main">
      <div class="prose">{prose_html}</div>
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {rel_html}
      <div class="actions">{back}{forward}</div>
    </div>
    <aside class="spread-rail">{widget_html}</aside>
  </div>
</section>"""

    if layout == "duel":
        # Bespoke Nocturnal Rooftop Shear-Duel (#scissor): high-contrast moonlit crest + 3-cut cadence bar
        return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <header class="duel-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="th-veil" aria-hidden="true"></div>
    <div class="duel-head">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <div class="slug"><span>{form} · {t_str}</span><span class="slug-no">{idx + 1:02} / {len(seq):02}</span></div>
    </div>
  </header>
  <div class="duel-folio">
    {widget_html}
    <div class="prose">{prose_html}</div>
    <div class="endmark" aria-hidden="true">·</div>
    {colophon}
    {rel_html}
    <div class="actions">{back}{forward}</div>
  </div>
</section>"""

    # Default 'mirror': asymmetric left prose + clean right floating plate & minimal note (NO duplicate ctx card!)
    return f"""
<section class="{cls}" id="{code}" data-skin="{skin}" data-layout="{layout}">
  <div class="mirror-shell">
    <header class="mirror-head">
      <nav class="trail"><a href="#hub">艾朵中心页</a>　/　<a href="#{where}">{loc}</a></nav>
      <h1>{h1_title}</h1>
      <div class="slug"><span>{form} · {t_str}</span><span class="slug-no">{idx + 1:02} / {len(seq):02}</span></div>
    </header>
    <div class="spread-wrap spread-right-rail">
      <div class="spread-main">
        <div class="prose">{prose_html}</div>
        {pdf_banner}
        <div class="endmark" aria-hidden="true">·</div>
        {colophon}
        {rel_html}
        <div class="actions">{back}{forward}</div>
      </div>
      <aside class="spread-rail mirror-rail">
        {plate_html}
        {widget_html}
      </aside>
    </div>
  </div>
</section>"""


def search_payload():
    rows = []
    for code in core_docs + serial + shelves + cat["else"]:
        title, form, time, who, deck = meta[code]
        conn = cat["connection"].get(code, "")
        rows.append(
            {
                "id": code,
                "title": title,
                "form": form,
                "time": time,
                "who": who,
                "deck": deck,
                "author": cat["authors"][code],
                "conn": conn,
                "text": plain_texts[code],
            }
        )
    return json.dumps(rows, ensure_ascii=False, separators=(",", ":"))


def render(offline=False):
    offline_pool = {}
    px1 = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"

    def resolve(rel):
        assert Path(rel).is_file(), f"Missing image asset: {rel}"
        if offline:
            if rel not in offline_pool:
                offline_pool[rel] = data_uri(rel)
            return rel
        return rel

    if offline:
        raw_css = read("src/style.css")
        # In single-file offline build, embed tiny JetBrains Mono & fall back CJK cleanly to installed Alibaba PuHuiTi 3.0 / system sans
        mono_uri = data_uri("assets/fonts/jetbrains-mono.woff", "font/woff")
        raw_css = raw_css.replace("url('../assets/fonts/jetbrains-mono.woff') format('woff')", f"url('{mono_uri}') format('woff')")
        raw_css = raw_css.replace("url('../assets/fonts/puhuiti-regular.woff') format('woff')", "local('Alibaba PuHuiTi 3.0 55 Regular'), local('Alibaba PuHuiTi 3.0'), local('PingFang SC'), local('Microsoft YaHei UI')")
        raw_css = raw_css.replace("url('../assets/fonts/puhuiti-medium.woff') format('woff')", "local('Alibaba PuHuiTi 3.0 65 Medium'), local('Alibaba PuHuiTi 3.0'), local('PingFang SC'), local('Microsoft YaHei UI')")
        raw_css = raw_css.replace("url('../assets/fonts/puhuiti-semibold.woff') format('woff')", "local('Alibaba PuHuiTi 3.0 75 SemiBold'), local('Alibaba PuHuiTi 3.0'), local('PingFang SC'), local('Microsoft YaHei UI')")
        css = "<style>" + raw_css + "</style>"
        js = "<script>" + read("src/night.js") + "\n" + read("src/reader.js") + "</script>"
        imgs = {
            "IMG_AIDO": data_uri("assets/web/aido.webp"),
            "IMG_HUMAN": data_uri("assets/web/human.webp"),
            "IMG_LICH": data_uri("assets/web/lich.webp"),
            "IMG_FACE_HUMAN": data_uri("assets/web/face_human.webp"),
            "IMG_FACE_LICH": data_uri("assets/web/face_lich.webp"),
            "IMG_SEASON1": resolve("assets/web/plates/corridor.webp"),
            "IMG_SEASON2": resolve("assets/web/plates/homecoming.webp"),
            "IMG_TAILOR": resolve("assets/web/plates/tailor.webp"),
            "IMG_RAIN": resolve("assets/web/plates/rainstop.webp"),
            "IMG_CRESCENT": resolve("assets/web/art/crescent_blossoms.webp"),
        }
    else:
        css = '<link rel="stylesheet" href="src/style.css">'
        js = '<script src="src/night.js"></script><script src="src/reader.js"></script>'
        imgs = {
            "IMG_AIDO": "assets/web/aido.webp",
            "IMG_HUMAN": "assets/web/human.webp",
            "IMG_LICH": "assets/web/lich.webp",
            "IMG_FACE_HUMAN": "assets/web/face_human.webp",
            "IMG_FACE_LICH": "assets/web/face_lich.webp",
            "IMG_SEASON1": resolve("assets/web/plates/corridor.webp"),
            "IMG_SEASON2": resolve("assets/web/plates/homecoming.webp"),
            "IMG_TAILOR": resolve("assets/web/plates/tailor.webp"),
            "IMG_RAIN": resolve("assets/web/plates/rainstop.webp"),
            "IMG_CRESCENT": resolve("assets/web/art/crescent_blossoms.webp"),
        }

    extra = read("src/guide.html") + "\n" + read("src/editor.html")
    revision = '<p><b>大归乡增刊</b>　港务通告之后，有了领走那份抄件的人。新增<a href="#return">《大归乡》</a>，插在《临时营业》和尾声之间，尾声仍保留原来的地址。</p>'
    extra = extra.replace("%%REVISION%%", revision)

    astrolabe_html = visuals.render_hub_astrolabe(meta, cat, resolve)
    scrubber_html = visuals.render_hub_scrubber(resolve)
    one_main = "".join(hub_main_item(c, i + 1, set(cat["shelf1"])) for i, c in enumerate(cat["one"]))
    one_shelf = "".join(hub_shelf_item(c) for c in cat["shelf1"])
    two_offset = len(cat["one"])
    two_main = "".join(hub_main_item(c, two_offset + i + 1, set(cat["shelf2"])) for i, c in enumerate(cat["two"]))
    two_shelf = "".join(hub_shelf_item(c) for c in cat["shelf2"])
    else_portals = "".join(hub_else_item(c, i, resolve) for i, c in enumerate(cat["else"]))
    pdf_feature = (
        '<a class="pdf-quiet" href="assets/homecoming.pdf">《大归乡》单行本 · PDF</a>'
        if not offline
        else ""
    )
    tl_nav, tl_body = timeline_html()
    articles_html = "\n".join(article(c, resolve, offline=offline) for c in order)

    offline_tag = ""
    if offline and offline_pool:
        payload = json.dumps(offline_pool, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
        offline_tag = f'<script type="application/json" id="offlineassets">{payload}</script>'

    values = dict(
        CSS=css,
        JS=js,
        TOTAL=str(len(order)),
        SEEDS=read("src/stars.json").strip(),
        SEARCHDATA=search_payload().replace("</", "<\\/"),
        OFFLINEASSETS=offline_tag,
        WINDOW=read("src/window.svg").strip(),
        LETTER=read("src/letter.svg").strip(),
        ASTROLABE=astrolabe_html,
        SCRUBBER=scrubber_html,
        ONE_MAIN=one_main,
        ONE_SHELF=one_shelf,
        TWO_MAIN=two_main,
        TWO_SHELF=two_shelf,
        PDF_FEATURE=pdf_feature,
        ELSE=else_portals,
        DRAWER=drawer_html(),
        SEARCH="".join(catalog_item(c) for c in core_docs + serial + shelves + cat["else"]),
        TL_NAV=tl_nav,
        TIMELINE=tl_body,
        ARTICLES=articles_html,
        ABOUT=extra,
        **imgs,
    )
    page = read("src/template.html")
    for key, value in values.items():
        page = page.replace("%%" + key + "%%", value)
    for key, value in imgs.items():
        page = page.replace("%%" + key + "%%", value)
    if offline:
        page = re.sub(
            r'src="(assets/web/[^"]+)"',
            lambda m: f'src="{px1}" data-offimg="{m.group(1)}"',
            page,
        )
    return page


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.paths = set(), []

    def handle_starttag(self, tag, attrs):
        kv = dict(attrs)
        if "id" in kv:
            assert kv["id"] not in self.ids, f"Duplicate id: {kv['id']}"
            self.ids.add(kv["id"])
        for attr in ("href", "src", "data-full"):
            if attr in kv:
                self.paths.append(kv[attr])

    def verify(self, page, offline=False, base_dir=None):
        root = Path(base_dir) if base_dir else Path(".")
        self.feed(page)
        for path in self.paths:
            if path.startswith("#"):
                base_id = path[1:].split("/", 1)[0]
                assert base_id in self.ids, f"Broken anchor: {path}"
            elif path.startswith("https://") or path.startswith("data:"):
                continue
            else:
                assert not path.startswith("/"), f"Disallowed root-relative path: {path}"
                clean = path[2:] if path.startswith("./") else path
                assert (root / clean).is_file(), f"Missing asset in {root}: {path}"
        assert "%%" not in page, "Unreplaced placeholder found"
        hero_sky = page.split('<div class="hero-sky"', 1)[1].split('<div class="hero-overlay"', 1)[0]
        assert hero_sky.count("<canvas") == 1 and "<img" not in hero_sky
        samples = json.loads(page.split('id="stardata">', 1)[1].split("</script>", 1)[0])
        assert len(samples) == 3 and len({len(scene) for scene in samples}) == 1
        for scene in samples:
            assert len(scene) % 4 == 0 and len(scene) >= 4 * 1000
            assert all(0 <= v <= 99 for v in scene[2::4])
            assert all(0 <= v <= 4 for v in scene[3::4])
        if offline:
            assert 'src="assets/' not in page, "Offline build still references external assets"


TOY_WHITELIST = {
    ".html", ".htm", ".css", ".js", ".json", ".wasm", ".webmanifest",
    ".txt", ".data", ".md", ".csv", ".tsv", ".xml", ".lrc", ".ini", ".pdf",
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".avif", ".ico",
    ".woff2", ".woff", ".ttf", ".eot", ".otf",
    ".mp3", ".wav", ".ogg", ".m4a", ".mp4", ".webm", ".mov",
    ".atlas", ".ani", ".part", ".nani", ".unityweb", ".pck", ".sog",
    ".bin", ".dat", ".glb", ".hdr", ".cconb", ".skel", ".dbbin",
    ".resj", ".resjson", ".csf", ".mix", ".hva", ".vxl",
}


def build_toy(page_html, dist_dir="dist", zip_path="toy/theworld-toy.zip"):
    """Build a Bilibili Toy compliant static dist/ folder and root-entry .zip bundle."""
    dist = Path(dist_dir)
    if dist.exists():
        shutil.rmtree(dist)
    (dist / "assets").mkdir(parents=True, exist_ok=True)

    # 1. Build merged assets/app.js & relative-font assets/style.css
    toy_css = read("src/style.css").replace("url('../assets/fonts/", "url('./fonts/")
    write(dist / "assets" / "style.css", toy_css)
    toy_js = read("src/night.js").rstrip() + "\n\n" + read("src/reader.js").lstrip()
    write(dist / "assets" / "app.js", toy_js)

    # 2. Rewrite index.html to strictly use explicit ./assets/... relative paths & inline <4KB tiny images
    toy_html = page_html.replace(
        '<link rel="stylesheet" href="src/style.css">',
        '<link rel="stylesheet" href="./assets/style.css">',
    ).replace(
        '<script src="src/night.js"></script><script src="src/reader.js"></script>',
        '<script src="./assets/app.js"></script>',
    )

    def rewrite_attr(m):
        attr, rel = m.group(1), m.group(2)
        src_file = Path(rel)
        # Follow Toy assetsInlineLimit: 4096 best practice for tiny <4KB image sprites/stamps
        if attr == "src" and src_file.suffix.lower() == ".webp" and src_file.stat().st_size < 4096:
            return f'{attr}="{data_uri(src_file, "image/webp")}"'
        return f'{attr}="./{rel}"'

    toy_html = re.sub(r'\b(src|href|data-full)="(assets/[^"]+)"', rewrite_attr, toy_html)
    write(dist / "index.html", toy_html)

    # 3. Copy ONLY referenced assets (zero unused files, zero src/, zero .map/.DS_Store)
    checker = Check()
    checker.feed(toy_html)
    referenced = set()
    for path in checker.paths:
        if path.startswith("./assets/"):
            rel = path[2:]
            if rel not in ("assets/style.css", "assets/app.js"):
                referenced.add(rel)
    for m in re.finditer(r"url\(['\"]?(\./[^'\")]+)['\"]?\)", toy_css):
        css_rel = "assets/" + m.group(1)[2:]
        referenced.add(css_rel)

    for rel in sorted(referenced):
        src_p = Path(rel)
        assert src_p.is_file(), f"Missing Toy asset: {rel}"
        dst_p = dist / rel
        dst_p.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_p, dst_p)

    # 4. Strict Toy compliance self-check
    Check().verify(toy_html, offline=False, base_dir=dist)
    for label, text in [("index.html", toy_html), ("assets/style.css", toy_css), ("assets/app.js", toy_js)]:
        assert not re.search(r'(?:src|href)=["\']/(?!/)', text), f"Root-slash path found in {label}"
        assert not re.search(r"url\(['\"]?/(?!/)", text), f"Root-slash CSS url found in {label}"
        assert "src/style.css" not in text and "src/reader.js" not in text and "src/night.js" not in text

    all_files = sorted(p for p in dist.rglob("*") if p.is_file())
    assert (dist / "index.html").is_file(), "dist/index.html missing at root"
    assert len(all_files) <= 2000, f"Too many files for Toy: {len(all_files)}"
    for f in all_files:
        rel_posix = f.relative_to(dist).as_posix()
        assert not rel_posix.startswith(("node_modules/", "src/", ".git/")), f"Forbidden dir: {rel_posix}"
        assert f.name != ".DS_Store" and f.suffix.lower() != ".map", f"Forbidden file: {rel_posix}"
        assert f.suffix.lower() in TOY_WHITELIST, f"Non-whitelisted extension: {rel_posix}"

    # 5. Package standard .zip with index.html directly at ZIP root (forward slashes)
    zpath = Path(zip_path)
    zpath.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zpath, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in all_files:
            zf.write(f, arcname=f.relative_to(dist).as_posix())

    with zipfile.ZipFile(zpath, "r") as zf:
        assert zf.testzip() is None, "Corrupted ZIP entry detected"
        names = zf.namelist()
        assert "index.html" in names, "index.html missing at ZIP root"

    raw_mb = sum(f.stat().st_size for f in all_files) / (1024 * 1024)
    zip_mb = zpath.stat().st_size / (1024 * 1024)
    print(f"Bilibili Toy 构建完成: {dist}/ ({len(all_files)} 个文件, {raw_mb:.2f} MB) -> {zpath} ({zip_mb:.2f} MB)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--toy", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    page = render(False)
    Check().verify(page, offline=False)
    if args.check:
        assert page == read("index.html"), "首页尚未更新，请运行 python build.py"
    else:
        write("index.html", page)
    if args.offline:
        offline = render(True)
        Check().verify(offline, offline=True)
        write("offline/艾朵中心页.html", offline)
    if args.toy:
        build_toy(page)
    print(f"{len(order)} 篇 / 核心文档 {len(core_docs)} / 正篇 {len(serial)} / 文档 {len(shelves)} / 独立故事 {len(cat['else'])}")
