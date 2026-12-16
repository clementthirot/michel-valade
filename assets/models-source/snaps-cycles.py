import bpy, math, sys, json
from mathutils import Vector
job=json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
for g in job['glb']:
    bpy.ops.import_scene.gltf(filepath=g['path'])
    for o in bpy.context.selected_objects:
        if o.parent is None: o.location+=Vector(g.get('loc',(0,0,0))); o.rotation_euler[2]+=math.radians(g.get('rz',0))
    if g.get('lid'):
        bpy.data.objects['couvercle'].rotation_euler[0]=math.radians(g['lid'])
sc.render.engine='CYCLES'; sc.cycles.samples=job.get('samples',96); sc.cycles.use_denoising=True
sc.render.film_transparent=True
sc.render.resolution_x,sc.render.resolution_y=job['res']
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.8,0.8,0.82,1); bg.inputs[1].default_value=0.22
def light(name,loc,energy,size,tgt=(0,0,0.4)):
    l=bpy.data.lights.new(name,'AREA'); l.energy=energy; l.size=size; o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light('key',(-1.6,-1.2,2.2),75,0.6); light('fill',(1.8,-1.4,0.9),14,2.0); light('rim',(0.6,1.8,1.6),45,0.8)
bpy.ops.mesh.primitive_plane_add(size=12); fl=bpy.context.object; fl.is_shadow_catcher=True
cam=bpy.data.cameras.new('c'); cam.lens=job.get('lens',50); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
co.location=job['cam']; co.rotation_euler=(Vector(job['tgt'])-Vector(job['cam'])).to_track_quat('-Z','Y').to_euler()
if job.get('dof'): cam.dof.use_dof=True; cam.dof.focus_distance=(Vector(job['tgt'])-Vector(job['cam'])).length; cam.dof.aperture_fstop=job['dof']
sc.render.filepath=job['out']; bpy.ops.render.render(write_still=True)
