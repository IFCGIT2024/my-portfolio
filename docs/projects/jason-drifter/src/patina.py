"""Stylized material for the cosmetic prop. Color contrast survives minification."""
import numpy as np
from PIL import Image,ImageDraw
def patina(img):
 r=np.random.default_rng(53);y,x=np.mgrid[:512,:512]/511.
 def cloud(a,b):
  return np.array(Image.fromarray(r.normal(size=(a,b)).astype('f')).resize((512,512),Image.Resampling.BICUBIC))
 pat=cloud(17,7)*.7+cloud(44,13)*.36+cloud(200,64)*.18
 dents=cloud(91,170)
 value=126+33*np.cos(20*y+2*x)+12*np.cos(x*14)+7*cloud(4,380)+11*pat+4*dents
 value+=np.where(x>.62,53,0)+19*np.exp(-((x-.65)*120)**2)
 grime=np.clip((pat-.28)*.56+np.maximum(0,.27-y)*2.7,0,.8)
 color=value[:,:,None]*[.90,.985,1.035]
 color=color*(1-grime[:,:,None])+grime[:,:,None]*np.array([85,57,47])
 tile=Image.fromarray(np.uint8(np.clip(color,0,255)))
 d=ImageDraw.Draw(tile)
 for i in range(107):
  a,b=r.integers(0,512,2);d.line((a,b,a+r.integers(-5,7),b+r.integers(4,57)),fill=('#a6adae','#c0c5c8','#5f6566')[i%3])
 img.paste(tile,(1024,1024))
