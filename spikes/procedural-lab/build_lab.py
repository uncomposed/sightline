# Procedural low-poly lab equipment. Run: blender -b -P build_lab.py -- <outdir>
import bpy, sys, os, math, time
out = sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "."
os.makedirs(out, exist_ok=True)
t0=time.time()

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, alpha=1.0, metal=0.0, rough=0.6):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*rgb, alpha)
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    return m

def box(name, size, loc, m, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL"); mod.width = bevel; mod.segments = 2
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def cyl(name, r, h, loc, m, parent=None, verts=24, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, vertices=verts, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def root(name):
    bpy.ops.object.empty_add(location=(0,0,0)); e = bpy.context.object; e.name = name; return e

W = lambda: mat("enamel_white", (0.86,0.87,0.88), rough=0.4)
STEEL = lambda: mat("steel", (0.62,0.64,0.66), metal=0.9, rough=0.3)
GLASS = lambda: mat("glass", (0.7,0.85,0.95), alpha=0.25, rough=0.05)
TOP = lambda: mat("epoxy_black", (0.06,0.06,0.07), rough=0.5)
BLUE = lambda: mat("accent_blue", (0.0,0.45,0.70))   # Okabe-Ito blue
ORANGE = lambda: mat("accent_orange", (0.90,0.62,0.0)) # Okabe-Ito orange
DARK = lambda: mat("plastic_dark", (0.15,0.16,0.18))

def fume_hood():
    r = root("fume_hood")
    box("base_cabinet", (1.5,0.75,0.85), (0,0,0.425), W(), r, 0.01)
    box("worktop", (1.5,0.75,0.04), (0,0,0.87), TOP(), r)
    box("left_wall", (0.06,0.75,1.1), (-0.72,0,1.44), W(), r)
    box("right_wall", (0.06,0.75,1.1), (0.72,0,1.44), W(), r)
    box("back_baffle", (1.38,0.04,1.1), (0,0.35,1.44), STEEL(), r)
    box("hood_top", (1.5,0.75,0.35), (0,0,2.17), W(), r, 0.01)
    box("sash_glass", (1.36,0.02,0.75), (0,-0.36,1.45), GLASS(), r)
    box("sash_handle", (1.3,0.04,0.03), (0,-0.385,1.08), STEEL(), r)
    box("airflow_monitor", (0.12,0.02,0.18), (0.62,-0.38,2.1), BLUE(), r)
    cyl("exhaust_duct", 0.15, 0.5, (0,0.1,2.6), STEEL(), r)
    for i,x in enumerate((-0.3,0.3)):
        box(f"cabinet_door_{i}", (0.7,0.01,0.75), (x,-0.38,0.43), W(), r)
    return r

def biosafety_cabinet():
    r = root("biosafety_cabinet_class2")
    box("stand", (1.3,0.8,0.7), (0,0,0.35), STEEL(), r)
    box("body", (1.3,0.8,1.0), (0,0,1.25), W(), r, 0.01)
    box("work_opening_glass", (1.18,0.02,0.6), (0,-0.41,1.2), GLASS(), r)
    box("front_grille", (1.18,0.06,0.04), (0,-0.38,0.86), STEEL(), r)
    box("filter_housing", (1.3,0.8,0.4), (0,0,1.95), W(), r, 0.01)
    box("control_panel", (0.9,0.03,0.12), (0,-0.42,1.62), DARK(), r)
    box("biohazard_label", (0.12,0.005,0.12), (-0.5,-0.42,1.62), ORANGE(), r)
    return r

def centrifuge():
    r = root("benchtop_centrifuge")
    cyl("body", 0.28, 0.32, (0,0,0.16), W(), r, 32)
    cyl("lid", 0.27, 0.05, (0,0,0.345), DARK(), r, 32)
    cyl("lid_window", 0.12, 0.052, (0,0,0.346), GLASS(), r, 24)
    box("control_panel", (0.3,0.12,0.12), (0,-0.3,0.12), DARK(), r)
    box("display", (0.12,0.01,0.05), (0,-0.365,0.14), BLUE(), r)
    return r

def lab_bench():
    r = root("lab_bench")
    box("top", (2.4,0.9,0.04), (0,0,0.9), TOP(), r)
    for i,x in enumerate((-0.8,0,0.8)):
        box(f"cabinet_{i}", (0.78,0.85,0.82), (x,0.02,0.44), W(), r, 0.01)
    box("reagent_shelf", (2.4,0.3,0.03), (0,0.3,1.45), W(), r)
    for x in (-1.15,1.15):
        box("shelf_post", (0.04,0.04,0.55), (x,0.3,1.18), STEEL(), r)
    box("outlet_strip", (2.2,0.05,0.08), (0,0.43,1.0), DARK(), r)
    return r

def autoclave():
    r = root("autoclave")
    box("body", (0.9,0.8,1.6), (0,0,0.8), W(), r, 0.02)
    cyl("chamber_door", 0.32, 0.06, (0,-0.42,1.0), STEEL(), r, 32, (math.pi/2,0,0))
    box("door_handle", (0.06,0.08,0.3), (0.28,-0.48,1.0), DARK(), r)
    box("panel", (0.5,0.02,0.15), (0,-0.41,1.5), DARK(), r)
    box("hot_surface_label", (0.1,0.005,0.1), (-0.3,-0.41,1.5), ORANGE(), r)
    return r

builders = [fume_hood, biosafety_cabinet, centrifuge, lab_bench, autoclave]
report = []
for b in builders:
    reset()
    r = b()
    tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type=="MESH")
    # triangulated count
    import bmesh
    t=0
    for o in bpy.data.objects:
        if o.type=="MESH":
            bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); t+=len(bm.faces); bm.free()
    path = os.path.join(out, r.name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
    report.append((r.name, t, os.path.getsize(path)))

# whole room: all items placed together
reset()
items=[(fume_hood,(-2.2,2.6,0),0),(biosafety_cabinet,(0,2.6,0),0),(autoclave,(2.2,2.6,0),0),(lab_bench,(0,0,0),0),(centrifuge,(0.6,0,0.92),0)]
for f,loc,rot in items:
    r=f(); r.location=loc
box("floor",(7,7,0.02),(0,0.5,-0.01),mat("floor",(0.55,0.57,0.6)))
path=os.path.join(out,"lab_room.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
report.append(("lab_room", None, os.path.getsize(path)))

# preview render (Workbench, fast)
bpy.ops.object.camera_add(location=(4.2,-5.2,2.9)); cam=bpy.context.object
d=(0,1.2,0.9); import mathutils
cam.rotation_euler=(mathutils.Vector(d)-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=24
bpy.ops.object.light_add(type="SUN", location=(3,-3,6))
s=bpy.context.scene; s.camera=cam
s.render.engine="BLENDER_WORKBENCH"; s.display.shading.light="STUDIO"; s.display.shading.color_type="MATERIAL"
s.display.shading.show_shadows=True; s.display.shading.show_cavity=True
s.render.resolution_x=1280; s.render.resolution_y=800
s.render.filepath=os.path.join(out,"lab_room_preview.png")
bpy.ops.render.render(write_still=True)

for n,t,sz in report: print(f"REPORT {n:28} tris={t} bytes={sz}")
print(f"REPORT total_seconds={time.time()-t0:.1f}")
