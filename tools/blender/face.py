"""Sculpt and bake Son Vapur's auricle and nasal relief in Blender 5.

From the project root run
    blender --background --factory-startup --python tools/blender/face.py
Rebake edited cages with the Blender file open and add -- --bake to the command.
All control vertices are millimetres. Blender's +Z is up and -Y is forward.
No scene models, third-party scripts or online resources are required.
"""

from pathlib import Path
from math import cos, sin, pi, sqrt, exp
import sys
import struct
from base64 import b64encode

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
SAVE = ROOT / 'art/blender/face.blend'
EXPORT = ROOT / 'src/faceGeometry.ts'
NOSTRUM = 'Nose • frontal cage'
KEEP = 'Auricle • editable folds'
SOURCE = 'Nasal bridge • editable cage'
BAKE = 'Runtime meshes'
LOD = (2900, 270)
TAU = 2*pi


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def obj(collection, name, verts, faces, level=1):
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    m.update()
    o = bpy.data.objects.new(name, m)
    collection.objects.link(o)
    for f in m.polygons:
        f.use_smooth = True
    if level:
        mod = o.modifiers.new('Sculpt smoothing', 'SUBSURF')
        mod.levels = mod.render_levels = level
    return o


def set_active(o):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o
    o.select_set(True)


def apply(o, typ, **kwargs):
    mod = o.modifiers.new(typ.title(), typ)
    for k, v in kwargs.items():
        setattr(mod, k, v)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def surface(collection, name, rows, level, close=False):
    cols = len(rows[0])
    verts = [p for row in rows for p in row]
    faces = []
    for i in range(len(rows)-1):
        for j in range(cols if close else cols-1):
            a = i*cols+j
            b = i*cols + (j+1)%cols
            faces.append((a,b,b+cols,a+cols))
    if close:
        faces.append(tuple(reversed(range(cols))))
        faces.append(tuple(range(len(verts)-cols,len(verts))))
    return obj(collection,name,verts,faces,level)


def bump(u,v,a,b,w,h):
    return exp(-((u-a)/w)**2-((v-b)/h)**2)


def ear_cage():
    c = collection(KEEP)
    # Horizontal cartilage sections. The superior pole flares away
    # from the head and the lobule turns gently inwards.
    slices = [
        (-29,-3,1,78,2.0),(-27,-7,6,78,5.8),(-23,-9,9,77,6.5),
        (-17,-10,12,77,5.7),(-10,-11,17,77,5.4),(-2,-13,20,77,5.8),
        (7,-13,23,77,6),(17,-11,24,78,6.1),(24,-7,23,78,6),
        (29,0,21,79,5),(32,5,18,79,3.5),(33,9,14,79,2),
    ]
    rows=[]
    for v,fore,aft,axis,thickness in slices:
        pts=[]
        for i in range(32):
            a=TAU*i/32
            u=fore+(aft-fore)*(.5+sin(a)*.5)
            # Recess the ear canal. The posterior pinna sits proud.
            x=axis+.34*u+cos(a)*thickness
            if cos(a)>0:
                x-=4.9*bump(u,v,-1,-3,7,8)+1.7*bump(u,v,5,7,6,4)
            pts.append((x,u,v))
        rows.append(pts)
    surface(c,'Auricular shell and lobule',rows,2,True)

    # Tangent-continuous ridges gently sink into the bowl at both ends.
    def ridge(name, points, flat=1.0):
        rows=[]
        for i,(u,v,depth,r) in enumerate(points):
            left=points[max(i-1,0)]
            right=points[min(i+1,len(points)-1)]
            du,dv=right[0]-left[0],right[1]-left[1]
            d=sqrt(du*du+dv*dv)
            rows.append([(depth+r*cos(a),u+sin(a)*r*dv*flat/d,
                          v-sin(a)*r*du*flat/d)
                         for a in [TAU*n/10 for n in range(10)]])
        surface(c,name,rows,2,True)

    ridge('Helix and anterior crus',[
        (4,3,82.7,.9),(1,4,83,1.8),(-4,6,83.1,2.1),(-7,10,82.7,2.5),
        (-8,17,82.4,2.6),(-4,24,84,2.7),(1,28,85.6,3),(8,30,87.6,3.8),
        (14,30,88.4,3.7),(19,26,89.9,3.7),(21,20,90.5,3.9),
        (20,13,90.8,3.8),(19,6,90.2,3.4),(17,-3,89.1,2.8),
        (14,-9,87.8,2.5),(11,-15,86.2,2.2),(8,-18,84.1,1.5),(6,-20,83,.9)])
    ridge('Antihelix and inferior crus',[
        (-1,-14,82,1),(2,-11,84.3,2.7),(6,-8,85.6,3.2),(9,-4,86.6,3.4),
        (10,1,86.9,3.7),(9,8,87.6,3.4),(7,11,87.4,3.3),
        (2,12,86.2,2.8),(-2,13,83.3,2.1),(-5,15,81,.9)],1.17)
    ridge('Superior crus',[
        (9,5,86.1,1.5),(10,10,87.4,3),(10,16,87.2,3.1),
        (9,20,86.9,2.7),(7,24,85.3,1.8),(5,26,85,.8)])
    ridge('Tragus',[
        (-10,-10,79,1.2),(-9,-7,82.1,3.1),(-7,-3,83.9,3.7),
        (-7,0,82.6,2.8),(-9,3,79.6,.9)])
    ridge('Antitragus',[
        (-2,-16,82,1.7),(0,-12,84.2,2.8),(2,-9,85,2.5),(3,-8,84,1.2)])
    ridge('Lobule fullness',[
        (-4,-26,79,1.2),(-4,-23,81,3.8),(-2,-18,81.9,4.2),(0,-15,82,3.5),
        (2,-14,81,1.1)],1.65)


def nasal_cage():
    # Alar rims and columella are part of the same patch as the radix.
    # Values in mm are anterior displacements relative to the maxilla.
    cols=[0,2,4,6,8,10,12,14,16,18,20,22,25,29,32]
    ys=[
      (-17,[0]*15),(-14,[0]*15),
      (-11,[2.3,1.8,.4,.1,.1,.3,1.6,2.2,1.5,.2,0,0,0,0,0]),
      (-9.5,[6.8,5.6,1.5,.5,.4,.8,3.7,5.6,3.8,.7,.1,0,0,0,0]),
      (-8.5,[11,9.1,3.7,1.3,1.3,1.7,5.7,8.3,6.1,1.6,.3,0,0,0,0]),
      (-7.5,[15,12,7,3,2,3,8,11,8,2.8,.6,0,0,0,0]),
      (-6,[18,17,13,8,5,5,11,14,11,5,1.1,.3,0,0,0]),
      (-4,[21,20,19,16,12,11,14,16,13,7,1.7,.3,0,0,0]),
      (-2,[22,22,21,19,15,13,15,16,14,8,2.2,.3,0,0,0]),
      (0,[23,23,22,20,17,14,14,15,13,7,2,.3,0,0,0]),
      (3,[23,23,22,20,17,14,12,12,10,5,1.7,.5,0,0,0]),
      (6,[22,22,20,18,15,12,10,8,6,3,1,.5,0,0,0]),
      (10,[19,19,17,15,12,9,7,5,4,2,1,.4,.1,0,0]),
      (15,[18,17.7,16,14,10,8,6,4,2.5,1.8,1,.4,.1,0,0]),
      (22,[15,14.5,13.5,11,8,6,4,3,2,1,.5,.3,.1,0,0]),
      (29,[12,11.6,10.7,9,6,4.8,3.5,2.2,1,.6,.3,0,0,0,0]),
      (35,[9,8.4,8,6.6,5,3.4,2.6,1.8,.9,.5,.3,0,0,0,0]),
      (41,[6,5.8,5.5,5,4,3,2,1.2,.6,.2,.1,0,0,0,0]),
      (49,[4,3.8,3.5,3.1,2.6,1.7,1.3,.7,.4,.2,0,0,0,0,0]),
      (57,[2,1.9,1.7,1.5,1.3,1,.7,.4,.1,0,0,0,0,0,0]),
      (64,[0]*15),(70,[0]*15)
    ]
    rows=[]
    for y,values in ys:
        half=list(zip(cols,values))
        row=[(-x,-d,y) for x,d in reversed(half[1:])]+[(x,-d,y) for x,d in half]
        rows.append(row)
    surface(collection(SOURCE),NOSTRUM,rows,3)


def build_ear():
    work=collection(BAKE)
    bpy.data.collections[KEEP].hide_viewport=False
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    pieces=[]
    for src in bpy.data.collections[KEEP].objects:
        mesh=bpy.data.meshes.new_from_object(src.evaluated_get(dg))
        mesh.transform(src.matrix_world)
        part=bpy.data.objects.new('Part',mesh)
        work.objects.link(part)
        pieces.append(part)
    set_active(pieces[0])
    for part in pieces:
        part.select_set(True)
    bpy.ops.object.join()
    ear=bpy.context.object
    ear.name='Auricle • fused cartilage'
    # Union preserves folds without internal surfaces or duplicate shells.
    ear.data.remesh_voxel_size=.47
    bpy.ops.object.voxel_remesh()
    apply(ear,'SMOOTH',factor=.715,iterations=8)
    # A clean UV map on the printable master, independent of the actor tint.
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=1.07,island_margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    for poly in ear.data.polygons:
        poly.use_smooth=True
    bpy.data.collections[KEEP].hide_viewport=True
    bpy.data.collections[KEEP].hide_render=True
    return ear


def bake_ear(ear, budget):
    # Build separate index streams for the two projection sizes.
    tmp=ear.copy()
    tmp.data=ear.data.copy()
    bpy.data.collections[BAKE].objects.link(tmp)
    set_active(tmp)
    count=sum(len(p.vertices)-2 for p in tmp.data.polygons)
    apply(tmp,'DECIMATE',ratio=min(budget/count,1),use_collapse_triangulate=True)
    m=tmp.data
    m.calc_loop_triangles()
    tree=BVHTree.FromPolygons([v.co for v in m.vertices],[p.vertices[:] for p in m.polygons])
    # Bake short-range ambient occlusion into the colour weight.
    dirs=[]
    for j in range(46):
        u=2*(j+.5)/46-1
        t=sqrt(1-u*u)
        dirs.append(Vector((u,t*cos(j*2.39996),t*sin(j*2.39996))))
    data=bytearray(struct.pack('<HH',len(m.vertices),len(m.loop_triangles)))
    for p in m.vertices:
        n=p.normal
        rays=[d for d in dirs if d.dot(n)>.06]
        energy=0
        for d in rays:
            hit=tree.ray_cast(p.co+.048*n,d,14)
            if hit[0] is not None:
                energy+=1-(hit[3]/14)**2
        x,u,v=p.co
        canal=bump(u,v,-1,-3,5.7,5)
        occ=min(.98,energy/max(len(rays),1)*1.47+canal*.75)
        data+=struct.pack('<hhhB',round(x*100),round(v*100),round(-u*100),round(255*occ))
    for tri in m.loop_triangles:
        data+=struct.pack('<HHH',*tri.vertices)
    print('Ear',len(m.vertices),len(m.loop_triangles))
    bpy.data.objects.remove(tmp,do_unlink=True)
    bpy.data.meshes.remove(m)
    return data


def bake_nose():
    tree=BVHTree.FromObject(bpy.data.objects[NOSTRUM],bpy.context.evaluated_depsgraph_get())
    data=bytearray()
    for y in range(-14,65):
        for x in range(-28,29):
            p=tree.ray_cast((x,-40,y),(0,1,0),80)[0]
            d=round(-p.y*10) if p else 0
            data.append(max(0,min(d,255)))
    return data


def main():
    if '--bake' not in sys.argv:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        ear_cage()
        nasal_cage()
    else:
        for part in list(bpy.data.collections[BAKE].objects):
            bpy.data.objects.remove(part,do_unlink=True)
        bpy.data.collections.remove(bpy.data.collections[BAKE])
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.unit_settings.scale_length=.001
    ear=build_ear()
    data=bake_nose()
    for budget in LOD:
        data+=bake_ear(ear,budget)
    b64=b64encode(data).decode()
    EXPORT.write_text('// Generated by tools/blender/face.py. 0.1 mm relief, then near and far auricles.\n'
                      '// prettier-ignore\nexport const sculpt = \''+b64+'\'\n')
    if 'Clay' not in bpy.data.materials:
        m=bpy.data.materials.new('Clay')
        m.diffuse_color=(.52,.33,.23,1.)
    for o in [ear,bpy.data.objects[NOSTRUM]]:
        o.data.materials.clear()
        o.data.materials.append(bpy.data.materials['Clay'])
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            vp=area.spaces.active
            vp.clip_start=.1
            vp.clip_end=1000.
            vp.region_3d.view_location=(32,0,15)
            vp.region_3d.view_distance=175.
            vp.region_3d.view_rotation=Vector((-.45,1,-.24)).to_track_quat('-Z','Y')
            vp.region_3d.view_perspective='ORTHO'
            vp.overlay.show_overlays=False
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SAVE),compress=True)


if __name__=='__main__':
    main()
