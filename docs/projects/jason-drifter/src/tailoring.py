"""Poseable costume details appended beyond the legacy garment indices."""
from math import sin, cos, pi
import numpy as np

def finish_geometry(vert,quad,tube,ball,body,mix,collar_rise=1.,flare=1.):
    # Back and sides of the collar are cut as a shell with an independent lining.
    # A low front and torn outer points leave the chin free in crouched poses.
    sections=44
    def collar(i,t,offset=0):
        u=i/sections
        a=1.07+(2*pi-2.14)*u
        vec=np.array([cos(a),sin(a),0.])
        q=min(1.,min(u,1-u)*9.)
        peak=1.5*np.exp(-((abs(u-.50)-.28)/.08)**2)
        torn=max(0,1-abs(i-34))*.93+max(0,1-abs(i-12))*.53
        z0=88.65+1.4*q+.5*cos(4*a)
        z1=92.25+collar_rise*(3.9*q+peak+1.2*cos(2*a)+.35*sin(6*a)-torn)
        edge=np.sin(pi*t)
        rx=10.65+(9.65*flare-10.65)*t-1.05*edge
        ry=12.75+(10.10*flare-12.75)*t-1.85*edge
        p=np.array([-3.8+rx*cos(a),ry*sin(a),z0*(1-t)+z1*t])
        b=mix('spine_3','neck_0',.32*t)
        return p+vec*(offset+.21*sin(8*a+t)),b
    def sweep(rows):
        for k,(t,d,mat,v) in enumerate(rows):
            for i in range(sections+1):
                j=vert(*collar(i,t,d),mat,i/sections,v)
                if k and i:quad(j-sections-2,j-sections-1,j,j-1)
    sweep([(0,0,1,.95),(.18,0,1,.72),(.59,0,1,.46),(.91,0,1,.25),(1.,0,1,.17)])
    sweep([(1.,0,10,.016),(1.02,-.37,10,.04),(.97,-.74,10,.079),(.39,-.77,10,.09),(0,-.75,10,.096)])
    for i in (0,sections):
        for t in (0,.18,.59,.91,1):
            a=vert(*collar(i,t,0),1,.1,t)
            b=vert(*collar(i,t,-.75),1,.3,t)
            if t:quad(*([a-2,b-2,b,a] if i==sections else [a,b,b-2,a-2]))
    def seam(curve,r,m):
        pts,bones=zip(*curve)
        tube(pts,r,list(bones),m,5)
    seam([collar(i,.94,.02) for i in range(sections+1)],.15,13)
    # Stitch the welt and keep a dark heel panel under the trouser cuff.
    for s in (-1,1):
        side='L' if s>0 else 'R'
        ankle='ankle_'+side
        # Welt and toe seam follow the boot's rounded superellipse.
        def path(t,rx,ry,x,z):
            c,d=cos(t),sin(t)
            return (x+rx*np.sign(c)*abs(c)**.68,s*13.6+ry*np.sign(d)*abs(d)**.68,z)
        tube([path(t,9.27,4.81,-2.8,2.4) for t in np.linspace(-pi,pi,27)],.185,ankle,5,6)
        tube([path(t,8.67,4.73,-3,4.85+.19*cos(t)) for t in np.linspace(-1.25,1.25,14)],.14,ankle,5,6)
        # Angle the heel panel with the boot to preserve foot contact in all clips.
        for k,(rx,ry,x,z) in enumerate([(9.47,4.88,-2.8,2.38),(9.18,4.83,-3.,4.67),(7.97,4.69,-4.12,6.27)]):
            for i,t in enumerate(np.linspace(2.07,4.21,11)):
                a=vert(path(t,rx,ry,x,z+.45*sin(3*t)*k/2),ankle,4,i/10,1-k*.43)
                if k and i:quad(a-12,a-11,a,a-1)
        # Raised fastening plates on either side of the rear strap.
        for t in [pi+s*.55,pi+s*.73]:
            tube([(-3.5+7.29*cos(t),6.49*sin(t),101.3-.84*cos(t)+q) for q in (-1.,1.)],.185,'head',11,6)
    # The centre seam and muted buttons appear between open lapels.
    for z,x in [(69,9.0),(74,8.77),(79,8.45),(84,8.0)]:
        ball((x,.18,z),(.38,.47,.48),body(z),11,8,4)
