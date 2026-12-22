"""Aged canvas and cold ivory. Paint in surface UV space, leaving the shader intact."""
import numpy as np
from PIL import Image, ImageDraw

# Mixing coefficients for the back, storm flap, sleeve and secondary surfaces.
MIX = (.78, .76, .79, .88)


def finish(image, mix=MIX):
    y, x = (np.mgrid[:512, :512].astype('f')/511 - .018) / .964
    rng = np.random.default_rng(914)

    def tile(i):
        return np.array(image.crop((512*(i%4), 512*(i//4), 512*(i%4+1), 512*(i//4+1))), 'f')

    def put(i, raw, revised, amount):
        out = raw + amount * (revised - raw)
        image.paste(Image.fromarray(np.rint(np.clip(out, 0, 255)).astype('uint8')), (512*(i%4), 512*(i//4)))

    def cloud(w,h):
        return np.asarray(Image.fromarray(rng.normal(size=(h,w)).astype('f')).resize((512,512),Image.Resampling.BICUBIC))

    def sat(t):
        return np.clip(t,0,1)

    def brush(*shapes):
        # Draw painted facets with a slightly broken edge, in tile coordinates.
        plane=Image.new('F',(512,512),0)
        d=ImageDraw.Draw(plane)
        for value,points in shapes:
            d.polygon([(9+493*a,9+493*b) for a,b in points],fill=float(value))
        return np.asarray(plane)

    def line(d,w):
        return sat(1-np.abs(d)/w)

    coarse=cloud(9,7)
    wear=cloud(54,17)
    fleck=cloud(315,244)
    drip=cloud(84,12)
    broken=sat(.64+wear*.38+fleck*.29)
    twill=1.34*np.cos((x+y)*806)
    grit=2.3*fleck + 2.1*drip + 3*wear + twill
    def cloth(value):
        mass=sat((value-45)/54)
        return np.stack([value*.93+8*mass, value*.77+1.6, value*.61+7-4*mass],axis=-1)

    # One continuous back panel, through the waist to the tattered edge.
    # Keep the side panels in shadow, separating the arm silhouette from the torso.
    a=np.abs(x-.5)
    body=77-15*y+4*coarse+grit
    body-=22*sat((a-.097)*20)*sat((.274-a)*14)
    body+=6*sat((.125-a)*27)*sat((y-.39)*25)
    body-=23*sat((.448-y)*18)*sat((y-.297)*15)*sat((.23-a)*14)
    body+=brush(
        (10,[(.332,.436),(.414,.395),(.455,.81),(.37,.63)]),
        (-13,[(.384,.40),(.443,.45),(.438,.63)]),
        (11,[(.516,.44),(.615,.40),(.536,.63)]),
        (-14,[(.54,.80),(.625,.4),(.62,.61)]),
        (10,[(.589,.78),(.635,.50),(.68,.84)]),
        (-18,[(.422,.77),(.355,.95),(.393,.72)]),
        (-14,[(.612,.694),(.512,.952),(.557,.76)]),
        (12,[(.394,.65),(.448,.71),(.429,.73)]),
        (-13,[(.025,.4),(.118,.441),(.052,.60)]),
        (-13,[(.973,.43),(.92,.37),(.916,.65)]))
    # Discrete worn channels keep a single dominant zigzag under the yoke.
    body-=17*line(a-.119+.017*sat((y-.4)*3),.011)
    body+=12*line(a-.108+.017*sat((y-.4)*3),.006)
    body-=14*line(a-.015,.013)
    body-=sat((y-.70)*4)*(18+10*sat(drip+coarse))
    body+=line(y-.973+.014*wear,.028)*(16+29*broken)
    body+=16*line(a-.471,.009)*broken
    body+=29*line(a-.11+.017*sat((y-.4)*3),.006)*broken
    body+=21*line(y-.465-.02*coarse,.018)*sat((.18-a)*32)*broken
    body+=brush(
        (19,[(.405,.465),(.441,.68),(.419,.61)]),
        (20,[(.558,.635),(.593,.45),(.586,.535)]),
        (16,[(.626,.59),(.583,.852),(.646,.723),(.598,.799)]),
        (-23,[(.362,.615),(.42,.716),(.409,.692),(.405,.699)]),
        (23,[(.057,.39),(.074,.61),(.028,.41)]),
        (23,[(.948,.39),(.92,.54),(.964,.45)]))
    put(0,tile(0),cloth(body),mix[0])

    # Dedicated storm flap. Broad amber shoulder planes, dark collar shadow,
    # and a broken lower seam are independent of sleeve folds.
    top=99+3*coarse+grit+1.5*wear
    top-=26*sat((.25-y+a*.26)*5)*sat((.285-a)*7)
    top-=22*sat((y-.65)*3.3)
    top-=12*sat((a-.2)*8)
    top+=brush(
        (15,[(.116,.384),(.337,.124),(.462,.41),(.385,.378),(.256,.66)]),
        (-11,[(.25,.711),(.368,.443),(.481,.535),(.588,.41),(.751,.364),(.492,.601)]),
        (11,[(.54,.296),(.674,.145),(.8,.317),(.689,.346),(.73,.58)]),
        (-17,[(.71,.68),(.848,.23),(.79,.67),(.853,.72)]),
        (-11,[(.195,.46),(.245,.265),(.32,.311)]))
    top-=13*line(y-.872,.025)
    top+=11*line(y-.846,.022)
    top+=16*line(y-.899,.013)*(np.sin(x*286)>.04)
    top+=29*line(y-.952,.048)*broken
    # Sun-worn bevels and a repair at the left edge of the storm flap.
    top+=brush(
        (28,[(.253,.30),(.327,.159),(.438,.321),(.385,.29),(.339,.236)]),
        (-24,[(.257,.535),(.356,.404),(.373,.421)]),
        (23,[(.55,.255),(.695,.125),(.776,.35),(.737,.281),(.693,.169)]),
        (14,[(.368,.438),(.489,.475),(.517,.406),(.624,.369),(.498,.518)]),
        (-23,[(.273,.91),(.283,.81),(.295,.835),(.317,.604),(.307,.855),(.293,.888),(.285,.88),(.283,.93)]),
        (33,[(.295,.835),(.317,.604),(.303,.822)]))
    top-=26*line(a-.253-(y-.43)*.028,.008)
    top+=24*line(a-.24-(y-.43)*.028,.007)*broken
    top+=22*line(y-.918,.025)
    # With a zero mix, duplicate the original sleeve tile in this UV island.
    put(15,tile(8),cloth(top),mix[1])

    # Wrap around the arms smoothly. Elbow and cuff accents follow sleeve rows.
    u=np.cos(x*4*np.pi)
    sleeve=87-13*y+grit+4*coarse+2*wear
    sleeve+=12*u+9*sat((.32-y)*5)
    sleeve-=8*sat((y-.56)*2.5)
    for level,slant,width in [(.338,.042,.062),(.486,-.062,.055),(.721,.046,.058),(.87,-.035,.041)]:
        d=y-level-slant*np.sin(2*np.pi*x+.45)-.008*coarse
        sleeve-=23*line(d,width)
        sleeve+=15*line(d+width*.71,width*.53)
    sleeve+=brush(
        (10,[(0,.1),(.139,.14),(.039,.25),(.071,.27),(0,.35)]),
        (10,[(1,.1),(.88,.06),(.909,.24),(.937,.20),(1,.35)]),
        (-14,[(.11,.147),(.083,.414),(.203,.38)]),
        (-15,[(.78,.217),(.889,.166),(.846,.38)]),
        (14,[(.41,.083),(.503,.14),(.577,.318),(.479,.237),(.471,.257)]))
    sleeve-=17*line(np.abs(x-.5)-.26,.007)
    sleeve-=12*line(y-.915,.011)
    sleeve+=26*line(y-.97,.021)*broken
    sleeve+=brush(
        (17,[(.035,.32),(.098,.186),(.062,.304),(.114,.262),(.036,.36)]),
        (-17,[(.949,.249),(.912,.294),(.846,.395)]),
        (18,[(.957,.245),(.916,.303),(.892,.366),(.934,.313)]),
        (16,[(.742,.715),(.931,.625),(.785,.697),(.898,.693)]),
        (-15,[(.957,.726),(.834,.761),(.891,.8)]),
        (-19,[(.025,.421),(.211,.396),(.115,.446),(.151,.42)]),
        (16,[(.025,.421),(.211,.396),(.115,.39)]))
    sleeve+=16*line(np.abs(x-.5)-.246,.009)*broken
    sleeve+=13*line(y-.314-.077*np.cos(4*np.pi*x),.006)*broken
    sleeve-=9*line(y-.327-.077*np.cos(4*np.pi*x),.004)
    put(8,tile(8),cloth(sleeve),mix[2])

    # Align the trousers' largest two triangular breaks with the knee.
    pants=tile(3)
    relief=brush(
        (6,[(.23,.14),(.55,.28),(.38,.44)]),
        (-6,[(.37,.42),(.66,.35),(.56,.431)]),
        (6,[(.344,.463),(.612,.409),(.567,.488)]),
        (-8,[(.247,.47),(.689,.503),(.762,.594),(.609,.518)]),
        (5,[(0,.475),(.161,.516),(.119,.637)]),
        (-7,[(.805,.39),(1,.48),(.904,.489)]),
        (-7,[(.024,.755),(.515,.81),(.127,.83)]),
        (6,[(.569,.719),(.648,.805),(.351,.844)]))
    put(3,pants,pants*.95+relief[...,None]*[.79,.92,1.02],mix[3])

    # The metal UV island starts below tile 10, row 87. Rows 0–66 hold
    # the collar lining. The intervening gutter attenuates mip bleed.
    lining=tile(10)
    v=y/.105
    tone=1+.035*grit+.055*coarse+.14*sat(1-v)-.26*sat(v)
    tone+=.29*line(v-.146,.056)*broken
    tone-=.25*line(v-.25,.044)
    tone+=.22*line(v-.323,.03)*(np.cos(227*x)>.12)
    lining[:67]=np.array([134,56,36])*tone[:67,:,None]
    put(10,lining,lining,1)

    # Leave corner UV islands for head skin, vent interiors and rims intact.
    mask=tile(7)
    ivory=mask.copy()
    select=((2*x-1)**2+(2*y-1)**2 < .94)&(mask[:,:,1]>70)
    ivory[select]=mask[select]*[1.025,1.037,1.111]
    put(7,mask,ivory,mix[3])
