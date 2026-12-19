"""Generate synthetic papers under the output directory. Requires ReportLab and Pillow."""
import sys,os
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pdfencrypt import StandardEncryption
from PIL import Image,ImageDraw
os.makedirs(sys.argv[1],exist_ok=True)
os.chdir(sys.argv[1])
im=Image.new('RGB',(800,320),'#eef5ed')
d=ImageDraw.Draw(im)
for j in range(15):
 x=25+j*50
 d.rectangle([x,290-(j*79%242),x+34,300],fill='#527c68')
im.save('figure.png')
def make(filename,n,encrypt=None):
 c=Canvas(filename,pagesize=(600,800),encrypt=encrypt,invariant=True)
 for i in range(1,n+1):
  if i!=2 and filename!='scan.pdf':
   c.setFont('Helvetica-Bold',20);c.drawString(32,750,'Transport through a heated surface')
   c.setFont('Times-Roman',13)
   for x,w in [(32,'Temperature'),(320,'Pressure')]:
    c.drawString(x,700,w+' was measured at the inlet.')
    for j,v in enumerate(['Two independent sensors recorded the signal.', 'A layer of scale changed the heat transfer.', 'The team repeated the experiment twice.', 'Flow remained stable throughout the trial.']):
     c.drawString(x,678-18*j,v)
    c.drawString(x,580,'Q = m c (T'+chr(178)+' - T'+chr(185)+')')
   c.drawString(40,140,'Local-only fixture  ·  Page '+str(i))
  c.drawImage('figure.png',32,260,width=535,height=215)
  c.showPage()
 c.save()
make('research.pdf',32);make('scan.pdf',1)
make('locked.pdf',1,StandardEncryption('',ownerPassword='owner',canCopy=0))
make('password.pdf',1,StandardEncryption('test'))
