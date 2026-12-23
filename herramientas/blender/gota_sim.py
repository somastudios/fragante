"""La gota, parte 1: simula la caída y la corona con Mantaflow y guarda una malla por cuadro.

   blender -b --python gota_sim.py -- <carpeta de salida> <resolución> <cuadros>

   No es lo que se usó. El simulador de fluidos falló en el módulo bpy y también en el Blender de Ubuntu, así que la
   caída y la corona de la intro se modelaron con ondas a mano en corona.py. Se queda por si alguien trae un Blender
   con Mantaflow que sí corra y quiere una salpicadura más realista.
"""
import bpy, sys, os, time

salida, res, cuadros = sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1])
os.makedirs(salida, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.frame_start, esc.frame_end = 1, cuadros
esc.render.fps = 30

def solo(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob

# El dominio: una charola honda de 2 x 2 x 1.5
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.75))
dom = bpy.context.object
dom.name = 'dominio'
dom.scale = (2.0, 2.0, 1.5)
bpy.ops.object.transform_apply(scale=True)
m = dom.modifiers.new('fluido', 'FLUID')
m.fluid_type = 'DOMAIN'
d = m.domain_settings
d.domain_type = 'LIQUID'
d.resolution_max = res
d.cache_type = 'ALL'
d.cache_directory = os.path.join(salida, 'cache')
d.cache_frame_start, d.cache_frame_end = 1, cuadros
d.time_scale = 0.24            # cámara lenta
d.cfl_condition = 3
d.timesteps_min, d.timesteps_max = 2, 6
d.use_diffusion = True         # tensión superficial: es una gota, no una ola
d.surface_tension = 0.10
d.viscosity_base, d.viscosity_exponent = 1.0, 5
d.flip_ratio = 0.95
d.particle_radius = 1.3
d.use_mesh = True
d.mesh_scale = 2
d.mesh_particle_radius = 1.7
d.mesh_smoothen_pos, d.mesh_smoothen_neg = 2, 2
d.use_speed_vectors = False
d.use_collision_border_top = False
d.gravity = (0, 0, -9.81)

def fluido(ob, vel=None):
    k = ob.modifiers.new('fluido', 'FLUID')
    k.fluid_type = 'FLOW'
    f = k.flow_settings
    f.flow_type, f.flow_behavior = 'LIQUID', 'GEOMETRY'
    f.surface_distance = 0.0
    if vel:
        f.use_initial_velocity = True
        f.velocity_coord = vel
    return f

# El charco delgado: entre más delgado, más alta la corona
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.06))
charco = bpy.context.object
charco.scale = (1.99, 1.99, 0.12)
bpy.ops.object.transform_apply(scale=True)
fluido(charco)

# La gota, que ya viene cayendo
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.165, location=(0, 0, 0.62))
gota = bpy.context.object
fluido(gota, (0, 0, -3.6))

solo(dom)
t = time.time()
bpy.ops.fluid.bake_all()
print('simulada en', round(time.time() - t, 1), 's', flush=True)

for c in range(1, cuadros + 1):
    esc.frame_set(c)
    ev = dom.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = bpy.data.meshes.new_from_object(ev)
    ob = bpy.data.objects.new(f'liquido_{c:03d}', me)
    bpy.data.libraries.write(os.path.join(salida, f'{c:03d}.blend'), {ob}, compress=True)
    if c % 10 == 1:
        zs = [v.co.z for v in me.vertices]
        print(c, len(me.vertices), 'alto', round(max(zs), 2) if zs else None, flush=True)
    bpy.data.objects.remove(ob)
