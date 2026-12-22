"""Generates public/art/stage.svg: a generic concert backdrop (no characters or text)."""
import random, math, os
R=random.Random(12); W,H=1920,1080
o=[]
A=o.append
A(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">')
A('''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0714"/><stop offset=".45" stop-color="#3a1660"/><stop offset=".75" stop-color="#8a1c62"/><stop offset="1" stop-color="#e0263f"/></linearGradient>
<linearGradient id="bv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b2ff" stop-opacity=".75"/><stop offset="1" stop-color="#7b46e0" stop-opacity="0"/></linearGradient>
<linearGradient id="br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a95" stop-opacity=".8"/><stop offset="1" stop-color="#ff1f4b" stop-opacity="0"/></linearGradient>
<linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#08050d" stop-opacity=".96"/><stop offset=".42" stop-color="#08050d" stop-opacity=".55"/><stop offset="1" stop-color="#08050d" stop-opacity="0"/></linearGradient>
<pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="3" cy="3" r="1.7" fill="#0b0610"/></pattern>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#000"/></linearGradient>
<mask id="m"><rect width="1920" height="1080" fill="url(#fade)"/></mask>
</defs>''')
A(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
# smoke in flat layers
for col,y,op in (("#6a2aa0",560,.55),("#a02a78",680,.5),("#ff3d55",820,.35)):
    d=f"M0 {H} L0 {y}"; x=0
    while x<W:
        w=R.randint(90,210); h=R.randint(40,120)
        d+=f" q{w//2} {-h} {w} {R.randint(-14,14)}"; x+=w
    A(f'<path d="{d} L{W} {H}Z" fill="{col}" opacity="{op}"/>')
A(f'<rect width="{W}" height="{H}" fill="url(#dots)" opacity=".34" mask="url(#m)"/>')
# light beams
L=[(560,96,430,"bv"),(820,70,760,"br"),(1090,62,1130,"bv"),(1360,70,1500,"br"),(1640,96,1800,"bv")]
for x,y,tx,g in L:
    A(f'<path d="M{x-22} {y} L{tx-190} 960 L{tx+190} 960 L{x+22} {y}Z" fill="url(#{g})"/>')
# lighting truss
def truss(y,h,col):
    A(f'<g stroke="{col}" fill="none" stroke-width="9"><path d="M0 {y}H{W}M0 {y+h}H{W}"/><path stroke-width="5" d="'+''.join(f'M{x} {y}l45 {h}l45 {-h}' for x in range(0,W,90))+'"/></g>')
truss(14,48,"#0a0610")
for x,y,tx,g in L:
    a=math.degrees(math.atan2(x-tx,860)); c="#ffd9dc" if g=="br" else "#efe6ff"
    A(f'<g transform="translate({x} {y-6}) rotate({a:.1f})"><path d="M-24 -40h48l8 44h-64z" fill="#0a0610"/><ellipse cy="6" rx="31" ry="11" fill="{c}"/></g>')
# amplifiers: right and left stacks
def amp(x,y,w,h):
    A(f'<g transform="translate({x} {y})"><path d="M0 6L{w-6} 0L{w} {h}L4 {h-3}Z" fill="#0c0812" stroke="#ff1f4b" stroke-opacity=".55" stroke-width="3"/>')
    r=min(w/4.6,h/4.8)
    for cx in (w*.27,w*.73):
        for cy in (h*.28,h*.74):
            A(f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="{r:.0f}" fill="#1b1026" stroke="#3b2150" stroke-width="5"/><circle cx="{cx:.0f}" cy="{cy:.0f}" r="{r*.36:.0f}" fill="#0c0812" stroke="#5b2f74" stroke-width="3"/>')
    A('</g>')
for x,y in ((1590,430),(1590,680),(1345,680)): amp(x,y,236,244)
for x in (1590,1345):
    yy=372 if x==1590 else 622
    A(f'<g transform="translate({x} {yy})"><path d="M8 0H226L236 54H0Z" fill="#150d1e" stroke="#ff1f4b" stroke-opacity=".6" stroke-width="3"/>'+''.join(f'<circle cx="{40+i*26}" cy="28" r="7" fill="#efe6ff" opacity=".85"/>' for i in range(6))+'<circle cx="210" cy="28" r="6" fill="#ff1f4b"/></g>')
# leaning guitar (angular, explorer-style silhouette)
A('''<g transform="translate(1180 905) rotate(14)">
<path d="M-13 -430L13 -430L16 -90L-16 -90Z" fill="#1a0e22" stroke="#08050d" stroke-width="7"/>
<path d="M-15 -426L-30 -520L26 -560L20 -426Z" fill="#ff1f4b" stroke="#08050d" stroke-width="8" stroke-linejoin="round"/>
<path d="M-28 -118L-118 -168L-88 -40L-142 92L-10 58L128 132L92 -20L70 -104L26 -96L18 -130L-20 -130Z" fill="#ff1f4b" stroke="#08050d" stroke-width="10" stroke-linejoin="round"/>
<path d="M-28 -118L-118 -168L-96 -76L-30 -58Z" fill="#ff7a8c"/>
<path d="M-60 30L-26 -60L26 -66L58 60L-8 34Z" fill="#f6f1ff" stroke="#08050d" stroke-width="5" stroke-linejoin="round"/>
<path d="M-24 -44h48v16h-48zM-24 -8h48v16h-48z" fill="#0c0812"/>'''
+''.join(f'<path d="M{x} -500L{x} 24" stroke="#efe6ff" stroke-width="1.6"/>' for x in (-8,-5,-2,1,4,7))
+''.join(f'<path d="M-14 {y}H14" stroke="#7f5a99" stroke-width="2.4"/>' for y in range(-410,-120,29))+'</g>')
# stage floor
A('<path d="M0 948L1920 916V1080H0Z" fill="#0a0610"/><path d="M0 948L1920 916" stroke="#ff1f4b" stroke-width="5" opacity=".7"/>')
# audience
def hand(x,y,s,rot,horns,col):
    if horns: d="M-16 0L-19 -78L-30 -112L-31 -158Q-24 -168 -17 -158L-13 -122L12 -124L17 -160Q25 -168 31 -157L27 -104L17 -76L19 0Z"
    else: d="M-16 0L-18 -78Q-32 -118 -12 -130Q12 -138 27 -118Q32 -96 18 -76L20 0Z"
    A(f'<path transform="translate({x} {y}) rotate({rot}) scale({s})" d="{d}" fill="{col}"/>')
for row,(y,col,n) in enumerate(((1010,"#2a1038",22),(1062,"#12081b",17))):
    for i in range(n):
        x=i*W/(n-1)+R.randint(-26,26)
        A(f'<ellipse cx="{x:.0f}" cy="{y+34}" rx="{R.randint(36,50)}" ry="{R.randint(44,58)}" fill="{col}"/>')
        if R.random()<.55: hand(round(x+30),y+30,round(R.uniform(.75,1.15),2),R.randint(-16,16),R.random()<.65,col)
    A(f'<rect y="{y+36}" width="{W}" height="200" fill="{col}"/>')
# splatters and lightning bolts
def splat(cx,cy,r,col,n=9):
    p=[]
    for i in range(n*2):
        a=math.pi*i/n; k=r*(R.uniform(.9,1.9) if i%2 else R.uniform(.45,.62)); p.append(f"{cx+k*math.cos(a):.0f} {cy+k*math.sin(a)*.8:.0f}")
    A(f'<path d="M{"L".join(p)}Z" fill="{col}"/>')
    for _ in range(14):
        a=R.uniform(0,6.28);k=r*R.uniform(1.5,2.6);A(f'<circle cx="{cx+k*math.cos(a):.0f}" cy="{cy+k*math.sin(a)*.8:.0f}" r="{R.uniform(2,8):.1f}" fill="{col}"/>')
splat(80,140,88,"#c8143a"); splat(1870,220,70,"#c8143a")
for t in ("translate(1450 250) rotate(18)","translate(330 40) rotate(-28) scale(.7)"):
    A(f'<path transform="{t}" d="M30 0L-34 92L-4 86L-40 190L44 66L12 74L58 -4Z" fill="#ff1f4b" stroke="#08050d" stroke-width="7" stroke-linejoin="round"/>')
A(f'<rect width="{W}" height="{H}" fill="url(#side)"/></svg>')
os.makedirs('public/art',exist_ok=True); open('public/art/stage.svg','w').write('\n'.join(o))
