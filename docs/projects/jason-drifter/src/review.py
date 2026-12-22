"""Matched-camera review from two decoded build directories."""
import argparse
from pathlib import Path
from view import Mesh, anim, kv, model_space, local_frames, pa
from PIL import Image,ImageDraw,ImageFont
# The first argument points to the 0.2 working directory with decoded mesh data.
def main():
 p=argparse.ArgumentParser()
 p.add_argument('previous',type=Path)
 p.add_argument('media',type=Path)
 args=p.parse_args()
 args.media.mkdir(exist_ok=True,parents=True)
 old=Mesh(args.previous/'lod0.npz',args.previous/'decoded.png')
 new=Mesh()
 def matched(name):
  stock=anim(name)
  f=Path('stance/models/heroes_wip/drifter/clips')/(name+'.vnmclip_c')
  return stock,model_space(local_frames(kv.load(f)),pa) if f.exists() else stock
 def shot(key,pair,frame,angle,center,span,w,h,meshes=(old,new)):
  canvas=Image.new('RGB',(2*w,h))
  for k,m in enumerate(meshes):
   part=m.render(pair[k][frame],angle,.028,w,h,center,span,ss=2)
   canvas.paste(part,(k*w,0))
  canvas.save(args.media/(key+'.webp'),quality=89,method=4)
  return canvas
 idle=matched('out_of_combat_stand_idle')
 front=shot('idle',idle,0,-.32,(0,0,51),112,660,790)
 rear=shot('back',idle,0,2.76,(0,0,51),112,660,790)
 shot('coat',matched('altmelee_quick_1'),4,-.33,(5,0,60),50,660,790)
 run=matched('out_of_combat_run_n')
 for i in range(18):
  shot('stride-%02d'%i,run,i,-1.12,(-12,0,45),111,480,572)
 # Use the same revised mesh on both sides to isolate the clip change.
 quick=(anim('melee_quick_1'),anim('altmelee_quick_1'))
 for i in range(len(quick[0])):
  shot('swing-%02d'%i,quick,i,-.70,(0,0,48),148,480,572,meshes=(new,new))
 board=Image.new('RGB',(1320,900),'#0c1116');d=ImageDraw.Draw(board)
 board.paste(front,(0,65));d.line((659,65,659,855),fill='#122028',width=3)
 font=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
 for x,t in [(24,'0.2     Original idle'),(685,'0.3     Revised idle')]:
  d.text((x,15),t,fill='#f2e8d6',font=font(26))
 d.text((24,866),'JASON   /   DRIFTER      •      Same camera and frame      •      Offline comparison',fill='#d7d9ce',font=font(17))
 board.save('kit/Idle-comparison.jpg',quality=93)
if __name__=='__main__':main()
