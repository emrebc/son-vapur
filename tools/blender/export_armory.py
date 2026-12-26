"""Export the current armory scene, including unapplied modifiers, to the game.

Run in background Blender with art/blender/armory.blend as the input.
Changes to the working scene are never saved to the .blend file.
"""
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'models'
OUT.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene

materials = ('paint', 'edge', 'steel', 'dark', 'rubber', 'black', 'tritium', 'dot')
slots = {name: bpy.data.materials[name] for name in materials}

# Reserve exact runtime names before evaluating modifiers. Blender otherwise
# appends a numeric suffix if an editable detail shares a collection name.
# Only the temporary export scene is affected.
for group in scene.collection.children:
    if 'pivot' in group and group.name in bpy.data.objects:
        bpy.data.objects[group.name].name = 'Source_' + group.name

deps=bpy.context.evaluated_depsgraph_get()
nodes=[]
for collection in list(scene.collection.children):
    if 'pivot' not in collection:
        continue
    origin=Vector(collection['pivot'])
    points=[]
    faces=[]
    normals=[]
    indices=[]
    for original in collection.objects:
        if original.type != 'MESH' or original.hide_render:
            continue
        source=original.evaluated_get(deps)
        mesh=source.to_mesh()
        # Keep rotations, edited scales and new detail offsets, without
        # exporting the display grid as part of the grip coordinates.
        local=source.matrix_world.copy()
        local.translation-=origin
        mesh.transform(local)
        mesh.calc_loop_triangles()
        offset=len(points)
        points.extend([tuple(v.co) for v in mesh.vertices])
        indices.extend([list(slots).index(original.data.materials[0].name)]*len(mesh.loop_triangles))
        for tri in mesh.loop_triangles:
            faces.append([i+offset for i in tri.vertices])
            normals.extend([tuple(mesh.corner_normals[loop].vector) for loop in tri.loops])
        source.to_mesh_clear()
    if not faces:
        raise RuntimeError(f'Empty model collection {collection.name}')
    output=bpy.data.meshes.new(collection.name)
    output.from_pydata(points,[],faces)
    for m in slots.values():
        output.materials.append(m)
    output.polygons.foreach_set("material_index",indices)
    for f in output.polygons:
        f.use_smooth=True
    output.update()
    output.normals_split_custom_set(normals)
    output.update()
    mesh_object=bpy.data.objects.new(collection.name,output)
    if mesh_object.name != collection.name:
        raise RuntimeError(f'Unexpected GLB node name {mesh_object.name}')
    scene.collection.objects.link(mesh_object)
    nodes.append(mesh_object)
    print("Baked",mesh_object.name,len(faces))
bpy.ops.object.select_all(action='DESELECT')
for item in nodes:
    item.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT / 'armory.glb'),export_format='GLB',use_selection=True,
                          export_animations=False,export_yup=True,export_normals=True,
                          export_texcoords=False,export_cameras=False,export_lights=False)
