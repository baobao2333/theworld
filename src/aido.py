"""Aido as a weave of curves. Each tuft has two guide curves and a family of
intermediate threads. The browser can sample or move them independently."""
from math import sin, cos, pi
import re

ICE, PINK, PEARL, VEIL = "url(#arctic)", "url(#rose)", "url(#pearl)", "url(#veil)"
MILK = "#fff6ff"


def group(contents, attributes=""):
    return f'<g {attributes}>{contents}</g>\n'


def path(d, color=PINK, w=1.5, alpha=1, fill="none", more=""):
    return f'<path d="{d}" fill="{fill}" stroke="{color}" stroke-width="{w}" opacity="{alpha}" {more}/>'


def thread(d, color=PINK, w=1.6, alpha=1, tone="rose"):
    return path(d, color, w, alpha, more=f'data-thread="{tone}"')


def spot(x,y,r,color=MILK,a=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" opacity="{a}" fill="{color}"/>'


def spark(x,y,r,col=MILK,rotation=0):
    return (f'<g transform="translate({x} {y}) rotate({rotation}) scale({r/10:.2f})">'
            + spot(0,0,26,'url(#haze)',.65) +
            f'<path d="M0 -14 Q.9 -1.1 9 0 Q.9 .7 0 14 Q-1 1 -9 0 Q-1 -1 0 -14Z" fill="{col}"/></g>')


def pair(left):
    return left + group(left, 'transform="translate(1000 0) scale(-1 1)"')


def line(a, b, t):
    """Interpolate identically structured SVG path commands."""
    fmt = r"-?(?:\d*\.)?\d+"
    x, y = re.findall(fmt, a), re.findall(fmt, b)
    assert len(x) == len(y), (a, b)
    vals = iter(f'{float(j)*(1-t)+float(k)*t:.1f}' for j,k in zip(x,y))
    return re.sub(fmt,lambda _:next(vals),a)


def veil(a, b, n=15, color=PINK, alpha=.5, edges=True):
    # Dense highlights towards the borders and two fine interference bands.
    strands = []
    for i in range(1,n):
        u = i/n
        t = u - sin(2*pi*u)*.102
        w = .55 + .47*cos(11*u)**2
        op = alpha*(.26+.65*(cos(8.2*u)**4))
        strands.append(path(line(a,b,t),color,round(w,2),round(op,2)))
    if edges:
        tone = "ice" if color in (ICE, PEARL) else "rose"
        strands += [thread(a,color,1.92,min(1,alpha*1.8),tone), thread(b,color,1.28,min(1,alpha*1.45),tone)]
    return ''.join(strands)


def orbit(cx,cy,rx,ry,angle,opacity=.4,color=ICE,bits=""):
    return (f'<ellipse transform="rotate({angle} {cx} {cy})" cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}"'
            f' fill="none" stroke="{color}" stroke-width="1" opacity="{opacity}" {bits}/>')


def defs():
    colors = {
        'arctic': ['#599aff','#c7f1ff','#fffaff','#b5bbff','#78aaff'],
        'rose': ['#8766fb','#f087f2','#ffc9eb','#ff95d6','#a8a0ff'],
        'pearl': ['#ac8fff','#c6e7ff','#fff','#c9ceff','#968ffd'],
        'veil': ['#7671c3','#ff9ade','#ddb7fb','#e69cd9','#7cadfb'],
        'sunset': ['#fec1d6','#fffad0','#ffdb85','#ff884c'],
        'tulle': ['#202456','#343069','#231e54','#141332'],
        'sakura': ['#fda2ff','#ff426b','#ff5ca2','#ff9da7','#fff1c9'],
        'amber': ['#ff9b95','#f5742d','#ffac3a','#ffe692','#fffbc7'],
    }
    result = ''
    for name, stops in colors.items():
        grad = 'x1="0" x2="0" y1="0" y2="1"' if name in ('sakura','amber') else 'x1="0" x2="0.25" y1="0" y2="1"'
        result += f'<linearGradient id="{name}" {grad}>'
        for i,col in enumerate(stops):
            result+= f'<stop offset="{i/(len(stops)-1):.3f}" stop-color="{col}"/>'
        result+='</linearGradient>'
    for name, color, opacity in [('haze','#accfff',.66),('blush','#ff69aa',.45),('nebula','#ad60f3',.36),
                                  ('ember','#ff992c',.94),('petal','#ff4580',.92),('powder','#52acff',.44)]:
        result += (f'<radialGradient id="{name}"><stop stop-color="{color}" stop-opacity="{opacity}"/>'
                   f'<stop stop-color="{color}" offset=".42" stop-opacity="{opacity*.31:.3f}"/>'
                   f'<stop stop-color="{color}" offset="1" stop-opacity="0"/></radialGradient>')
    return '<defs>'+result+'''
    <linearGradient id="melt" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#fff"/><stop offset=".5" stop-color="#fff"/>
      <stop offset=".96" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="hair-fall" maskUnits="userSpaceOnUse" x="-200" y="382" width="1400" height="350">
      <rect x="-200" y="382" width="1400" height="350" fill="url(#melt)"/></mask>
    <linearGradient id="complexion" x1=".15" y1=".05" x2=".55" y2="1">
      <stop stop-color="#211535"/><stop offset=".64" stop-color="#151531"/>
      <stop offset="1" stop-color="#2f1b44"/></linearGradient>
    <radialGradient id="opal"><stop stop-color="#fff"/><stop offset=".34" stop-color="#bad8ff"/>
      <stop offset="1" stop-color="#7268d2"/></radialGradient>
    <radialGradient id="moonhair" cx=".48" cy=".94" r=".89"><stop stop-color="#2b1c56"/>
      <stop offset=".5" stop-color="#372563"/><stop offset=".89" stop-color="#641f65"/><stop offset="1" stop-color="#301d5e"/></radialGradient>
    <path id="shimmer" d="M0 -12 Q1 -1 9 0 Q1 1 0 12 Q-1 1 -9 0 Q-1 -1 0 -12" fill="#fff"/>
    </defs>'''


def ear():
    a="M384 208 C367 132 346 55 302 57 C222 72 119 204 55 349 C42 382 48 391 79 382"
    # The inside triangle and the folded, translucent length have different normals.
    back=path("M362 260 Q357 151 311 86 L271 143 Q318 168 321 225Z",ICE,1.3,.98,"#582959")
    back+=veil("M347 210 Q344 146 301 89","M324 220 Q319 159 272 143",18,PINK,.72)
    back+=spark(326,156,7)
    body=path(a+" C187 349 242 233 278 149 Q303 112 321 100 Q359 140 370 216Z", ICE,1,.64,"#212657")
    body+=veil(a,"M370 208 C356 134 337 77 312 91 C231 152 229 305 94 368 C90 370 84 375 79 382",25,ICE,.86)
    body+=veil("M315 89 C239 164 228 326 76 383","M317 85 C201 131 156 281 57 373",10,ICE,.43,False)
    body+=thread("M316 93 C272 134 247 325 76 383",ICE,2.2,.99,"ice")
    body+=path("M307 59 C222 73 110 211 53 352 Q157 143 307 59", 'none',0,.84,PEARL)
    body+=path("M335 224 C326 184 306 152 280 142",ICE,2.1)
    body+=path("M360 160 Q339 88 310 74 Q270 69 223 117",MILK,2,.69)
    body+=path("M344 130 Q308 14 183 125 C124 178 44 327 26 319",ICE,.98,.44,more='stroke-dasharray="3 6"')
    body+=path("M345 223 C328 143 391 16 272 59 C172 90 90 214 58 292",ICE,.92,.46)
    body+=path("M323 69 C234 95 129 321 60 361",MILK,1.2,.69)
    body+=path("M210 150 Q138 219 89 328 Q142 232 210 150", "none",0,.62,ICE)
    body+=spark(261,79,12)+spark(140,202,8)+spark(112,362,5)
    body+=spot(54,381,4,PEARL)+spark(52,380,9)
    return back+body


def ear_puff():
    result=spot(347,211,35,"#302558")
    for i in range(11):
        x = round(347+23*cos(i*pi*2/11),1)
        y = round(211+23*sin(i*pi*2/11),1)
        result += orbit(x,y,11,9,i*360//11,.8,ICE)
    return result+spot(347,211,35,"url(#haze)")+spot(347,211,15,"url(#opal)",.58)+spark(347,211,11)


def tails():
    s=veil("M307 504 C171 571 212 681 -47 645","M316 508 C242 629 304 650 46 716",18,VEIL,.57)
    s+=veil("M289 492 C201 577 338 645 204 728","M322 492 C398 590 202 685 224 726",11,PINK,.81)
    s+=veil("M306 505 C218 503 120 656 8 567","M303 518 C208 500 114 694 8 567",9,PINK,.47)
    s+=path("M374 477 C301 607 354 732 135 653",ICE,1.18,.49)
    s+=path("M293 511 C208 432 175 698 -46 586",PINK,1.4,.6)
    s+=path("M309 514 C391 629 318 620 273 684",PINK,3.0,.39)
    return group(s,'class="tail"')


def bow():
    s=path("M298 502 C256 439 154 436 181 502 Q175 529 225 524 L273 511 L202 588 249 579 277 610 302 507Z",ICE,1.5,.96,"#1b1c42")
    s+=veil("M301 503 C244 451 198 413 181 503","M300 504 C251 503 201 553 181 503",16,PEARL,.69)
    s+=veil("M294 502 C272 480 244 465 181 503","M297 503 C229 487 215 535 181 503",8,ICE,.6)
    s+=veil("M303 506 Q284 574 273 612","M293 500 Q221 516 187 588",11,ICE,.55)
    s+=path("M185 587 L235 575 274 614",ICE,1.7)
    s+=spark(284,506,8)+spot(302,503,14,"url(#opal)")+spark(301,503,18)
    s+=path("M231 509 Q162 536 147 605",ICE,1.4,.84,more='stroke-dasharray="1 6"')+spark(146,604,10)
    return s

def eye(right):
    hue = "amber" if right else "sakura"
    halo = "ember" if right else "petal"
    fire = "#ffcc75" if right else "#ff82bb"
    backdrop = "#532344" if right else "#551b53"
    tone = "gold" if right else "rose"
    grad = f'url(#{hue})'
    field=path("M349 421 C365 396 413 390 445 425 Q460 444 455 459 Q444 480 407 482 Q356 481 349 421", "none",0,.84,"#241939")
    field+=path("M349 421 Q354 490 417 480 Q376 481 369 416Z","none",0,.69,"#9393cf")
    field+=spot(403,458,89,f'url(#{halo})',.47)
    # Layered iris, a dark upper crescent, a luminous lower meniscus, and a star pupil.
    iris = f'<ellipse cx="407" cy="441" rx="35.5" ry="41" stroke="{grad}" stroke-width="2" fill="{backdrop}" data-thread="{tone}"/>'
    iris += f'<ellipse cx="407" cy="442" rx="31.5" ry="37.5" fill="{grad}" opacity=".93"/>'
    iris+=path("M375 438 Q407 476 439 437 C439 390 378 383 375 438","none",0,.89,backdrop)
    iris+=spot(407,460,37,f'url(#{halo})',.84)
    iris+=f'<ellipse cx="407" cy="436" rx="14" ry="22" fill="#201434" stroke="{fire}" stroke-width=".9"/>'
    iris+=orbit(407,442,27,34,0,.52,fire,'stroke-dasharray="1 3"')
    iris+=path("M378 451 C382 475 420 490 435 451 C421 473 395 474 378 451",MILK,.9,.8,MILK)
    iris+=spark(406,441,10,"#fffada")
    iris+=spot(418 if right else 394,419,8.3,MILK)+spot(393 if right else 420,451,3.1,MILK)
    iris+=spark(386 if right else 425,460,5.2)+spot(405,413,2.4)
    for j in range(6):
        iris+=spot(389+j*7,466+round(4*sin(j*.6)),1.2,MILK,.8)
    field+=group(iris,'class="iris"')
    lid = "M457 439 C433 393 391 406 370 414 Q347 427 336 394 Q350 405 365 400 C406 384 444 398 457 439"
    field+=path(lid,"none",0,1,"#321940")
    field+=path("M457 439 Q432 390 379 409 Q353 421 337 395 Q344 408 373 399 Q438 376 457 439","#ffb2ef",.9,1,"url(#rose)")
    field+=thread("M339 396 C366 421 405 362 447 414",MILK,2.2,1,tone)
    field+=path("M345 409 Q362 438 391 406 M348 388 Q359 408 382 402 M373 388 Q373 406 399 400", '#ffc2e6',1.8,.97,PINK)
    field+=path("M362 453 Q376 492 421 483",fire,1.85,.99)
    field+=spot(370,465,2,fire)+spark(383,478,3.5)
    field+=path("M356 397 Q385 372 423 393",PINK,1.15,.87)
    brow=path("M354 375 Q388 346 432 366 Q386 352 354 375",PINK,1.25,.86,PEARL)
    closed=path("M457 456 C418 490 370 482 342 443 C379 478 418 474 457 456",PINK,2,.98,PEARL)
    closed+=path("M360 458 Q346 463 335 453 M369 469 Q360 476 344 467 M376 472 Q373 481 361 480",PINK,2,.96,PINK)
    closed+=spark(361,462,6)
    side="right" if right else "left"
    return group(brow+group(field,f'class="open-eye {side}-eye"')+group(closed,f'class="rest-eye {side}-rest"'),
                 'transform="translate(1000 0) scale(-1 1)"' if right else '')


def face():
    s=path("M289 367 C298 487 356 543 489 581 Q500 585 511 581 C644 543 702 487 711 367 C664 241 383 188 289 367Z",PINK,1,1,'url(#complexion)')
    s+=pair(thread("M318 453 Q364 547 490 581 Q495 583 500 583",PEARL,1.9,.99,"ice"))
    s+=pair(group(spot(395,492,67,'url(#blush)',.88),'transform="translate(0 246) scale(1 .5)"'))
    s+=pair(''.join(path(f'M{x} 489 l-6 10','#ffa2c8',1.6,.75) for x in range(376,406,8)))
    s+=eye(False)+eye(True)
    s+=group(path("M499 480 l-2 5 5 -2",PEARL,1.45,.81)+
             path("M483 516 Q493 524 500 518 Q509 523 517 516","#ffcbeb",2.3,1),
             'class="mouth"')
    s+=group(path("M476 515 Q496 507 524 513 Q516 546 498 545 Q487 545 476 515",PINK,2.5,.95,'#7b3f6b')+
        path("M485 533 Q498 521 516 533 Q498 560 485 533",PINK,1,.8,PINK),'class="smile"')
    return s


def temple():
    a="M493 179 C363 150 277 289 262 384 C252 455 290 531 390 519"
    b="M476 209 C365 228 317 328 327 409 C330 476 357 513 390 519"
    s=path(a+" Q343 502 339 409 Q325 311 481 214",PINK,1,1,"url(#moonhair)")
    s+=veil(a,b,22,PINK,.77)
    s+=veil("M379 212 C271 280 181 473 322 486","M379 212 C232 367 295 476 330 503",13,VEIL,.58)
    s+=path("M328 224 C227 353 315 388 158 409 Q245 435 296 383",PINK,2,.93,"#27204b")
    s+=veil("M308 255 C282 338 254 403 160 409","M268 320 C260 390 248 433 160 409",11,PINK,.74)
    s+=path("M322 318 C310 456 321 489 390 484 C304 515 293 420 322 318",PINK,1.25,.86,"#392350")
    s+=veil("M322 318 Q288 513 390 484","M322 309 Q256 534 390 484",7,PINK,.59)
    s+=thread("M301 473 Q331 546 399 516 Q333 546 297 510",PINK,1.52,.98)
    s+=path("M286 376 Q259 446 322 482",PEARL,2.4,.92)
    s+=path("M312 391 Q302 480 377 480",PEARL,1.8,.92)
    s+=path("M375 200 C253 181 307 389 159 385",PINK,.95,.8)
    s+=path("M298 285 C223 348 267 391 222 435 Q197 456 186 428", PINK,1.18,.66,more='stroke-dasharray="1 5"')
    s+=path("M289 485 C314 552 426 601 378 647 Q352 663 348 618",PINK,2.2,.81)
    s+=veil("M306 494 Q414 572 383 641","M333 509 Q388 598 373 648",7,PINK,.47)
    s+=spark(282,304,6)+spark(319,475,9)+spark(188,409,6)
    return s


def bangs():
    s=path("M340 377 Q297 250 458 197 Q688 145 670 414 Q630 394 569 300 Q582 388 497 433 C439 414 413 388 403 354 Q385 391 340 412Z",PINK,1.6,.99,"url(#moonhair)")
    s+=veil("M478 204 C365 223 293 333 340 415","M478 204 C393 270 430 324 340 415",13,PINK,.62)
    s+=veil("M503 190 C615 187 700 257 675 402","M466 211 C577 210 556 362 675 402",16,PINK,.57)
    s+=veil("M501 206 C607 211 552 362 703 391","M501 210 C515 308 581 395 703 391",12,PINK,.7)
    s+=path("M539 219 Q489 373 509 410 Q595 338 539 219Z","none",0,.96,"#442052")
    s+=veil("M492 213 C531 282 555 357 506 415","M510 194 C593 238 596 372 506 415",17,PINK,.68)
    s+=path("M481 191 C389 193 341 350 514 430 Q488 393 517 302 Q556 219 481 191",PINK,1,.97,"url(#moonhair)")
    s+=veil("M479 199 C404 220 343 362 515 430","M495 209 C539 274 451 339 515 430",24,PINK,.8)
    s+=veil("M478 209 C435 262 397 333 509 423","M483 212 C419 258 414 370 509 423",7,PEARL,.94)
    s+=path("M475 216 C442 254 388 342 512 426 Q402 356 475 216",ICE,1.8,.96,PEARL)
    s+=thread("M424 224 C330 330 398 390 460 410",PINK,2.1,.96)
    s+=path("M418 283 Q356 461 523 416",PINK,1,.69)
    s+=path("M589 240 Q617 359 676 367",PEARL,1.7,.96)
    s+=path("M533 226 C583 264 502 360 555 379",PEARL,1.4,.78)
    s+=path("M442 203 Q370 204 333 289 M514 201 Q627 146 687 305",PEARL,1.8,.73)
    for x,y,n in [(395,306,12),(448,328,8),(523,270,8),(577,293,5),(635,332,8),(551,352,5),(404,347,5)]:
        s+=spark(x,y,n)
    return s


def braid():
    s=""
    for i in range(9):
        x,y=327-i*12+.71*i*i,226+i*12
        s+=group(path("M0 0 C-15 0 -15 21 0 23 Q-7 13 0 0 Q9 7 7 16 Q23 2 0 0",PINK,1.3,.95,"#573667"),
                 f'transform="translate({x:.2f} {y}) rotate({38-i*3})"')
    return s


def ornaments():
    r = ''
    for i in range(12):
        r+=group(path("M-9 5 Q-20 -27 -5 -20 Q2 -26 10 -20 L9 6Z",PEARL,1.35,.95,'#343261')+path("M-3 3 L-7 -14",PEARL,1.2),
                 f'transform="translate(500 430) rotate({(i-5.5)*5.1}) translate(0 -185)"')
    trim=pair(path("M500 239 Q442 239 403 272 Q440 225 500 231",ICE,2,.96,'#695ba2'))
    knot=pair(path("M494 227 L449 205 Q436 202 427 212 L423 239 Q425 247 438 248 L483 240 434 276 460 273 467 285 495 241Z",ICE,1.8,.97,"#44406d")+
              veil("M497 231 Q474 205 430 211","M497 234 Q471 248 430 245",8,PEARL,.68))
    knot+=path("M492 224 L506 224 511 235 500 247 489 235Z",PEARL,1.2,1,PEARL)+spark(500,234,15)
    wing=path("M641 330 C628 310 654 290 672 298 C686 288 704 293 704 301 Q705 309 687 311 C696 325 679 334 668 328 Q655 339 641 330",ICE,2.4,1,"#3c406d")
    wing+=path("M642 327 Q637 309 663 310 M657 304 Q682 296 686 315",PEARL,2)+spark(667,316,9)
    return group(r+trim+knot+wing,'class="day-pin"')


def blossoms():
    flowers=''
    for x,y,r,angle in [(598,223,41,7),(650,260,31,27),(670,312,35,6)]:
        petals=''
        for i in range(6):
            petals+=group(path("M0 0 C-5 -8 -33 -36 -4 -40 Q20 -45 10 -18 Q8 -9 0 0",PEARL,1.6,.99,"#4b5990")+
                          path("M0 0 Q-14 -21 -8 -31 M0 -2 Q6 -16 3 -34",ICE,1.2),
                          f'transform="rotate({i*60})"')
        flowers+=group(petals+spot(0,0,13,'#e65e8f')+spark(0,0,9),f'transform="translate({x} {y}) scale({r/40}) rotate({angle})"')
    return group(flowers,'class="night-pin"')


def crown():
    a=path("M499 192 C459 162 431 148 473 118 Q500 102 534 125",PINK,2.4)
    a+=path("M504 189 Q410 85 566 127",PEARL,1.26,.96)
    a+=path("M489 182 C438 151 456 122 481 115 Q444 139 489 182",PINK,1,1,PINK)
    a+=path("M475 121 C451 81 505 63 546 87 Q483 75 467 115",PEARL,1,.8)
    a+=path("M504 122 Q498 110 516 110 Q536 90 557 112 C578 112 580 131 558 131 H519 Q501 132 504 122Z",ICE,2,1,"#282b57")
    a+=path("M441 80 C421 39 445 36 452 75 Q460 72 466 75 C464 34 488 38 476 81 C507 119 422 123 441 80",PINK,2,1,"#241d44")
    a+=spot(451,89,2.2)+spot(470,89,2.2)+path("M457 96 Q461 100 465 96",MILK,1.3)
    return a+spark(535,79,19,"#ffe2a5",12)+spark(580,101,12,"#aaf7ff",16)


def render():
    strands = pair(tails())
    ears = group(ear(),'class="ear"') + group(group(ear(),'class="ear second"'),'transform="translate(1000 0) scale(-1 1)"')
    cap=path("M280 384 C227 236 401 120 500 179 C656 114 783 303 711 444 L650 450 Q489 278 319 458Z",
             PINK,2.1,.95,"url(#moonhair)")
    cap+=pair(veil("M500 187 C399 123 239 226 262 405","M500 187 C370 208 300 300 292 376",17,PINK,.69))
    return (defs()+group(ears+pair(ear_puff())+group(strands,'mask="url(#hair-fall)"')+pair(bow())+
        group(crown(),'class="crown"')+cap+face()+pair(temple())+pair(braid())+bangs()+ornaments()+blossoms(),
        'id="portrait-art" stroke-linecap="round" stroke-linejoin="round" fill="none"'))


if __name__ == '__main__':
    print(render())
