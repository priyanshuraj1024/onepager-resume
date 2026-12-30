"""Downloads open-licensed fonts, cuts them to Latin + symbols and writes small TTFs.
The same TTF is used on screen and inside the PDF, so both match exactly.
Usage: python3 scripts/build_fonts.py <work dir> public/fonts"""
import sys, os, json, urllib.request, urllib.parse, concurrent.futures as cf
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
W, OUT = sys.argv[1], sys.argv[2]
os.makedirs(W, exist_ok=True); os.makedirs(OUT, exist_ok=True)
G = 'https://raw.githubusercontent.com/google/fonts/main/'
V = {  # variable: id -> (dir, roman, italic, regular weight, bold weight)
 'source-sans': ('ofl/sourcesans3','SourceSans3[wght].ttf','SourceSans3-Italic[wght].ttf',400,700),
 'source-serif': ('ofl/sourceserif4','SourceSerif4[opsz,wght].ttf','SourceSerif4-Italic[opsz,wght].ttf',400,700),
 'inter': ('ofl/inter','Inter[opsz,wght].ttf','Inter-Italic[opsz,wght].ttf',400,700),
 'roboto': ('ofl/roboto','Roboto[wdth,wght].ttf','Roboto-Italic[wdth,wght].ttf',400,700),
 'open-sans': ('ofl/opensans','OpenSans[wdth,wght].ttf','OpenSans-Italic[wdth,wght].ttf',400,700),
 'eb-garamond': ('ofl/ebgaramond','EBGaramond[wght].ttf','EBGaramond-Italic[wght].ttf',400,700),
 'crimson': ('ofl/crimsonpro','CrimsonPro[wght].ttf','CrimsonPro-Italic[wght].ttf',400,700),
 'nunito-sans': ('ofl/nunitosans','NunitoSans[YTLC,opsz,wdth,wght].ttf','NunitoSans-Italic[YTLC,opsz,wdth,wght].ttf',400,700),
 'libre-franklin': ('ofl/librefranklin','LibreFranklin[wght].ttf','LibreFranklin-Italic[wght].ttf',400,700),
}
S = {  # static: id -> (dir, prefix)
 'lato': ('ofl/lato','Lato'), 'fira-sans': ('ofl/firasans','FiraSans'),
 'plex-sans': ('ofl/ibmplexsans',None), 'plex-serif': ('ofl/ibmplexserif','IBMPlexSerif'),
 'pt-serif': ('ofl/ptserif',None), 'carlito': ('ofl/carlito','Carlito'),
 'arimo': ('ofl/arimo',None), 'tinos': ('ofl/tinos','Tinos'),
 'libre-baskerville': ('ofl/librebaskerville',None),
}
V['arimo']=('ofl/arimo','Arimo[wght].ttf','Arimo-Italic[wght].ttf',400,700); del S['arimo']
V['plex-sans']=('ofl/ibmplexsans','IBMPlexSans[wdth,wght].ttf','IBMPlexSans-Italic[wdth,wght].ttf',400,700); del S['plex-sans']
V['libre-baskerville']=('ofl/librebaskerville','LibreBaskerville[wght].ttf','LibreBaskerville-Italic[wght].ttf',400,700); del S['libre-baskerville']
UN = list(range(0x20,0x7f))+list(range(0xa0,0x180))+[0x192,0x218,0x219,0x21a,0x21b,0x2bc,0x2c6,0x2dc,0x2010,0x2011,0x2012,0x2013,0x2014,0x2015,0x2018,0x2019,0x201a,0x201c,0x201d,0x201e,0x2022,0x2026,0x2030,0x2032,0x2033,0x2039,0x203a,0x2044,0x20ac,0x20b9,0x2122,0x2190,0x2191,0x2192,0x2193,0x2212,0x2248,0x2260,0x2264,0x2265,0x25aa,0x25cf,0x25e6,0x2212,0xd7]
def get(d,f):
    p=os.path.join(W,f)
    if not os.path.exists(p):
        with urllib.request.urlopen(G+d+'/'+urllib.parse.quote(f),timeout=60) as r: b=r.read()
        open(p,'wb').write(b)
    return p
def cut(font,name):
    o=subset.Options(); o.layout_features=['kern','mark','mkmk']; o.hinting=False; o.notdef_outline=True; o.name_IDs=['*']; o.drop_tables+=['DSIG','STAT','MVAR','HVAR','avar','gasp']
    s=subset.Subsetter(o); s.populate(unicodes=UN); s.subset(font); font.flavor=None; font.save(os.path.join(OUT,name)); 
def one(a):
    id,style=a
    try:
        if id in V:
            d,r,i,wr,wb=V[id]; f=TTFont(get(d,i if 'i' in style else r))
            axes={x.axisTag:x.defaultValue for x in f['fvar'].axes}; axes['wght']=wb if 'b' in style else wr
            if 'opsz' in axes: axes['opsz']=max(14,axes['opsz']) if id=='inter' else 11
            f=instancer.instantiateVariableFont(f,axes)
        else:
            d,p=S[id]; n={'r':'Regular','b':'Bold','i':'Italic','bi':'BoldItalic'}[style]
            if id=='pt-serif': n={'r':'PT_Serif-Web-Regular','b':'PT_Serif-Web-Bold','i':'PT_Serif-Web-Italic','bi':'PT_Serif-Web-BoldItalic'}[style]
            else: n=p+'-'+n
            f=TTFont(get(d,n+'.ttf'))
        cut(f,f'{id}-{style}.ttf'); return None
    except Exception as e: return f'{id}-{style}: {type(e).__name__} {e}'
if __name__=='__main__':
    for id,t in list(V.items()):  # fetch each source once before the workers start
        for f in t[1:3]:
            try: get(t[0],f)
            except Exception as e: print('fetch',id,f,e)
    with cf.ProcessPoolExecutor() as ex:
        for e in ex.map(one,[(i,s) for i in [*V,*S] for s in ('r','b','i','bi')]):
            if e: print(e)

def latin_modern(src='/usr/share/texmf/fonts/opentype/public/lm'):
    """Latin Modern (the font LaTeX resumes use) ships as CFF; convert outlines to TrueType."""
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    from fontTools.ttLib import newTable
    for name,file in {'r':'lmroman10-regular','b':'lmroman10-bold','i':'lmroman10-italic','bi':'lmroman10-bolditalic','sc':'lmromancaps10-regular'}.items():
        f=TTFont(f'{src}/{file}.otf'); gs=f.getGlyphSet(); order=f.getGlyphOrder(); gl={}
        for g in order:
            p=TTGlyphPen(gs); gs[g].draw(Cu2QuPen(p,0.6,reverse_direction=True)); gl[g]=p.glyph()
        f['loca']=newTable('loca'); t=f['glyf']=newTable('glyf'); t.glyphOrder=order; t.glyphs=gl
        for g in order: gl[g].recalcBounds(t)
        f['hmtx'].metrics={g:(f['hmtx'][g][0],getattr(gl[g],'xMin',0)) for g in order}
        m=f['maxp']; m.tableVersion=0x00010000
        for k in ('maxZones','maxTwilightPoints','maxStorage','maxFunctionDefs','maxInstructionDefs','maxStackElements','maxSizeOfInstructions','maxComponentElements','maxPoints','maxContours','maxCompositePoints','maxCompositeContours','maxComponentDepth'): setattr(m,k,0)
        m.maxZones=1; del f['CFF ']; f['post'].formatType=3.0; f.sfntVersion='\x00\x01\x00\x00'
        if 'VORG' in f: del f['VORG']
        cut(f,f'latin-modern-{name}.ttf')
if __name__=='__main__': latin_modern()

def normalise():
    """Same ascent/descent in every table, so browsers on every OS place the baseline identically."""
    import glob
    for p in glob.glob(OUT+'/*.ttf'):
        f=TTFont(p); h,o=f['hhea'],f['OS/2']; h.lineGap=0
        o.sTypoAscender,o.sTypoDescender,o.sTypoLineGap=h.ascent,h.descent,0; o.usWinAscent,o.usWinDescent=h.ascent,-h.descent
        f.save(p)
if __name__=='__main__': normalise()
