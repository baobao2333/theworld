#!/usr/bin/env python3
"""Lay out a Chinese novella from works/return.txt. Usage: python src/print_story.py [src [dest]]"""
from pathlib import Path
from dataclasses import dataclass
from functools import lru_cache
import io, math, os, random, re, sys
try:
    import pymupdf as fitz
except ImportError:
    try:
        import fitz
    except ImportError:
        sys.exit("生成单行本需要安装 PyMuPDF。普通网站构建不受影响。")
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

base=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else base/'works/return.txt'
dst=Path(sys.argv[2]) if len(sys.argv)>2 else base/'assets/homecoming.pdf'
raw=src.read_text('utf8')
data=[p.strip() for p in raw.splitlines() if p.strip()]
if data[0].startswith('@@ '):
    title=data.pop(0)[3:].split('|')[1]
else: title='大归乡'
book='艾朵中心页　/　七万日'
credit='原作与设定　包包　　小说执笔　ChatGPT'
def color(c):
    return tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
PAPER=color('FDFBF6')
INK=color('152338')
NAVY=color('112D4D')
SILVER=color('B1C1CC')
ICE=color('EAF1F5')
SKY=color('B6D9ED')
STEEL=color('516E85')
OCHRE=color('915127')
GOLD=color('F8D4A4')
SOFT=color('BA895A')
FACES={'Song': 'SerifCJK-Regular','Display': 'SerifCJK-Bold', 'Hei':'SansCJK-Regular', 'Label':'SansCJK-Bold'}
buffers={}
fonts={}
# Retain original glyph IDs in a CID-keyed CFF subset. Both rendering and Unicode text
# extraction are verified against the source before the result is handed to readers.
# Cross-platform font lookup (Linux Noto CJK TTC or Windows Noto VF TTF)
def _load_cjk_face(key, f):
    linux_path = Path('/usr/share/fonts/opentype/noto/Noto' + f + '.ttc')
    if linux_path.is_file():
        return TTFont(str(linux_path), fontNumber=2, recalcTimestamp=False, recalcBBoxes=False)
    win_fonts = Path(os.environ.get('WINDIR', r'C:\Windows')) / 'Fonts'
    vf = win_fonts / ('NotoSerifSC-VF.ttf' if 'Serif' in f else 'NotoSansSC-VF.ttf')
    if vf.is_file():
        from fontTools.varLib.instancer import instantiateVariableFont
        tt = TTFont(str(vf), recalcTimestamp=False, recalcBBoxes=False)
        wght = 700 if 'Bold' in f else 400
        return instantiateVariableFont(tt, {'wght': wght}, inplace=False)
    raise FileNotFoundError(f'Missing Noto CJK font for {key}: checked {linux_path} and {vf}')

for key,f in FACES.items():
    face=_load_cjk_face(key, f)
    special={'Display':('# ',),'Hei':('# ','> '),'Label':('! ',)}
    body=raw if key=='Song' else ''.join(p for p in data if p.startswith(special[key]))
    samples=body+book+credit+title+'0123456789 /·，。完七万日　大归乡　／'
    cmap=face.getBestCmap()
    missing=sorted({s for s in samples if not s.isspace() and ord(s) not in cmap})
    if missing: raise ValueError(f'Characters absent from {key}: {missing}')
    sub=Subsetter(options=Options(retain_gids=True,layout_features=[], notdef_outline=True))
    sub.populate(text=samples)
    sub.subset(face)
    buf=io.BytesIO()
    face.save(buf)
    buffers[key]=buf.getvalue()
    fonts[key]=fitz.Font(fontbuffer=buffers[key])
@lru_cache(maxsize=None)
def unit(ch, face='Song'): return fonts[face].text_length(ch,fontsize=1)
def width(s, face, size): return sum(unit(ch,face) for ch in s)*size

W,H=408,664
FS=15.6
LEAD=25.1
BODY=22*FS
L=(W-BODY)/2
R=W-L
TOP0=171
TOP=54
BOT=H-49
BANN=150
ENDSIG=16
def fmtpage(n): return str(n).zfill(2)
# Chinese line breaking. The first line of ordinary prose starts two ems in.
# Slight, bounded horizontal fitting keeps CJK punctuation on the correct side.
opens=set('“‘「『【（〈《〔〖([{‘')
closes=set('”’」』】）〉》〕〗）)。，、；：？！!?%％…—,.:;]}℃')
def prohibited(s,j):
    if j<=0 or j>=len(s): return False
    a,b=s[j-1:j+1]
    if a in opens or b in closes or b in ' \u3000': return True
    if a in '—…' and a==b: return True
    if a.isascii() and b.isascii() and (a.isalnum() or a in '#-') and (b.isalnum() or b=='-'): return True
    if a.isdigit() and b in '.,:/': return True
    if a in '.,:/' and b.isdigit(): return True
    return False
def wrap(s,face,sz,maxw,indent):
    # Minimise bad line breaks across each entire paragraph to suppress orphan glyphs.
    n=len(s)
    adv=[unit(c,face)*sz for c in s]
    @lru_cache(None)
    def part(i):
        if i==n: return 0,()
        best=(1e10,())
        cap=maxw-(indent if i==0 else 0)
        used=0.
        for j in range(i+1,n+1):
            used+=adv[j-1]
            if used>cap*1.069: break
            if i<j<n and prohibited(s,j): continue
            val=(used/cap-1)*100
            if j==n: cost=(80 if j-i<=1 and i else 14 if j-i==2 and i else 0) + max(val,0)**2*.8
            else: cost=val**2*(.70 if val>0 else .33) + (2.4 if s[j-1] not in closes else 0)
            penalty,tail=part(j)
            if cost+penalty<best[0]: best=(cost+penalty, ((s[i:j],used,cap),)+tail)
        return best
    opt=part(0)[1]
    if not opt: raise ValueError('Line breaking failed: '+s)
    return opt

@dataclass
class Row:
    typ:str
    s:str
    count:int=1
    i:int=0
    scale:float=1
    indent:float=0
    pad:float=0
    size:float=FS
    lead:float=LEAD
    face:str='Song'
styles={
    'p':(FS,LEAD,'Song',0,2*FS),
    'q':(13.4,22.0,'Hei',12,0),
    'm':(12.3,20.6,'Label',12,0)
}
rows=[]
for p in data:
    if p.startswith('# '):
        rows.append(Row('h',p[2:].strip(),size=19.8,lead=38.5,face='Display'))
    elif p=='~':
        rows.append(Row('s','',lead=25))
    else:
        typ='m' if p.startswith('! ') else 'q' if p.startswith('> ') else 'p'
        s=p[2:].strip() if typ!='p' else p
        s=re.sub(r"`([^`]+)`", r"\1", s)
        size,lead,face,pad,indent=styles[typ]
        lines=wrap(s,face,size,BODY-2*pad,indent)
        for i,(ln,used,cap) in enumerate(lines):
            scale=min(1.0 if i==len(lines)-1 else 1.062, cap/used)
            rows.append(Row(typ,ln,len(lines),i,scale,indent if i==0 else 0,pad,size,lead,face))
N=len(rows)
sys.setrecursionlimit(max(1500, N*3+200))
def inquote(r): return r.typ in ('q','m')
def pre(k,beg):
    c=rows[k]
    if k==beg: return 6 if inquote(c) else 0
    a=rows[k-1]
    margin=0
    if inquote(c) and not inquote(a): margin+=7.3
    if inquote(a) and not inquote(c): margin+=7.3
    if c.typ=='h': margin+=15
    elif c.typ=='s': margin+=5
    elif c.i==0 and a.typ!='h': margin+=3
    return margin
def post(k): return 6 if inquote(rows[k]) else 0
# Evaluate every legal page break including chapter transitions, multi-line extracts,
# paragraph fragments and end-page density. Header space is reserved on each leaf.
def penalty(j):
    if j>=N: return 0
    x,y=rows[j-1],rows[j]
    if x.typ in ('h','s') or y.typ=='s' or (x.typ=='m' and y.typ=='q'): return 100000
    if j>=2 and rows[j-2].typ in ('h','s'): return 4500
    if j>=3 and rows[j-3].typ=='h': return 80
    w=0.
    if y.i:
        w+=5
        if y.i==1 or y.count-y.i==1: w+=1500
    if inquote(y) and inquote(x): w+=100
    if y.typ=='h': w-=13
    return w
@lru_cache(None)
def choose(i):
    if i==N: return 0,()
    top=TOP0 if i==0 else TOP
    best=(math.inf,())
    used=0
    for k in range(i,N):
        used+=pre(k,i)+rows[k].lead
        j=k+1
        gap=BOT-top-used-post(k)-(ENDSIG if j==N else 0)
        if gap<-.01:
            if used>H: break
            continue
        if j<N:
            cost=86+(gap/LEAD)**2*3.2 +penalty(j)
        else:
            cost=86+max(0,gap/(BOT-top)-.22)**2*160+max(0,10-used/LEAD)**2*22
        rest,tail=choose(j)
        if cost+rest<best[0]: best=cost+rest,((i,j,top,gap),)+tail
    return best
schedule=choose(0)[1]
assert schedule and schedule[-1][1]==N
doc=fitz.open()
doc.set_metadata(dict(title=title+' · 七万日',subject='艾朵中心页',author='包包（原作与设定） / ChatGPT（小说执笔）'))
doc.xref_set_key(doc.pdf_catalog(),'Lang','(zh-CN)')
def text(x,y,s,sz,face='Song',fg=INK,align='left',scale=1):
    if not s: return
    w=width(s,face,sz)*scale
    if align=='right': x-=w
    elif align=='center': x-=w/2
    if x<-.1 or x+w>W+.1 or y>H: raise ValueError((x,y,s))
    m=(fitz.Point(x,y),fitz.Matrix(scale,1))
    page.insert_text((x,y),s,fontname=face,fontsize=sz,color=fg,morph=m)
def rect(x,y,w,h,col):
    page.draw_rect((x,y,x+w,y+h),color=None,fill=col)
def rule(x,y,X,Y,col=SILVER,weight=.65):
    page.draw_line((x,y),(X,Y),color=col,width=weight)
def circle(x,y,r,fg): page.draw_circle((x,y),r,color=None,fill=fg)
def signal(x,y,sz,fg):
    rule(x-sz,y,x+sz,y,fg,.65)
    rule(x,y-sz*1.4,x,y+sz*1.4,fg,.65)
    circle(x,y,sz*.38,fg)
def crescent(x,y,r,fg,bg):
    circle(x,y,r,fg)
    circle(x+r*.4,y-r*.32,r*.87,bg)
def cover():
    horizon=103
    rect(0,0,W,BANN,NAVY)
    # An inverted lunar reflection, two coastlines and a harbor light.
    rnd=random.Random(197)
    for x in range(230,414,4):
        y=rnd.uniform(5,90)
        circle(x,y,rnd.uniform(.23,.7),SKY)
    moonx=316
    circle(moonx,47,20,GOLD)
    circle(moonx+7,41,18,NAVY)
    for x,y,r in [(244,31,2.5),(291,17,1.5),(377,51,2.5),(277,67,2.3),(345,72,1.5)]:
        signal(x,y,r,SKY)
    for pts,col in [
        ([(206,103),(246,94),(261,96),(276,90),(301,100),(317,98),(340,90),(353,92),(385,79),(410,78),(410,104)],color('2B536C')),
        ([(219,103),(257,98),(274,100),(298,103),(328,100),(353,95),(372,96),(410,84),(410,103)],color('183954'))]:
        page.draw_polyline(pts,color=None,fill=col,closePath=True)
    rule(L,horizon,W,horizon,color('7495A6'),.6)
    for i in range(24):
        y=rnd.uniform(horizon+2,BANN-3)
        x=rnd.uniform(251,W-16)
        rule(x,y,min(W,x+rnd.uniform(7,33)),y,color('38617C'),rnd.uniform(.3,.65))
    for i in range(14):
        y=horizon+2+i*3.12
        x=moonx+rnd.uniform(-6,6)
        w=(15-i*.7)*rnd.uniform(.5,1.5)
        rule(x-w,y,x+w,y,GOLD if i<7 else color('8298A7'),rnd.uniform(.35,.9))
    # Harbor tower
    page.draw_polyline([(364,97),(367,70),(370,70),(373,97)],color=None,fill=INK,closePath=True)
    rect(365.7,68.5,5.6,3.1,GOLD)
    rule(364,68,373,68,INK,1.4)
    rule(363,72,374,72,INK,1.3)
    rule(368.5,67,368.5,62,INK,1.4)
    rule(328,70,361,70,GOLD,.5)
    text(L,31.5,book,10.7,'Hei',SKY)
    for j,ch in enumerate(title): text(L+j*48,83,ch,39.8,'Display',PAPER)
    text(L,131,credit,10.55,'Hei',PAPER)
def running(chapter):
    crescent(L+5,27,5,NAVY,PAPER)
    text(L+19,30.8,book,9.5,'Hei',STEEL)
    if chapter:
        text(R,30.8,chapter,9.5,'Hei',STEEL,'right',min(1,158/width(chapter,'Hei',9.5)))
    rule(L,40,R,40)
def foot(n):
    y=H-23
    text(L,y,title,10.3,'Display',STEEL)
    text(R,y,fmtpage(n)+'  /  '+fmtpage(len(schedule)),10.2,'Hei',STEEL,'right')
    x=W*.5
    rule(x-21,y-3.8,x-6,y-3.8,SILVER)
    rule(x+6,y-3.8,x+21,y-3.8,SILVER)
    signal(x,y-3.8,2.8,SOFT)
def chapter_heading(s,y):
    pieces=re.split(r'[ \u3000]+',s,maxsplit=1)
    if len(pieces)==2 and len(pieces[0])<=3:
        v,nam=pieces
        sz=15.5
        text(L,y+20,v,sz,'Display',OCHRE)
        x=L+len(v)*sz+10
        rule(x,y+5,x,y+22,SOFT,.85)
        x+=11
    else: x=L; nam=s
    fs=min(19.8,(R-x)/max(1,width(nam,'Display',1)))
    text(x,y+21.4,nam,fs,'Display',NAVY)

outline=[]
current=''
for n,(first,end,top,gap) in enumerate(schedule,1):
    page=doc.new_page(width=W,height=H)
    for face,blob in buffers.items(): page.insert_font(fontname=face,fontbuffer=blob)
    rect(0,0,W,H,PAPER)
    if n==1: cover()
    else: running(rows[first].s if rows[first].typ=='h' else current)
    foot(n)
    y=top
    positions=[]
    stretch=0 if end==N else min(.48,gap/(end-first))
    for k in range(first,end):
        y+=pre(k,first)
        positions.append(y)
        y+=rows[k].lead+stretch
    # Coalesce quotation backgrounds prior to typesetting
    i=first
    while i<end:
        if not inquote(rows[i]): i+=1; continue
        j=i+1
        while j<end and inquote(rows[j]): j+=1
        a=positions[i-first]-5
        b=positions[j-first-1]+rows[j-1].lead+5
        rect(L,a,BODY,b-a,ICE)
        rect(L,a,1.7,b-a,STEEL)
        i=j
    for k in range(first,end):
        line=rows[k]
        yy=positions[k-first]
        if line.typ=='h':
            chapter_heading(line.s,yy)
            current=line.s
            outline.append([1,current,n,float(max(0,yy-33))])
        elif line.typ=='s':
            for x,r in [(-14,1),(0,2.3),(14,1)]:
                if r>2: signal(W/2+x,yy+10,r,SOFT)
                else: circle(W/2+x,yy+10,r,SOFT)
        else:
            col=INK if line.typ=='p' else NAVY if line.typ=='m' else color('203B50')
            text(L+line.pad+line.indent,yy+(line.lead-line.size)/2+line.size*.805,line.s,line.size,line.face,col,scale=line.scale)
    if end==N:
        y+=9
        rule(W/2-26,y,W/2-12,y,SOFT)
        rule(W/2+12,y,W/2+26,y,SOFT)
        text(W/2,y+3.7,'完',9.4,'Display',OCHRE,'center')
    print(f'{n:02d} · {first:3d}–{end:3d} · {int(BOT-y):3d} pt left  {rows[first].s[:12]:12s}  /  {rows[end-1].s[-12:]}')
if outline: doc.set_toc(outline)
doc.save(str(dst),garbage=4,deflate=True,clean=True,no_new_id=True)
doc.close()
def tight(t): return re.sub(r'\s+','',t)
with fitz.open(str(dst)) as check:
    for p,(i,j,top,gap) in zip(check,schedule):
        alltxt=tight(p.get_text())
        for row in rows[i:j]:
            if tight(row.s) not in alltxt: raise ValueError(f'Text extraction mismatch p{p.number+1}: '+row.s)
    print(f'{dst.name}, {len(check)} pages, {len(check.get_toc())} bookmarks, {dst.stat().st_size//1024} KB')
