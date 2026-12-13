"""Small reproducible document fixtures for Jiandu's import checks."""
from pathlib import Path
from docx import Document
from pptx import Presentation
from pptx.util import Inches,Pt
from pptx.dml.color import RGBColor
p=Path(__file__).resolve().parent/'imports';p.mkdir(exist_ok=True,parents=True)
intro='A river runs through the city.'
closing='The bank of the river is green.'
(p/'sample.txt').write_text(intro+'\r\n\r\n'+closing+'\n在河岸边读书。', encoding='utf-8-sig')
(p/'gbk.txt').write_bytes('一条河流经过城市。'.encode('gbk'))
d=Document();d.add_heading('A walk along the river',level=1)
a=d.add_paragraph(); a.add_run('A river ');a.add_run('runs').bold=True;a.add_run(' through the city.')
d.add_paragraph(closing);d.add_paragraph('在河岸边读书。');d.save(p/'sample.docx')
prs=Presentation();prs.slide_width=Inches(13.333);prs.slide_height=Inches(7.5)
for n, line in enumerate([intro,closing],1):
    slide=prs.slides.add_slide(prs.slide_layouts[6]); fill=slide.background.fill;fill.solid();fill.fore_color.rgb=RGBColor.from_string('F7F6EF')
    for content,y,size,color,font in [(f'RIVER JOURNAL    /    0{n}',1.65,17,'AD522F','Arial'),(line,2.55,44,'164E40','Georgia'),('Field notes from a walk through town',4.45,21,'49695F','Arial')]:
        box=slide.shapes.add_textbox(Inches(.95), Inches(y), Inches(11.5), Inches(1.35));tf=box.text_frame;tf.word_wrap=True
        para=tf.paragraphs[0];para.text=content;para.font.name=font;para.font.size=Pt(size);para.font.color.rgb=RGBColor.from_string(color)
prs.save(p/'sample.pptx')
