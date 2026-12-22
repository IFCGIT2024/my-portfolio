"""blender -b -P blender_stage.py -- input.glb output.blend

Assemble an editable Blender scene with one NLA strip per supplied clip.
Camera framing uses the animated bounds, in meters. The main model and atlas
remain embedded. Nothing must be enabled or executed in the saved project.
"""
import sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

source, output = [Path(name).resolve() for name in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Drifter | Motion review'
scene.render.fps = 30
scene.render.fps_base = 1
scene.frame_start = 0
bpy.ops.import_scene.gltf(filepath=str(source))
arm = next(o for o in scene.objects if o.type == 'ARMATURE')
mesh = next(o for o in scene.objects if o.type == 'MESH')
assert len(arm.data.bones) == 79 and mesh.modifiers[0].object == arm
arm.data.display_type = 'STICK'
animations = arm.animation_data
actions = list(bpy.data.actions)
for action in actions:
    action.use_fake_user = True
    action.name = action.name.removesuffix('_Drifter')
animations.action = None
for track in list(animations.nla_tracks):
    animations.nla_tracks.remove(track)
animations.use_nla = True
track = animations.nla_tracks.new()
track.name = 'Drifter | Clip review'
markers = [
    (0, 'Idle', 'out_of_combat_stand_idle'),
    (121, 'Charged', 'melee_hit'),
    (147, 'Quick 1', 'melee_quick_1'),
    (168, 'Quick 2', 'melee_quick_2'),
    (199, 'Revised quick 1', 'test_melee_quick_1'),
    (220, 'Revised quick 2', 'test_melee_quick_2'),
    (251, 'Original run', 'out_of_combat_run_n'),
    (270, 'Revised idle', 'test_out_of_combat_stand_idle'),
    (391, 'Revised run', 'test_out_of_combat_run_n'),
]
next_frame=410
for action in sorted(actions,key=lambda a:a.name):
    if not action.name.startswith('test_') or action.name in {r[2] for r in markers}:
        continue
    markers.append((next_frame, action.name.replace('test_out_of_combat_', '').replace('test_','').replace('_',' ').title(), action.name))
    next_frame+=round(action.frame_range[1]-action.frame_range[0])+1
assert len(actions)==len(markers) or len(actions)==4
for frame, label, key in markers[:len(actions)]:
    act = bpy.data.actions[key]
    strip = track.strips.new(key, frame, act)
    strip.extrapolation = 'HOLD_FORWARD'
    strip.blend_type = 'REPLACE'
    strip.name = key
    scene.timeline_markers.new(label, frame=frame)
    scene.frame_end = round(strip.frame_end)
    print('Strip', key, strip.frame_start, strip.frame_end)
for image in bpy.data.images:
    if image.type == 'IMAGE' and not image.packed_file:
        image.pack()
# Keep presentation objects in a separate collection.
stage = bpy.data.collections.new('Studio | Preview only')
scene.collection.children.link(stage)
target = Vector((0, 0, 1.2))
def place(name, data, pos):
    obj = bpy.data.objects.new(name, data)
    stage.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (target - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj
camera = place('Review camera', bpy.data.cameras.new('Review'), (6.5,-4.6,2.45))
scene.camera = camera
camera.data.type = 'ORTHO'
bpy.context.view_layer.update()
sample = np.zeros(3 * len(mesh.data.vertices), dtype='f')
rot = camera.rotation_euler.to_matrix()
lower, upper = np.full(3, np.inf), np.full(3, -np.inf)
for f in [*range(0,120,10), *range(121, scene.frame_end+1, 2)]:
    scene.frame_set(f)
    evaluated = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
    evaluated.data.vertices.foreach_get('co', sample)
    mat = np.asarray(evaluated.matrix_world)
    view = (sample.reshape(-1,3) @ mat[:3,:3].T + mat[:3,3]) @ np.asarray(rot)
    lower = np.minimum(lower, view.min(axis=0))
    upper = np.maximum(upper, view.max(axis=0))
center = rot @ Vector((lower + upper) / 2)
camera.location = center + rot @ Vector((0,0,8))
camera.data.ortho_scale = max(float(upper[0] - lower[0]), float(upper[1] - lower[1])) * 1.12
print('Camera', center, camera.data.ortho_scale)
for name, pos, power, size, color in [
        ('Key', (3.3,-3.6,5.1), 560, 3.5, (1,.79,.61)),
        ('Fill', (3.1,3.4,2.7), 275, 4., (.66,.83,1)),
        ('Edge', (-3.3,1.7,3.8), 745, 2.6, (.53,.72,1))]:
    light = bpy.data.lights.new(name, 'AREA')
    light.energy,light.size,light.color = power,size,color
    place(name,light,pos)
stage.hide_viewport = True
scene.world = bpy.data.worlds.new('Slate')
scene.world.color = (.025,.039,.064)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.render.filepath = '//Drifter.png'
scene.frame_set(270 if len(actions)>4 else 0)
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
bpy.context.view_layer.objects.active = mesh
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.type = 'SOLID'
            view.shading.color_type = 'TEXTURE'
            view.shading.light = 'STUDIO'
            view.shading.show_cavity = True
            view.shading.cavity_type = 'WORLD'
            view.shading.cavity_ridge_factor = .33
            view.shading.cavity_valley_factor = .58
            view.shading.background_type = 'VIEWPORT'
            view.shading.background_color = (.033,.044,.061)
            region = view.region_3d
            region.view_rotation = camera.rotation_euler.to_quaternion()
            region.view_perspective = 'ORTHO'
            region.view_location = center
            region.view_distance = max(2.7,camera.data.ortho_scale * .86)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True)
