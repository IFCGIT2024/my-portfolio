"""Mask UV pigments and shell aperture coordinates. Uses one cell of the shared atlas."""
import numpy as np
from PIL import Image, ImageDraw

def openings():
    # centers and radii on a circular parameterization of the mask
    for s in (-1,1):
        yield (.39*s,.155-s*.012,.177,.132,32,'eye')
        for a,b in [(.165,.722),(.165,.553),(.38,.505),(.591,.573),(.685,.43),
                     (.803,.287),(.781,-.135),(.795,-.278),(.16,-.33),
                     (.137,-.524),(.364,-.501),(.58,-.449),
                     (.249,-.695),(.467,-.646),(.128,-.835)]:
            w=.044 if a<.65 else .037
            yield a*s,b,w,.036 if a<.65 else .032,10,'vent'
        yield (.109*s,-.201,.048,.036,10,'nostril')

def paint(image):
    rs=np.random.default_rng(830)
    def noise(size):
        return np.asarray(Image.fromarray(rs.normal(size=(size,size)).astype('f')).resize((512,512),Image.Resampling.BICUBIC))
    y,x=np.mgrid[0:512,0:512]/511
    a,b=(2*x-1)/.964,(1-2*y)/.964
    r2=a*a+b*b
    n1,n2,n3,n4,n5=noise(6),noise(15),noise(43),noise(111),noise(512)
    wear=.45*n1+.34*n2+.21*n3+.2*n4+.13*n5
    hairline=Image.new('L',(512,512))
    red=Image.new('L',(512,512))
    def point(p):return (255.5+246*p[0],255.5-246*p[1])
    def poly(pts,c=255):ImageDraw.Draw(red).polygon([point(p) for p in pts],c)
    poly([(-.46,.41),(-.008,.283),(.414,.39),(-.015,.37)])
    for h in (-1,1):
        poly([(.279*h,-.038),(.546*h,-.31),(.552*h,-.391),(.494*h,-.336)])
    poly([(.286,.994),(.458,.917),(.239,.542),(.281,.752)],228)
    poly([(.477,.808),(.512,.782),(.382,.61)],167)
    draw=ImageDraw.Draw(hairline)
    for j in range(195):
        xi,yi=rs.uniform(-1,1,2)
        l=rs.normal()*.02
        dx,dy=l*.33+rs.normal()*.013,l*2.48
        draw.line([point((xi,yi)),point((xi+dx*.76,yi+dy*.69)),point((xi+dx,yi+dy))],int(rs.integers(30,150)),width=1)
    for pts in [[(.374,.94),(.308,.79),(.321,.747),(.273,.664),(.245,.547),(.192,.465)],
                [(.392,.894),(.35,.789),(.39,.802),(.297,.7)],
                [(-.78,-.55),(-.614,-.32),(-.633,-.281),(-.52,-.08),(-.518,-.029)],
                [(.65,.219),(.73,.174),(.757,.182),(.85,.078),(.934,.078),(.99,.068)]]:
        draw.line([point(p) for p in pts],222,width=2)
    # Worn cream paint layered over resin. A thin darker ring around each opening
    # keeps its shape readable when distant geometry is simplified.
    tone=.98 + .098*wear + .026*n5 - .11*r2 - .12*(1-b)*.5
    tone-=.34*np.exp(-((r2-.99)/.055)**2)
    tone+=.1*np.exp(-((r2-.91)/.046)**2)
    tone-=.13*np.maximum(0,-n2-.6)
    for u,v,rx,ry,_,style in openings():
        d=((a-u)/rx)**2+((b-v)/ry)**2
        if style=='eye':
            tone-=.75*np.exp(-d/1.6)
            tone-=.27*np.exp(-((d-1)/.8)**2)
            tone+=.14*np.exp(-((d-3.0)/1.5)**2)
        else:
            tone-=.6*np.exp(-d/1.14)
            tone+=.1*np.exp(-((d-2.1)/.8)**2)
    tone-=.4*np.exp(-((abs(a)-.185)/.066)**2-((b+.086)/.172)**2)
    tone-=.31*np.exp(-(a/.15)**2-((b+.26)/.04)**2)
    tone+=.09*np.exp(-(a/.074)**2-(b/.29)**2)
    tone+=.11*np.exp(-((b-.345-.15*abs(a))/.054)**2-(a/.47)**2)
    tone-=.32*np.maximum(0,n3*.58+n4*.44+n5*.26-.77)
    tone+=.12*np.maximum(0,-n5-1.4)
    t=np.asarray(red)[...,None]/255
    t*=np.clip(1.36+.32*n4[...,None]+.39*n5[...,None]+.19*n3[...,None],0,1)
    rgb=tone[...,None]*((1-t)*[202,189,148]+t*[139,28,19])
    rgb-=np.maximum(0,wear-.27)[...,None]*[13,24,30]
    rgb*=1-.85*np.asarray(hairline)[...,None]/255
    stain=np.exp(-((a-.335)/.11)**2-((b-.89)/.21)**2)*np.clip(.65+wear*.45,0.,1.)
    rgb-=stain[...,None]*[86,145,116]
    # A strip of mottled skin and dark inset paint in the free corners.
    strip=.86+.12*n3+.11*n4+.124*n5-.18*np.clip(n2+.4,0,1)
    rgb[:64,:64]=strip[:64,:64,None]*[74,53,41]
    rgb[-64:,:64]=strip[-64:,:64,None]*[8,6,7]
    rgb[-64:,-64:]=strip[-64:,-64:,None]*[67,48,35]
    tile=Image.fromarray(np.uint8(rgb.clip(0,255)))
    image.paste(tile,(1536,512))
