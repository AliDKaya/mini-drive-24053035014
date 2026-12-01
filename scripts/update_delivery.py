from pathlib import Path
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
root=Path(__file__).resolve().parent.parent
url='https://mini-drive-24053035014.vercel.app/'
path=root/'teslim/Mini_Drive_Odev_Yanitlari.docx'
doc=Document(path)
for i,p in enumerate(doc.paragraphs):
 if p.text.startswith('5)'):
  answer=doc.paragraphs[i+1]
  for child in list(answer._p):
   if child.tag != qn('w:pPr'):answer._p.remove(child)
  link=OxmlElement('w:hyperlink');rid=doc.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True);link.set(qn('r:id'),rid)
  run=OxmlElement('w:r');t=OxmlElement('w:t');t.text=url;run.append(t);link.append(run);answer._p.append(link)
  break
else:raise RuntimeError('5. madde bulunamadı; belge değiştirilmedi.')
doc.save(path)
(root/'teslim/Mini_Drive_Odev_Yanitlari.txt').write_text('\n\n'.join(''.join(p._p.xpath('.//w:t/text()')) for p in doc.paragraphs),encoding='utf-8')
readme=root/'README.md';text=readme.read_text(encoding='utf-8');text=text.replace('Canlı adres: Henüz yayınlanmadı.',f'Canlı adres: {url}');readme.write_text(text,encoding='utf-8')
print('Verified production URL inserted. Other document content preserved.')
