"""Export the current gloves scene, including unapplied modifiers, to the game.

Run in background Blender with art/blender/gloves.blend as the input.
Changes to the working scene are never saved to the .blend file.
"""
from pathlib import Path
import bpy
from math import cos, sin, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'models'
OUT.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene

surfaces = {}
poses = ('Trigger', 'Support', 'SupportLong')
origins = {name:Vector((i*.195,0,0)) for i,name in enumerate(poses)}
parts = {name:[o for o in bpy.data.collections[name].objects
               if o.type=='MESH' and not o.hide_render] for name in poses}
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
for finish,r in [('fabric',.81),('grain',.56),('guard',.41)]:
    v=bpy.data.materials.new('Gloves_'+finish)
    v.use_nodes=True
    bsdf=v.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value=(1,1,1,1)
    bsdf.inputs['Roughness'].default_value=r
    v.use_backface_culling=False
    surfaces[finish]=v
for name,items in parts.items():
    bins={}
    for obj in items:
        source=obj.data.materials[0]
        finish=source['finish']
        obj_e=obj.evaluated_get(dg)
        data=obj_e.data
        v,f,uv,cols=bins.setdefault(finish,([],[],[],[]))
        n=len(v)
        transform=obj_e.matrix_world.copy()
        transform.translation-=origins[name]
        v.extend(tuple(transform @ p.co) for p in data.vertices)
        cols.extend([tuple(source.diffuse_color)]*len(data.vertices))
        f.extend(tuple(n+a for a in face.vertices) for face in data.polygons)
        uv.extend(tuple(l.uv) for l in data.uv_layers.active.data)
    # Vertex occlusion from the actual subdivided geometry, evaluated in
    # Blender's BVH. A very short bias avoids self-shadowing a thread.
    hull=[];polys=[]
    for verts,faces,uv,cols in bins.values():
        at=len(hull)
        hull.extend(verts)
        polys.extend([tuple(at+j for j in f) for f in faces])
    tree=BVHTree.FromPolygons(hull,polys)
    for finish,(verts,faces,uv,cols) in bins.items():
        data=bpy.data.meshes.new(name+'_'+finish)
        data.from_pydata(verts,[],faces)
        data.materials.append(surfaces[finish])
        data.update()
        for p in data.polygons:p.use_smooth=True
        layer=data.uv_layers.new(name='Tailor')
        layer.data.foreach_set('uv',[a for p in uv for a in p])
        colors=data.color_attributes.new('Color','BYTE_COLOR','POINT')
        shades=[]
        # Cosine-weighted stratification keeps narrow seams from flickering
        # under grazing illumination. No ray work is needed during play.
        for v,rgba in zip(data.vertices,cols):
            normal=v.normal
            tx=normal.orthogonal().normalized()
            ty=normal.cross(tx)
            origin=v.co+normal*.00011
            cavity=0
            for j in range(9):
                t=(j+.46)/9
                a=j*2.39996
                d=normal*sqrt(1-t)+tx*(cos(a)*sqrt(t))+ty*(sin(a)*sqrt(t))
                distance=tree.ray_cast(origin,d,.009)[3]
                if distance is not None:
                    cavity+=1-distance/.009
            factor=1-.71*cavity/9
            shades.extend([rgba[0]*factor,rgba[1]*factor,rgba[2]*factor,1])
        colors.data.foreach_set('color',shades)
        data.color_attributes.active_color=colors
        obj=bpy.data.objects.new(name+'_'+finish,data)
        scene.collection.objects.link(obj)
        obj.select_set(True)
        print('Gloves',obj.name,len(verts),len(faces))
bpy.ops.export_scene.gltf(filepath=str(OUT/'gloves.glb'),export_format='GLB',
    use_selection=True,export_yup=True,export_vertex_color='ACTIVE',
    export_animations=False,export_cameras=False,export_lights=False)
