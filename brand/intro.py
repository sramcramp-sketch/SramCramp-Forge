import bpy as b, sys, os, math as m, random
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine="CYCLES"
sc.cycles.samples=18
sc.cycles.use_denoising=False
sc.cycles.max_bounces=4
sc.cycles.diffuse_bounces=1
sc.cycles.glossy_bounces=3
sc.cycles.sample_clamp_indirect=7
sc.render.resolution_x=1920
sc.render.resolution_y=1080
sc.render.resolution_percentage=100
sc.render.fps=30
sc.frame_start=1
sc.frame_end=96
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.render.image_settings.compression=12
sc.view_settings.view_transform="AgX"
sc.view_settings.look="AgX - Medium High Contrast"
world=b.data.worlds.new("Void")
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.011,.011,.024,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.4
sc.world=world
random.seed(92)
def mat(name,rgb,metal=.6,rough=.27,emit=0):
 a=b.data.materials.new(name);a.use_nodes=True
 bs=a.node_tree.nodes['Principled BSDF']
 bs.inputs['Base Color'].default_value=(*rgb,1)
 bs.inputs['Metallic'].default_value=metal
 bs.inputs['Roughness'].default_value=rough
 if emit:
  bs.inputs['Emission Color'].default_value=(*rgb,1)
  bs.inputs['Emission Strength'].default_value=emit
 return a
red=mat('Candy enamel',(.45,.002,.009),.67,.31,.095)
black=mat('Graphite',(.018,.021,.036),.79,.215)
chrome=mat('Rim',(.52,.35,.32),.94,.18)
ruby=mat('Laser',(.99,.004,.014),.24,.3,4.7)
ember=mat('Spark',(1,.045,.009),.15,.22,6)
white=mat('Silver',(.78,.74,.72),.65,.24,.43)
def empty(n,pos):
 a=b.data.objects.new(n,None);sc.collection.objects.link(a);a.location=pos;return a
def key(a,k,pairs):
 for frame,value in pairs:
  setattr(a,k,value);a.keyframe_insert(data_path=k,frame=frame)
def bevel(o,amt,segs=3):
 md=o.modifiers.new('Precision chamfer','BEVEL');md.width=amt;md.segments=segs;md.harden_normals=True
 md=o.modifiers.new('Corner normals','WEIGHTED_NORMAL');md.keep_sharp=True
def cube(pos,dims,ma,bev=0,par=None):
 b.ops.mesh.primitive_cube_add(size=1,location=pos)
 ob=b.context.object;ob.dimensions=dims;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 ob.data.materials.append(ma)
 if bev:bevel(ob,bev)
 if par:ob.parent=par
 return ob
def extrude(poly,dep,ma,front=0,scale=1,be=.028,par=None):
 verts=[((x-32)*.055*scale,y,(31-z)*.055*scale) for y in [front,front+dep] for x,z in poly];n=len(poly)
 faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 me=b.data.meshes.new(ma.name);me.from_pydata(verts,[],faces);me.update()
 ob=b.data.objects.new(ma.name,me);sc.collection.objects.link(ob);ob.data.materials.append(ma);bevel(ob,be)
 if par:ob.parent=par
 return ob
logo=empty("Mark",(0,0,2.95))
shape=[(3,2),(19,16),(45,16),(61,2),(61,39),(45,56),(19,56),(3,39)]
face=[(12,25),(52,25),(52,37),(40,48),(24,48),(12,37)]
extrude(shape,.49,black,.07,1.1,.055,logo)
extrude(shape,.25,chrome,-.048,1.035,.035,logo)
extrude(shape,.21,red,-.18,1,.045,logo)
extrude(face,.16,black,-.247,1.04,.046,logo)
for pts in [[(17,29),(28,32),(28,40),(17,35)],[(36,32),(47,29),(47,35),(36,40)]]:
 ob=extrude(pts,.065,ruby,-.278,1,.018,logo)
for angle in [-1,1]:
 for i in range(3):cube((angle*(1.46-i*.026),-.19,-.18+i*.105),(.081,.036,.03),ruby,.006,logo)
key(logo,'rotation_euler',[(1,(.2,.26,-1.85)),(12,(.035,-.1,-.62)),(24,(0,0,.112)),(38,(-.03,0,-.04)),(77,(.005,0,.04)),(91,(.2,-.12,.79)),(96,(.3,.1,1.32))])
key(logo,'location',[(1,(0,-7.3,3.55)),(22,(0,0,2.78)),(34,(0,0,2.96)),(78,(0,0,2.89)),(96,(0,-8,3.06))])
key(logo,'scale',[(1,(.45,)*3),(23,(1.025,)*3),(38,(1,)*3),(82,(1,)*3),(96,(.1,)*3)])
font=b.data.fonts.load(os.path.abspath('ui/Oswald_700Bold.ttf'))
def letters(label,z,sz,ma,spacing,delay):
 b.ops.object.text_add(location=(0,-.12,z),rotation=(m.pi/2,0,0))
 ob=b.context.object;t=ob.data;t.body=label;t.font=font;t.align_x='CENTER';t.align_y='CENTER';t.size=sz;t.space_character=spacing;t.extrude=.058;t.bevel_depth=.008;t.bevel_resolution=3;t.materials.append(ma)
 key(ob,'scale',[(1,(0,)*3),(delay,(.001,)*3),(delay+10,(1.05,)*3),(delay+16,(1,)*3),(78,(1,)*3),(90,(0,)*3)])
 return ob
letters('SRAMCRAMP',.915,.98,white,1.29,14)
for side in [-1,1]:
 o=cube((side*3.35,-.11,.88),(1.2,.05,.024),ruby,.01)
 key(o,'scale',[(1,(0,)*3),(21,(0,)*3),(36,(1,)*3),(76,(1,)*3),(86,(0,)*3)])
floor=mat('Mirror',(.016,.017,.024),.94,.28)
cube((0,0,-.15),(250,250,.3),floor)
for side in [-1,1]:
 for j in range(18):
  x=side*random.uniform(5.2,9.5);y=random.uniform(-3,6);z=random.uniform(.4,4.5)
  ob=cube((x,y,z/2),(random.uniform(.32,.98),.75,z),black,.025)
  if j%3==0:cube((x,y-.38,z*.76),(.026,.018,z*.46),ruby,.005)
 for j in range(4):
  cube((side*(2.5+j*1.35),1.2+j*1.75,.008),(.035,6.6,.01),red)
 for j in range(6):
  ob=cube((side*(3.45+j*.28),4,j*.35+1),(.045,.065,1.75),ruby,.012);ob.rotation_euler[1]=side*.46
for i in range(130):
 side=random.choice([-1,1]);x=side*random.uniform(2.95,8.5);z=random.uniform(.25,6.5);y=random.uniform(-2.2,3.7)
 size=random.uniform(.05,.42) if i<48 else random.uniform(.012,.053)
 ma=random.choice([black,black,black,red,red,chrome]) if i<48 else random.choice([ember,ruby])
 o=cube((x,y,z),(size,)*3,ma,size*.05 if i<48 else 0)
 key(o,'location',[(1,(x*1.35,y-3,z-1)),(20,(x*.91,y,z-.2)),(47,(x,y+.6,z)),(80,(x*1.08,y+.95,z+.32)),(96,(x*1.7,y+2,z+.62))])
 a=[random.uniform(0,6) for _ in range(3)]
 key(o,'rotation_euler',[(1,a),(96,tuple(v+random.uniform(-3,3) for v in a))])
def point(ob,pos):
 ob.rotation_euler=(Vector(pos)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(loc,col,power,sz,h=1.1,target=(0,0,2.65)):
 b.ops.object.light_add(type='AREA',location=loc);l=b.context.object;l.data.shape='RECTANGLE';l.data.size=sz;l.data.size_y=h;l.data.energy=power;l.data.color=col;point(l,target);return l
light((1,-3,7),(.98,.91,.94),580,6,.85)
light((-4,-5,2.2),(.6,.72,1),310,2,4.5)
light((1.5,-6,3),(.95,.12,.17),150,3,1)
light((5,-.4,2.8),(1,.015,.05),1200,3,4)
light((-4,1,2.2),(1,.008,.015),1450,1.4,4)
light((0,2,5),(1,.018,.02),1750,4,.65)
l=light((0,-3,2),(1,.04,.05),450,5,3)
key(l.data,'energy',[(1,12),(18,100),(23,950),(28,90),(42,60),(77,130),(90,990),(96,0)])
b.ops.object.camera_add(location=(0,-12,2.5));cam=b.context.object;sc.camera=cam;cam.data.lens=48
for f,x,y,z in [(1,-2,-10,1.9),(23,.2,-12,2.55),(42,0,-12.7,2.55),(78,-.2,-12.4,2.52),(96,0,-10,2.75)]:
 cam.location=(x,y,z);point(cam,(0,0,2.49));cam.keyframe_insert(data_path='location',frame=f);cam.keyframe_insert(data_path='rotation_euler',frame=f)
sc.use_nodes=True;nt=sc.node_tree;nt.nodes.clear();create=nt.nodes.new
rl=create('CompositorNodeRLayers');glare=create('CompositorNodeGlare');glare.glare_type='FOG_GLOW';glare.quality='HIGH';glare.threshold=1.35;glare.size=7;glare.mix=-.25
out=create('CompositorNodeComposite');nt.links.new(rl.outputs['Image'],glare.inputs['Image']);nt.links.new(glare.outputs['Image'],out.inputs['Image'])
sc.render.filepath=os.path.abspath('frames/sc_')
if 'look' in sys.argv:
 sc.frame_set(46);sc.render.resolution_percentage=52;sc.render.filepath=os.path.abspath('look.png');b.ops.render.render(write_still=True)
else:
 sc.render.use_overwrite=False
 b.ops.render.render(animation=True)

