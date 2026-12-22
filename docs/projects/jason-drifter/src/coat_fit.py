"""Compare a fixed v0.2 jacket topology using deterministic coordinate descent.
Run in the source directory after generating v2 quick overrides. 
Usage: OPENBLAS_NUM_THREADS=1 python coat_fit.py
"""
import numpy as np
# pelvis/thigh weight at front and back, fade height, width ease, depth ease
TROUSERS=(4310,6321)
V03=(.83,.685,68.5,1.65,1.8975)
WINNER=(.95,.58,68.8,1.65,1.8975,.9,.9,5.2,1.2,.75)
def garment(pos):
 # Identity is guarded. Excludes the shirt, arms, gloves, legs, boots, head and prop.
 # Keep the original 13,604-vertex prefix. Appended geometry is separate.
 anchors=[449,531,532,1778,2014,2589,3748,4309,4310,5759,6321]
 heights=[55.554,52.522,56.806,55.554,74.809,66.935,57.345,85.045,6.745,57.470,9.190]
 if len(pos)<13604 or not np.allclose(pos[anchors,2],heights,rtol=0,atol=.001):
  raise ValueError("Re-identify garment after a topology change")
 for start,side in zip(TROUSERS,(1,-1)):
  trouser=pos[start:start+360].reshape(20,18,3)
  if not np.allclose(trouser[:,0],trouser[:,-1],atol=.001) or not (trouser[:,:,1].mean(1)*side>0).all():
   raise ValueError("Unexpected trouser ring ordering")
 idx=np.arange(len(pos))
 return np.flatnonzero((pos[:,2]<69)&(((449<=idx)&(idx<4310))|((5759<=idx)&(idx<6321))))
def fit(pos,joints,weights,names,parameters=WINNER):
 i=garment(pos)
 if parameters is None:return
 front,back,fade,width,depth,*extra=parameters
 front_curve,back_curve,seam=extra[:3] or (0.,0.,6.)
 spread,tip=extra[3:] or (0.,0.)
 x,y,z=pos[i].T
 def smooth(t):
  s=np.clip(t,0,1)
  return s*s*(3-2*s)
 forward=smooth((x+8)/16)
 blend=smooth((fade-z)/(fade-54))
 bend=back_curve+(front_curve-back_curve)*forward
 share=(back+(front-back)*forward)*blend*(1+bend*(1-blend))*smooth(abs(y)/seam)
 flare=smooth((69-z)/15)
 pos[i,0]+=depth*flare*np.tanh(.13*x)
 pos[i,1]+=width*flare*np.tanh(.13*y)
 # Pattern ease at the front opening. Pull the lower front panel outward at
 # the high thigh, then blend into the untouched side and lapel.
 panel=smooth((x-3)/5)*smooth((16-abs(y))/7)*smooth((70-z)/4)
 pos[i,1]+=spread*panel*np.sign(y)
 pos[i,0]+=tip*panel
 sel=z<fade; mask=i[sel]
 joints[mask]=0
 joints[mask,0]=names.index('pelvis')
 joints[mask,1]=np.where(y[sel]>=0,names.index('leg_upper_L'),names.index('leg_upper_R'))
 weights[mask]=0
 weights[mask,0]=1-share[sel];weights[mask,1]=share[sel]

def measure():
 import csv,runpy
 from view import anim,n,inv
 old=runpy.run_path('skin.py',init_globals={'coat_revision':None,'model_output':'baseline-coat.npz'})
 pos,j,w=[old[a] for a in ['pos','joints','weights']]
 ix=garment(pos)
 scenarios=[('out_of_combat_stand_idle',[0,45,90]),('out_of_combat_run_n',[0,3,5,7,9,12,15,17]),('out_of_combat_run_e',[2,5,9,13,16]),('melee_hit',[2,3,4,5,7]),('altmelee_quick_1',[2,4,6,9]),('altmelee_quick_2',[2,4,6,9])]
 hold=[('out_of_combat_run_s',[2,6,11,15]),('out_of_combat_run_nw',[0,4,9,13]),('out_of_combat_slow_run_n',[0,4,10,14]),('melee_in_air_hit',[1,4,7,13]),('altmelee_quick_in_air_2',[3,6,8,11])]
 splits=np.cumsum([len(frames) for _,frames in scenarios+hold])
 cut=splits[len(scenarios)-1]
 mats=np.concatenate([anim(key)[fr] for key,fr in scenarios+hold])@inv
 def posed(p,j,w,ids):
  joint_ids=list(np.unique(j[ids]))
  out=np.zeros((len(mats),len(ids),3))
  for b in joint_ids:
   weight=(w[ids]*(j[ids]==b)).sum(1)
   coords=p[ids]@mats[:,b,:3,:3].transpose(0,2,1)+mats[:,b,None,:3,3]
   out+=coords*weight[None,:,None]
  return out
 # Estimate clearance using the animated thigh centrelines, radii from the corresponding trouser rings.
 proxies=[]
 for start in TROUSERS:
  rows=posed(pos,j,w,np.arange(start,start+18*20)).reshape(len(mats),20,18,3)[:,12:20,:17]
  centre=rows.mean(2)
  radius=np.linalg.norm(rows-centre[:,:,None,:],axis=-1).mean(-1)
  for u in (0,.5):
   cc=centre[:,:-1]*(1-u)+centre[:,1:]*u
   rr=radius[:,:-1]*(1-u)+radius[:,1:]*u
   proxies.extend(zip(cc.transpose(1,0,2),rr.T))
 def stats(params):
  p=pos.copy();bones=j.copy();weights=w.copy()
  fit(p,bones,weights,n,params)
  coat=posed(p,bones,weights,ix)
  clearance=np.full(coat.shape[:2],np.inf)
  for c,r in proxies:
   d=coat-c[:,None]
   gap=np.sqrt(np.einsum('ijk,ijk->ij',d,d))-r[:,None]
   np.minimum(clearance,gap,out=clearance)
  # Fit only on train poses. Keep a slight clearance, penalize increasing bind-pose mass.
  cost=(np.minimum(0,clearance[:cut]-.28)**2).mean()*1000
  cost+=.85*np.mean(np.sum((p[ix]-pos[ix])**2,axis=1))
  count=(clearance<0).sum(1)
  return np.r_[cost,count[:cut].sum(),count[cut:].sum(),np.add.reduceat(count,np.r_[0,splits[:-1]])]
 rows=[];best=None
 for coarse in [True,False]:
  for index in [0,1,2,3,4,0,2,1]:
   if best is None:
    score=stats(None);rows.append(['baseline',1,*['']*5,*score]);print('baseline',score,flush=True)
    best=np.array([.56,.44,64.,.0,.0])
   for step in [1,-1,2,-2]:
    test=best.copy();test[index]+=step*[.135,.1,1.5,.55,.55][index]*(1 if coarse else .45)
    if test[index]<[.42,.21,62.,0.,0.][index] or test[index]>[.89,.69,68.8,1.8,2.2][index]:continue
    q=stats(test);win=q[0]<score[0]
    rows.append([len(rows),int(win),*test,*q])
    if win:best=test;score=q;print('accepted',best,score[:3],flush=True)
 print('final',best,score,flush=True)
 with open('coat_scores.csv','w',newline='') as stream:
  wr=csv.writer(stream);wr.writerow(['candidate','accepted','front','back','fade','width','depth','loss','train_inside','held_out_inside']+[k for k,f in scenarios+hold]);wr.writerows(rows)
if __name__=='__main__':measure()
