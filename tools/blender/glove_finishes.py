"""Bake 29 mm glove tiles with Blender's procedural textures, independent of the rig.

blender --background --factory-startup --disable-autoexec --python tools/blender/glove_finishes.py
"""
from math import exp
from pathlib import Path

import bpy
from mathutils import noise

OUT = Path(__file__).resolve().parents[2] / 'public' / 'textures'
SIZE = 128


def surface(u, v, leather):
    # Polished high spots over a broader, unevenly worn surface.
    wear = noise.noise((u * 4, v * 5, 7))
    fine = noise.noise((u * 88, v * 88, 2))
    if leather:
        # Pinched creases between irregular, slightly stretched pebbles.
        distances, _ = noise.voronoi((u * 21 + wear, v * 29, 0.46))
        crease = exp(-9 * (distances[1] - distances[0]))
        return 0.69 - 0.53 * crease + 0.2 * fine, 0.56 + 0.16 * crease + 0.21 * wear

    # Fine mould stipple with faint directional scuffs on the raised ribs.
    scuff = max(0, noise.noise((u * 10, v * 61, 3)) - 0.19)
    return 0.5 + 0.44 * fine - 0.4 * scuff, 0.435 + 0.16 * wear + 0.32 * scuff


def bake(name, leather):
    image = bpy.data.images.new(name, SIZE, SIZE, alpha=False, float_buffer=False)
    image.colorspace_settings.name = 'Non-Color'
    pixels = []
    for y in range(SIZE):
        for x in range(SIZE):
            u, v = (x + 0.5) / SIZE, (y + 0.5) / SIZE
            # Cross-fade translated samples at the boundary, including corners.
            a, b = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
            height = roughness = 0
            for dx, wx in enumerate((1 - a, a)):
                for dy, wy in enumerate((1 - b, b)):
                    h, r = surface(u - dx, v - dy, leather)
                    height += h * wx * wy
                    roughness += r * wx * wy
            # MeshStandardMaterial reads height from red and roughness from green.
            pixels.extend((height, roughness, 0, 1))
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str(OUT / (name + '.png'))
    image.file_format = 'PNG'
    image.save()
    # Check the encoded channels, including any unintended color conversion.
    check = bpy.data.images.load(image.filepath_raw, check_existing=False)
    check.colorspace_settings.name = 'Non-Color'
    decoded = check.pixels[:]
    for channel in (0, 1):
        samples = decoded[channel::4]
        assert max(samples) - min(samples) > 0.1
        assert max(abs(a - b) for a, b in zip(samples, pixels[channel::4])) < 1 / 255


bake('glove-leather', True)
bake('glove-nitrile', False)
