import bpy, sys, math
from mathutils import Vector, Euler
name, W, H, spp, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
bpy.ops.wm.read_factory_settings(use_empty=True)
import addon_utils; addon_utils.enable('cycles', default_set=True)
sc = bpy.context.scene
objs = []

def mat(n, col, metal=0, rough=.5, bump=0, emit=0):
    m = bpy.data.materials.new(n); m.use_nodes = True
    t = m.node_tree; b = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .02
        t.links.new(nz.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
RUB = mat('rubber', (.022, .023, .026), 0, .42, 60)
IRON = mat('iron', (.035, .037, .042), .5, .38, 45)
STEEL = mat('steel', (.62, .64, .67), 1, .22)
KNURL = mat('knurl', (.42, .43, .46), 1, .42, 90)
ACC = mat('accent', (.78, .012, .02), 0, .36, 0, .22)

def finish(o, m, bevel=0, seg=3):
    o.data.materials.append(m)
    if o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        o.data.set_sharp_from_angle(angle=math.radians(32))
        if bevel:
            b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(25)
            b.harden_normals = True
    objs.append(o); return o

def lathe(prof, m, x=0, n=128, closed=True, bevel=0):
    """revolve (x, r) points round the X axis"""
    v, f, k = [], [], len(prof)
    for i in range(n):
        a = 2*math.pi*i/n
        v += [(x+px, r*math.cos(a), r*math.sin(a)) for px, r in prof]
    for i in range(n):
        j = (i+1) % n
        for q in range(k if closed else k-1):
            p = (q+1) % k
            f.append((i*k+q, i*k+p, j*k+p, j*k+q))
    if not closed:
        f.append([i*k for i in range(n)][::-1]); f.append([i*k+k-1 for i in range(n)])
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); me.validate(); me.update()
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('l', me); sc.collection.objects.link(o); return finish(o, m, bevel)

def rod(x0, x1, r, m, ch=.03, **k):
    return lathe([(x0, r-ch), (x0+ch, r), (x1-ch, r), (x1, r-ch)], m, closed=False, **k)

def tube(pts, r, m, cyc=False):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 10; c.resolution_u = 24; c.use_fill_caps = True
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u = cyc
    for b, p in zip(s.bezier_points, pts):
        b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); return finish(o, m)

def plate(x, R, t, lime=True):
    h = t/2; d = h*.62
    lathe([(-h, .3), (-h, R*.27), (-d, R*.31), (-d, R*.77), (-h, R*.82), (-h, R*.96), (-h*.72, R), (h*.72, R), (h, R*.96), (h, R*.82), (d, R*.77), (d, R*.31), (h, R*.27), (h, .3)], RUB, x, 160, bevel=.02)
    for s in (-1, 1):
        lathe([(s*h, .285), (s*(h+.03), .3), (s*(h+.03), R*.2), (s*h, R*.215)], STEEL, x)
        if lime: lathe([(s*(d-.02), R*.66), (s*(d+.025), R*.665), (s*(d+.025), R*.705), (s*(d-.02), R*.71)], ACC, x, 160)

def box(c, d, m, bevel=.05):
    x, y, z = (q/2 for q in d)
    v = [(a, b, e) for a in (-x, x) for b in (-y, y) for e in (-z, z)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new('b'); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new('b', me); o.location = c; sc.collection.objects.link(o); return finish(o, m, bevel)
def up(z0, z1, r, m, x=0, y=0):
    o = rod(z0, z1, r, m); o.rotation_euler = Euler((0, -math.pi/2, 0)); o.location = (x, y, 0); return o

az, el, lens = 40, 16, 70
if name == 'barbell':
    rod(-6.6, 6.6, .15, KNURL)
    for s in (-1, 1):
        a, b = sorted((s*6.6, s*10.4)); rod(a, b, .27, STEEL, .05)
        a, b = sorted((s*6.35, s*6.62)); rod(a, b, .43, STEEL, .05)
        plate(s*6.95, 2.25, .55); plate(s*7.55, 2.25, .55); plate(s*8.05, 1.6, .38, False)
        a, b = sorted((s*8.3, s*8.75)); rod(a, b, .5, ACC, .07)
    az, el, lens = 58, 12, 60
elif name == 'dumbbell':
    lathe([(-1.5, .3), (-1.1, .33), (-.6, .38), (0, .4), (.6, .38), (1.1, .33), (1.5, .3)], KNURL, closed=False)
    for s in (-1, 1):
        o = lathe([(-.95, .82), (-.8, 1.22), (.8, 1.22), (.95, .82)], RUB, s*2.15, 6, closed=False, bevel=.12)
        for q in range(0): pass
        lathe([(s*.93, .5), (s*.975, .51), (s*.975, .6), (s*.93, .61)], ACC, s*2.15)
        lathe([(s*-1.0, .3), (s*-1.0, .52), (s*-.9, .55), (s*-.9, .3)], STEEL, s*2.15)
    az, el = 38, 24
elif name == 'kettlebell':
    prof = [(-1.32, .0001), (-1.32, .82)] + [(1.5*math.sin(t), 1.5*math.cos(t)) for t in [math.radians(a) for a in range(-52, 90, 6)]] + [(1.5, .0001)]
    o = lathe(prof, IRON, 0, 128, closed=False); o.rotation_euler = Euler((0, -math.pi/2, 0))
    tube([(-.82, 0, .95), (-1.12, 0, 1.75), (-.86, 0, 2.5), (0, 0, 2.72), (.86, 0, 2.5), (1.12, 0, 1.75), (.82, 0, .95)], .25, STEEL)
    b = lathe([(-.17, 1.47), (-.17, 1.525), (.17, 1.525), (.17, 1.47)], ACC); b.rotation_euler = Euler((0, -math.pi/2, 0)); b.scale = (1, 1, 1); b.location.z = 0
    az, el = 24, 14
elif name == 'cable':
    rod(-1.25, 1.25, .3, RUB, .08)
    for s in (-1, 1):
        a, b = sorted((s*1.22, s*1.42)); rod(a, b, .37, ACC, .05)
    tube([(-1.4, 0, 0), (-1.72, 0, .12), (-1.6, 0, .75), (-.55, 0, 2.2), (0, 0, 2.5), (.55, 0, 2.2), (1.6, 0, .75), (1.72, 0, .12), (1.4, 0, 0)], .12, STEEL)
    tube([(0, -.02, 2.4), (.26, 0, 2.8), (.2, 0, 3.3), (0, 0, 3.45), (-.2, 0, 3.3), (-.26, 0, 2.8)], .075, STEEL, True)
    o = rod(3.35, 3.75, .16, STEEL); o.rotation_euler = Euler((0, -math.pi/2, 0))
    o = rod(3.7, 5.0, .07, IRON, .02); o.rotation_euler = Euler((0, -math.pi/2, 0))
    az, el = 26, 10

elif name == 'machine':
    for i in range(9): box((0, 0, -1.9+i*.37), (2.3, 1.05, .33), RUB if i < 8 else IRON)
    for x in (-.8, .8): up(-2.3, 3.0, .085, STEEL, x)
    up(1.2, 3.0, .06, IRON)
    for x in (-1.62, 1.62): box((x, 0, .4), (.34, .6, 5.7), IRON, .08)
    box((0, 0, 3.15), (3.58, .6, .36), IRON, .08); box((0, 0, -2.4), (3.58, 1.3, .3), IRON, .08)
    o = rod(-.98, -.5, .085, STEEL); o.rotation_euler = Euler((0, 0, math.pi/2)); o.location = (0, 0, -.05)
    o = rod(-1.2, -.94, .2, ACC, .05); o.rotation_euler = Euler((0, 0, math.pi/2)); o.location = (0, 0, -.05)
    az, el = 28, 14
elif name == 'bands':
    o = lathe([(-.42, 1.5), (-.42, 1.62), (.42, 1.62), (.42, 1.5)], ACC, 0, 160, bevel=.03); o.scale = (1, 1.75, .8)
    o = lathe([(-.3, 1.5), (-.3, 1.6), (.3, 1.6), (.3, 1.5)], RUB, 0, 160, bevel=.03); o.scale = (1, 1.3, .5); o.location = (.1, .1, -.36)
    az, el = 62, 26
elif name == 'bodyweight':
    for x in (-1.9, 1.9): box((x, 0, -.4), (.3, .3, 4.6), IRON, .06); box((x, 0, -2.7), (.36, 1.9, .24), IRON, .06)
    rod(-1.95, 1.95, .11, STEEL).location = (0, 0, 1.7)
    for x in (-.95, .95): rod(-.36, .36, .17, ACC, .04).location = (x, 0, 1.7)
    az, el = 28, 10

def area(loc, size, power, col=(1, 1, 1), tgt=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = col
    o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
k = 3.2 if name == 'barbell' else 1
A, E = math.radians(az), math.radians(el)
d = Vector((math.sin(A)*math.cos(E), -math.cos(A)*math.cos(E), math.sin(E)))
side = Vector((math.cos(A), math.sin(A), 0))
def at(f, s, u): return tuple((d*f + side*s + Vector((0, 0, u)))*k)
area(at(2, -4, 6), (5*k, 3*k), 900*k*k)
area(at(4, 5, 1), (1.6*k, 6*k), 420*k*k)
area(at(-5, 3, 3.5), (5*k, 2*k), 900*k*k, (1, .42, .38))
area(at(-4, -5, 1), (2*k, 5*k), 500*k*k, (.8, .9, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.05, .055, .06, 1)

cam = bpy.data.cameras.new('c'); cam.lens = lens; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
pts = [c for o in objs for v in o.bound_box for c in (o.matrix_world @ Vector(v))]
loc, _ = co.camera_fit_coords(dg, pts); c0 = Vector(loc)
co.location = c0 + d*(c0.length*.04)
r.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.max_bounces = 6
r.film_transparent = True; r.threads_mode = 'FIXED'; r.threads = int(sys.argv[6])
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .3
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = out
bpy.ops.render.render(write_still=True)
