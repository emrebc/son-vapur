"""Build an offline Poly Haven catalog item and transfer material scale to Three.js.
Arguments after -- are a staging directory and output directory.
Staging contains textures.json (Poly Haven texture metadata), ph/bark_platanus_1k.blend,
and its textures/, including the 1K JPG diffusion, OpenGL normal and ARM maps.
"""
import sys, runpy, json, addon_utils, bpy, shutil
from pathlib import Path
stage, out = map(Path, sys.argv[sys.argv.index('--') + 1:])
stage=stage.resolve()
addon = addon_utils.enable('polyhavenassets', default_set=True, persistent=True)
assert addon
from polyhavenassets.utils import tex_tree, tex_controls
slug='bark_platanus'
metadata=json.loads((stage/'textures.json').read_text())[slug]
material_file=stage/'ph'/f'{slug}_1k.blend'
textures=material_file.parent/'textures'
bpy.ops.wm.open_mainfile(filepath=str(material_file),load_ui=False,use_scripts=False)
for image in bpy.data.images:
    if not image.filepath: continue
    role=next((k for k in ['nor_gl','diff','rough','disp'] if '_'+k in image.name),None)
    if not role: continue
    ext={'nor_gl':'exr','diff':'jpg','disp':'png','rough':'exr'}[role]
    file=textures/f'{slug}_{role}_1k.{ext}'
    assert file.is_file(), file
    image.filepath=bpy.path.relpath(str(file))
    image.reload()
    assert image.size[0]>0
script=Path(addon.__file__).parent/'utils'/'make_blend.py'
sys.argv=[str(script),'--',slug,'1',str(textures/f'{slug}_diff_1k.jpg'),
          ';'.join(metadata['authors']),';'.join(metadata['categories']),'platanus;tree',
          ';'.join(map(str,metadata['dimensions'])),'']
runpy.run_path(str(script),run_name='__main__')
mat=bpy.data.materials[slug]
info=tex_tree.analyse(mat)
assert info.bsdf and info.normal_map and len(info.images)>=3
tex_controls.set_roughness(info,.91)
tex_controls.set_normal_strength(info,.76)
info=tex_tree.analyse(mat)
data={'width':round(tex_controls.get_size(info),3),
      'roughness':round(tex_controls.get_roughness(info),3),
      'normalScale':round(tex_controls.get_normal_strength(info),3)}
assert data['width']>0
out.mkdir(exist_ok=True,parents=True)
(out/'plane.json').write_text(json.dumps(data,indent=2)+'\n')
for name in ['diff','nor_gl','arm']:
    f=textures/f'{slug}_{name}_1k.jpg'
    shutil.copyfile(f,out/f.name)
bpy.ops.wm.save_as_mainfile(filepath=str(material_file),compress=True)
print('MATERIAL',mat.name,mat.asset_data.author,info.projection,data)
