import re,sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
src=open(sys.argv[1],encoding='utf-8').read()
bits=re.search(r'FONT: str = "([^"]*)"',src)[1]
U=100
def glyph(cells):
    p=TTGlyphPen(None)
    for x,y,w in cells:
        a,b,c,d=x*U,y*U,(x+w)*U,(y+1)*U
        p.moveTo((a,b));p.lineTo((a,d));p.lineTo((c,d));p.lineTo((c,b));p.closePath()
    return p.glyph()
def runs(rows,base):
    out=[]
    for j,r in enumerate(rows):
        i=0
        while i<len(r):
            if r[i]:
                k=i
                while k<len(r) and r[k]:k+=1
                out.append((i,base-j,k-i));i=k
            else:i+=1
    return out
def build(name,gl,asc,desc,out):
    order=['.notdef']+[g for g in gl]
    fb=FontBuilder((asc+desc)*U,isTTF=True)
    fb.setupGlyphOrder(order)
    cm={};G={'.notdef':glyph([])};M={'.notdef':(300,0)}
    for g,(chars,cells,adv) in gl.items():
        for c in chars:cm[ord(c)]=g
        G[g]=glyph(cells);M[g]=(adv*U,min([c[0] for c in cells],default=0)*U)
    fb.setupCharacterMap(cm);fb.setupGlyf(G);fb.setupHorizontalMetrics(M)
    fb.setupHorizontalHeader(ascent=asc*U,descent=-desc*U)
    fb.setupNameTable({'familyName':name,'styleName':'Regular'})
    fb.setupOS2(sTypoAscender=asc*U,sTypoDescender=-desc*U,sTypoLineGap=0,usWinAscent=asc*U,usWinDescent=desc*U)
    fb.setupPost();fb.font.flavor='woff2';fb.save(out)
D='0123456789abcdefghijklmnopqrstuv'
gl={'space':(' \xa0',[],3)}
for c in range(33,127):
    rows=[[D.index(ch)>>x&1 for x in range(5)] for ch in bits[(c-32)*8:(c-32)*8+8]]
    w=max([x+1 for r in rows for x in range(5) if r[x]],default=0)
    if not w:continue
    ch=chr(c);chars=ch+(ch.upper() if ch.isalpha() else '')+('\u2019' if ch=="'" else '')
    gl['u%02x'%c]=(chars,runs(rows,5),w+1)
build('twm',gl,6,2,sys.argv[2]+'/pixel.woff2')
