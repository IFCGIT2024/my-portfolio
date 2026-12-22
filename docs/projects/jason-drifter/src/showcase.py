"""Render paired, frame-synchronized views from decoded builds, then optionally embed them."""
from matched import *
import base64, json,sys

def gallery(old,dest):
    dest.mkdir(parents=True,exist_ok=True)
    current=Path('.')
    for view,count in [('front',1),('rear',1),('head',1),('back',1),('pocket',1),('stock',21),('run',18),('behind',21),('side',21)]:
        for i in range(count):
            w,h=(496,540) if view=='stock' else (568,622)
            frame=4 if view=='pocket' else i
            images=study(old,current,view,frame,w,h,2)
            if view=='stock':
                # Letterbox the three panels to a steady, readable height.
                images=[im.resize((448,488),Image.Resampling.LANCZOS) for im in images]
            pic=compose(images)
            pic.save(dest/f'{view}{i:02d}.webp',method=4,quality=89)
        print(view,count,flush=True)

def embed(root,dest):
    data={f.stem:'data:image/webp;base64,'+base64.b64encode(f.read_bytes()).decode() for f in (root/'v04').glob('*.webp')}
    assert len(data)==86
    page=(root/'index.html').read_text()
    for css in ('project','revision'):
        page=page.replace(f'<link rel="stylesheet" href="{css}.css">','<style>\n'+(root/(css+'.css')).read_text()+'\n</style>')
    gh='https://github.com/IFCGIT2024/my-portfolio/blob/projects/jason-drifter/docs/projects/jason-drifter/'
    page=page.replace('href="../../../index.html#fun"','href="https://ifcgit2024.github.io/my-portfolio/#fun"').replace('href="results/', 'href="'+gh+'results/').replace('href="v03.html"','href="'+gh+'v03.html"')
    page=page.replace('<script defer src="revision.js"></script>','').replace('src="v04/front00.webp"','src="'+data['front00']+'"')
    page=page.replace('</body>','<script>window.frames04='+json.dumps(data)+';\n'+(root/'revision.js').read_text()+'</script></body>')
    dest.write_text(page)
if __name__=='__main__':
    op,source,dest=sys.argv[1:]
    {'gallery':gallery,'embed':embed}[op](Path(source),Path(dest))
