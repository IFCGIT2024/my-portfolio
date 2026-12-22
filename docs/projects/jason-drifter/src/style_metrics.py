"""Offline bind pose diagnostics. Run inside the decoded v04 build.
PYTHONPATH=. OPENBLAS_NUM_THREADS=1 python -B /path/style_metrics.py /path/to/v03 /path/out
"""
import csv
import math
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.signal import find_peaks
from view import n, rest, dll, ptr
from matched import mesh
from stock_reference import source

H = 1024
REGIONS = dict(head=(.864, 1), shoulders=(.763, .864), torso=(.615, .763),
               hip=(.455, .615), legs=(.16, .455), boots=(0, .16))
VIEWS = dict(front=0, rear=180, rear_oblique=145)
BUILDS = ['Drifter', 'v03', 'v04']


def lab(rgb):
    x = np.asarray(rgb, float)/255.
    x = np.where(x <= .04045, x/12.92, ((x+.055)/1.055)**2.4)
    xyz = x @ np.array([[.4124564,.2126729,.0193339],
                        [.3575761,.7151522,.1191920],
                        [.1804375,.0721750,.9503041]])
    t = xyz / [.95047,1,1.08883]
    d = 6/29
    x,y,z = np.where(t>d**3,np.cbrt(t),t/(3*d*d)+4/29).T
    return np.stack([116*y-16,500*(x-y),200*(y-z)],axis=0).T


def de00(a,b):
    # CIEDE2000, parametric factors all equal to 1
    l = (a[0]+b[0])/2
    c = (np.linalg.norm(a[1:])+np.linalg.norm(b[1:]))/2
    g = .5*(1-math.sqrt(c**7/(c**7+25**7)))
    def polar(v):
        x,y = v[1]*(1+g),v[2]
        return math.hypot(x,y), math.degrees(math.atan2(y,x))%360
    c1,h1 = polar(a)
    c2,h2 = polar(b)
    cp = (c1+c2)/2
    dh = h2-h1
    hp = (h1+h2)/2
    if not c1*c2:
        dh,hp = 0,h1+h2
    elif abs(dh)>180:
        dh -= math.copysign(360,dh)
        hp = (hp+180)%360
    cos = lambda x: math.cos(math.radians(x))
    t = 1-.17*cos(hp-30)+.24*cos(2*hp)+.32*cos(3*hp+6)-.20*cos(4*hp-63)
    dl = (b[0]-a[0])/(1+.015*(l-50)**2/math.sqrt(20+(l-50)**2))
    dc = (c2-c1)/(1+.045*cp)
    dH = 2*math.sqrt(c1*c2)*math.sin(math.radians(dh/2))/(1+.015*cp*t)
    rt = -2*math.sqrt(cp**7/(cp**7+25**7))*math.sin(math.radians(60*math.exp(-((hp-275)/25)**2)))
    return math.sqrt(dl**2+dc**2+dH**2+rt*dc*dH)


def project(model,angle):
    # Encode UV indices in two passes through the existing depth rasterizer.
    # Zero normals leave constant per-channel gain, with no rim light.
    p,no = model.pts(rest)
    z0,z1 = p[:,2].min(),p[:,2].max()
    scale = H/(z1-z0)
    c,s = np.cos(angle),np.sin(angle)
    M = np.array([[-s,c,0],[0,0,1],[c,s,0]]).T
    xyz = (p-[0,0,z1])@M*[scale,-scale,1]+[H/2-.5,-.5,0]
    assert xyz[:,0].min()>0 and xyz[:,0].max()<H and model.uv.min()>=0 and model.uv.max()<=1
    f = np.ascontiguousarray(model.f, dtype='i')
    data = np.column_stack((xyz,no@M,model.uv)).astype('f')
    def draw(texture):
        buf = np.zeros((H,H,3),'uint8')
        depth = np.full((H,H),-999,'f')
        dll.draw(H,H,ptr(buf),ptr(depth),ptr(texture),ptr(data),ptr(f),len(f))
        return buf,depth
    lit,depth = draw(model.tex)
    mask = np.zeros((H,H),'uint8')
    import ctypes
    dll.occlusion(H,H,ptr(lit),ptr(depth),ctypes.c_float(scale),ptr(mask))
    data[:,3:6] = 0
    tex = np.zeros((2048,2048,3),'uint8')
    base = np.arange(2048)
    uv = []
    for axis in [0,1]:
        parts = np.stack((4*(base%64),8*(base//64),np.zeros(2048)),axis=-1)
        tex[:] = parts if axis==0 else parts[:,None]
        out,z = draw(tex)
        assert np.array_equal(z,depth)
        uv.append(np.rint((out[:,:,0]+.5)/(4*.52)).astype(int)
                  +64*np.rint((out[:,:,1]+.5)/(8*.555)).astype(int))
    flat = model.tex[uv[1],uv[0]]
    flat[mask==0] = 0
    return mask>0, flat, lit


def shapes(model,mask):
    p,_ = model.pts(rest)
    height = np.ptp(p[:,2])
    pt = dict(zip(n,rest[:,:3,3]))
    def span(a,b):
        return np.linalg.norm(pt[a]-pt[b])/height
    stats = dict(height_units=height, crown_to_neck_joint=(p[:,2].max()-pt['neck_0'][2])/height,
                 neck_to_head_joint=span('neck_0','head'), shoulder_joints=span('arm_upper_L','arm_upper_R'),
                 neck_to_pelvis=span('neck_0','pelvis'), upper_arm=span('arm_upper_L','arm_lower_L'),
                 lower_arm=span('arm_lower_L','hand_L'), thigh=span('leg_upper_L','leg_lower_L'),
                 shin=span('leg_lower_L','ankle_L'))
    y = 1-(np.arange(H)+.5)/H
    def band(a,b):
        return (y>=a)&(y<b)
    def width(a,b,central=False):
        rows = mask[band(a,b)]
        if central:
            return np.median(sum((~k).argmax(1) for k in
                              (rows[:,H//2:],rows[:,:H//2][:,::-1])))/H
        return np.median(H-rows.argmax(1)-rows[:,::-1].argmax(1))/H
    stats.update(shoulder=width(.79,.82),hip_central=width(.54,.58,True),
                 head=width(.916,.944),neck_envelope=width(.870,.886),
                 single_boot=mask[band(.035,.065)].sum(1).mean()/(2*H),
                 occupied=mask.mean(),mirror_disagreement=(mask!=mask[:,::-1]).mean())
    stats['shoulder_hip'] = stats['shoulder']/stats['hip_central']
    for name,k in [('left',mask[:,:H//2][:,::-1]),('right',mask[:,H//2:])]:
        rows = k[band(.59,.70)]
        inner_gap = H//2-rows[:,::-1].argmax(1)-rows.sum(1)
        stats[name+'_arm_gap'] = inner_gap.mean()/H
        stats[name+'_gap_rows'] = (inner_gap>=H/128).mean()
    stats.update({'width_'+str(i):width(i/100-.005,i/100+.005) for i in range(5,100,5)})
    return stats


def measures(mask,rgb,h):
    k = H//h
    def pool(a):
        return a.reshape(h,k,h,k,-1).mean((1,3))
    coverage = pool(mask)[:,:,0]
    solid = coverage>=.5
    image = pool(rgb)/np.maximum(coverage[:,:,None],1e-9)
    L = lab(image)[:,:,0]
    heights = 1-(np.arange(h)+.5)/h
    # Match the same narrow central strip at each distance.
    strip = abs((np.arange(h)+.5)/h-.5)<.045
    trace = np.ma.median(np.ma.array(L[:,strip], mask=~solid[:,strip]),axis=1).filled(np.nan)
    ok = np.isfinite(trace)
    trace = np.interp(np.arange(h),np.flatnonzero(ok),trace[ok])
    trace = ndi.gaussian_filter1d(trace,max(.5,.006*h))
    peaks = find_peaks(-trace,prominence=5,distance=max(1,.025*h))[0]
    for name,(a,b) in REGIONS.items():
        rows = (heights>=a)&(heights<b)
        region = solid & rows[:,None]
        colors = L[region]
        edges = np.concatenate([abs(np.diff(L,axis=0))[region[:-1] & region[1:]],
                                abs(np.diff(L,axis=1))[region[:,:-1] & region[:,1:]]])
        yield dict(region=name,occupied=region.sum()/(h*rows.sum()),mean_L=colors.mean(),
                   dark=(colors<30).mean(),mid=((colors>=30)&(colors<65)).mean(),
                   high=(colors>=65).mean(),edge_p90=np.percentile(edges,90),
                   edge_density=(edges>=8).mean(),central_valleys=int(rows[peaks].sum()))


def palette(model,label):
    # Sample the interior of the source colour tiles directly. Equal texel weight.
    stock = label=='Drifter'
    atlas = {0:'upper',1:'lower',2:'hair',3:'teeth',4:'head',5:'eyes'} if stock else {
        0:'coat',2:'shirt',3:'trousers',7:'mask',8:'sleeve_collar',15:'yoke'}
    m,t = (3,682) if stock else (4,512)
    for i,name in atlas.items():
        if i==15 and label=='v03':
            continue
        x,y = i%m*t,i//m*t
        samples = lab(model.tex[y+10:y+t-10:4,x+10:x+t-10:4].reshape(-1,3))
        centers = np.percentile(samples,[15,50,85],axis=0)
        for _ in range(40):
            ids = ((samples[:,None]-centers)**2).sum(2).argmin(1)
            new = np.array([samples[ids==j].mean(0) if (ids==j).any() else centers[j] for j in range(3)])
            if np.allclose(new,centers):
                break
            centers = new
        for rank,j in enumerate(centers[:,0].argsort()):
            l,a,b = centers[j]
            yield dict(build=label,tile=name,rank=rank,fraction=(ids==j).mean(),L=l,a=a,b=b,
                       chroma=np.hypot(a,b),hue_deg=np.degrees(np.arctan2(b,a))%360)


def save(path,rows):
    with path.open('w',newline='') as fp:
        w = csv.DictWriter(fp,fieldnames=rows[0])
        w.writeheader()
        for row in rows:
            w.writerow({k:round(float(v),6) if isinstance(v,(float,np.floating)) else v for k,v in row.items()})


def ranges(rows):
    for h in [64,128,256]:
        for light in ['flat','lit']:
            for region in REGIONS:
                sample = [x for x in rows if x['px']==h and x['light']==light and x['region']==region]
                for key in list(sample[0])[5:]:
                    row = dict(px=h,light=light,region=region,metric=key)
                    for label in BUILDS:
                        values = [x[key] for x in sample if x['build']==label]
                        assert len(values)==3
                        row.update({label+'_min':min(values),label+'_median':np.median(values),
                                    label+'_max':max(values)})
                    yield row


def main(old,out):
    assert abs(de00((50,2.6772,-79.7751),(50,0,-82.7485))-2.0425)<.0001
    out.mkdir(exist_ok=True,parents=True)
    widths,regional,colors = [],[],[]
    for label,model in zip(BUILDS,[source(),mesh(old),mesh('.')]):
        print(label,flush=True)
        colors.extend(palette(model,label))
        for name,angle in VIEWS.items():
            mask,flat,lit = project(model,np.deg2rad(angle))
            if name=='front':
                widths.append(dict(build=label,**shapes(model,mask)))
            for h in (64,128,256):
                for light,arr in [('flat',flat),('lit',lit)]:
                    for row in measures(mask,arr,h):
                        regional.append(dict(build=label,view=name,px=h,light=light,**row))
    for row in colors:
        prev = next((x for x in colors if x['build']=='v03' and x['tile']==row['tile'] and x['rank']==row['rank']),None)
        abc = lambda x:[x[k] for k in 'Lab']
        row['dE00_from_v03'] = de00(abc(prev),abc(row)) if row['build']=='v04' and prev else ''
    save(out/'style-proportions.csv',widths)
    save(out/'style-regions.csv',regional)
    save(out/'style-palette.csv',colors)
    save(out/'style-ranges.csv',list(ranges(regional)))


if __name__=='__main__':
    main(Path(sys.argv[1]),Path(sys.argv[2]))
