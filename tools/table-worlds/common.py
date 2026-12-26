"""Shared modelling helpers for the coffee table worlds.

Run with Python 3.13 and `pip install bpy`. Units are metres at full size; the
site scales each world down to sit on the table. Blender is Z up, and the glTF
export turns that into three.js's Y up.

Objects parented to an empty made by `pivot` stay separate so the site can move
them. Everything else is merged into one mesh called `static`.
"""

import math
import os
import sys

import bpy
from mathutils import Vector

MATERIALS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()


def _linear(hex_color):
    h = hex_color.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1)


def mat(name, color, rough=0.6, metal=0.0, emit=0.0, alpha=1.0, coat=0.0):
    if name in MATERIALS:
        return MATERIALS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = _linear(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.08
    if emit:
        b.inputs["Emission Color"].default_value = _linear(color)
        b.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    MATERIALS[name] = m
    return m


def _finish(o, material, parent, smooth=40):
    if material:
        o.data.materials.clear()
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.set_sharp_from_angle(angle=math.radians(smooth))
    return o


def apply(o):
    """Bakes modifiers into the mesh."""
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def bevel(o, width, segments=2):
    if not width:
        return o
    b = o.modifiers.new("bevel", "BEVEL")
    b.width = width
    b.segments = segments
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(35)
    return apply(o)


def box(size, at, material, bev=0.012, parent=None, rot=(0, 0, 0), seg=2):
    """A bevelled box. `at` is its centre, relative to `parent`."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel(o, min(bev, min(size) * 0.45), seg)
    o.location = at
    o.rotation_euler = rot
    return _finish(o, material, parent)


def cyl(r, depth, at, material, axis="z", r2=None, sides=24, bev=0.0, parent=None, rot=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=sides)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=sides)
    o = bpy.context.object
    if bev:
        bevel(o, bev, 2)
    o.rotation_euler = rot or {"z": (0, 0, 0), "x": (0, math.pi / 2, 0), "y": (math.pi / 2, 0, 0)}[axis]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    o.location = at
    return _finish(o, material, parent)


def ball(r, at, material, parent=None, scale=(1, 1, 1), seg=20, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=rings)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = at
    return _finish(o, material, parent, 80)


def torus(r, tube, at, material, axis="z", parent=None, seg=32, tseg=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=tube, major_segments=seg, minor_segments=tseg)
    o = bpy.context.object
    o.rotation_euler = {"z": (0, 0, 0), "x": (0, math.pi / 2, 0), "y": (math.pi / 2, 0, 0)}[axis]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    o.location = at
    return _finish(o, material, parent, 80)


def tube(points, r, material, parent=None, smooth=True, sides=3, closed=False):
    """A round bar bent through `points`."""
    c = bpy.data.curves.new("tube", "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = sides
    c.resolution_u = 6
    c.use_fill_caps = True
    s = c.splines.new("BEZIER" if smooth else "POLY")
    pts = s.bezier_points if smooth else s.points
    pts.add(len(points) - 1)
    for p, q in zip(pts, points):
        p.co = q if smooth else (*q, 1)
        if smooth:
            p.handle_left_type = p.handle_right_type = "AUTO"
    s.use_cyclic_u = closed
    o = bpy.data.objects.new("tube", c)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    return _finish(bpy.context.object, material, parent, 60)


def mesh(verts, faces, material, parent=None, smooth=40, at=(0, 0, 0)):
    me = bpy.data.meshes.new("mesh")
    me.from_pydata(verts, [], faces)
    me.validate()
    o = bpy.data.objects.new("mesh", me)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.location = at
    return _finish(o, material, parent, smooth)


def cut(o, tool):
    """Subtracts `tool` from `o` and deletes it."""
    m = o.modifiers.new("cut", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.solver = "EXACT"
    m.object = tool
    apply(o)
    bpy.data.objects.remove(tool)
    return o


def pivot(name, at=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    """A named joint. The site finds it by name and moves what hangs from it."""
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = at
    e.rotation_euler = rot
    if parent:
        e.parent = parent
    return e


def _join(objects, name, parent):
    if not objects:
        return
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(objects) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if parent:
        bpy.context.view_layer.update()
        inverse = parent.matrix_world.inverted()
        o.data.transform(inverse)
        o.parent = parent
        o.matrix_parent_inverse.identity()
    return o


def merge():
    """One mesh per pivot, so each world is a handful of draw calls."""
    bpy.context.view_layer.update()
    groups = {}
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            continue
        p = o.parent
        while p and p.type != "EMPTY":
            p = p.parent
        groups.setdefault(p, []).append(o)
    for p, objects in groups.items():
        _join(objects, f"{p.name}_mesh" if p else "static", p)


def triangles():
    return sum(
        sum(len(f.vertices) - 2 for f in o.data.polygons)
        for o in bpy.context.scene.objects
        if o.type == "MESH"
    )


def export(path):
    merge()
    print(os.path.basename(path), triangles(), "triangles")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_animations=False,
    )


def preview(path, look_at=(0, 0, 1), eye=(0, -13, 4.6), lens=50, size=(1200, 700), samples=24):
    """A quick look on the CPU, lit roughly like the room."""
    scene = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.lens = lens
    cam.location = eye
    cam.rotation_euler = (Vector(look_at) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "AREA"))
    key.data.energy = 1600
    key.data.size = 5
    key.location = (6, -5, 9)
    key.rotation_euler = (Vector((0, 0, 0)) - key.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(key)
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.5, 0.52, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main(build, name):
    """`python garage.py out_dir [--preview]`"""
    reset()
    build()
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    export(os.path.join(out, f"{name}.glb"))
    if "--preview" in sys.argv:
        preview(os.path.join(out, f"{name}.jpg"))
