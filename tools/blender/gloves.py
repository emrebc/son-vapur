"""Build the editable first-person glove set and the three render poses.
Run from the repository with blender -b --factory-startup --python tools/blender/gloves.py.
Coordinates below are grip-relative millimetres in the Y-up game view.
"""
import bpy
import math
from math import sin, cos, pi, exp, sqrt
from pathlib import Path
import runpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import random

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art' / 'blender'
MODELS = ROOT / 'public' / 'models'
for folder in (ART, MODELS):
    folder.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'MILLIMETERS'
up = Vector((0,1,0))
tau=2*pi
rnd=random.Random(306)
parts={}

def mat(name, tint, finish='fabric'):
    m = bpy.data.materials.new(name)
    m.use_nodes=True
    srgb = tuple(int(tint[i:i+2],16)/255.0 for i in (0,2,4))
    rgba=tuple(((x+.055)/1.055)**2.4 for x in srgb)+(1.,)
    m.diffuse_color=rgba
    node=m.node_tree.nodes['Principled BSDF']
    node.inputs['Base Color'].default_value=rgba
    node.inputs['Roughness'].default_value={'fabric':.81,'grain':.56,'guard':.41}[finish]
    m['finish']=finish
    return m

canvas=mat('Storm cotton','665d4a')
welt=mat('Binding tape','322f26')
rim=mat('Embossed edging','47433c','grain')
leather=mat('Goatskin','33302b','grain')
black=mat('Bellow shadow','151614','grain')
grip=mat('Moulded nitrile','2b2c29','guard')
tread=mat('Abrasion shoulder','373831','guard')
piping=mat('Binding cord','282823')
dirt=mat('High stress tuck','473d2c')
thread=mat('Linen thread','bba37d')
thread_dull=mat('Abraded flax','857457')
marker=mat('Safety yellow','d89435','guard')
ink=mat('Twill relief','6f624f')

def mesh(name, matter, verts, quads, uv, subdiv=0):
    data=bpy.data.meshes.new(name)
    coords=[(x*.001,-z*.001,y*.001) for x,y,z in verts]
    data.from_pydata(coords,[],quads)
    data.materials.append(matter)
    data.update()
    layer=data.uv_layers.new(name='Tailor mm')
    for l in data.loops: layer.data[l.index].uv=uv[l.vertex_index]
    for p in data.polygons: p.use_smooth=True
    obj=bpy.data.objects.new(name,data)
    active.objects.link(obj)
    parts[active.name].append(obj)
    if subdiv:
        sub=obj.modifiers.new('Cloth • Catmull-Clark','SUBSURF')
        sub.levels=sub.render_levels=subdiv
        sub.uv_smooth='PRESERVE_BOUNDARIES'
    return obj

def loft(name,matter,func,w,h,width,height,subdiv=1,reverse=False):
    # Cross-sections form longitudinal quads with continuous grain.
    verts=[];faces=[];uv=[]
    for i in range(w+1):
        for j in range(h+1):
            verts.append(func(i/w,j/h))
            uv.append((i*width/w/58,j*height/h/58))
            if i and j:
                n=i*(h+1)+j
                face=(n-h-2,n-1,n,n-h-1)
                faces.append(face[::-1] if reverse else face)
    return mesh(name,matter,verts,faces,uv,subdiv)

def spline(keys,t):
    span=len(keys)-1
    t=min(span-.000001,max(0,t*span))
    i=int(t); f=t-i
    a,b,c,d=(keys[max(0,min(span,i+j))] for j in (-1,0,1,2))
    return tuple(x1+.5*f*(x2-x0+f*(2*x0-5*x1+4*x2-x3+f*(3*(x1-x2)+x3-x0))) for x0,x1,x2,x3 in zip(a,b,c,d))

def clamp(t):
    return min(max(t,0),1)

def line(name,matter,samples,radius,rings=5):
    # Shared thread cross-section, strip tangents kept stable on tight bends.
    points=[];quads=[];uv=[]
    axis=Vector((.5,.8,.2)).normalized()
    for i,p in enumerate(samples):
        d=(samples[min(i+1,len(samples)-1)]-samples[max(0,i-1)]).normalized()
        axis=(axis-d*d.dot(axis)).normalized()
        b=d.cross(axis).normalized()
        r=radius if isinstance(radius,(int,float)) else radius[i]
        for j in range(rings):
            a=tau*j/rings
            points.append(p+r*(axis*cos(a)+b*sin(a)))
            uv.append((i*.035,j*.01))
            if i:
                k=i*rings+j
                l=i*rings+(j+1)%rings
                quads.append((k-rings,l-rings,l,k))
    return mesh(name,matter,points,quads,uv)

def stitches(path, number, thick=.29):
    points=[];quads=[];uv=[]
    for i in range(number):
        t0=(i+.09)/number
        t1=(i+.87)/number
        p=path(t0);q=path(t1)
        direction=(q-p).normalized()
        thickness=thick*(.88+rnd.random()*.24)
        a=direction.cross(Vector((.39,.83,.2))).normalized()
        b=direction.cross(a)
        for end in (0,1):
            for j in range(5):
                theta=tau*j/5
                v=(p if end==0 else q)+thickness*(cos(theta)*a+sin(theta)*b)
                points.append(v)
                uv.append((i*.03+end*.01,j*.01))
                if end:
                    k=i*10+j;l=i*10+(j+1)%5
                    quads.append((k,l,l+5,k+5))
    mesh('Saddle stitch',thread if thick>=.29 else thread_dull,points,quads,uv)

class Form:
    def __init__(self,name,keys,matter=canvas,folds=(),orientation=0,scale=1):
        self.keys=keys
        self.angle=orientation
        self.folds=folds
        self.length=sum(min(32,(Vector(q[:3])-Vector(p[:3])).length) for p,q in zip(keys,keys[1:]))
        self.r=sum(p[3] for p in keys)/len(keys)
        self.frames={}
        self.obj=loft(name,matter,lambda t,a:self.at(t,(a-.5)*tau),max(30,7*(len(keys)-1)),26,self.length,self.r*tau,1,False)

    def at(self,t,a,offset=0):
        if t not in self.frames:
            x,y,z,r,h=spline(self.keys,t)
            direction=(Vector(spline(self.keys,t+.002)[:3])-Vector(spline(self.keys,t-.002)[:3])).normalized()
            u=(up-direction*direction.y).normalized()
            outward=-direction.cross(u)
            self.frames[t]=Vector((x,y,z)),r,h,u,outward
        center,r,h,u,outward=self.frames[t]
        a+=self.angle
        a+=.07*sin(8*t+1.4)*cos(a)
        # Woven creases follow the top of a flexed thumb. Their height drops
        # off at both sides rather than forming ring-shaped corrugations.
        bias=.16*sin(7*a+5*t)+.11*cos(9*a-13*t)+.075*sin(4*a+48*t)
        for pos,angle,gain,slant in self.folds:
            wt=exp(-2.25*(1-cos(angle-a)))
            q=(t-pos-slant*sin(a-angle)-.011*cos(a*3.0))*self.length/(2.16 if self.r<29 else 3.76)
            bias+=1.18*gain*wt*(.69*exp(-(q+1.15)**2)-exp(-q*q)+.44*exp(-(q-1.45)**2))
        bias*=clamp((1-t)*13)
        return center+u*((h+offset+bias)*cos(a))+outward*((r+offset+bias)*sin(a))

    def fitted(self,objects):
        # Project thread centres onto the evaluated subdivision. On deeply
        # folded cloth the limit surface can depart from the pattern by mm.
        bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get()
        trees=[BVHTree.FromObject(obj,dg) for obj in objects]
        def drape(t,a,h):
            start=self.at(t,a)
            out=(self.at(t,a,1)-start).normalized()
            ray=start+out*6
            origin=Vector((ray.x,-ray.z,ray.y))*.001
            dist=.0068
            for tree in trees:
                _,_,_,d=tree.ray_cast(origin,Vector((-out.x,out.z,-out.y)),.012)
                if d is not None:dist=min(dist,d)
            return ray+out*(h-1000*dist)
        return drape

    def seam(self,a,b,angle,amount=.25,r=.3):
        objects=[self.obj]
        if amount>.75:objects.append(self.last_patch)
        fit=self.fitted(objects)
        path=lambda u,h:fit(a+(b-a)*u,angle(u),h)
        n=max(5,int(abs(b-a)*self.length/2.83))
        samples=[path(i/(n*3),-.068) for i in range(3*n+1)]
        line('Inset seam',piping,samples,[.135]+[.445]*(3*n-1)+[.135])
        stitches(lambda u:path(u,.353),n,r)

    def patch(self,name,material,t0,t1,a0,a1,lift=.78,turn=0,bump=0,jitter=0):
        # Side edges roll back into the underlying leather. The support loops
        # preserve bevels under subdivision and avoid hard-edged flat strips.
        def surface(u,v):
            p=(2*u-1);q=(2*v-1)
            t=t0+(t1-t0)*(u-.066*p*q**4)+turn*q
            a=a0+(a1-a0)*(v-.096*q*p**4)+jitter*sin(u*pi)
            amount=lift-.53*(p**8+q**8)+bump*(1-p**2)*(1-q**2)
            return self.at(t,a,amount)
        steps=max(5,int((t1-t0)*self.length/2.5))
        self.last_patch=loft(name,material,surface,steps,9,(t1-t0)*self.length,(a1-a0)*self.r,1,False)
        return surface

def guard(host,t0,t1,center,width,count):
    # Lower leather saddle, stitched welt, then a segmented knuckle pad
    # with leather showing through at the fold lines.
    host.patch('Quilted backing',leather,t0,t1,center-width,center+width,.87,0,.82,.04)
    span=t1-t0
    for sign in (-1,1):
        host.seam(t0+.047*span,t1-.047*span,lambda u:center+sign*width*(.804-.17*(2*u-1)**4)+.034*sin(pi*u),1.012,.264)
    for i in range(count):
        s=i/(count-1)
        l=t0+span*(.12+.76*s)
        long=.78*span/count
        extent=width*(.66-.15*(2*s-1)**2)
        ang=center+.04*cos(i)
        host.patch('Accordion base',black,l-long*.54,l+long*.54,ang-extent,ang+extent,1.89,.005,.43)
        pad=host.patch('Nitrile rib',tread if i==0 else grip,l-long*.435,l+long*.435,ang-extent+.047,ang+extent-.047,2.29,.005,.95)
        # Bonded grip ridges are shallow enough to catch a moving light.
        for u in (.31,.69):
            line('Overmould strip',grip,[pad(u,.165+.067*j) for j in range(11)],[.03,.182,.232,.242,.265,.27,.265,.242,.232,.182,.03])

def jacket(rx,ry,rz):
    # The long-gun support sleeve is close enough for its compressed seams
    # to cast visible shadows. Keep the ripstop grain continuous past them.
    cloth=mat('Washed olive','485048')
    olive=mat('Twill reinforcement','333b37')
    band=Form('Support • sleeve',[
        (rx-6,ry-6,rz+19,28,28),(rx-13,ry-13,rz+31,37,37),
        (rx-17,ry-16,rz+40,40,42),(rx-22,ry-21,rz+51,47,45),
        (rx-27,ry-25,rz+64,43,44),(rx-35,ry-28,rz+76,47,46),
        (rx-46,ry-40,rz+96,45,45),(rx-59,ry-47,rz+121,50,49),
        (rx-67,ry-56,rz+143,54,49),(rx-78,ry-66,rz+158,49,49),
        (rx-85,ry-72,rz+178,56,54),(rx-129,-232,rz+455,61,61)
    ],cloth,[(.21,.5,2.7,.029),(.283,.55,3.1,.048),(.334,.4,3.5,-.039),
    (.411,.53,3.2,.068),(.519,.85,3.6,-.042),(.617,.91,1.7,.059),
    (.759,.65,1.6,-.086),(.307,-.58,3.8,-.046),(.55,-.7,1.23,.02),
    (.58,-.61,3.8,.062),(.67,-.18,3.4,.082),(.76,-.62,4,-.06)])
    band.patch('Sleeve reinforcement',olive,.229,.84,-.432,.528,1.37,.009,1.38)
    for angle in (-.375,.479):
        band.seam(.289,.778,lambda u:angle*.96-.021*cos(u*pi*2),1.384,.316)
    band.patch('Sewn rank ground',welt,.384,.614,-.241,.294,3.56,.008,.15)
    crest=band.fitted([band.obj,band.last_patch])
    for k in (.445,.48):
        for sign in (-1,1):
            line('Embroidered chevron',thread,[crest(k+u*.0032,.03+sign*.019*u,.38) for u in range(10)],.925,7)
    # The reinforcement takes its shape from the evaluated sleeve. Each
    # loop is then moulded over that backing, including the return at its ends.
    base=band.fitted([band.obj])
    def backing(u,v):
        p,q=2*u-1,2*v-1
        t=.615+.188*(u-.044*p*q**6)
        a=.557+.538*(v-.067*q*p**6)
        return base(t,a,1.36-1.65*(p**12+q**10))
    panel=loft('Cord loop backing',olive,backing,36,18,.188*band.length,.538*band.r)
    outer=band.fitted([band.obj,panel])
    for t in (.626,.792):
        stitches(lambda u:outer(t,.609+.434*u,.128),8,.265)
    for a in (.593,1.059):
        stitches(lambda u:outer(.633+.152*u,a,.128),13,.265)
    for i in range(3):
        def loop(u,v):
            p,q=2*u-1,2*v-1
            t=.646+.046*i+.034*(u-.143*p*q**6)-.003*q
            a=.630+.390*(v-.062*q*p**6)
            lift=1.52+1.4*(1-p*p)*(1-q*q)-1.94*(p**6+q**8)
            return outer(t,a,lift)
        loft('Cord loop',leather,loop,10,16,.034*band.length,.39*band.r)

def hand(name,right,front=False):
    global active
    active=bpy.data.collections.new(name)
    scene.collection.children.link(active)
    parts[name]=[]
    # The hand is centred on the grip so both long- and short-gun animations
    # can move it without retargeting the firing finger and the watch.
    s=1 if right else -1
    x=32 if right else (-45 if front else -32)
    y=-69 if right else (-8 if front else -78)
    z=14 if right else (-265 if front else -1)
    wrist=(x+s*17,y-17,z+57)
    rx,ry,rz=wrist
    if right:
        top=Form('Trigger • thenar and thumb',[
            (48,-89,76,19,17),(36,-74,58,24,23),(19,-57,46,21,19),
            (6,-45,42,17,16),(-5,-37,38,14,14),(-14,-36,29,13,13),
            (-19,-33,15,11.6,11.2),(-19,-34,3,10.6,10.4),
            (-18,-36,-8,10,9.6),(-18,-37,-16,8,7),(-18,-38,-20,.25,.25)
        ],folds=[(.197,.3,.91,-.046),(.239,.65,.78,.049),(.418,.5,1.1,.035),(.46,.28,.69,.042),(.662,.18,.95,-.046),(.705,.57,.59,-.04)],orientation=.7)
        # Full grain leather side saddle, anatomically rolled forward.
        top.patch('Finger cap',leather,.705,.983,-1.16,1.48,.69,0,.31)
        top.seam(.26,.89,lambda u:.94-.11*cos(pi*u)+.12*sin(5*u),.32,.304)
        guard(top,.13,.452,.098,.71,5)
        top.patch('Web reinforcement',rim,.48,.64,-.36,.53,.38,0,.23)
        top.patch('Inset textile tongue',welt,.486,.631,-.31,.48,.68,0,.09)
        for side in (-1,1):
            for start,shade in ((.524,marker),(.563,thread_dull)):
                line('Chevron',shade,[top.at(start+.035*abs(j/5),.081+side*.214*j/5,1.02) for j in range(6)],.448)
        # Outer palm blends up to the cocked thumb below the first knuckle.
        hand_base=Form('Grip saddle',[(43,-78,68,22,20),(33,-73,48,24,27),(20,-65,41,24,30),
            (4,-61,35,19,27),(-9,-56,25,15,21),(-16,-52,14,7,12),(-15,-54,12,.21,.5)],canvas,[(.316,.18,1.28,.045),(.373,.2,.68,.033)])
        hand_base.seam(.18,.75,lambda u:1.51+.11*sin(u*pi),.32,.25)
    else:
        tx=-32 if front else -24
        ty=20 if front else y+43
        top=Form('Support • thumb',[
            (rx,ry+5,rz+6,19,20),(x-5,y+7,z+39,18.8,19.5),
            (x-5,(ty+y)/2,z+21,16.7,18),(x-5,ty-13,z+8,14.6,16),
            (x-4,ty-7,z-6,13.3,14.5),(tx-4,ty-1,z-21,12.1,13.3),
            (tx,ty+.5,z-31,11.4,11.3),(tx,ty+2,z-42,10.6,10.3),
            (tx,ty+4,z-52,10.7,10.3),(tx,ty+4,z-59,7.9,7.7),(tx,ty+4,z-63,.25,.25)
        ],folds=[(.12,.28,.9,.031),(.165,.27,.77,.036),(.421,.18,1.12,-.038),(.461,.32,.86,-.031),(.633,.3,.85,.036),(.689,.28,.68,.025),(.71,-.76,.53,.041)],orientation=.37)
        top.patch('Support thumb tip',leather,.705,.98,-1.082,1.58,.7,0,.32)
        top.seam(.379,.908,lambda u:.83+.12*cos(5*u),.42,.308)
        top.seam(.42,.88,lambda u:-.78+.15*cos(5*u),.4,.249)
        guard(top,.089,.397,.46,.738,5)
        top.patch('Suede kite',leather,.467,.627,-.427,.627,.75,.015,.45)
        top.seam(.47,.61,lambda u:.478-.083*cos(pi*u),.91,.264)
    if front: jacket(rx,ry,rz)
    # Doubled wrist seam below the metal watch and a strap on the inside.
    cuff=Form('Wrist gusset',[
        (rx,ry,rz-6,30,30),(rx+s,ry-1,rz-3,34,33),
        (rx+2*s,ry-2,rz+2,35,34),(rx+4*s,ry-4,rz+14,36,35),
        (rx+6*s,ry-5,rz+18,36,35),(rx+8*s,ry-8,rz+23,35,34)
    ],leather,[(.28,.7,.42,.018)])
    for t in (.26,.724):
        line('Gusset piping',piping,[cuff.at(t,pi-.001-i/66*(tau-.002),.28) for i in range(67)],.78,6)
        stitches(lambda v:cuff.at(t+.054,pi-v*tau,.29),65,.29)
    if not right:
        # Narrow double reinforcement and squared keepers at the strap lugs.
        for side in (-1,1):
            a=side*.91
            cuff.patch('Watch strap',grip,.305,.828,a-.249,a+.249,.93,0,.71)
            for t in (.421,.573,.721):
                cuff.patch('Buckle flute',tread,t-.046,t+.048,a-.214,a+.214,1.63,0,.57)
    if right:
        cuff.patch('Closure',black,.345,.682,-.73,.75,1.2,0,.29)
        for j in range(9):
            cuff.patch('Hook-and-loop ridges',grip,.36,.651,-.6+j*.14,-.533+j*.14,1.76,.002,.62)

hand('Trigger',True)
hand('Support',False)
hand('SupportLong',False,True)

# Store an editable assembly with live subdivision surfaces. Explode each
# pose into its own display bay in Blender, while GLB retains the grip origin.
for i,(name,items) in enumerate(parts.items()):
    for obj in items:
        obj.location.x+=.195*i
bpy.ops.wm.save_as_mainfile(filepath=str(ART/'gloves.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_gloves.py')))
