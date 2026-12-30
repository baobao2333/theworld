"""Build the 4D Memory Astrolabe site, themes bundle, font subsets, offline copy & Toy package."""
from pathlib import Path
from html import escape as esc
from html.parser import HTMLParser
from itertools import groupby
from collections import Counter, defaultdict
from functools import lru_cache
import argparse
import base64
from io import BytesIO
import json
import os
import re
import shutil
import sys
import unicodedata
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


# ---------------------------------------------------------------------------
# Load catalogs, theme manifest & works
# ---------------------------------------------------------------------------
cat = json.loads(read("src/catalog.json"))
arg_config = json.loads(read("src/arg_config.json"))
mail_data = json.loads(read("src/mail_data.json"))
folios = json.loads(read("src/folios.json"))
scripts = ("archive", "night", "folios", "keycard", "postcards", "reader")
script_tags = "".join(f'<script src="src/{name}.js"></script>' for name in scripts)
photo_data = json.loads(read("src/photos.json"))
photo_works = {code for group in photo_data.values() for photo in group["photos"].values() for code in photo["works"]}
arg_works = arg_config["works"]
letters = json.loads(read("src/letters.json"))
timeline = json.loads(read("src/timeline.json"))
theme_manifest = json.loads(read("src/themes/manifest.json"))
theme_works = theme_manifest["works"]

groups = ["core", "one", "shelf1", "two", "shelf2", "else"]
order = sum([cat[g] for g in groups], [])
unlisted = list(cat.get("unlisted", []))
all_order = order + unlisted
core_docs = cat["core"]
serial = cat["one"] + cat["two"]
shelves = cat["shelf1"] + cat["shelf2"]
direct_shelves = {
    "staff", "clip", "hem", "doors", "clipper", "misha", "beacon", "redbuoy", "spelling",
    "chalk", "postcard", "chart", "lexicon", "surveyor",
}

OFFSET_RE = re.compile(r"^===\s*OFFSET\s*\|\s*(.+?)\s*===$", re.M)
FORBIDDEN_TERMS_RE = re.compile(
    r"欧几里得|凯特尔|凯特(?!尔)|亚玻伦|执政官|实用级|Class-I Apex|Will Release"
)
# Exclude false positive phrases if any ever appear (none currently)
CORE_LORE_ALLOW_FILES = set()

REQUIRED_SYMBOLS = (
    "⇄—…·°Δ±×÷≠≤≥←→↑↓§¶※†‡「」『』《》【】（）“”‘’、，。；：？！′″›|×0123456789"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
)


def clean_search_text(text):
    plain = OFFSET_RE.sub("", text)
    plain = re.sub(r"^(?:##?|!!?|>|=|\^\^|~|-)\s*", "", plain, flags=re.M)
    return (
        plain.replace("||", "")
        .replace("|", " ")
        .replace("**", "")
        .replace("~~", "")
        .replace("`", "")
    )


meta, texts, plain_texts, theme_overrides = {}, {}, {}, {}
for f in sorted(Path("works").glob("*.txt")):
    raw_file = read(f).strip()
    if "\n" in raw_file:
        header, body = raw_file.split("\n", 1)
    else:
        header, body = raw_file, ""
    parts = header.removeprefix("@@ ").split("|")
    assert len(parts) in (6, 7), f"Invalid @@ header (expected 6 or 7 fields): {f}"
    code, title, form, time_str, who, deck = parts[:6]
    if len(parts) == 7 and parts[6].strip():
        theme_overrides[code] = parts[6].strip()
    assert code == f.stem and re.fullmatch("[a-z][a-z0-9-]+", code), f
    meta[code] = tuple(map(esc, (title, form, time_str, who, deck)))
    texts[code] = body.strip()
    # Strictly exclude [HIDDEN] offset bodies from public #searchdata full-text index!
    off_matches = list(OFFSET_RE.finditer(body.strip()))
    if off_matches:
        pub_chunks = []
        raw_b = body.strip()
        prefix = raw_b[:off_matches[0].start()].strip()
        if prefix:
            pub_chunks.append(prefix)
        for oi, om in enumerate(off_matches):
            o_parts = [p.strip() for p in om.group(1).split("|")]
            if "[HIDDEN]" in o_parts[0]:
                continue
            o_start = om.end()
            o_end = off_matches[oi + 1].start() if oi + 1 < len(off_matches) else len(raw_b)
            pub_chunks.append(raw_b[o_start:o_end].strip())
        searchable_body = "\n\n".join(pub_chunks)
    else:
        searchable_body = body.strip()
    plain_texts[code] = clean_search_text(searchable_body)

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


def validate_catalog_and_letters(require_all_works=True):
    if require_all_works:
        assert len(set(all_order)) == len(all_order) and set(all_order) == set(meta), (
            f"Catalog/works mismatch: {sorted(set(all_order) ^ set(meta))}"
        )
    else:
        missing = sorted(set(order) - set(meta))
        assert not missing, f"Missing work files for catalog entries: {missing}"
    assert set(shelves) == set(cat["connection"]), sorted(set(shelves) ^ set(cat["connection"]))
    assert set(core_docs) == set(cat["core_tags"]), sorted(set(core_docs) ^ set(cat["core_tags"]))
    assert set(core_docs) == set(cat["offset_see"]), sorted(set(core_docs) ^ set(cat["offset_see"]))
    assert set(cat["see"]) == set(all_order), sorted(set(cat["see"]) ^ set(all_order))
    assert set(cat["authors"]) == set(all_order), sorted(set(cat["authors"]) ^ set(all_order))
    assert len(letters) >= 1 and letters[-1][0] == 200
    assert "return" in serial and serial[serial.index("wake") + 1] == "return"
    validate_archive()


@lru_cache(maxsize=None)
def normalize(value):
    value = " ".join(unicodedata.normalize("NFKC", value).lower().split())
    for source, target in arg_config["synonyms"].items():
        value = value.replace(source, target)
    return value


@lru_cache(maxsize=None)
def code_key(value):
    return re.sub(r"[-\s_:#]", "", normalize(value))


def matches(value, discover):
    return (
        any(code_key(value) == code_key(key) for key in discover["exact"])
        or value in map(normalize, discover["aliases"])
        or any(all(normalize(key) in value for key in group) for group in discover["concepts"])
    )


def validate_archive():
    assert len(arg_works) == 67 and set(arg_works) == set(all_order)
    expected_initial = set("doc-001 doc-006 doc-011 doc-012 window halfstep play hem leave green ice rentnight postcard chalk bai-notes staff doors july-custom bell airfield".split())
    assert {code for code, work in arg_works.items() if work["initial"]} == expected_initial

    for code, work in arg_works.items():
        assert work["level"] in ("L0", "L1", "L2", "L3", "L4")
        offsets = parse_offsets(texts.get(code, "")) or []
        levels = work.get("offset_levels", {})
        assert set(levels) == {str(off["idx"]) for off in offsets}, code
        assert all(level in ("L1", "L2", "L3", "L4") for level in levels.values())
        if not work["initial"]:
            discover = work["discover"]
            assert any(discover.values()) and work["lockedLabel"] and work["clueHint"], code
            for stop in map(normalize, arg_config["stopWords"]):
                assert not matches(stop, discover), code
            hint = normalize(work["clueHint"])
            matched = [
                target for target, entry in arg_works.items() if not entry["initial"]
                and matches(hint, entry["discover"])
            ]
            assert matched == [code], f"Ambiguous discovery hint for {code}: {matched}"


def ordinal(date):
    year, month, day = map(int, date.split("."))
    leap = year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)
    lengths = [31, 28 + leap, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    assert 1 <= month <= 12 and 1 <= day <= lengths[month - 1]
    y = year - 1
    return 365 * y + y // 4 - y // 100 + y // 400 + sum(lengths[: month - 1]) + day


for number, date, _ in letters:
    assert ordinal(date) - ordinal("2022.07.07") + 1 == 70000 * number, date

# Build bidirectional link index (never leak unlisted works into public graph)
unlisted_set = set(unlisted)
linked = {c: set(t for t in cat["see"].get(c, []) if t not in unlisted_set) for c in order}
for src_code in unlisted:
    linked[src_code] = set(t for t in cat["see"].get(src_code, []) if t in meta)
for src_code, targets in cat["see"].items():
    if src_code not in linked or src_code in unlisted_set:
        continue
    for tgt in targets:
        if tgt in linked and tgt not in unlisted_set:
            linked[tgt].add(src_code)
for src_code, phrase_map in cat["margins"].items():
    if src_code not in linked or src_code in unlisted_set:
        continue
    for tgt in phrase_map.values():
        if tgt in linked and tgt not in unlisted_set:
            linked[src_code].add(tgt)
            linked[tgt].add(src_code)


# ---------------------------------------------------------------------------
# Automatic OFL Font Subsetting (Noto Serif SC VF + Noto Sans SC VF) & Themes CSS
# ---------------------------------------------------------------------------
FONT_SOURCES = [
    ("noto-serif-sc.woff2", "NotoSerifSC-VF.ttf", (400, 700)),
    ("noto-sans-sc.woff2", "NotoSansSC-VF.ttf", (400, 700)),
]


def _find_source_font(filename):
    candidates = [
        Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts" / filename,
        Path("/usr/share/fonts/opentype/noto") / filename,
        Path("/usr/share/fonts/truetype/noto") / filename,
    ]
    for p in candidates:
        if p.is_file():
            return p
    return None


def collect_corpus_chars():
    chars = set(ch for ch in REQUIRED_SYMBOLS if not ch.isspace())
    paths = (
        sorted(Path("works").glob("*.txt"))
        + sorted(Path("src").glob("*.json"))
        + [Path("src/template.html"), Path("src/guide.html"), Path("src/editor.html"), Path("src/visuals.py")]
        + sorted(Path("src/themes").rglob("*.css"))
    )
    for p in paths:
        if not p.is_file():
            continue
        txt = read(p)
        if p.suffix == ".css":
            for m in re.finditer(r'content\s*:\s*["\']([^"\']*)["\']', txt):
                chars.update(ch for ch in m.group(1) if not ch.isspace())
        else:
            chars.update(ch for ch in txt if not ch.isspace())
    # Common UI strings emitted from build.py
    chars.update("记忆共振星丝卷核心文档第一季第二季别处的艾朵旁证总目检索已读未读")
    chars.update("寄往窗下的信幕间宁封第日随信拆封调阅返回初版修订封存迭代版本")
    chars.update("百休谟物理标尺标准化档案抬头项目编号等级扰动风险归档席位编纂规范")
    chars.update("注驳回铅封归档夜航结清")
    chars.update("留稿人铅笔压痕官方印窗栓已锁被划掉三遍底下重重写着未上锁一百零八次完美对照组都洗掉坏脾气唯独第没舍得删掉那句无聊事劳驾放在开头三百米红线不是怕她失控过路船太吵把刚睡着人吵醒翻遍六十二卷写给我自己档案凡人陪不了四万年退到画框外头刚刚好原图里走廊本来没有天空贴图也没有这扇窗是我嫌墙里头太闷私自凿开留透气缝轻点凑近辨认证物来源返回星海重读窗重听")
    chars.update("同笔早期改动见于这游戏没有窗同类低权重词项拦截残迹未抹除周四磁带尾音馆藏归档切片份公开挂载号原始底单未挂载公开索引断电缓存浮子常规重号队列水下失锁重锤反坠人工接泊双岸通航时窗生效高魔三公理定稿拉闸前内存快照缓存冻结双轨稳态例行年检基准失锁通报引力反号封港令白缝析出夜班卷双岸通航暂行册高魔公理总编去重断电末秒缓存副探头底带门廊盲区张力切换")
    for js_p in (Path(f"src/{name}.js") for name in scripts):
        if js_p.is_file():
            chars.update(ch for ch in read(js_p) if ord(ch) > 127 and not ch.isspace())
    return "".join(sorted(chars))


def ensure_font_subsets():
    corpus = collect_corpus_chars()
    from fontTools.ttLib import TTFont
    from fontTools.subset import Subsetter, Options
    from fontTools.varLib.instancer import instantiateVariableFont

    required = set(map(ord, corpus))
    Path("assets/fonts").mkdir(parents=True, exist_ok=True)
    for out_name, src_name, wght_range in FONT_SOURCES:
        sp = _find_source_font(src_name)
        out_path = Path("assets/fonts") / out_name
        existing = TTFont(str(out_path)).getBestCmap() if out_path.is_file() else {}
        missing = required - existing.keys()
        if not missing:
            continue
        if not sp:
            if out_path.is_file():
                # The existing supplemental font supplies characters unavailable
                # in the bundled Noto subsets on machines without source fonts.
                continue
            raise FileNotFoundError(f"缺少源字体 {src_name}，无法生成 {out_path}")
        tt = TTFont(str(sp), recalcTimestamp=False)
        if existing and not missing.intersection(tt.getBestCmap()):
            continue
        opts = Options(
            layout_features=["liga", "kern", "halt", "chws", "vert", "vpal"],
            notdef_outline=True,
            flavor="woff2",
            drop_tables=["DSIG"],
        )
        sub = Subsetter(options=opts)
        sub.populate(text=corpus)
        sub.subset(tt)
        inst = instantiateVariableFont(tt, {"wght": wght_range}, inplace=False)
        inst.flavor = "woff2"
        inst.save(str(out_path))
        print(f"字体子集已更新: {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")

    return corpus


SUP_FONT_PATH = Path("assets/fonts/glyph-sup.woff2")
SUP_FALLBACK_SRC = Path("assets/fonts/puhuiti-regular.woff")


def ensure_supplemental_font(corpus):
    """Subset any rare glyphs absent from Noto VF (e.g. U+2077 ⁷) into tiny glyph-sup.woff2."""
    from fontTools.ttLib import TTFont
    from fontTools.subset import Subsetter, Options
    non_ascii = [ch for ch in corpus if ord(ch) > 127 and not (0xFE00 <= ord(ch) <= 0xFE0F)]
    cmaps = [TTFont(str(Path("assets/fonts") / out_name)).getBestCmap() for out_name, _, _ in FONT_SOURCES]
    missing = sorted({ch for ch in non_ascii if not any(ord(ch) in cm for cm in cmaps)})
    if not missing:
        return []
    if SUP_FONT_PATH.is_file():
        existing = TTFont(str(SUP_FONT_PATH)).getBestCmap()
        return [ch for ch in missing if ord(ch) in existing]
    if not SUP_FALLBACK_SRC.is_file():
        return missing
    fb_tt = TTFont(str(SUP_FALLBACK_SRC))
    fb_cmap = fb_tt.getBestCmap()
    sup_chars = [ch for ch in missing if ord(ch) in fb_cmap]
    if sup_chars:
        opts = Options(layout_features=[], notdef_outline=True, flavor="woff2", drop_tables=["DSIG"])
        sub = Subsetter(options=opts)
        sub.populate(text="".join(sup_chars))
        sub.subset(fb_tt)
        fb_tt.flavor = "woff2"
        fb_tt.save(str(SUP_FONT_PATH))
        print(f"补字子集已更新: {SUP_FONT_PATH} ({SUP_FONT_PATH.stat().st_size / 1024:.1f} KB, 补齐 {''.join(sup_chars)})")
    return sup_chars


def page_font(corpus):
    """Embed any new glyphs from the bundled full fallback, without rewriting assets."""
    from fontTools.ttLib import TTFont
    from fontTools.subset import Subsetter, Options
    fonts = [Path("assets/fonts") / name for name, _, _ in FONT_SOURCES] + [SUP_FONT_PATH]
    coverage = set().union(*(TTFont(str(path)).getBestCmap() for path in fonts))
    missing = [ch for ch in corpus if ord(ch) > 127 and not 0xFE00 <= ord(ch) <= 0xFE0F and ord(ch) not in coverage]
    if not missing:
        return "", set()
    font = TTFont(str(SUP_FALLBACK_SRC), recalcTimestamp=False)
    subsetter = Subsetter(options=Options(layout_features=[], flavor="woff2"))
    subsetter.populate(text="".join(missing))
    subsetter.subset(font)
    font.flavor = "woff2"
    buffer = BytesIO()
    font.save(buffer)
    css = ("@font-face{font-family:ArchiveUI;src:url(data:font/woff2;base64,"
           + base64.b64encode(buffer.getvalue()).decode("ascii") + ") format('woff2');font-display:swap;unicode-range:"
           + ",".join(f"U+{ord(ch):04X}" for ch in missing) + "}")
    return css, set(font.getBestCmap() or {})


def verify_font_coverage(corpus):
    from fontTools.ttLib import TTFont
    non_ascii = [ch for ch in corpus if ord(ch) > 127 and not (0xFE00 <= ord(ch) <= 0xFE0F)]
    cmaps = {}
    for out_name, _, _ in FONT_SOURCES:
        fp = Path("assets/fonts") / out_name
        assert fp.is_file(), f"Missing font subset: {fp}"
        cmaps[out_name] = TTFont(str(fp)).getBestCmap()
    if SUP_FONT_PATH.is_file():
        cmaps[SUP_FONT_PATH.name] = TTFont(str(SUP_FONT_PATH)).getBestCmap()
    _, extra = page_font(corpus)
    cmaps["page-local fallback"] = extra
    union_missing = [
        f"{ch}(U+{ord(ch):04X})"
        for ch in non_ascii
        if not any(ord(ch) in cm for cm in cmaps.values())
    ]
    assert not union_missing, (
        f"Bundled fonts missing {len(union_missing)} glyph(s): {' '.join(union_missing[:40])}"
    )
    primary = [FONT_SOURCES[0][0], FONT_SOURCES[1][0]]
    for out_name in primary:
        fb = [ch for ch in non_ascii if ord(ch) not in cmaps[out_name]]
        if fb:
            print(f"提示：{out_name} 有 {len(fb)} 字由姊妹/补字子集补全：{''.join(fb[:20])}")


FONT_FACE_HEADER = """/* Auto-generated by build.py from src/themes/ — DO NOT EDIT DIRECTLY */
@font-face {
  font-family: "EetoSerif";
  src: url('../assets/fonts/noto-serif-sc.woff2') format('woff2');
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "EetoSans";
  src: url('../assets/fonts/noto-sans-sc.woff2') format('woff2');
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}
"""


def compile_themes_css(sup_chars=None):
    chunks = [FONT_FACE_HEADER]
    if sup_chars:
        urange = ", ".join(f"U+{ord(ch):04X}" for ch in sup_chars)
        chunks.append(
            f'@font-face {{\n'
            f'  font-family: "EetoSup";\n'
            f'  src: url(\'../assets/fonts/glyph-sup.woff2\') format(\'woff2\');\n'
            f'  font-weight: 400 700;\n'
            f'  font-style: normal;\n'
            f'  font-display: swap;\n'
            f'  unicode-range: {urange};\n'
            f'}}\n'
        )
    tokens = Path("src/themes/_tokens.css")
    assert tokens.is_file(), "Missing src/themes/_tokens.css"
    chunks.append(read(tokens))
    scenes_css = Path("src/themes/scenes.css")
    if scenes_css.is_file():
        chunks.append("\n/* --- scenes.css --- */\n" + read(scenes_css))
    for p in sorted(Path("src/themes/archetypes").glob("*.css")):
        chunks.append(f"\n/* --- {p.name} --- */\n" + read(p))
    for p in sorted(Path("src/themes/works").glob("*.css")):
        chunks.append(f"\n/* --- work:{p.stem} --- */\n" + read(p))
    css_out = "\n".join(chunks)
    write("assets/themes.css", css_out)
    return css_out


# ---------------------------------------------------------------------------
# Helpers & Markdown/Artifact renderer
# ---------------------------------------------------------------------------
def format_time(code, group):
    time_str = meta[code][2]
    if "之前" in time_str or "之后" in time_str:
        return time_str
    if group not in ("else", "core") and time_str and time_str[0].isdigit():
        return "公元 " + time_str
    return time_str


def group_of(code):
    if code in unlisted_set:
        return "unlisted"
    return next(g for g in groups if code in cat[g])


def category(code):
    if code in core_docs:
        return "core"
    if code in serial:
        return "seq"
    return "ref" if code in shelves else "alt"


def get_theme_info(code):
    override = theme_overrides.get(code)
    info = dict(theme_works[code])
    if override and override in theme_manifest["archetypes"]:
        info["archetype"] = override
    return info


def inline_md(text):
    s = esc(text)
    s = re.sub(r"`\|\|(.+?)\|\|`", r'<span class="redact" tabindex="0">\1</span>', s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\|\|(.+?)\|\|", r'<span class="redact" tabindex="0">\1</span>', s)
    s = re.sub(r"~~(.+?)~~", r"<del>\1</del>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)", r"<em>\1</em>", s)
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
                ref_link = f'<a class="letter-ref" href="#{ref}" data-target="{ref}" data-real-title="{meta[ref][0]}">随信 · 《{meta[ref][0]}》</a>'
            block = f'<article class="letter-entry" id="letter-fold-{n}">{stamp}<p>{esc(line)}</p>{ref_link}</article>'
        opening += block
    opening += "</div>"
    return opening


def render_blocks(raw_text):
    out = []
    # Split fenced ``` ... ``` blocks first while preserving inner indentation
    segments = []
    buf = []
    in_fence = False
    for raw_line in raw_text.splitlines():
        if raw_line.strip().startswith("```"):
            if in_fence:
                segments.append(("fence", buf))
                buf = []
                in_fence = False
            else:
                if buf:
                    segments.append(("normal", buf))
                    buf = []
                in_fence = True
        else:
            buf.append(raw_line)
    if buf:
        segments.append(("fence" if in_fence else "normal", buf))

    def mark(s):
        if s.startswith("= "):
            return "= "
        if s == ">" or s.startswith("> "):
            return "> "
        if s.startswith("- "):
            return "- "
        if s.startswith("|") and s.endswith("|") and len(s) >= 2:
            return "| "
        return ""

    sep_re = re.compile(r"^:?-{2,}:?$")

    for seg_kind, seg_lines in segments:
        if seg_kind == "fence":
            escaped_fence = esc("\n".join(seg_lines).rstrip("\n"))
            escaped_fence = re.sub(
                r"\|\|(.+?)\|\|", r'<span class="redact" tabindex="0">\1</span>', escaped_fence
            )
            out.append(f'<pre class="artifact-pre"><code>{escaped_fence}</code></pre>')
            continue

        lines = [s.strip() for s in seg_lines if s.strip()]
        for key, grp in groupby(lines, key=mark):
            rows = list(grp)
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
                parsed = []
                for r in rows:
                    rs = r.strip()
                    inner = rs[1:-1] if rs.startswith("|") and rs.endswith("|") else rs
                    cells = [c.strip() for c in re.split(r"(?<!\|)\|(?!\|)", inner)]
                    parsed.append(cells)
                head_cells = parsed[0]
                body_parsed = [
                    r for r in parsed[1:]
                    if not (r and all(sep_re.fullmatch(c) for c in r if c) and any(c for c in r))
                ]
                head = "".join(f"<th>{inline_md(c)}</th>" for c in head_cells)
                body_rows = "".join(
                    "<tr>" + "".join(f"<td>{inline_md(c)}</td>" for c in r) + "</tr>" for r in body_parsed
                )
                out.append(f'<div class="table-wrap"><table><thead><tr>{head}</tr></thead><tbody>{body_rows}</tbody></table></div>')
            else:
                for row in rows:
                    if row.startswith("## "):
                        out.append(f"<h3>{inline_md(row[3:])}</h3>")
                    elif row.startswith("# "):
                        out.append(f"<h2>{inline_md(row[2:])}</h2>")
                    elif row.startswith("!! "):
                        out.append(f'<div class="artifact-stamp">{esc(row[3:].strip())}</div>')
                    elif row.startswith("! "):
                        out.append(f'<p class="notice">{inline_md(row[2:])}</p>')
                    elif row.startswith("^^ "):
                        out.append(f'<aside class="marginalia">{inline_md(row[3:].strip())}</aside>')
                    elif row in ("~", "---"):
                        out.append('<p class="aster" aria-hidden="true">·　·　·</p>')
                    else:
                        out.append(f"<p>{inline_md(row)}</p>")
    return "\n".join(out)


def apply_margins(code, html):
    """Tolerant crossref linker: skip anchor phrases removed by prose rewrites, always validate target IDs."""
    for phrase, path in cat["margins"].get(code, {}).items():
        assert path in meta, f"Invalid margin target in {code}: {phrase} -> {path}"
        s = esc(phrase)
        if s in html:
            html = html.replace(
                s,
                f'<a class="crossref" href="#{path}" data-target="{path}" data-real-title="另读《{meta[path][0]}》">{s}</a>',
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
        raw_lbl = parts[0]
        is_hidden = "[HIDDEN]" in raw_lbl
        clean_lbl = raw_lbl.replace("[HIDDEN]", "").strip()
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(raw_text)
        out.append(
            {
                "idx": i,
                "label": clean_lbl,
                "hidden": is_hidden,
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


def render_resonance_threads(code, limit=4):
    """4D memory resonance threads replacing static prev/next pagination & .rel-block cards."""
    targets = [c for c in cat["see"].get(code, []) if c in meta][:limit]
    if not targets:
        return ""
    links = "".join(
        f'<a class="resonance-thread" href="#{c}" data-target="{c}" data-real-title="{meta[c][0]}"><span>{meta[c][0]}</span><small>{meta[c][2]}</small></a>'
        for c in targets
    )
    return f'<nav class="resonance-threads" aria-label="记忆共振星丝"><span class="rt-label">共振星丝</span>{links}</nav>'


# ---------------------------------------------------------------------------
# Hub, Drawer, Catalog & Timeline renderers
# ---------------------------------------------------------------------------
def hub_main_item(code, number, shelf_pool):
    title, form, time_str, who, deck = meta[code]
    rel = sorted(c for c in linked[code] if c in shelf_pool)
    all_links = ",".join(sorted(linked[code]))
    shifts = [0, 14, 5, 20, 8, 17, 3, 13]
    shift = shifts[(number - 1) % len(shifts)]
    yr = time_str.split(".")[0].split("—")[0].strip()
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
    title, form, time_str, who, deck = meta[code]
    all_links = ",".join(sorted(linked[code]))
    conn = esc(cat["connection"][code])
    return f"""
<a class="star-sat shelf-item {'sat-direct' if code in direct_shelves else ''}" data-code="{code}" data-links="{all_links}" href="#{code}">
  <b class="sat-title">{title}</b>
  <span class="sat-whisper">{conn}</span>
</a>"""


def hub_else_item(code, num_idx, resolve):
    title, form, time_str, who, deck = meta[code]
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
    title, form, time_str, who, deck = meta[code]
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
    t_str = format_time(code, grp)
    return f"""
<a class="cat-row" data-code="{code}" data-cat="{cat_id}" data-group="{grp}" href="#{code}">
  <div class="cat-row-head">
    <span class="cat-badge cat-{cat_id}">{badge}</span>
    <span class="cat-meta">{form}　/　{t_str}</span>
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
        '<div class="dr-group" hidden><h4>窗外</h4>'
        f'<a class="dr-item" data-code="unlisted-1081" href="#unlisted-1081"><span>{meta["unlisted-1081"][0]}</span></a>'
        '</div>'
    )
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
    track_meta = [("A", "艾朵"), ("B", "包包"), ("N", "【包包】 / 宁"), ("W", "世界")]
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
                f'<div class="tl-row" data-key="{key_attr}" data-refs="{",".join(val["ref"] for tk, _ in track_meta if (val := row.get(tk)) and val.get("ref"))}">'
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


UNLISTED_PASSCODES = [
    "包包", "底稿", "零号", "为什么", "留稿", "窗",
    "未上锁", "空载波", "第七万零一日", "1081", "1081.4",
]

DOSSIER_GHOST_INK = {
    "doc-001": (
        0,
        "[卷末物证附记：原件第二页背面检出无墨钝铅笔压痕，“窗栓已锁”四字被横线划去三次，旁侧压印三字：未上锁。]",
        True,
        '<a class="pencil-thread-link" href="#window" data-clue="c4">· 同笔早期碰撞体改动见于：《这游戏没有窗》 →</a>',
    ),
    "doc-002": (
        0,
        "[底账残行 #109：第 108 组自动归并已剔除句式“一封里要是恰好有点无聊的事，劳驾放在开头”；第 109 组检出未署名保留锁，清洗跳过。]",
        False,
        "",
    ),
    "doc-008": (
        0,
        "[第 4,108 号浮标检修底单：禁入半径 300 m 内声压上限下调至 28 dB（相当于室内翻书声）；批注栏无签名。]",
        False,
        "",
    ),
    "doc-009": (
        0,
        "[编目缺号备查：2022—2076 原始接触人卷宗检索结果 0 条；原槽位已由经办人自行注销。]",
        False,
        "",
    ),
}

UNLISTED_FRAG_META = [
    ("0", "", ""),
    ("1", "#window", "对应证物 · 《没有窗》"),
    ("2", "#doc-002", "对应证物 · 《人格体“宁”》"),
    ("3", "#lexicon", "对应证物 · 《词项剔除》"),
    ("4", "#doc-001", "对应证物 · 《实体“艾朵” / 下一站网》"),
    ("5", "#doc-012", "对应证物 · 《周四收音机 · 1081.4 kHz》"),
]


def render_unlisted_fragments(raw_text):
    """Split unlisted-1081 into 6 independently veilable zero-draft fragments (data-frag 0..5)."""
    lines = raw_text.splitlines()
    preamble = []
    sections = []
    cur_title = None
    cur_body = []
    for ln in lines:
        if ln.startswith("## "):
            if cur_title is not None:
                sections.append((cur_title, "\n".join(cur_body).strip()))
            cur_title = ln[3:].strip()
            cur_body = []
        elif cur_title is None:
            preamble.append(ln)
        else:
            cur_body.append(ln)
    if cur_title is not None:
        sections.append((cur_title, "\n".join(cur_body).strip()))

    parts = []
    pre_text = "\n".join(preamble).strip()
    if pre_text:
        parts.append(render_blocks(pre_text))

    for i, (stitle, sbody) in enumerate(sections):
        era_cls = "is-era-amber" if i <= 1 else ("is-era-mutual" if i == len(sections) - 1 else "is-era-silver")
        parts.append(
            f'<div class="draft-fragment is-revealed is-open-story {era_cls}" data-frag="{i}">'
            f'<h2 class="frag-head">{inline_md(stitle)}</h2>'
            f'<div class="frag-body">{render_blocks(sbody)}</div>'
            f'</div>'
        )
    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Dossier & Story Article renderers (zero .trail / zero .actions pagination!)
# ---------------------------------------------------------------------------
DOC004_SHORT_LABELS = {
    0: "09.04 水文年检",
    1: "09.05 泊位重号",
    2: "00:12 基准失锁",
    3: "04:40 引力反号",
    4: "05:45 白缝析出",
    5: "31018 双岸界册",
    6: "40353 高魔总编",
    7: "00:59 断电缓存",
}


def short_offset_label(code, idx, raw_label):
    if code == "doc-004" and idx in DOC004_SHORT_LABELS:
        return DOC004_SHORT_LABELS[idx]
    return re.sub(r"^(?:切片|迭代)\s*\d+\s*·\s*", "", raw_label).strip()


def render_dossier_offsets(code, offsets, resolve, tinfo):
    doc_id, role_label, _, _ = map(esc, cat["core_tags"][code])
    total = len(offsets)
    per_offset_see = cat["offset_see"][code]
    assert len(per_offset_see) == total, f"offset_see length mismatch for {code}: {len(per_offset_see)} vs {total}"
    public_idxs = [o["idx"] for o in offsets if not o.get("hidden")]
    hidden_idxs = [o["idx"] for o in offsets if o.get("hidden")]
    is_deep_well = len(public_idxs) >= 5
    tabs = []
    panes = []
    for off in offsets:
        idx = off["idx"]
        is_hidden = bool(off.get("hidden"))
        sel = "true" if idx == 0 else "false"
        short_lbl = short_offset_label(code, idx, off["label"])
        open_lbl = esc(short_lbl)
        full_title = esc(off["label"])
        if is_hidden:
            sealed_lbl = f"{open_lbl} · 未挂载"
            tab_cls = "offset-tab is-hidden-slice"
            tab_hide_attr = ' data-offset-hidden="true" hidden'
            num_txt = f"{idx:02d}" if is_deep_well else f"Offset {idx}"
        else:
            sealed_lbl = ("修订封存" if idx > 0 and not is_deep_well else open_lbl)
            tab_cls = "offset-tab"
            tab_hide_attr = ""
            num_txt = f"{idx:02d}" if is_deep_well else f"Offset {idx}"
        skin = esc(visuals.get_page_skin(code, idx))
        tabs.append(
            f'<button type="button" class="{tab_cls}" role="tab" aria-selected="{sel}" '
            f'data-offset-target="{idx}" data-label-open="{open_lbl}" data-label-sealed="{sealed_lbl}" '
            f'title="{full_title}" data-unlocked="{"true" if (idx == 0 or is_hidden) else "false"}"{tab_hide_attr}>'
            f'<span class="off-num">{num_txt}</span><span class="off-lbl">{sealed_lbl}</span></button>'
        )
        ruler = "" if code in ("doc-008", "doc-004", "doc-002", "doc-001") else visuals.render_hume_ruler(code, idx)
        acs = visuals.render_acs_header(code, idx, off, doc_id, resolve)
        bespoke = visuals.render_bespoke_artifact(code, idx)
        exhibit = visuals.render_dossier_exhibit(code, idx, resolve)
        if is_hidden or not public_idxs:
            next_idx = 0
            btn_text = "返回初版 Offset 0"
        else:
            pos_in_pub = public_idxs.index(idx)
            next_idx = public_idxs[(pos_in_pub + 1) % len(public_idxs)]
            btn_text = (
                f"切换切片 {next_idx:02d}" if (is_deep_well and next_idx > 0)
                else (f"折跃 Offset {next_idx}" if pos_in_pub + 1 < len(public_idxs) else "返回初版 Offset 0")
            )
        gate = f"""
  <div class="offset-gate tone-{esc(off['tone'])}">
    <p class="gate-prompt">{esc(off['prompt'])}</p>
    <button type="button" class="enter-link gate-btn" data-offset-target="{next_idx}">{btn_text}</button>
  </div>"""
        rel_targets = [c for c in per_offset_see[idx] if c in meta][:4]
        rel_links = "".join(
            f'<a class="resonance-thread" href="#{c}" data-target="{c}" data-real-title="{meta[c][0]}"><span>{meta[c][0]}</span><small>{meta[c][2]}</small></a>'
            for c in rel_targets
        )
        rel_block = (
            f'<nav class="resonance-threads" aria-label="记忆共振星丝"><span class="rt-label">共振星丝</span>{rel_links}</nav>'
            if rel_links
            else ""
        )
        body_lines = off["raw"].splitlines()
        cut = 0
        while cut < len(body_lines):
            s = body_lines[cut].strip()
            if not s or (s.startswith("! ") and not s.startswith("!! ")) or s.startswith("= "):
                cut += 1
            else:
                break
        clean_raw = "\n".join(body_lines[cut:]).strip()
        hidden_attr = "" if idx == 0 else " hidden"
        bespoke_attr = ' data-bespoke="true"' if bespoke else ""
        pane_extra_cls = " paper-ivory" if (code == "doc-001" and idx == 0) else ""
        pane_hidden_attr = ' data-offset-hidden="true"' if is_hidden else ""
        banner_html = ""
        if idx == 0 and code in visuals.DOSSIER_BANNERS and code != "doc-004":
            brel, bcap, bpos = visuals.DOSSIER_BANNERS[code]
            bsrc = resolve(brel)
            banner_img = f'<img src="{bsrc}" alt="{esc(bcap)}" style="object-position:{bpos}" loading="lazy">'
            if code in photo_works:
                banner_img = visuals.render_plate_zoom(brel, bcap, banner_img)
            banner_html = (
                f'<figure class="work-banner-art">'
                f'{banner_img}'
                f'<figcaption>{esc(bcap)}</figcaption>'
                f'</figure>'
            )
        ghost_html = ""
        g_cfg = DOSSIER_GHOST_INK.get(code)
        if g_cfg and g_cfg[0] == idx:
            _, g_txt, has_btn, g_next = g_cfg
            corner_btn = (
                ' <button type="button" class="quiet-ref ghost-clue-btn" data-clue="c4">纸背压痕</button>'
                if has_btn
                else ""
            )
            next_html = f" {g_next}" if g_next else ""
            ghost_html = f'<p class="ghost-ink" data-clue="c4">{esc(g_txt)}{corner_btn}{next_html}</p>'
        pane_html = (
            f'<div class="offset-pane{pane_extra_cls}" data-offset-pane="{idx}" data-offset-skin="{skin}" '
            f'data-archetype="{esc(tinfo["archetype"])}" data-font-voice="{esc(tinfo["font_voice"])}" '
            f'data-doc="{code}"{bespoke_attr}{pane_hidden_attr}{hidden_attr}>'
            f'<div class="dossier-layout{" has-bespoke" if bespoke else ""}">'
            f'{ruler}'
            f'<div class="dossier-main">'
            f'{banner_html}'
            f'{acs}'
            f'{bespoke}'
            f'<div class="prose">{render_blocks(clean_raw)}</div>'
            f'{exhibit}'
            f'{ghost_html}'
            f'{gate}'
            f'{rel_block}'
            f'</div></div></div>'
        )
        if is_hidden:
            panes.append(f'<template data-hidden-offset="{idx}" data-doc="{code}">{pane_html}</template>')
        else:
            panes.append(pane_html)
    audit_gap = ""
    if hidden_idxs and public_idxs:
        pub_span = f"0–{public_idxs[-1]}"
        h_label = "断电缓存" if code == "doc-004" else "原始底单"
        h_nums = " / ".join(str(i) for i in hidden_idxs)
        audit_gap = (
            f'<p class="offset-audit-gap">馆藏归档切片：{total} 份'
            f'（公开挂载：Offset {pub_span} · 第 {h_nums} 号{h_label}未挂载公开索引）</p>'
        )
    combined = (
        f'<div class="offset-bar" role="tablist" aria-label="时间相位版本">{"".join(tabs)}</div>'
        + audit_gap
        + "".join(panes)
    )
    return apply_margins(code, combined)


def article(code, resolve, offline=False):
    title, form, time_str, who, deck = meta[code]
    group = group_of(code)
    is_core = group == "core"
    tinfo = get_theme_info(code)
    arch = esc(tinfo["archetype"])
    voice = esc(tinfo["font_voice"])
    tau = esc(str(tinfo["tau"]))
    t_str = format_time(code, group)
    raw_author = cat["authors"][code]
    author = esc(raw_author)
    if "Gemini" in raw_author and "GPT-6.3-Astra" in raw_author:
        colophon = f'<p class="story-colophon">{author}</p>'
    else:
        colophon = (
            f'<p class="story-colophon">{author}'
            f'<span class="colophon-co"> · 共筑：包包 / Gemini / GPT-6.3-Astra</span></p>'
        )
    pdf_banner = (
        '<p class="pdf-callout"><a href="assets/homecoming.pdf">《大归乡》单行本 · PDF</a></p>'
        if (code == "return" and not offline)
        else ""
    )

    offsets = parse_offsets(texts[code]) if code in texts else None
    skin = esc(visuals.get_page_skin(code, 0))
    h1_title = visuals.protect_title(title.split("\u3000", 1)[-1] if is_core else title)
    kicker = f'<div class="work-hero-kicker"><span>{form}</span><span>{t_str}</span><span>{who}</span></div>'
    base_cls = f"article work artifact-{arch} voice-{voice}" + (" dossier" if is_core else "")
    raw_bg_plate = ""
    if code in visuals.STORY_PLATES:
        raw_bg_plate = visuals.STORY_PLATES[code][0]
    elif code in visuals.DOSSIER_BANNERS:
        raw_bg_plate = visuals.DOSSIER_BANNERS[code][0]
    bg_plate_attr = ""
    if raw_bg_plate and code not in ("halfstep", "unlisted-1081"):
        resolved_bg = resolve(raw_bg_plate)
        bg_plate_attr = f' data-bg-plate="{resolved_bg}"'

    off_axis_val = esc(tinfo.get("off_axis", "left"))
    data_attrs = (
        f'data-doc="{code}" data-group="{group}" data-archetype="{arch}" '
        f'data-theme="{code}" data-font-voice="{voice}" data-tau="{tau}" '
        f'data-off-axis="{off_axis_val}" data-skin="{skin}"{bg_plate_attr}'
    )

    if code == "halfstep":
        st_img = resolve("assets/web/scenes/halfstep/street.webp")
        bb_img = resolve("assets/web/scenes/halfstep/baobao.webp")
        ee_img = resolve("assets/web/scenes/halfstep/eeto.webp")
        cr_img = resolve("assets/web/scenes/halfstep/crowd.webp")
        paras = [p.strip() for p in re.split(r"\n\s*\n", texts[code].strip()) if p.strip() and p.strip() != "~"]
        # Split naturally into 4 scene-anchored asymmetric bands so the living crosswalk is behind EVERY line!
        b0 = render_blocks("\n\n".join(paras[:9]))
        b1 = render_blocks("\n\n".join(paras[9:22]))
        b2 = render_blocks("\n\n".join(paras[22:-5]))
        b3 = render_blocks("\n\n".join(paras[-5:]))
        threads_html = render_resonance_threads(code)
        return f"""
<section class="{base_cls} story-layout-flagship" id="{code}" {data_attrs} data-layout="flagship-halfstep">
  <div class="hs-fixed-bg flagship-scene" data-scene="halfstep" aria-hidden="true">
    <div class="hs-frame">
      <img class="hs-layer hs-street" data-art-kind="scene-layer" src="{st_img}" alt="">
      <div class="hs-snow fs-ambient"></div>
      <div class="hs-snow hs-snow-b fs-ambient"></div>
      <div class="hs-shadow hs-shadow-b"></div>
      <div class="hs-shadow hs-shadow-e"></div>
      <div class="hs-refl hs-refl-b"></div>
      <div class="hs-refl hs-refl-e"></div>
      <img class="hs-layer hs-baobao" data-art-kind="scene-layer" src="{bb_img}" alt="">
      <img class="hs-layer hs-eeto" data-art-kind="scene-layer" src="{ee_img}" alt="">
      <img class="hs-layer hs-crowd hs-crowd-l" data-art-kind="scene-layer" src="{cr_img}" alt="">
      <img class="hs-layer hs-crowd hs-crowd-r" data-art-kind="scene-layer" src="{cr_img}" alt="">
      <div class="hs-veil"></div>
    </div>
  </div>
  <div class="hs-story">
    <header class="hs-hero-title">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
      <p class="hs-hero-deck">{deck}</p>
    </header>
    <div class="hs-band hs-band-left"><div class="prose">{b0}</div></div>
    <div class="hs-band hs-band-right"><div class="prose">{b1}</div></div>
    <div class="hs-band hs-band-left"><div class="prose">{b2}</div></div>
    <div class="hs-band hs-band-open"><div class="prose">{b3}</div></div>
    <footer class="hs-foot">
      {colophon}
      {threads_html}
    </footer>
  </div>
</section>"""

    if code in unlisted_set:
        img_2056 = resolve("assets/web/scenes/zero/snow_2056_amber.webp")
        img_40353 = resolve("assets/web/scenes/zero/snow_40353_silver.webp")
        frags_html = render_unlisted_fragments(texts[code])
        return f"""
<section class="{base_cls} story-layout-flagship" id="{code}" data-unlisted="true" {data_attrs}>
  <div class="ds-fixed-bg flagship-scene" data-scene="dual-snow" aria-hidden="true">
    <img class="ds-era ds-era-2056" data-art-kind="scene-layer" src="{img_2056}" alt="">
    <img class="ds-era ds-era-40353" data-art-kind="scene-layer" src="{img_40353}" alt="">
    <div class="ds-snow fs-ambient"></div>
    <div class="ds-fog ds-fog-1"></div>
    <div class="ds-fog ds-fog-2"></div>
    <div class="ds-writing ds-writing-amber">
      <span class="ds-glass-word ds-stroke-1a">我</span>
      <span class="ds-glass-word ds-glass-sub ds-stroke-1b">这边也下雪了。</span>
    </div>
    <div class="ds-writing ds-writing-silver">
      <span class="ds-glass-word ds-stroke-2a">我</span>
      <span class="ds-glass-word ds-glass-sub ds-stroke-2b">爱你。</span>
      <span class="ds-glass-word ds-glass-sign ds-stroke-2s">宁</span>
      <span class="ds-glass-reply">「我也爱你。」</span>
    </div>
  </div>
  <div class="zero-draft-reel">
    <header class="ds-hero-title">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
      <p class="zero-draft-lead">{deck}</p>
    </header>
    {frags_html}
    <footer class="ds-foot">
      <div class="final-window-latch">
        <button type="button" class="latch-lever" data-final-latch aria-pressed="false">
          <span class="latch-bar" aria-hidden="true"></span>
          <span class="latch-label">铜搭扣 · 未上锁</span>
        </button>
        <p class="latch-dawn-note" hidden></p>
      </div>
      <nav class="zero-draft-foot" aria-label="旧纸背压痕出处">
        <a href="#window">重读《明晚还下雪吗》</a>
        <a href="#halfstep">重读《人群外半步》</a>
        <a href="#doc-002">核查《人格体“宁”》</a>
        <a href="#doc-001">迎灯检视 EETO-001</a>
        <a href="#doc-012">重听 1081.4 kHz</a>
      </nav>
      {colophon}
    </footer>
  </div>
</section>"""

    if offsets:
        content_block = render_dossier_offsets(code, offsets, resolve, tinfo)
        return f"""
<section class="{base_cls}" id="{code}" data-has-offsets="true" {data_attrs}>
  <div class="dossier-head">
    {kicker}
    <h1 class="work-title">{h1_title}</h1>
  </div>
  {content_block}
  <div class="endmark" aria-hidden="true">·</div>
  {colophon}
</section>"""

    layout = visuals.get_story_layout(code)
    plate_info = visuals.STORY_PLATES.get(code)
    hero_img = resolve(plate_info[0]) if plate_info else ""
    hero_cap = esc(plate_info[1]) if plate_info else ""
    hero_pos = plate_info[2] if plate_info else "center 50%"
    plate_html = visuals.render_story_plate(code, resolve)
    if code == "empty":
        plate_html = visuals.render_story_plate("play", resolve) + plate_html
    widget_html = visuals.render_story_widget(code, resolve)
    story_bespoke = visuals.render_postcard(texts[code]) if code == "postcard" else visuals.render_bespoke_artifact(code, 0)
    ctx_html = (
        f'<div class="context"><b>{"直接关联" if code in direct_shelves else "间接关联"}</b>'
        f'<span>{esc(cat["connection"][code])}</span></div>'
        if code in shelves
        else ""
    )
    prose_html = body_html(code)
    if code == "window":
        prose_html = (
            '<aside class="revisit-echo" data-revisit-after="doc-001,doc-004" hidden>'
            '2022.07.07 梦境初录：窗外恒雪。他说“明晚……”停了半拍，她擦开窗角，等他说完。'
            ' <a class="pencil-thread-link" href="#doc-002" data-clue="f1">· 同类未署名保留锁见于：EETO-002（#109） →</a>'
            '</aside>\n'
            + prose_html
        )
    threads_html = render_resonance_threads(code)
    cls = f"{base_cls} story-layout-{layout}"

    if layout == "threshold":
        rail_html = plate_html + widget_html if code in photo_works else widget_html
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <header class="threshold-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="th-inner">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
    </div>
  </header>
  <div class="spread-wrap spread-left-rail">
    <div class="spread-main">
      {story_bespoke}
      <div class="prose">{prose_html}</div>
      {pdf_banner}
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {threads_html}
    </div>
    <aside class="spread-rail">
      {rail_html}
      {ctx_html}
      <p class="rail-caption">{hero_cap}</p>
    </aside>
  </div>
</section>"""

    if layout == "chronicle":
        desk_img = f'<img src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">'
        if code in photo_works:
            desk_img = visuals.render_plate_zoom(plate_info[0], plate_info[1], desk_img)
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <div class="chronicle-split">
    <aside class="chronicle-desk">
      <div class="desk-art">
        {desk_img}
      </div>
      <div class="desk-inner">
        {kicker}
        <h1 class="work-title">{h1_title}</h1>
        {widget_html}
      </div>
    </aside>
    <div class="chronicle-scroll">
      {ctx_html}
      {story_bespoke}
      <div class="prose">{prose_html}</div>
      {pdf_banner}
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {threads_html}
    </div>
  </div>
</section>"""

    if layout == "shaft":
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <div class="shaft-split">
    <aside class="shaft-cab">
      <img src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
      {widget_html}
    </aside>
    <div class="shaft-body">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
      <div class="prose">{prose_html}</div>
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {threads_html}
    </div>
  </div>
</section>"""

    if layout == "corridor":
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <header class="corridor-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="corridor-center-head">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
    </div>
  </header>
  <div class="spread-wrap spread-right-rail corridor-spread">
    <div class="spread-main">
      <div class="prose">{prose_html}</div>
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {threads_html}
    </div>
    <aside class="spread-rail">{widget_html}</aside>
  </div>
</section>"""

    if layout == "stage":
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <header class="stage-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="stage-center-head">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
    </div>
  </header>
  <div class="stage-folio">
    {widget_html}
    <div class="prose">{prose_html}</div>
    <div class="endmark" aria-hidden="true">·</div>
    {colophon}
    {threads_html}
  </div>
</section>"""

    if layout == "skyline":
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <header class="skyline-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="skyline-head">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
    </div>
  </header>
  <div class="skyline-body">
    <div class="spread-main">
      <div class="prose">{prose_html}</div>
      <div class="endmark" aria-hidden="true">·</div>
      {colophon}
      {threads_html}
    </div>
    <aside class="spread-rail">{widget_html}</aside>
  </div>
</section>"""

    if layout == "duel":
        return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <header class="duel-hero">
    <img class="th-bg" src="{hero_img}" alt="{hero_cap}" style="object-position:{hero_pos}" loading="lazy">
    <div class="duel-head">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
    </div>
  </header>
  <div class="duel-folio">
    {widget_html}
    <div class="prose">{prose_html}</div>
    <div class="endmark" aria-hidden="true">·</div>
    {colophon}
    {threads_html}
  </div>
</section>"""

    # Default 'mirror' & 'meridian'
    return f"""
<section class="{cls}" id="{code}" {data_attrs} data-layout="{layout}">
  <div class="mirror-shell">
    <header class="mirror-head">
      {kicker}
      <h1 class="work-title">{h1_title}</h1>
    </header>
    <div class="spread-wrap spread-right-rail">
      <div class="spread-main">
        {story_bespoke}
        <div class="prose">{prose_html}</div>
        {pdf_banner}
        <div class="endmark" aria-hidden="true">·</div>
        {colophon}
        {threads_html}
      </div>
      <aside class="spread-rail mirror-rail">
        {plate_html}
        {widget_html}
      </aside>
    </div>
  </div>
</section>"""


# ---------------------------------------------------------------------------
# Search & 4D WorldData payloads
# ---------------------------------------------------------------------------
def search_payload():
    rows = []
    for code in core_docs + serial + shelves + cat["else"] + [c for c in unlisted if c in meta]:
        title, form, time_str, who, deck = meta[code]
        conn = cat["connection"].get(code, "")
        rec = {
            "id": code,
            "title": title,
            "form": form,
            "time": time_str,
            "who": who,
            "deck": deck,
            "author": cat["authors"][code],
            "conn": conn,
            "text": plain_texts[code],
        }
        if code in unlisted_set:
            rec["unlisted"] = True
        offsets = parse_offsets(texts.get(code, ""))
        if offsets:
            levels = arg_works[code]["offset_levels"]
            rec["text"] = "\n\n".join(clean_search_text(off["raw"]) for off in offsets if not off["hidden"] and levels[str(off["idx"])] == arg_works[code]["level"])
            rec["slices"] = {
                str(off["idx"]): encode_json_text(clean_search_text(off["raw"]))
                for off in offsets if not off["hidden"] and levels[str(off["idx"])] != arg_works[code]["level"]
            }
        rows.append(rec)
    return rows


def encode_json_text(value):
    return base64.b64encode(value.encode("utf-8")).decode("ascii")


def json_payload(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


STAR_SHORT_TITLES = {
    "doc-001": "实体“艾朵”",
    "doc-002": "人格体“宁”",
    "doc-003": "梦路协议",
    "doc-004": "XK-31017",
    "doc-005": "校订令评估",
    "doc-006": "AI DO",
    "doc-007": "铁骸灯塔",
    "doc-008": "下一站网",
    "doc-009": "活扣领结",
    "doc-010": "典籍锁",
    "doc-011": "扭曲者断代",
    "doc-012": "周四收音机",
    "window": "明晚还下雪吗",
    "halfstep": "人群外半步",
    "leave": "四十分钟",
    "green": "过街",
    "ice": "两人份",
    "morning": "明早九点",
    "rain": "借伞人",
    "fiftythird": "五十三站",
    "pocket": "收信口袋",
    "hem": "反面",
    "play": "周四停服",
    "empty": "满舱空船",
    "scrap": "不合格品",
    "electric": "夜里用电",
    "doors": "梦门公约",
    "staff": "月牙杖",
    "delay": "供电争议",
    "will": "旁路磁带",
    "clip": "兔云发夹",
    "chalk": "校服两寸",
    "postcard": "雾崖凉面",
    "nextstop": "下一站号",
    "letters": "窗下长信",
    "spider": "七段航程",
    "summer": "二个夏天",
    "wake": "临时营业",
    "return": "大归乡",
    "counter": "取件须知",
    "seamwar": "白缝裁天",
    "work": "工场与屋",
    "bridge": "申报须知",
    "hearing": "替我填格",
    "ashschool": "沸锅断桥",
    "port": "双份许可",
    "clipper": "152 附件",
    "noonblade": "切昼之刃",
    "misha": "九分钟",
    "beacon": "停服传真",
    "vigil": "请假一栏",
    "redbuoy": "零点休谟",
    "clock": "严禁跳水",
    "spelling": "Eeto / Edo",
    "last": "最后改写",
    "chart": "最后海图",
    "lexicon": "词项剔除",
    "surveyor": "绝收调岗",
    "bell": "二楼停下",
    "hotel": "明天客满",
    "airfield": "禁降选手",
    "curtain": "勿谢幕",
    "scissor": "第十三点",
    "unlisted-1081": "零号底稿",
    "rentnight": "荷包蛋与电费",
    "bai-notes": "樟木箱备忘",
    "july-custom": "七月七留窗",
}

PHASE_EPOCHS = [
    {"tau": 0.06, "short": "1998", "year": "1998", "label": "序章 · 两个愿望", "title": "两个愿望", "span": "1998 — 2021", "major": True},
    {"tau": 0.16, "short": "2022", "year": "2022", "label": "窗外的人", "title": "请把窗打开", "span": "2022 — 2046", "major": True},
    {"tau": 0.26, "short": "2056", "year": "2056", "label": "两个包包", "title": "明早九点", "span": "2056 — 2063", "major": False},
    {"tau": 0.35, "short": "2076", "year": "2076", "label": "第五十三站", "title": "第五十三站", "span": "2075 — 2088", "major": False},
    {"tau": 0.43, "short": "2089", "year": "2089", "label": "日蚀深渊", "title": "封存与长眠", "span": "2089 — 2214", "major": True},
    {"tau": 0.58, "short": "19842", "year": "19842", "label": "典籍锁", "title": "典籍锁核定", "span": "2214 — 25979", "major": False},
    {"tau": 0.72, "short": "31017", "year": "31017", "label": "白缝双岸", "title": "大归乡", "span": "30891 — 38910", "major": True},
    {"tau": 0.84, "short": "40353", "year": "40353", "label": "从里面开门", "title": "从里面开门", "span": "40161 — 40353", "major": True},
    {"tau": 0.95, "short": "别处", "year": "∞", "label": "时间之外", "title": "别处的艾朵", "span": "∞", "major": True},
]


def _push_outside_sanctuary(pos):
    """Push initial 3D node coords gracefully outside the central portrait ellipse (Rx=0.60, Ry=0.52)."""
    import math
    x, y, z = float(pos[0]), float(pos[1]), float(pos[2])
    rx, ry = 0.60, 0.52
    d2 = (x / rx) ** 2 + (y / ry) ** 2
    if d2 < 1.0:
        if d2 < 1e-4:
            ang = 0.78
            x, y = math.cos(ang) * rx * 1.06, math.sin(ang) * ry * 1.06
        else:
            scale = 1.06 / math.sqrt(d2)
            x, y = x * scale, y * scale
    return [round(x, 3), round(y, 3), round(z, 3)]


def worlddata_payload():
    works_out = []
    for code in all_order:
        if code not in meta:
            continue
        title, form, time_str, who, deck = meta[code]
        grp = group_of(code)
        tinfo = get_theme_info(code)
        doc_id = cat["core_tags"][code][0] if grp == "core" else ""
        short_title = STAR_SHORT_TITLES.get(code, title[:6])
        offsets_raw = parse_offsets(texts[code]) if code in texts else None
        if code in visuals.DOSSIER_OFFSETS:
            offs_meta = [
                {
                    "idx": o["idx"],
                    "label": short_offset_label(code, o["idx"], o["label"]),
                    "hidden": bool(o.get("hidden")),
                    "visibility": "url-only" if o.get("hidden") else "public",
                    "tone": o["tone"],
                    "skin": visuals.DOSSIER_OFFSETS[code][o["idx"]]["skin"],
                    "class": visuals.DOSSIER_OFFSETS[code][o["idx"]]["class_en"],
                    **(
                        {
                            "hue": visuals.DOSSIER_OFFSETS[code][o["idx"]].get("hue"),
                            "tau": visuals.DOSSIER_OFFSETS[code][o["idx"]].get("tau"),
                            "hume": visuals.DOSSIER_OFFSETS[code][o["idx"]].get("hume_band", (0, 0, ""))[2],
                        }
                        if code == "doc-004"
                        else {}
                    ),
                }
                for o in offsets_raw
            ]
        else:
            offs_meta = []
        entry = {
            "id": code,
            "doc_id": doc_id,
            "title": title,
            "short_title": short_title,
            "group": grp,
            "category": category(code),
            "form": form,
            "time": time_str,
            "year": tinfo["year"],
            "tau": tinfo["tau"],
            "off_axis": tinfo["off_axis"],
            "pos": _push_outside_sanctuary(tinfo["pos"]),
            "archetype": tinfo["archetype"],
            "theme": code,
            "font_voice": tinfo["font_voice"],
            "hue": tinfo["hue"],
            "hume": tinfo["hume"],
            "deck": deck,
            "links": sorted(linked[code]),
            "has_offsets": bool(offsets_raw),
            "offsets": offs_meta,
        }
        if code in unlisted_set:
            entry["unlisted"] = True
            entry["passcodes"] = list(UNLISTED_PASSCODES)
        works_out.append(entry)
    payload = {"works": works_out, "epochs": PHASE_EPOCHS}
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------------------
# Full page render
# ---------------------------------------------------------------------------
def render(offline=False, themes_css=None):
    if themes_css is None:
        themes_css = compile_themes_css()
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
        raw_css = read("src/style.css") + "\n" + themes_css
        mono_uri = data_uri("assets/fonts/jetbrains-mono.woff", "font/woff")
        raw_css = raw_css.replace(
            "url('../assets/fonts/jetbrains-mono.woff') format('woff')",
            f"url('{mono_uri}') format('woff')",
        )
        for woff2_name in ("noto-serif-sc.woff2", "noto-sans-sc.woff2", "glyph-sup.woff2"):
            wp = Path("assets/fonts") / woff2_name
            if wp.is_file():
                w_uri = data_uri(wp, "font/woff2")
                raw_css = raw_css.replace(
                    f"url('../assets/fonts/{woff2_name}') format('woff2')",
                    f"url('{w_uri}') format('woff2')",
                )
        raw_css = raw_css.replace(
            "url('../assets/fonts/puhuiti-regular.woff') format('woff')",
            "local('Noto Sans SC'), local('PingFang SC'), local('Microsoft YaHei UI')",
        ).replace(
            "url('../assets/fonts/puhuiti-medium.woff') format('woff')",
            "local('Noto Sans SC'), local('PingFang SC'), local('Microsoft YaHei UI')",
        ).replace(
            "url('../assets/fonts/puhuiti-semibold.woff') format('woff')",
            "local('Noto Sans SC'), local('PingFang SC'), local('Microsoft YaHei UI')",
        )
        css = "<style>" + raw_css + "</style>"
        js = "<script>" + "\n".join(read(f"src/{name}.js") for name in scripts) + "</script>"
        imgs = {
            "IMG_AIDO": data_uri("assets/web/aido.webp"),
            "IMG_HUMAN": data_uri("assets/web/human.webp"),
            "IMG_LICH": data_uri("assets/web/lich.webp"),
            "IMG_FACE_HUMAN": data_uri("assets/web/face_human.webp"),
            "IMG_FACE_LICH": data_uri("assets/web/face_lich.webp"),
            "IMG_SEASON1": resolve("assets/web/plates/snow_window_dream.webp"),
            "IMG_SEASON2": resolve("assets/web/plates/homecoming.webp"),
            "IMG_TAILOR": resolve("assets/web/plates/tailor.webp"),
            "IMG_RAIN": resolve("assets/web/plates/rainstop.webp"),
            "IMG_CRESCENT": resolve("assets/web/art/crescent_blossoms.webp"),
        }
    else:
        css = '<link rel="stylesheet" href="src/style.css"><link rel="stylesheet" href="assets/themes.css">'
        js = script_tags
        imgs = {
            "IMG_AIDO": "assets/web/aido.webp",
            "IMG_HUMAN": "assets/web/human.webp",
            "IMG_LICH": "assets/web/lich.webp",
            "IMG_FACE_HUMAN": "assets/web/face_human.webp",
            "IMG_FACE_LICH": "assets/web/face_lich.webp",
            "IMG_SEASON1": resolve("assets/web/plates/snow_window_dream.webp"),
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
    imgs["IMG_WUYA"] = resolve("assets/web/art/wuya_bridge.webp")
    tl_nav, tl_body = timeline_html()
    articles_html = "\n".join(article(c, resolve, offline=offline) for c in all_order if c in meta)

    offline_tag = ""
    if offline and offline_pool:
        payload = json.dumps(offline_pool, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
        offline_tag = f'<script type="application/json" id="offlineassets">{payload}</script>'

    records = search_payload()
    ui_css, _ = page_font(collect_corpus_chars())
    values = dict(
        CSS=css + ("<style>" + ui_css + "</style>" if ui_css else ""),
        JS=js,
        TOTAL=str(len(order)),
        SEEDS=read("src/stars.json").strip(),
        SEARCHDATA=json_payload([rec for rec in records if arg_works[rec["id"]]["initial"]]),
        VAULTDATA=json_payload({rec["id"]: encode_json_text(json_payload(rec)) for rec in records if not arg_works[rec["id"]]["initial"]}),
        ARGDATA=json_payload(arg_config),
        MAILDATA=json_payload(mail_data),
        FOLIODATA=json_payload(folios),
        PHOTODATA=json_payload(photo_data),
        WORLDDATA=worlddata_payload().replace("</", "<\\/"),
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
            r'(src|data-bg-plate)="(assets/web/[^"]+)"',
            lambda m: (f'src="{px1}" data-offimg="{m.group(2)}"' if m.group(1) == "src" else f'data-bg-offimg="{m.group(2)}"'),
            page,
        )
    return page


# ---------------------------------------------------------------------------
# Strict Verification Gate
# ---------------------------------------------------------------------------
class ArgArticleControls(HTMLParser):
    """Collect controls on articles and their publicly switchable offset panes."""

    VOID = set("area base br col embed hr img input link meta param source track wbr".split())

    def __init__(self, page):
        super().__init__()
        self.articles = defaultdict(lambda: defaultdict(list))
        self.stack = []
        self.work = None
        self.feed(page)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set(attrs.get("class", "").split())
        if tag == "meta":
            assert attrs.get("name", "").lower() != "local-host", "ARG page leaks local-host"
        if tag == "section" and {"article", "work"} <= classes:
            self.work = attrs["id"]
        if self.work is None:
            return
        offset = self.stack[-1][2] if self.stack else None
        if "data-offset-pane" in attrs:
            offset = int(attrs["data-offset-pane"])
        if tag != "template" and not any(node[0] == "template" for node in self.stack):
            ancestors = tuple(node[1] for node in self.stack)
            self.articles[self.work][offset].append((tag, attrs, ancestors))
        if tag not in self.VOID:
            self.stack.append((tag, classes, offset))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for pos in range(len(self.stack) - 1, -1, -1):
            if self.stack[pos][0] == tag:
                del self.stack[pos:]
                if not self.stack:
                    self.work = None
                break

    def accessible_scopes(self, code):
        scopes = self.articles[code]
        tabs = {
            int(attrs["data-offset-target"]) for _, attrs, _ in scopes[None]
            if attrs.get("role") == "tab" and "hidden" not in attrs
        }
        for offset, elements in scopes.items():
            if offset is None or offset in tabs:
                yield offset, elements


def exhibit_anchor(selector, attrs, ancestors):
    """The reader's exhibit bindings use class selectors and descendants."""
    parts = [set(part.removeprefix(".").split(".")) for part in selector.split()]
    if not parts[-1] <= set(attrs.get("class", "").split()):
        return False
    remaining = parts[:-1]
    for classes in reversed(ancestors):
        if remaining and remaining[-1] <= classes:
            remaining.pop()
    return not remaining


def check_folios():
    """Every clipping must exist in an accessible source at the time of the question."""
    def plain(value):
        return re.sub(r"[\s\x60*|]", "", value)

    cases = {case["from"]: {item["id"] for item in case["items"]} for case in mail_data["cases"]}
    for line in mail_data["postcards"]:
        assert line["place"] in {"night", "fog", "aside"}
        assert plain(line["text"]) in plain(texts[line["work"]]), line["text"]
    for code, term in (("rain", "雾崖江大桥"), ("rain", "借伞人"), ("pocket", "收信人的口袋")):
        assert arg_works[code]["level"] <= "L2" and matches(normalize(term), arg_works[code]["discover"])
    assert "背面当中写着“一万五千日”" in texts["pocket"] and "往后又划掉了两格" in texts["rain"]
    assert "左手指头在袋口停了一会儿，摸着的都是粗布" in texts["pocket"]
    assert "借，2186 年。还，2196 年。取包，2206 年" in texts["rain"]
    assert len({f["id"] for f in folios}) == len(folios)
    for folio in folios:
        owners = {}
        for paper in folio["papers"]:
            code, idx = paper["work"], paper.get("offset", 0)
            work = arg_works[code]
            level = work.get("offset_levels", {}).get(str(idx), work["level"])
            assert work["level"] != "L0" and max(work["level"], level) <= folio["level"], f"Sealed source: {code}/{idx}"
            if not work["initial"]:
                for term in (paper["label"], work["lockedLabel"]):
                    assert matches(normalize(term), work["discover"]), f"Unsearchable folio clue: {term}"
            panes = parse_offsets(texts[code]) or [{"raw": texts[code]}]
            source = plain(panes[idx]["raw"])
            assert plain(paper["anchor"]) in source, f"Missing anchor: {code}/{idx}"
            for key, (_, quote) in paper["clips"].items():
                assert key not in owners and plain(quote) in source, f"Check clipping {code}/{idx}: {key}"
                owners[key] = code
        for question in folio["questions"]:
            answer = question["answer"]
            assert len(set(answer)) == len(answer) == len(question["slots"])
            assert {owners[key] for key in answer} == set(question["papers"]), question["title"]
            distractors = {key for key, code in owners.items() if code in question["papers"]} - set(answer)
            assert set(question["objections"]) == distractors and all(question["objections"].values()), question["title"]
            if ruling := question.get("ruling"):
                assert ruling["answer"] in ruling["choices"]
                assert set(ruling["retry"]) == set(ruling["choices"]) - {ruling["answer"]}
            if "evidence" in question:
                assert question["evidence"] in cases[folio["level"]], question["title"]
        if review := folio.get("review"):
            assert set(review["retry"]) == set(review["lines"]) - {review["answer"]}
            assert review["answer"] in review["lines"] and "0 / 108" in texts["will"]
    # Ning's optional loose sheet has no candidate excerpts. Its answers still need witnesses.
    assert arg_works["bai-notes"]["initial"] and arg_works["delay"]["level"] <= "L3"
    for code, terms in {
        "delay": ("长信供电", "证物乙", "试走录音", "黄铜钥匙"),
        "nextstop": ("左满舵", "猜船", "2097", "船契"),
        "chart": ("H-113", "乔岑", "2168", "海图")
    }.items():
        assert arg_works[code]["level"] <= "L3"
        for term in terms:
            assert matches(normalize(term), arg_works[code]["discover"]), term
    for code, parts in {
        "bai-notes": ("闻笙", "第三个铜钩", "后门备用钥匙"),
        "delay": ("两把黄铜钥匙", "二楼阁楼", "第二段是【包包】", "我把缝纫机停下来。", "过扣子罐，停半秒。", "认不出来。", "她把船契", "宁核了"),
        "nextstop": ("沧连港引航员乔岑", "闺女跑完早操", "十二岁的女儿乔小满", "饼单包"),
        "chart": ("H-113", "宁在靠窗的木桌前坐下", "小满接过保温桶", "饼单包")
    }.items():
        for part in parts:
            assert part in texts[code], f"Missing letter evidence in {code}: {part}"


def check_arg_state_space(index_html):
    check_folios()
    # The room log is evidence. Its clock must agree with the two raw transcripts.
    clock = re.findall(r"<em>(\d\d:\d\d:\d\d)</em>", visuals.render_story_widget("morning", None))
    assert len(clock) == 4 and all(
        all(value in texts[code] for code in ("doc-002", "will")) for value in clock
    ), f"Conflicting appointment clocks: {clock}"
    for code in ("leave", "empty", "scrap", "play", "hem", "green"):
        year = meta[code][2][:4]
        assert visuals.STORY_PLATES[code][1].startswith(year), f"Plate date disagrees with the record: {code}"
    initial = {code for code, work in arg_works.items() if work["initial"]}
    hidden = set(arg_works) - initial
    normal = hidden - {"unlisted-1081"}
    rank = {f"L{i}": i for i in range(1, 5)}
    assert len(arg_works) == 67 and len(initial) == 20 and len(hidden) == 47
    assert Counter(arg_works[code]["level"] for code in hidden) == {
        "L1": 5, "L2": 13, "L3": 19, "L4": 9, "L0": 1,
    }, "ARG hidden clearance partition changed"
    assert "{{researcher}}" not in index_html, "Unresolved researcher placeholder"

    def payload(name):
        return json.loads(index_html.split(f'id="{name}">', 1)[1].split("</script>", 1)[0])

    search_ids = [record["id"] for record in payload("searchdata")]
    assert len(search_ids) == 20 and set(search_ids) == initial, "ARG public search index leaked or lost records"
    assert set(payload("vaultdata")) == hidden, "ARG vault partition changed"
    for code, offset, level in [
        ("doc-001", 2, "L3"), ("doc-004", 7, "L3"), ("doc-009", 2, "L4"),
        ("doc-011", 1, "L4"), ("doc-012", 1, "L4"), ("doc-006", 1, "L3"),
    ]:
        assert arg_works[code]["offset_levels"][str(offset)] == level, f"ARG offset gate changed: {code}/{offset}"

    stops = set(map(normalize, arg_config["stopWords"]))

    @lru_cache(maxsize=None)
    def query_matches(term):
        return frozenset(code for code in hidden if matches(term, arg_works[code]["discover"]))

    for stop in sorted(stops):
        assert not query_matches(stop), f"ARG stopword leaks: {stop!r} -> {sorted(query_matches(stop))}"

    def allowed(code, clearance, ending):
        level = arg_works[code]["level"]
        return ending if level == "L0" else rank[level] <= clearance

    def captures(term):
        query = normalize(term)
        if len(query) < 2 or query in stops:
            return frozenset()
        return query_matches(query)

    # A clue may still be reachable after a rewrite while naming a different story.
    def check_source(source):
        code = source.get("href", "").removeprefix("#").partition("?")[0]
        matches = captures(source["searchTerm"]) if "searchTerm" in source else set()
        if code and "searchTerm" in source:
            assert code in matches, f"ARG search does not find {code}: {source}"
        title = re.search(r"《([^》]+)》", source.get("label", ""))
        if title:
            candidates = [code] if code else matches
            assert any(meta[c][0].startswith(title[1]) for c in candidates), f"ARG title mismatch: {source}"

    for case in mail_data["cases"]:
        for item in case["items"]:
            if "lead" in item:
                check_source(item["lead"])
            for source in item["sources"]:
                check_source(source)
    for mail in mail_data["mails"]:
        for action in mail.get("actions", []) + mail.get("assistActions", []):
            check_source(action)
            if isinstance(action.get("folio"), str):
                assert any(f["id"] == action["folio"] and f["level"] <= mail["level"]
                           for f in folios), f"Unavailable folio in {mail['id']}"

    for clearance in rank.values():
        for term in ("1081.4", "1081.4khz"):
            unlocked = {code for code in captures(term) if allowed(code, clearance, False)}
            assert "unlisted-1081" not in unlocked, f"ARG premature ending capture at L{clearance}"

    # Both reader tables are JSON literals consumed directly by its live UI.
    reader = read("src/reader.js")
    notes = json.JSONDecoder().raw_decode(reader.split("const exhibitNotes = ", 1)[1])[0]
    bars = json.JSONDecoder().raw_decode(reader.split("const evidenceBars = ", 1)[1])[0]
    controls = ArgArticleControls(index_html)
    assert set(controls.articles) == set(arg_works), "ARG article partition changed"
    work_actions = defaultdict(list)
    photo_anchors = defaultdict(set)
    note_anchors = set()
    radio = False
    window_latch = final_latch = False

    def targets(terms):
        return set().union(*(captures(term) for term in terms))

    for code in arg_works:
        for offset, elements in controls.accessible_scopes(code):
            level = rank[arg_works[code]["offset_levels"][str(offset)]] if offset is not None else 1
            terms, evidence = set(), set()
            for tag, attrs, ancestors in elements:
                href = attrs.get("href", "")
                if tag == "a" and href.startswith("#") and href[1:] in hidden:
                    terms.add(arg_works[href[1:]]["clueHint"])
                if "data-desk-search" in attrs:
                    terms.add(attrs["data-desk-search"])
                if "data-evidence" in attrs:
                    evidence.add(attrs["data-evidence"])
                if "data-full" in attrs:
                    photo_anchors[Path(attrs["data-full"]).stem].add((code, level))
                if code in notes and exhibit_anchor(notes[code]["selector"], attrs, ancestors):
                    note_anchors.add(code)
                    terms.update(notes[code]["terms"])
                    if notes[code].get("evidence"):
                        evidence.add(notes[code]["evidence"])
                if code == "doc-012" and offset == 0 and tag == "input" and "radio-vernier" in attrs.get("class", "").split():
                    radio = float(attrs["min"]) <= 1081.4 <= float(attrs["max"])
                if code == "window" and tag == "button" and "data-latch" in attrs:
                    window_latch = True
                if code == "unlisted-1081" and tag == "button" and "data-final-latch" in attrs:
                    final_latch = True
            for source, ev, _, *indexes in bars:
                # Bars for dossiers are mounted inside each accessible pane.
                if source == code and (offset is not None or "offset_levels" not in arg_works[code]):
                    if not indexes or (offset or 0) in indexes[0]:
                        evidence.add(ev)
            if terms or evidence:
                work_actions[code].append((level, targets(terms), evidence))
    assert set(notes) == note_anchors, f"ARG exhibit selector has no accessible anchor: {sorted(set(notes) - note_anchors)}"
    assert radio, "ARG ending radio is unavailable on a public offset"
    assert window_latch and final_latch, "ARG window latch control is missing"

    photo_actions = []
    for group_id, group in photo_data.items():
        owners = {
            (code, level) for stem, photo in group["photos"].items()
            for code, level in photo_anchors[stem] if code in photo["works"]
        }
        assert owners, f"ARG photo has no accessible trigger: {group_id}"
        for face in ("back", "compare", "metadata"):
            if face in group:
                record = group[face]
                evidence = {record["evidence"]["id"]} if "evidence" in record else set()
                photo_actions.append((group_id, owners, record.get("level", 1),
                                      targets(record.get("searchTerms", [])), evidence))

    mail_actions = [
        (mail, targets(action["searchTerm"] for action in mail.get("actions", []) + mail.get("assistActions", []) if "searchTerm" in action))
        for mail in mail_data["mails"]
    ]
    proofs = {"ev_radio_phase_3_2s", "ev_phase_2056_backfill", "ev_bowtie_knot_diff"}
    assert {item["id"] for item in mail_data["cases"][3]["items"]} == proofs, "ARG ending proofs changed"

    def simulate(omitted=None):
        visible, evidence = set(initial), set()
        clearance, ending, loop_sent = 1, False, False
        upstream = defaultdict(set)
        while True:
            before = (frozenset(visible), frozenset(evidence), clearance, ending, loop_sent)
            discovered, verified = set(), set()

            def collect(kind, source, owners, found, checked):
                verified.update(checked)
                for target in found:
                    if target == omitted or not allowed(target, clearance, ending):
                        continue
                    discovered.add(target)
                    if owners - {target} or kind == "mail":
                        upstream[target].add((kind, source))

            for code in sorted(visible):
                for level, found, checked in work_actions[code]:
                    if level <= clearance:
                        collect("work", code, {code}, found, checked)
            for group_id, owners, level, found, checked in photo_actions:
                active = {code for code, needed in owners if code in visible and needed <= clearance}
                if active and level <= clearance:
                    collect("photo", group_id, active, found, checked)

            ready = clearance == 4 and proofs <= evidence
            triggers = {
                "welcome": True,
                "firstSnow": "window:opened" in evidence or len(visible) > len(initial) or clearance >= 4,
                "outlier": "ev_109_outlier" in evidence,
                "offset": "doc-004" in visible,
                "ready": ready,
                "ending": ending,
                "folio": False,  # The main story must remain solvable without the optional correspondence.
                "bridge": False,
                "bridgeBack": False,
                "keys": False,
                "sleeve": False,
                "breakfast": False,
                "loop": loop_sent,
            }
            for mail, found in mail_actions:
                active = clearance >= rank[mail["level"]] if mail["trigger"] == "clearance" else triggers[mail["trigger"]]
                if active:
                    collect("mail", mail["id"], set(), found, set())

            visible.update(discovered)
            evidence.update(verified)
            has_l2 = bool(evidence & {"ev_cargo_contradiction", "ev_power_contradiction"})
            has_l3 = has_l2 and {"ev_109_outlier", "ev_self_consent"} <= evidence
            has_l4 = has_l3 and bool(evidence & {"ev_dual_sign", "ev_shore_lantern"})
            clearance = 4 if has_l4 else 3 if has_l3 else 2 if has_l2 else 1
            if clearance == 4 and proofs <= evidence and "doc-012" in visible:
                ending = True
                if omitted != "unlisted-1081":
                    visible.add("unlisted-1081")
            # Once the ending work is open, its latch and send button are usable.
            loop_sent = ending and "unlisted-1081" in visible
            if before == (frozenset(visible), frozenset(evidence), clearance, ending, loop_sent):
                return visible, ending, upstream

    visible, ending, upstream = simulate()
    assert ending, "ARG blank save cannot reach L0 through visible controls"
    assert visible == set(arg_works), f"ARG unreachable works: {sorted(set(arg_works) - visible)}"
    insufficient = {code: sorted(upstream[code]) for code in sorted(normal) if len(upstream[code]) < 2}
    assert not insufficient, f"ARG works with fewer than two independent sources: {insufficient}"
    for omitted in sorted(hidden):
        reachable, _, remaining = simulate(omitted)
        stranded = sorted(code for code in normal - {omitted} if code not in reachable or not remaining[code])
        assert not stranded, f"ARG single-work removal {omitted} strands: {stranded}"
    print("ARG 可达性校验通过：67/67 全部可达，46/46 常规隐藏卷具备 >=2 独立路径，空白档无需控制台/音频/改URL即可直达 L0，停用词 0 泄露")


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

    def verify(self, page, offline=False, base_dir=None, check_lore=True, corpus=None):
        validate_archive()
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

        # 4D World Canvas check (accepts new #worldCanvas outside <main>, or legacy .hero-sky canvas)
        has_world_canvas = 'id="worldCanvas"' in page
        has_legacy_hero_canvas = '<div class="hero-sky"' in page and "<canvas" in page.split('<div class="hero-sky"', 1)[1].split('<div class="hero-overlay"', 1)[0]
        assert has_world_canvas or has_legacy_hero_canvas, "Missing #worldCanvas (or legacy hero canvas)"

        # Verify #stardata 3-scene invariant
        samples = json.loads(page.split('id="stardata">', 1)[1].split("</script>", 1)[0])
        assert len(samples) == 3 and len({len(scene) for scene in samples}) == 1
        for scene in samples:
            assert len(scene) % 4 == 0 and len(scene) >= 4 * 1000
            assert all(0 <= v <= 99 for v in scene[2::4])
            assert all(0 <= v <= 4 for v in scene[3::4])

        # Verify #worlddata when present in template
        present_all = [c for c in all_order if c in meta]
        if 'id="worlddata">' in page:
            wd = json.loads(page.split('id="worlddata">', 1)[1].split("</script>", 1)[0])
            assert len(wd.get("works", [])) == len(present_all), f"worlddata works mismatch: {len(wd.get('works', []))} vs {len(present_all)}"
            pub_wd = [w for w in wd["works"] if not w.get("unlisted")]
            assert len(pub_wd) == len(order), f"public worlddata count mismatch: {len(pub_wd)} vs {len(order)}"

        # Keep unlisted works strictly out of public catalog rows
        cat_rows = page.count('class="cat-row"')
        assert cat_rows == len(order), f"catalog row count mismatch: {cat_rows} vs {len(order)}"
        if "unlisted-1081" in present_all:
            assert 'id="unlisted-1081" data-unlisted="true"' in page, "Missing unlisted-1081 data-unlisted attribute"
            frag_cnt = page.count('class="draft-fragment ')
            assert frag_cnt >= 6, f"Expected >= 6 draft-fragment blocks, got {frag_cnt}"

        # 100% theme manifest & per-work CSS coverage
        for code in present_all:
            assert code in theme_works, f"Missing theme manifest entry for: {code}"
            assert Path(f"src/themes/works/{code}.css").is_file(), f"Missing per-work CSS: src/themes/works/{code}.css"
            arch = get_theme_info(code)["archetype"]
            assert Path(f"src/themes/archetypes/{arch}.css").is_file(), f"Missing archetype CSS: {arch}"

        # Verify CSS url(...) references in compiled assets/themes.css
        if not offline and (root / "assets/themes.css").is_file():
            tcss = read(root / "assets/themes.css")
            for m in re.finditer(r"url\(['\"]?([^'\")]+)['\"]?\)", tcss):
                u = m.group(1)
                if u.startswith(("data:", "http://", "https://", "#", "%23")):
                    continue
                resolved = (root / "assets" / u).resolve()
                assert resolved.is_file(), f"Missing font/asset referenced by themes.css: {u} -> {resolved}"

        # Strict hidden-offset isolation: zero leakage into #searchdata, lazy <template> mount, valid #doc-004?offset=7 target
        sd_raw = page.split('id="searchdata">', 1)[1].split("</script>", 1)[0]
        initial_ids = {code for code, work in arg_works.items() if work["initial"]}
        assert {rec["id"] for rec in json.loads(sd_raw)} == initial_ids
        vault = json.loads(page.split('id="vaultdata">', 1)[1].split("</script>", 1)[0])
        assert set(vault) == set(arg_works) - initial_ids
        assert all(json.loads(base64.b64decode(value))["id"] == code for code, value in vault.items())
        assert json.loads(page.split('id="argdata">', 1)[1].split("</script>", 1)[0]) == arg_config
        assert json.loads(page.split('id="maildata">', 1)[1].split("</script>", 1)[0]) == mail_data
        assert json.loads(page.split('id="foliodata">', 1)[1].split("</script>", 1)[0]) == folios
        assert json.loads(page.split('id="photodata">', 1)[1].split("</script>", 1)[0]) == photo_data
        for secret_tok in ("KC-BY-SUB02", "FOR-009-RAW-0618", "AUTO_DEDUP_CONFLICT_PURGE", "31,402,819"):
            assert secret_tok not in sd_raw, f"Hidden offset leaked into #searchdata: {secret_tok}"
        if 'data-hidden-offset=' in page:
            tpl_cnt = len(re.findall(r'<template data-hidden-offset="\d+" data-doc="[^"]+">', page))
            assert tpl_cnt == 3, f"Expected 3 hidden offset <template> elements, got {tpl_cnt}"
            assert '<template data-hidden-offset="7" data-doc="doc-004">' in page, "Missing doc-004?offset=7 template"
        assert 'data-art-kind="cutout"' in page, "Missing data-art-kind=\"cutout\" on cutout assets"

        # Verify offline data-offimg completeness
        if offline:
            assert 'src="assets/' not in page, "Offline build still references external assets"
            off_map = json.loads(page.split('id="offlineassets">', 1)[1].split("</script>", 1)[0])
            for m_off in re.finditer(r'data-offimg="([^"]+)"', page):
                assert m_off.group(1) in off_map, f"Missing offline asset in #offlineassets: {m_off.group(1)}"

        # Zero missing glyphs check
        if corpus:
            verify_font_coverage(corpus)

        # Zero forbidden transliterations gate
        if check_lore:
            check_targets = [
                Path("src/catalog.json"),
                Path("src/timeline.json"),
                Path("src/visuals.py"),
                Path("GLOSSARY.md"),
                Path("src/guide.html"),
            ] + sorted(Path("works").glob("*.txt"))
            violations = []
            for p in check_targets:
                if not p.is_file():
                    continue
                txt = read(p)
                for i, ln in enumerate(txt.splitlines(), 1):
                    m = FORBIDDEN_TERMS_RE.search(ln)
                    if m:
                        violations.append(f"{p.as_posix()}:{i} -> {m.group(0)}")
            assert not violations, "Forbidden transliterated term(s) found:\n  " + "\n  ".join(violations[:25])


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


def build_toy(page_html, themes_css=None, dist_dir="dist", zip_path="toy/theworld-toy.zip"):
    """Build a Bilibili Toy compliant static dist/ folder and root-entry .zip bundle."""
    if themes_css is None:
        themes_css = read("assets/themes.css")
    dist = Path(dist_dir)
    if dist.exists():
        shutil.rmtree(dist)
    (dist / "assets").mkdir(parents=True, exist_ok=True)

    toy_css = (
        (read("src/style.css") + "\n" + themes_css)
        .replace("url('../assets/fonts/", "url('./fonts/")
        .replace("url('assets/fonts/", "url('./fonts/")
    )
    write(dist / "assets" / "style.css", toy_css)
    toy_js = "\n\n".join(read(f"src/{name}.js").strip() for name in scripts)
    write(dist / "assets" / "app.js", toy_js)

    toy_html = page_html.replace(
        '<link rel="stylesheet" href="src/style.css"><link rel="stylesheet" href="assets/themes.css">',
        '<link rel="stylesheet" href="./assets/style.css">',
    ).replace(
        '<link rel="stylesheet" href="src/style.css">',
        '<link rel="stylesheet" href="./assets/style.css">',
    ).replace(
        script_tags,
        '<script src="./assets/app.js"></script>',
    )

    def rewrite_attr(m):
        attr, rel = m.group(1), m.group(2)
        src_file = Path(rel)
        if attr == "src" and src_file.suffix.lower() == ".webp" and src_file.stat().st_size < 4096:
            return f'{attr}="{data_uri(src_file, "image/webp")}"'
        return f'{attr}="./{rel}"'

    toy_html = re.sub(r'\b(src|href|data-full)="(assets/[^"]+)"', rewrite_attr, toy_html)
    write(dist / "index.html", toy_html)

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

    Check().verify(toy_html, offline=False, base_dir=dist, check_lore=False)
    for label, text in [("index.html", toy_html), ("assets/style.css", toy_css), ("assets/app.js", toy_js)]:
        assert not re.search(r'(?:src|href)=["\']/(?!/)', text), f"Root-slash path found in {label}"
        assert not re.search(r"url\(['\"]?/(?!/)", text), f"Root-slash CSS url found in {label}"
        assert "src/style.css" not in text and all(f"src/{name}.js" not in text for name in scripts)

    all_files = sorted(p for p in dist.rglob("*") if p.is_file())
    assert (dist / "index.html").is_file(), "dist/index.html missing at root"
    assert len(all_files) <= 2000, f"Too many files for Toy: {len(all_files)}"
    for f in all_files:
        rel_posix = f.relative_to(dist).as_posix()
        assert not rel_posix.startswith(("node_modules/", "src/", ".git/")), f"Forbidden dir: {rel_posix}"
        assert f.name != ".DS_Store" and f.suffix.lower() != ".map", f"Forbidden file: {rel_posix}"
        assert f.suffix.lower() in TOY_WHITELIST, f"Non-whitelisted extension: {rel_posix}"

    zpath = Path(zip_path)
    zpath.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zpath, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in all_files:
            zf.write(f, arcname=f.relative_to(dist).as_posix())

    with zipfile.ZipFile(zpath, "r") as zf:
        assert zf.testzip() is None, "Corrupted ZIP entry detected"
        assert "index.html" in zf.namelist(), "index.html missing at ZIP root"

    raw_mb = sum(f.stat().st_size for f in all_files) / (1024 * 1024)
    zip_mb = zpath.stat().st_size / (1024 * 1024)
    print(f"Bilibili Toy 构建完成: {dist}/ ({len(all_files)} 个文件, {raw_mb:.2f} MB) -> {zpath} ({zip_mb:.2f} MB)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--toy", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--assets-only", action="store_true", help="Only build fonts & assets/themes.css without writing index.html")
    parser.add_argument("--no-lore-check", action="store_true", help="Skip transliteration check on works/ while writers are mid-flight")
    args = parser.parse_args()

    corpus = ensure_font_subsets()
    sup_chars = ensure_supplemental_font(corpus)
    themes_css = compile_themes_css(sup_chars=sup_chars)
    verify_font_coverage(corpus)

    if args.assets_only:
        print(f"资源与主题构建完成: {len(theme_works)} 篇主题 / {len(theme_manifest['archetypes'])} 种原型 / {len(corpus)} 唯一字符零缺字。")
        sys.exit(0)

    validate_catalog_and_letters(require_all_works=not args.no_lore_check)
    page = render(False, themes_css=themes_css)
    Check().verify(page, offline=False, check_lore=not args.no_lore_check, corpus=corpus)
    if args.check:
        assert page == read("index.html"), "首页尚未更新，请运行 python build.py"
        check_arg_state_space(page)
    else:
        write("index.html", page)
    if args.offline:
        offline = render(True, themes_css=themes_css)
        Check().verify(offline, offline=True, check_lore=not args.no_lore_check, corpus=corpus)
        write("offline/艾朵中心页.html", offline)
    if args.toy:
        build_toy(page, themes_css=themes_css)
    print(f"共 {len(all_order)} 篇（编目 {len(order)} / 未编目 {len(unlisted)}）"
          f" / 核心文档 {len(core_docs)} / 正篇 {len(serial)} / 文档 {len(shelves)} / 独立故事 {len(cat['else'])}")
