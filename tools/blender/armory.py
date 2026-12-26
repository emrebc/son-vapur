"""Decorative hard-surface game meshes for Son Vapur. Run in background Blender.
    blender --factory-startup -b -t 2 --python tools/blender/armory.py
The source has one editable collection per ornament. The GLB has a separate
node per collection, with one primitive for each shader slot. Runtime paint,
engraving and animation are applied by gunModels.ts.
"""
from pathlib import Path
import runpy
from math import cos, sin, pi
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/models"
ART = ROOT / "art/blender"
for directory in (OUT, ART):
    directory.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.name = "Son Vapur • Hard surface"
scene.unit_settings.system = 'NONE'
palette = {"paint": 0x75818C, "edge": 0xA3ACB3, "steel": 0x51575C, "dark": 0x272B31,
           "rubber": 0x202024, "black": 0x101216, "tritium": 0x93FACC, "dot": 0xFA5839}
slots = {}
for kind, tone in palette.items():
    material = bpy.data.materials.new(kind)
    material.diffuse_color = (*[((tone >> j & 255) / 255) ** 2.2 for j in [16, 8, 0]], 1)
    material.metallic = .07 if kind in ("black", "tritium", "dot") else .66
    material.roughness = .31 if kind in ("edge","paint") else .52
    slots[kind] = material

def group(name, col, row):
    global batch, origin
    batch = bpy.data.collections.new(name)
    scene.collection.children.link(batch)
    origin = Vector((col * 42, 0, row * 41))
    batch["pivot"] = origin

def basis(p):
    return Vector((p[0], -p[2], p[1]))

def model(name, material, points, faces, bevel=0, segments=3, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([basis(p) for p in points], [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    if not smooth:
        for e in bm.edges:
            if e.is_manifold:
                e.smooth = e.calc_face_angle() < .52 or bevel > 0
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    item = bpy.data.objects.new(name, mesh)
    batch.objects.link(item)
    item.data.materials.append(slots[material])
    item.location = origin
    if bevel:
        mod = item.modifiers.new("Edge relief", 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'ANGLE'
        mod.angle_limit = .46
        mod.harden_normals = True
        normal = item.modifiers.new("Panel highlights", 'WEIGHTED_NORMAL')
        normal.weight = 68
        normal.keep_sharp = True
    return item

def oriented(x, y, z, axis='z'):
    return (x,y,z) if axis=='z' else (z,y,x) if axis=='x' else (x,z,y)

def prism(label, kind, outline, start, end, bevel=.16, axis='z', segments=3):
    n=len(outline)
    points=[oriented(u,v,k,axis) for k in [start,end] for u,v in outline]
    faces=[list(range(n)),list(range(n,2*n))]
    faces.extend([[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)])
    return model(label,kind,points,faces,bevel,segments)

def panel(label,kind,x,y,z,w,h,d,r=.12,tilt=0):
    outline=[(x+a*cos(tilt)-b*sin(tilt), y+b*cos(tilt)+a*sin(tilt))
             for a,b in [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]]
    return prism(label,kind,outline,z-d/2,z+d/2,r,segments=2 if w<4 or h<1 else 3)

def disc(name, kind, x,y,z,r,length,bevel=.08,axis='z',count=24):
    outline=[(x+r*cos(i*2*pi/count),y+r*sin(i*2*pi/count)) for i in range(count)]
    return prism(name,kind,outline,z-length/2,z+length/2,bevel,axis,2)

def ring(name,kind,x,y,z,profile,axis='z',count=32,etch=0):
    n=len(profile)
    points=[]
    for i in range(count):
        for radius,depth in profile:
            a=i*2*pi/count
            radius += etch if i%2 and radius>profile[0][0] else 0
            points.append(oriented(x+radius*cos(a),y+radius*sin(a),z+depth,axis))
    faces=[]
    for i in range(count):
        for j in range(n):
            a=i*n
            b=(i+1)%count*n
            faces.append([a+j,b+j,b+(j+1)%n,a+(j+1)%n])
    return model(name,kind,points,faces)

def bezel(name,kind,x,y,z,r,border=.21):
    return ring(name,kind,x,y,z,[(r-border,-.12),(r,-.12),(r,.02),(r-.09,.12),
                                 (r-border,.1)])

def screw(x,y,z,r,tilt=.4):
    disc("Inset","black",x,y,z,r,.24,.055)
    disc("Drive","edge",x,y,z+.13,r*.77,.22,.06)
    disc("Recess","dark",x,y,z+.236,r*.47,.084,.02,count=6)
    panel("Notch","black",x,y,z+.275,r*1.25,.24,.07,.02,tilt)

# Notch skyline and luminous front tab.
group("Crown",-1,1)
prism("Swept base","dark",[(-12.3,-9.8),(12.3,-9.8),(12.3,-8.0),(10.6,-6.5),
                            (-10.6,-6.5),(-12.3,-8)],-6.9,6.8,.38)
prism("Saddle","steel",[(-11.4,-7),(-10.4,-1.8),(-8.6,0),(-4.2,0),(-3.43,-.74),
                        (-3.43,-4.2),(-2.87,-5.16),(-1.95,-5.49),(1.95,-5.49),
                        (2.87,-5.16),(3.43,-4.2),(3.43,-.74),(4.2,0),(8.6,0),
                        (10.4,-1.8),(11.4,-7)],-4.1,5.57,.28)
for s in (-1,1):
    prism("Swept wing","dark",[(-6.63,-7.5),(-3.5,-.82),(3.9,-.82),(5.4,-4.75),
                               (5.4,-6.86)],s*4.1,s*9.81,.37,'x')
    x=6.65*s
    prism("Sight recess","black",[(s*a,b) for a,b in [(3.92,-4.9),(3.92,-1.2),
          (4.58,-.5),(8.44,-.5),(9.8,-1.86),(10.4,-5.95),(4.6,-5.95)]],5.35,5.85,.17)
    bezel("Capsule","edge",x,-2.7,5.98,1.74,.31)
    disc("Lamp","tritium",x,-2.7,5.94,1.295,.33,.09)
    for j in range(3):
        panel("Reflection baffle","steel",x+s*.49,-4.79-j*.392,5.88,5.18,.14,.08,.025)
    disc("Pivot","dark",1.84,-3.75,s*10.15,1.42,1.55,.12,"x")
    disc("Pivot cap","edge",1.84,-3.75,s*10.92,.82,.28,.065,"x",8)
    disc("Pin","black",1.84,-3.75,s*11.09,.42,.11,.025,"x",6)
for j in range(4):
    panel("Baffle","steel",0,-7.21-j*.546,6.88,20.1,.23,.195,.061)

group("Post",0,1)
prism("Front ramp","dark",[(-6.7,-8),(-4.3,-7.14),(-1.86,-.72),(.1,0),(4.82,0),
                        (5.4,-.64),(5.4,-6.03),(6.3,-8.42)],-2.17,2.17,.31,'x')
bezel("Blade edge","steel",0,-2.05,5.5,1.875,.24)
disc("Luminary","dot",0,-2.05,5.54,1.64,.37,.079)
for i in range(4):
    panel("Front grip","steel",0,-4.5-i*.54,5.43,3.56,.18,.18,.066)

# Camera-facing inset, ridged shoulders and polished indicator.
group("Cap",1,1)
for m,face,k,d in [('black',29.35,1,.33),('steel',30.24,.918,.39),('dark',31.36,.82,.29)]:
    shape=[(-11,-6.52),(-11,8.64),(-8.69,10.89),(8.69,10.89),(11,8.64),(11,-6.52),
           (9,-8.9),(5.74,-8.9),(4,-6.81),(-4,-6.81),(-5.74,-8.9),(-9,-8.9)]
    prism("Inset "+m,m,[(x*k,y*k) for x,y in shape],face-.62,face+1.33,d)
for s in (-1,1):
    for j in range(9):
        panel("Pressed lines","steel",s*6.41,-3.09+j*1.048,32.75,3.97,.42,.266,.094,s*.203)
    screw(7.36*s,6.7,32.86,1.39,s*1.095)
    prism("Shoulder lip","edge",[(s*9,-6.3),(s*9.3,-6.77),(s*9.4,6.45),(s*9.07,7.33)],
          31.32,31.695,.075)
bezel("Inset loop","edge",0,5.21,32.8,2.44,.34)
disc("Inner face","black",0,5.21,32.844,2.02,.38,.08)
disc("Index","steel",0,5.21,33.015,1.18,.22,.06)
panel("Safety lash","dark",0,-10.65,29,26,2.61,5.16,.61)
for s in (-1,1):
    prism("Lower chamfer","steel",[(s*11.34,-12.06),(s*9.18,-13.59),
          (s*7.85,-13.44),(s*5.35,-11.96)],28.5,31.32,.225)

group("Spur",-1,0)
# Ring-shaped silhouette instead of the flat hammer wedge.
prism("Swept rise","steel",[(22,-14),(27.8,-14),(37.76,-1.9),(37.01,3.74),(33.5,4),
                              (29.75,-5.12)],-3.55,3.55,.93,"x")
ring("Crest","steel",38.08,3.25,0,[(2.62,-3.31),(3,-4.12),(4.91,-4.12),(5.73,-3.26),
                     (5.73,3.26),(4.91,4.12),(3,4.12),(2.62,3.31)],"x",36)
for i in range(8):
    a=-.37+i*.294
    x=38.08+5.77*cos(a)
    y=3.25+5.77*sin(a)
    prism("Flute","dark" if i%3 else "edge",
          [(x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v)
          for u,v in [(-.25,-.46),(.28,-.46),(.28,.46),(-.25,.46)]],-3.73,3.73,.15,"x",2)
for i in range(3):
    panel("Spur ridge","dark",0,-8.5+i*1.68,32.08+i*1.32,5.14,.8,1.42,.22)

group("Dial",0,0)
# Relief around the rotary index catches a rim of skylight.
prism("Shoe","dark",[(-14,-10),(-14,5.85),(-11.2,10.71),(11.2,10.71),
                       (14,5.85),(14,-10),(11,-13),(-11,-13)],-8,9.87,1.04)
for s in (-1,1):
    panel("Raised shoulder","paint",s*11.85,-.76,10.12,4.24,15.41,2.41,.773,s*.045)
    for j in range(5):
        panel("Radial cut","dark",s*11.87,-6+j*2.08,11.32,2.53,.625,.37,.169)
    screw(s*11.38,6.394,11.41,1.34,s*.39)
disc("Inner ring","black",0,0,10.34,10.25,1.32,.29)
ring("Dial flank","steel",0,0,12.28,[(5.9,-1.5),(8.6,-1.5),(9.14,-.97),(9.14,1.02),
                                  (8.69,1.64),(5.9,1.64)],count=60,etch=.454)
for j in range(20):
    a=j*2*pi/20
    panel("Index stroke","edge" if j%5==0 else "black",7.42*cos(a),7.42*sin(a),
          13.992,1.95 if j%5==0 else 1.24,.43,.153,.037,a)
disc("Washer","dark",0,0,12.71,6.74,2.72,.43)
screw(0,0,14.16,4.91,1.197)
for s in (-1,1):
    disc("Wheel end","dark",0,0,s*15.7,9.65,5.7,.73,"x",32)
    ring("Scroll","steel",0,0,s*18.73,[(4.6,-2.52),(8.93,-2.52),(9.18,-1.86),
                                      (9.18,1.86),(8.93,2.52),(4.6,2.52)],"x",52,.46)
    disc("Seat","black",0,0,s*21.08,6.38,1.38,.343,"x",32)
    disc("Wheel face","edge",0,0,s*21.88,4.64,1.14,.23,"x",8)
    disc("Hex recess","dark",0,0,s*22.46,2.29,.28,.07,"x",6)

group("Bridge",1,0)
prism("Saddle latch","dark",[(-30,-4),(-32,-.42),(-31,2.46),(-28.54,4.75),(-17.4,4.75),
         (-12.73,3.19),(12.73,3.19),(17.4,4.75),(28.54,4.75),(31,2.46),(32,-.42),
         (30,-4),(18.81,-4),(15.67,-3.2),(-15.67,-3.2),(-18.81,-4)],-6,7,.695)
panel("Brace","steel",0,.9,6.99,33.37,5.432,5.113,1.91)
for i in range(3):
    panel("Rib","dark",0,-.36+i*1.41,9.57,28.93,.54,.46,.193)
for s in (-1,1):
    screw(s*24.453,.148,7,3.245,s*.866)
    for i in range(4):
        panel("Grip","steel",s*(17.58+i*.974),.467,7.14,.384,5.3,.537,.174,s*-.113)

group("Window",0,-1)
# Top insert with rounded stepped rim, chevron engraving and side catches.
prism("Pad","dark",[(-10,-.46),(-10,.86),(-8.46,2.18),(8.46,2.18),
    (10,.86),(10,-.46)],-18.55,18.55,.334)
panel("Insert","edge",0,1.84,0,17.49,1.578,31.32,.685)
panel("Face","steel",.494,2.52,0,14.916,.718,29.45,.303)
for j in range(4):
    panel("Track","dark",0,2.937,-8.635+1.392*j,8.33,.159,.47,.075)
for s in (-1,1):
    panel("Rail","black",s*8.02,2.671,0,.468,.225,22.745,.08)
    disc("Flush catch","dark",s*4.545,9.62,2.939,1.08,.22,.051,"y",14)
    disc("Stub","edge",s*4.545,9.62,3.04,.663,.194,.045,"y",6)


group("Vane",-1,-1)
# A ventilated leaf and a swept rear silhouette for the wooden long gun.
prism("Leaf","steel",[(-16,-10),(-16,-5.1),(-12,-1),(-4.34,-1),(-2.9,-4.5),
      (0,-5.35),(2.9,-4.5),(4.34,-1),(12,-1),(16,-5.1),(16,-10)],-6,6,.45)
for s in (-1,1):
    prism("Weld","dark",[(s*4.01,-6.45),(s*5.08,-1.53),(s*11,-1.53),
          (s*14.43,-5.55),(s*14.43,-6.45)],5.84,6.38,.147)
    panel("Stripe","tritium",s*7.94,-3.53,6.49,1.32,3,.31,.154)
    panel("Tick","edge",s*10.6,-3.998,6.45,.53,2.27,.247,.092)
    prism("Leaf stock","dark",[(-26,-13),(-24,-7.65),(3.1,-3.86),(4.92,-12.34)],
          s*9.7,s*13.44,.414,"x")
    for i in range(6):
        panel("Calibration","edge",s*11.12,-8.27+.531*i,-21+3.68*i,1.68,.253,.46,.087)
    disc("Pin ring","dark",-16,-10.91,s*13.67,2.533,2.4,.245,"x",16)
    disc("Pin face","edge",-16,-10.91,s*14.92,1.293,.7,.125,"x",8)
for j in range(3):
    panel("Scallop","dark",0,-7.44-j*.936,6.22,25.67,.37,.47,.119)

group("Vernier",1,-1)
# A metal ridge, leaf scale and pressed sides distinguish this profile.
prism("Shoe","paint",[(-13.2,-9.5),(-12,6.33),(-9.53,8.771),(9.53,8.771),
          (12,6.33),(13.2,-9.5),(10.56,-12),(-10.56,-12)],-11,9.61,1.264)
prism("Index bed","dark",[(-11.48,-9.532),(-10.682,4.38),(-8.735,6.865),
          (8.735,6.865),(10.682,4.38),(11.48,-9.532)],9.332,10.49,.41)
for i in range(-4,5):
    panel("Graduation","edge",i*2.06,2.78,10.63,.43,2.213 if i%2 else 3.536,.336,.12)
panel("Needle","dot",0,.73,10.825,.542,1.462,.327,.106)
panel("Push pad","steel",0,-5.037,10.638,17.41,7.802,8.483,2.41)
for j in range(4):
    panel("Rib","dark",0,-7.44+j*1.42,14.93,13.702,.686,.63,.215)
for s in (-1,1):
    disc("End cap","steel",0,.24,14.11*s,7.645,6.32,.804,"x")
    disc("Bearing","black",0,.24,17.27*s,4.203,.746,.238,"x")
    disc("Bearing pin","edge",0,.24,17.62*s,2.821,.77,.145,"x",7)

group("Bracket",0,2)
# Low-profile outline. The open centre always leaves the dot visible.
prism("Shoulder","dark",[(-12,-9.4),(-11.76,-2.876),(-10.774,-.22),(-3.85,-.22),
      (-3.45,-4.457),(-2.68,-4.9),(2.68,-4.9),(3.45,-4.457),(3.85,-.22),
      (10.774,-.22),(11.76,-2.876),(12,-9.4)],-5.7,5.752,.42)
panel("Bottom stripe","tritium",0,-5.934,5.817,10.466,1.096,.337,.142)
for s in (-1,1):
    panel("Band","tritium",4.863*s,-3.525,5.817,1.066,5.021,.337,.14,-.048*s)
    for i in range(5):
        panel("Chevron","steel",8.44*s,-1.81-i*1.322,5.81,3.846,.376,.34,.125,.21*s)
    prism("Wing","steel",[(-5.43,-7.42),(-3.41,-2.959),(4.812,-2.959),(5.4,-7.42)],
          s*10.662,s*12.314,.39,"x")
panel("Foot","black",0,-8.547,0,25.219,2.992,13.616,.692)

group("Collar",1,2)
# Stippled backstrap seen under the moving breech in the view model.
prism("Palm swell","dark",[(24.31,-14.6),(32.231,-12.02),(37.06,-14.09),(39.187,-18.87),
         (36.17,-22.39),(26.3,-24.847),(22.376,-21.007)],-14.675,14.675,1.457,"x",4)
prism("Pad","rubber",[(-11.836,-20.216),(-12.73,-16.12),(-10.37,-14.52),
      (10.37,-14.52),(12.73,-16.12),(11.836,-20.216)],35.709,39.314,.947)
for j in range(3):
    panel("Backstrap rib","dark",0,-16.45-j*1.2,39.434,18.677,.569,.442,.183)
for s in (-1,1):
    disc("Backstrap pin","steel",29.53,-16.121,14.619*s,2.958,.974,.23,"x",20)
    disc("Socket","black",29.53,-16.121,15.113*s,1.536,.29,.094,"x",8)
    disc("Rivet","edge",29.53,-16.121,15.347*s,.926,.2,.073,"x",14)

group("Heel",-1,2)
prism("Spine","steel",[(-12.8,-25.561),(-12.88,-8.844),(-9.317,6.134),(9.317,6.134),
      (12.88,-8.844),(12.8,-25.561),(9.852,-28.71),(-9.852,-28.71)],18.99,25.297,1.36)
prism("Well","dark",[(-7.352,-21.1),(-7.352,5.728),(7.352,5.728),
      (7.352,-21.1),(5.312,-23.64),(-5.312,-23.64)],24.96,26.212,.454)
for s in (-1,1):
    screw(9.961*s,-13,25.43,1.595,s*.514)
    panel("Riser","edge",s*9.972,-4,25.521,.59,10.748,.402,.145,-s*.101)
for j in range(6):
    panel("Tread","steel",0,-8.7-j*2.036,26.374,10.816,.903,.551,.24)

# Original reliefs for the two long-gun skins. The local X coordinate is
# depth from the centre of the model. Do not mirror normals during import.
def flank(name, kind, side, contour, a, b, bevel=.26):
    return prism(name, kind, contour, side*a, side*b, bevel, 'x', 2)

def strip(name, kind, side, z, y, x, w, h, d, bevel=.23, angle=0):
    outline=[(z+a*cos(angle)-b*sin(angle), y+b*cos(angle)+a*sin(angle))
             for a,b in [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]]
    return flank(name,kind,side,outline,x-d/2,x+d/2,bevel)

def oval(name, kind, side, z, y, x, w, h, depth, bevel):
    outline=[(z+w*cos(i*pi/13), y+h*sin(i*pi/13)) for i in range(26)]
    return flank(name,kind,side,outline,x-depth,x,bevel)

def fastener(s,z,y,x,r,carved=False):
    # Spun bevels, a shadow line in the recess, then either an inset socket
    # or the softly domed, dark head of a rivet.
    profile=[(.22,-.68),(1.18,-.68),(1.18,-.23),(.98,.08),(.25,.08)]
    ring("Seating shadow","black",z,y,x*s,[(a*r,b*s) for a,b in profile],"x",20)
    if carved:
        ring("Burnished bezel","edge",z,y,x*s,[(a*r,b*s) for a,b in
                  [(.49,-.16),(.96,-.16),(.92,.43),(.78,.72),(.54,.72)]],"x",20)
        disc("Drive","dark",z,y,(x+.19)*s,.57*r,.47,.065,"x",6)
        disc("Core","black",z,y,(x+.446)*s,.31*r,.06,.015,"x",6)
    else:
        cap=[(.11,-.24),(.96,-.24),(.965,.53),(.82,1.14),(.46,1.66),(.11,1.79)]
        ring("Dome","steel",z,y,x*s,[(a*r,b*s) for a,b in cap],"x",18)
        disc("Dome tip","steel",z,y,(x+1.532)*s,.154*r,.51,.045,"x",12)

# Tiered graphite casting. Broad faces carry the selected cosmetic skin.
group("Bastion",-2.65,.8)
prism("Keel","steel",[(-167,-11),(-159,-39),(-149,-44),(-72,-44),(-60,-40),
      (-28,-42),(-5,-48),(19,-54),(34,-35),(38,-11)],-19.2,19.2,2.27,'x')
prism("Top shell","paint",[(-168,7),(-163,14),(-53,14),(-32,17),(31,17),
      (38,10),(38,-10),(-155,-12),(-166,-7)],-21,21,2.51,'x')
prism("Split line","black",[(-163,-10),(37,-10),(36,-13),(-160,-14)],-20,20,.51,'x')
prism("Front flange","dark",[(-164,-20),(-151,-22),(-151,-62),(-163,-57)],-22.5,22.5,1.6,'x')
prism("Back flange","dark",[(-74,-26),(-66,-25),(-64,-55),(-74,-62)],-22.5,22.5,1.6,'x')
prism("Undercoat","black",[(-151.9,-38),(-73.3,-38),(-73.3,-44.6),(-151.9,-44.6)],
      -17.35,17.35,.51,'x')
for s in (-1,1):
    flank("Angled cheek","paint",s,[(-160,-13),(-78,-13),(-68,-34),(-68,-60),
          (-81,-66),(-150,-66),(-161,-54)],16.5,22.8,1.77)
    flank("Cast lip","steel",s,[(-161,-53),(-151,-60),(-81,-60),(-68,-55),
          (-67,-63),(-80,-69),(-151,-69),(-162,-59)],16.3,24.3,1.14)
    flank("Polished edge","edge",s,[(-150,-61),(-82,-61),(-81,-62),(-149,-62.6)],
          23.8,24.56,.19)
    flank("Inset boundary","dark",s,[(-150,-21),(-87,-21),(-78,-32),(-78,-52),
          (-84,-56),(-141,-56),(-150,-49)],22.1,23.25,.46)
    flank("Brushed field","steel",s,[(-148,-24),(-89,-24),(-81,-33),(-81,-50),
          (-86,-54),(-140,-54),(-148,-47)],22.8,23.57,.34)
    for k in range(3):
        strip("Milled bed","dark",s,-140+k*6,-38,23.747,3.1,17,.64,.271,-.244)
        strip("Lip","edge",s,-138.4+k*6,-38,23.823,.71,14,.48,.154,-.244)
    flank("Skirt","paint",s,[(-77,-12),(32,-12),(32,-30),(19,-47),(-8,-40),
          (-55,-39),(-67,-34)],18.1,20.77,1.12)
    strip("Clamshell flange","steel",s,-61,-12,21.83,189,3.8,2.96,.765)
    strip("Reveal","dark",s,-61,-10.27,21.39,188,1.3,.97,.31)
    flank("Channel","black",s,[(-138,8.5),(-39,8.5),(-27,4),(-30,-7.8),
          (-135,-7.8),(-141,-3.9),(-141,6)],20.1,21.57,.39)
    strip("Channel top edge","edge",s,-89,8.8,21.28,94,1.63,1.73,.354)
    strip("Channel spine","steel",s,-87,-7.71,22.047,99,3.47,3.36,.781)
    for k in range(3):
        strip("Running hinge","dark",s,-128+k*41,-7.72,22.42,13.73,4.07,4.28,.97)
    flank("Shoulder ridge","dark",s,[(-32,-7),(-24,10),(-20,11),(-9,0),(-13,-8)],
          20.24,25.01,1.48)
    flank("Shoulder wear","steel",s,[(-29,-6),(-24,7),(-22.5,8),(-16,1),(-17,-7)],
          24.3,25.55,.411)
    flank("Breech brace","steel",s,[(-8,-7),(0,10),(28,10),(35,-1),(34,-8)],
          20.58,23.14,.764)
    for j in range(4):
        strip("Baffle","dark",s,1+j*6,1,23.27,2.64,11,.83,.32,-.448)
    flank("Seat","dark",s,[(-72,-16),(-63,-16),(-59,-19),(-50,-19),(-45,-24),
          (-48,-32),(-65,-32)],20,22.74,.97)
    strip("Paddle","steel",s,-58,-24.8,23,17,10.86,6.73,2.16)
    for i in range(5):
        strip("Paddle grip","dark",s,-64+i*3,-24.8,26.37,1.232,7.52,1.66,.47)
    fastener(s,-153,.78,21.53,4.4,True)
    fastener(s,-36,-29,21,3.16,True)
    fastener(s,22,-19.75,20.94,3.82,True)
    # Different silhouettes on the two sides for the interactive viewer.
    if s<0:
        disc("Index bed","dark",-9,-27,21*s,9.28,2.33,.44,'x',24)
        disc("Selector face","steel",-9,-27,23.5*s,7.3,4.5,1.25,'x',20)
        strip("Swept switch","dark",s,.07,-29.5,26,28,7.336,6,1.8,-.27)
        for j in range(4):
            strip("Thumb rib","steel",s,4.4+2.23*j,-30.7-.62*j,29,1.184,5,1.32,.47,-.27)
        fastener(s,-9,-27,29.16,2.18,True)
        for a in (-.84,.16,1.06):
            strip("Index","edge",s,-9+12*sin(a),-27+9.75*cos(a),21.13,.82,3.61,.93,.22,-a)
    else:
        flank("Opposite flange","dark",s,[(-22,-16),(7,-16),(11,-23),(7,-34),
              (-22,-33)],20,23.5,1.22)
        fastener(s,-12,-24,23.8,5.12,True)
        fastener(s,1,-24,23.8,2.42,True)

group("BastionSlide",-2.65,-.98)
for s in (-1,1):
    strip("Sliding plate","steel",s,-101,0,21.837,72,12.69,1.67,.658)
    strip("Flush strip","edge",s,-102,1.46,22.638,66,7.19,.962,.39)
    strip("Polish","dark",s,-96,-2.882,22.812,47,1.325,.525,.19)
    for j in range(5):
        strip("Vertical knurl","dark",s,-83+2.4*j,.85,23.275,.93,7.33,.479,.16,-.23)
    fastener(s,-126,.67,23.25,2.74,True)

# The second silhouette is folded, rounded and asymmetric. Soft domes,
# impressed ellipses, a long scalloped contour and a raised rear knuckle.
group("Ferry",2.65,.8)
prism("Folded shell","steel",[(-166,8),(-156,12),(27,12),(40,1),(39,-34),
      (28,-47),(7,-49),(-10,-44),(-131,-44),(-162,-38)],-19.23,19.23,2.26,'x')
prism("Rear shoe","dark",[(22,7),(39,4),(42,-38),(33,-47),(20,-47)],
      -21,21,1.91,'x')
prism("Front shoe","dark",[(-169,9),(-150,8),(-151,-47),(-168,-44)],
      -21.12,21.12,1.91,'x')
prism("Return","black",[(-152,-39),(-75,-39),(-75,-45.1),(-152,-45.1)],
      -17.1,17.1,.51,'x')
for s in (-1,1):
    flank("Folded edge","paint",s,[(-162,6),(-148,9),(26,8),(36,.24),(36,-29),
          (18,-46),(-12,-42),(-66,-41),(-75,-52),(-150,-52),(-163,-42)],16.52,20.49,1.21)
    strip("Rolled edge","dark",s,-67,6.63,20.627,187,3.67,2.9,.96)
    strip("Rolled highlight","steel",s,-65,7.48,21.76,185,1.714,1.346,.5)
    strip("Lower hem","dark",s,-113,-50.93,18.75,82,5,5.5,1.1)
    strip("Hem highlight","steel",s,-112,-49,21.38,75,1.438,1.43,.422)
    flank("Rear gusset","steel",s,[(6,4),(33,3),(33,-29),(19,-43),(9,-43),
          (3,-32)],19.83,22.19,.91)
    oval("Pressed perimeter","dark",s,-111,-29.6,21.12,28.62,9.74,1.153,.432)
    oval("Pressed bevel","steel",s,-111,-29.6,22.16,26.7,8.53,2.41,1.03)
    oval("Recess","dark",s,-111,-29.6,22.34,24.84,6.68,.522,.195)
    oval("Cold stamp","paint",s,-111,-29.6,22.47,21.86,5.73,.625,.185)
    strip("Wear line","edge",s,-111,-35.74,22.45,16.55,.649,.33,.137)
    for z,y,r in [(-152,-4,4.74),(-147,-29,3.81),(-63,-31.2,3.866),(-33.5,-33,3.63)]:
        fastener(s,z,y,20.747,r)
    fastener(s,23,-6,22.37,4.06)
    fastener(s,17.3,-33.8,22.45,3.667)
    flank("Channel lip","black",s,[(-143,5),(-36,5),(-32,1),(-40,-9.41),
          (-135,-9.41),(-143,-6)],20.18,21.3,.435)
    strip("Channel fold","steel",s,-86,-10.27,21.62,95,2.63,2.07,.81)
    if s<0:
        # Flowing side contour with a stamped spine and a knurled flange.
        flank("Swept cover","dark",s,[(10,2),(12,-16),(6,-26),(-9,-27),(-47,-21),
              (-78,-17),(-78,-12),(-38,-10),(-29,-3)],20.31,22.93,1.14)
        flank("Lift","steel",s,[(7,-2),(6,-20),(-10,-23),(-44,-18),
              (-68,-15),(-34,-13),(-21,-8)],22.14,24.39,.67)
        strip("Pressed rib","edge",s,-27,-16.26,24.43,40,2.15,.98,.375,-.087)
        strip("Pad","dark",s,-68,-17,25,21,8.7,7.38,1.57)
        for i in range(6):
            strip("Stamp tooth","steel",s,-75.2+2.71*i,-17,28.62,1.63,6.31,1.93,.527)
        disc("Knuckle","steel",0,-14,25*s,8.41,3.92,1.51,'x',24)
        fastener(s,0,-14,26.86,4.6,True)
    else:
        flank("Reinforcement","dark",s,[(-74,-18),(-66,-14),(-8,-13),(-2,-20),
              (-14,-27),(-55,-26)],20.17,23.64,.81)
        strip("Emboss","steel",s,-36,-19.57,24.64,51,8.53,4.26,1.56)
        fastener(s,-54,-19.57,26.93,2.76)
        fastener(s,-16,-19.57,26.93,2.76)

group("FerrySlide",2.65,-.98)
for s in (-1,1):
    strip("Scuff","steel",s,-108,-1.77,21.615,67.6,11.29,1.77,.68)
    strip("Press","edge",s,-115,-.8,22.62,49.4,6.07,1.26,.57)
    strip("Slot","dark",s,-115,-.9,23.18,43.17,2.83,.626,.19)
    flank("Knuckle","dark",s,[(-86,2.66),(-78,2.09),(-76,-6.17),(-87,-5.96)],
          21.56,25.43,.863)
    if s>0:
        flank("Paddle","steel",s,[(-85,1.31),(-79,1.94),(-78,-5.92),(-85,-5.19)],
              24.83,39.73,.89)
        disc("End","dark",-81.86,-2,40,5.148,8.748,1.41,'x',21)
    else:
        fastener(s,-81.64,-1.62,25.66,2.81)

# Save the editable parts first. Only the derived GLB flattens modifiers.
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.region_3d.view_distance=325
        v.region_3d.view_rotation=(.807,.568,.112,.071)
        v.region_3d.view_location=(0,0,9)
        v.overlay.show_floor=False
        v.shading.color_type='MATERIAL'
        v.shading.show_cavity=True
        v.shading.cavity_type='BOTH'
        v.shading.show_shadows=True
        v.region_3d.view_perspective='ORTHO'
bpy.ops.wm.save_as_mainfile(filepath=str(ART / 'armory.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_armory.py')))
