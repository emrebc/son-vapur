"""Inspect the actual editable files in a background Blender session.

From the project directory:
    blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/check_sources.py
No file is saved or changed by this check.
"""

from collections import Counter
import json
from math import isfinite
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art' / 'blender'


def check(path):
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    missing = [p for p in bpy.utils.blend_paths(absolute=True, packed=False)
               if p and not Path(p).exists()]
    if missing:
        raise RuntimeError(f'{path.name} external dependencies are missing: {missing}')

    graph = bpy.context.evaluated_depsgraph_get()
    totals = Counter()
    for obj in bpy.context.scene.objects:
        if obj.type not in {'MESH', 'CURVE', 'FONT', 'SURFACE'}:
            continue
        totals['objects'] += 1
        totals['modifiers'] += len(obj.modifiers)
        if not all(isfinite(x) for row in obj.matrix_world for x in row):
            raise ValueError(f'{obj.name} non-finite transform')
        evaluated = obj.evaluated_get(graph)
        mesh = evaluated.to_mesh()
        try:
            if mesh is None:
                raise ValueError(f'{obj.name} has no mesh')
            if not all(isfinite(x) for vertex in mesh.vertices for x in vertex.co):
                raise ValueError(f'{obj.name} non-finite vertex')
            mesh.calc_loop_triangles()
            totals['vertices'] += len(mesh.vertices)
            totals['triangles'] += len(mesh.loop_triangles)
            totals['uv_sets'] += len(mesh.uv_layers)
            degenerate = sum(tri.area == 0 for tri in mesh.loop_triangles)
            if degenerate:
                print(f'{obj.name} zero area triangles: {degenerate}')
            totals['degenerate'] += degenerate
        finally:
            evaluated.to_mesh_clear()
    if not totals['triangles'] or not totals['vertices']:
        raise ValueError(f'{path.name} has no geometry')
    return dict(totals)


sources = sorted(ART.glob('*.blend'))
missing = {'armory', 'gloves', 'face'}.difference(path.stem for path in sources)
if missing:
    raise RuntimeError(f'Missing source scenes {sorted(missing)}')
report = {source.name: check(source) for source in sources}
out = ROOT / 'artifacts' / 'blender.json'
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
print(out.read_text(encoding='utf-8'))
if any(item['degenerate'] for item in report.values()):
    raise RuntimeError('Degenerate triangles detected')
