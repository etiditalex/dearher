"""Rebuild the Founder Edition from OOXML. Requires Pillow and the source fonts."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from html import escape
from PIL import ImageFont
import json, re, sys, hashlib

root = Path(__file__).resolve().parents[1]
app = root / 'app'
source = Path(sys.argv[1]) if len(sys.argv)>1 else root/'source.pptx'
z = ZipFile(source)
book = json.loads((app/'book.json').read_text(encoding='utf8'))
def xml(path):
    x = ET.fromstring(z.read(path))
    for n in x.iter():
        n.tag = n.tag.split('}')[-1]
    return x

rels = {r.get('Id'):r.get('Target') for r in xml('ppt/_rels/presentation.xml.rels')}
pres = xml('ppt/presentation.xml')
order = [int(re.search(r'slide(\d+)\.xml',rels[x.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')])[1])-1 for x in pres.find('sldIdLst')]
assert sorted(order)==list(range(len(book))) and len(book)==69
def pt(n):
    return round(int(n)/12700,3)
def color(n):
    c = n.find('solidFill/srgbClr') if n is not None else None
    return '#'+c.get('val') if c is not None else 'none'

W,H = map(pt,[pres.find('sldSz').get(k) for k in ('cx','cy')])
pages=[None]*69
total=0
for number,idx in enumerate(order,1):
    slide=xml(f'ppt/slides/slide{idx+1}.xml')
    bg= color(slide.find('cSld/bg/bgPr'))
    parts=[f'<rect width="{W}" height="{H}" fill="{bg if bg!="none" else "#ffffff"}"/>']
    prompts=[]
    petals=[]
    for n in slide.find('cSld/spTree'):
        if n.tag in ('nvGrpSpPr','grpSpPr'): continue
        assert n.tag in ('sp','pic')
        sp=n.find('spPr')
        tr=sp.find('xfrm')
        x,y,w,h=[pt(k) for child in tr for k in child.attrib.values()]
        if n.tag=='pic':
            rel=xml(f'ppt/slides/_rels/slide{idx+1}.xml.rels')
            path=next(r.get('Target').split('/')[-1] for r in rel if r.get('Type').endswith('/image'))
            assert re.fullmatch('image[1-4].png',path)
            assert z.read('ppt/media/'+path)==(root/'public'/path).read_bytes()
            parts.append(f'<image href="/{path}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="none"/>')
            continue
        ln=sp.find('ln')
        style=f'fill="{color(sp)}" stroke="{color(ln)}" stroke-width="{pt(ln.get("w","0")) if ln is not None else 0}"'
        if sp.find('prstGeom').get('prst')=='ellipse':
            cx,cy=round(x+w/2,3),round(y+h/2,3)
            angle=int(tr.get('rot',0))/60000
            el=f'<ellipse cx="{cx}" cy="{cy}" rx="{w/2}" ry="{h/2}" transform="rotate({angle} {cx} {cy})" {style}/>'
            parts.append(el)
            petals.append(el)
        elif color(sp)!='none' or color(ln)!='none':
            parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" {style}/>')
        paras=n.findall('txBody/p')
        texts=[''.join(t.text or '' for t in para.iter('t')).strip() for para in paras]
        for text in filter(bool,texts):
            if text.startswith('PURPOSE  /'):
                assert int(text.split()[-1])==number
            elif not text.startswith('D E A R  H E R   /'):
                prompts.append(text)
        if not any(texts):continue
        inset=pt(n.find('txBody/bodyPr').get('lIns',0))
        x+=inset
        w-=2*inset
        lines=[]
        for para in paras:
            pr=para.find('pPr')
            if pr is None:pr=ET.Element('pPr')
            fmt=para.find('r/rPr')
            if fmt is None:fmt=pr.find('defRPr')
            font=fmt.find('latin').get('typeface')
            bold=fmt.get('b')=='1'
            size=int(fmt.get('sz'))/100
            family=font.lower()+('b' if bold else '')+'.ttf'
            face=ImageFont.truetype(family,round(size*8))
            measure=lambda s:face.getlength(s)/8
            value=''.join('\n' if t.tag=='br' else t.text or '' for t in para.iter() if t.tag in ('br','t'))
            for segment in value.splitlines():
                line=''
                for token in re.findall(r'\S+\s*',segment):
                    if line and measure((line+token).rstrip())>w:
                        lines.append([line.rstrip(),measure(line.rstrip()),size,font,bold,color(fmt),pr.get('algn'),0])
                        line=''
                    line+=token
                if line:lines.append([line.rstrip(),measure(line.rstrip()),size,font,bold,color(fmt),pr.get('algn'),0])
            gap=pr.find('spcAft/spcPts')
            if gap is not None:lines[-1][-1]=int(gap.get('val'))/100
        height=sum(row[2]*1.19+row[-1] for row in lines)
        scale=min(1,h/height)
        if scale<.89:print('Fit',number, texts[0][:25], round(scale,2))
        for line,length,size,font,bold,fill,align,gap in lines:
            size*=scale
            length=round(min(w,length*scale),3)
            left=round(x+((w-length)/2 if align=='ctr' else 0),3)
            family=font+(',serif' if font=='Georgia' else ',Arial,sans-serif')
            parts.append(f'<text x="{left}" y="{round(y+size*.97,3)}" font-family="{family}" font-size="{round(size,3)}" font-weight="{700 if bold else 400}" fill="{fill}" xml:space="preserve" textLength="{length}" lengthAdjust="spacingAndGlyphs">{escape(line)}</text>')
            y+=size*1.19+gap*scale
    if petals:
        assert idx==24 and len(petals)==37
        (app/'mandala.json').write_text(json.dumps(''.join(petals)),encoding='utf8')
    assert prompts==book[idx],(number,prompts,book[idx])
    total+=len(prompts)
    pages[idx]=''.join(parts)
out=dict(source=hashlib.sha256(source.read_bytes()).hexdigest(),order=order,viewBox=f'0 0 {W} {H}',pages=pages)
(app/'founder.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('Verified',len(order),'pages,',total,'content blocks and all original photos')


