"""Reintegrate the worn fabric after reviewing the first painted pass."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
OPTIONS={
    'aging':(.45,.34,.39,.71, (63,32,23),.44),
    'patina':(.24,.19,.24,.63, (38,23,18),.26),
    'contrast':(.62,.62,.48,.80, (49,28,18),.77),
}
CHOICE='aging'
def refine(base,which=CHOICE):
    from finish import finish
    b,y,s,d,col,detail=OPTIONS[which]
    def pos(tile):return ((tile%4)*512,(tile//4)*512)
    def get(i):
        x,y=pos(i)
        return np.asarray(base.crop((x,y,x+512,y+512)),dtype='f')
    raw=[get(i) for i in (0,8,8)]
    finish(base,(b,y,s,d))
    for i,fabric in zip((0,15,8),raw):
        # Preserve broad painted light, then recover directional canvas wear.
        grain=fabric-gaussian_filter(fabric,(5,5,0))
        arr=get(i)+grain*detail
        if i==15:arr+=np.array([4.,5.,1.])
        if i==8:arr+=np.array([1.,2.,-1.])
        base.paste(Image.fromarray(np.clip(np.rint(arr),0,255).astype('uint8')),pos(i))
    lining=get(10)
    lining[:67]*=np.array(col)/[134,56,36]
    base.paste(Image.fromarray(np.rint(lining).astype('uint8')),pos(10))
