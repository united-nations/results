"""Read a .docx body as ('p', style, text) and ('t', rows) items, stdlib only.
Charts inside cells become {{chart:<json>}} with their cached series."""
import sys, json, zipfile, posixpath, xml.etree.ElementTree as ET
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
C='{http://schemas.openxmlformats.org/drawingml/2006/chart}'
R='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
PR='{http://schemas.openxmlformats.org/package/2006/relationships}'
class Doc:
    def __init__(s,path):
        s.z=zipfile.ZipFile(path)
        rels=ET.fromstring(s.z.read('word/_rels/document.xml.rels'))
        s.rels={r.get('Id'):r.get('Target') for r in rels.findall(PR+'Relationship')}
    def chart(s,rid):
        t=posixpath.normpath(posixpath.join('word',s.rels[rid]))
        x=ET.fromstring(s.z.read(t)); series=[]
        for ser in x.iter(C+'ser'):
            name=''.join(v.text or '' for v in ser.iter(C+'v') if v in list(ser.find(C+'tx').iter(C+'v'))) if ser.find(C+'tx') is not None else ''
            def pts(tag):
                el=ser.find(tag)
                if el is None: return []
                out={}
                for pt in el.iter(C+'pt'):
                    v=pt.find(C+'v'); out[int(pt.get('idx'))]=v.text if v is not None else None
                n=max(out)+1 if out else 0
                return [out.get(i) for i in range(n)]
            fc=ser.find(C+'val/'+C+'numRef/'+C+'numCache/'+C+'formatCode')
            # Data labels as printed: a hand-typed label wins over the bar
            # value; a label number format wins over the cache format.
            labels={}; lfmt=None
            dl=ser.find(C+'dLbls')
            if dl is not None:
                nf=dl.find(C+'numFmt')
                if nf is not None: lfmt=nf.get('formatCode')
                A='{http://schemas.openxmlformats.org/drawingml/2006/main}'
                for d in dl.findall(C+'dLbl'):
                    tx=d.find(C+'tx')
                    if tx is not None:
                        t=''.join(e.text or '' for e in tx.iter(A+'t')).strip()
                        if t: labels[int(d.find(C+'idx').get('val'))]=t
            series.append(dict(name=name,cat=pts(C+'cat'),val=pts(C+'val'),format=fc.text if fc is not None else None,labelFormat=lfmt,labels=labels))
        return dict(part=t,series=series)
    def ptext(s,p):
        out=[]
        for el in p.iter():
            if el.tag==W+'t': out.append(el.text or '')
            elif el.tag==W+'tab': out.append('\t')
            elif el.tag in(W+'br',W+'cr'): out.append('\n')
            elif el.tag==C+'chart': out.append('{{chart:'+json.dumps(s.chart(el.get(R+'id')))+'}}')
        return ''.join(out)
    def celltext(s,tc):
        parts=[]
        for el in tc:
            if el.tag==W+'p': parts.append(s.ptext(el))
            elif el.tag==W+'tbl':
                for row in s.table(el): parts.append(' | '.join(row))
        return '\n'.join(parts).strip()
    def table(s,tbl):
        rows=[]
        for tr in tbl.findall(W+'tr'):
            row=[]
            for tc in tr.findall(W+'tc'):
                pr=tc.find(W+'tcPr'); span=1; vm=None
                if pr is not None:
                    g=pr.find(W+'gridSpan')
                    if g is not None: span=int(g.get(W+'val'))
                    v=pr.find(W+'vMerge')
                    if v is not None: vm=v.get(W+'val') or 'cont'
                txt=s.celltext(tc)
                if vm=='cont' and not txt: txt='^'
                row.append(txt); row.extend(['<']*(span-1))
            rows.append(row)
        return rows
    def read(s):
        root=ET.fromstring(s.z.read('word/document.xml')); items=[]
        for el in root.find(W+'body'):
            if el.tag==W+'p': items.append(('p',(el.find(W+'pPr/'+W+'pStyle').get(W+'val') if el.find(W+'pPr/'+W+'pStyle') is not None else ''),s.ptext(el)))
            elif el.tag==W+'tbl': items.append(('t',s.table(el)))
        return items
def read(path): return Doc(path).read()
if __name__=='__main__':
    for it in read(sys.argv[1]):
        if it[0]=='p':
            if it[2].strip(): print(f'[{it[1]}] {it[2]}')
        else:
            print('<<TABLE')
            for r in it[1]: print('  | '+' | '.join(c.replace('\n',' / ') for c in r))
            print('TABLE>>')
