"""Merge the exercise sources into exercises.json (list) and how.json (instructions)."""
import shutil, collections, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]

# detail muscle -> group shown in the filters
GROUP = {**{m: 'Legs' for m in ('Quads', 'Hamstrings', 'Inner thighs', 'Hip flexors', 'Shins')},
         **{m: 'Back' for m in ('Lats', 'Middle back', 'Upper back', 'Lower back', 'Traps')},
         'Rear delts': 'Shoulders', 'Obliques': 'Abs'}
MUSCLE = {'quadriceps': 'Quads', 'hamstrings': 'Hamstrings', 'adductors': 'Inner thighs', 'abductors': 'Glutes',
          'abdominals': 'Abs', 'lats': 'Lats', 'middle back': 'Middle back', 'lower back': 'Lower back', 'traps': 'Traps'}
EQUIP = {'body only': 'Bodyweight', 'barbell': 'Barbell', 'dumbbell': 'Dumbbell', 'cable': 'Cable', 'machine': 'Machine',
         'kettlebells': 'Kettlebell', 'bands': 'Bands', 'medicine ball': 'Medicine ball', 'exercise ball': 'Exercise ball',
         'e-z curl bar': 'EZ bar'}

# running drills, partner throws and gear almost no gym has
DROP = set('''Alternate Leg Diagonal Bound;Bench Sprint;Box Skip;Carioca Quick Step;Double Leg Butt Kick;Fast Skipping;Front Cone Hops (or hurdle hops);
Hurdle Hops;Kneeling Arm Drill;Lateral Cone Hops;Linear 3-Part Start Technique;Linear Acceleration Wall Drill;Lunge Sprint;Moving Claw Series;Quick Leap;
Side Hop-Sprint;Single Leg Butt Kick;Single-Cone Sprint Drill;Single-Leg Hop Progression;Single-Leg Lateral Hop;Single-Leg Stride Jump;Stride Jump Crossover;
Side to Side Box Shuffle;Side Standing Long Jump;Lateral Bound;Prone Manual Hamstring;Chest Push from 3 point stance;Chest Push with Run Release;Chest Push (single response);
Return Push from Stance;Catch and Overhead Throw;Rocky Pull-Ups/Pulldowns;London Bridges;Balance Board;Downward Facing Balance;Car Drivers;Squat with Plate Movers;
Side Jackknife;Heavy Bag Thrust;Rack Delivery;Drop Push;Single Leg Push-off;Isometric Wipers;Smith Machine Leg Press;Platform Hamstring Slides;Linear Depth Jump;Depth Jump Leap;
Incline Push-Up Medium;Pushups (Close and Wide Hand Positions);Full Range-Of-Motion Lat Pulldown;Bench Press - Powerlifting;Barbell Full Squat;Cable Crossover;
Oblique Crunches - On The Floor;Lying Machine Squat;Standing Cable Chest Press;Calf Press;Seated Barbell Military Press;Butterfly;Seated Triceps Press;Dumbbell Squat To A Bench'''.replace('\n', '').split(';'))

# source name -> plain name. The old name stays searchable.
NAME = dict(p.split('=') for p in '''Barbell Bench Press - Medium Grip=Bench Press;Barbell Squat=Back Squat;Barbell Deadlift=Deadlift;Barbell Incline Bench Press - Medium Grip=Incline Bench Press;
Standing Military Press=Overhead Press;Side Lateral Raise=Lateral Raise;Bent Over Barbell Row=Barbell Row;Wide-Grip Lat Pulldown=Lat Pulldown;Dumbbell Bicep Curl=Dumbbell Curl;
Dumbbell Lunges=Dumbbell Lunge;One-Legged Cable Kickback=Cable Kickback;Pullups=Pull-up;Chin-Up=Chin-up;Band Pull Apart=Band Pull-apart;Barbell Hip Thrust=Hip Thrust;Lying Leg Curls=Lying Leg Curl;
Leg Extensions=Leg Extension;Standing Calf Raises=Calf Raise;Hammer Curls=Hammer Curl;Dips - Triceps Version=Dip;Dips - Chest Version=Chest Dip;Seated Cable Rows=Seated Cable Row;Pushups=Push-up;
Push-Up Wide=Wide Push-up;Push-Ups - Close Triceps Position=Close-Grip Push-up;Push-Ups With Feet Elevated=Feet-Elevated Push-up;Front Barbell Squat=Front Squat;Crunches=Crunch;
Butt Lift (Bridge)=Glute Bridge;Thigh Abductor=Hip Abduction Machine;Thigh Adductor=Hip Adduction Machine;Hyperextensions (Back Extensions)=Back Extension;Triceps Pushdown - Rope Attachment=Rope Triceps Pushdown;
Triceps Pushdown - V-Bar Attachment=V-Bar Triceps Pushdown;Standing Biceps Cable Curl=Cable Curl;Tricep Dumbbell Kickback=Triceps Kickback;Leverage Iso Row=Iso-Lateral Row;Leverage High Row=High Row Machine;
Leverage Chest Press=Chest Press Machine;Leverage Incline Chest Press=Incline Chest Press Machine;Leverage Decline Chest Press=Decline Chest Press Machine;Leverage Shoulder Press=Shoulder Press Machine, Plate Loaded;
Leverage Shrug=Shrug Machine;Leverage Deadlift=Deadlift Machine;Machine Shoulder (Military) Press=Shoulder Press Machine;Machine Bicep Curl=Biceps Curl Machine;Machine Preacher Curls=Preacher Curl Machine;
Machine Triceps Extension=Triceps Extension Machine;Reverse Machine Flyes=Reverse Fly Machine;Two-Arm Kettlebell Row=Double Kettlebell Row;Two-Arm Kettlebell Clean=Double Kettlebell Clean;
Two-Arm Kettlebell Jerk=Double Kettlebell Jerk, Two-Arm;Two-Arm Kettlebell Military Press=Double Kettlebell Press;Smith Machine Hip Raise=Smith Machine Lying Hip Raise;Smith Single-Leg Split Squat=Smith Machine Split Squat;
Decline Smith Press=Smith Machine Decline Close Press;Upright Barbell Row=Barbell Upright Row;Barbell Curls Lying Against An Incline=Incline Barbell Curl;Zercher Squats=Zercher Squat;Rack Pulls=Rack Pull;
Bodyweight Mid Row=Bodyweight Row;Natural Glute Ham Raise=Natural Glute-Ham Raise;Glute Ham Raise=Glute-Ham Raise Machine;Arnold Dumbbell Press=Arnold Press;Concentration Curls=Concentration Curl;
Split Squat with Dumbbells=Dumbbell Split Squat;Dumbbell Flyes=Dumbbell Fly;Incline Dumbbell Flyes=Incline Dumbbell Fly;Decline Dumbbell Flyes=Decline Dumbbell Fly;Reverse Flyes=Dumbbell Reverse Fly;
Flat Bench Cable Flyes=Flat Bench Cable Fly;Incline Cable Flye=Incline Cable Fly;Weighted Pull Ups=Weighted Pull-up;Side Bridge=Side Plank With Leg Stack;Handstand Push-Ups=Handstand Push-up;
Sled Drag - Harness=Sled Drag;Leg Pull-In=Lying Leg Pull-In;Bent Over Two-Arm Long Bar Row=T-Bar Row;Bent Over One-Arm Long Bar Row=One-Arm T-Bar Row;Lying T-Bar Row=Lying T-Bar Row Machine;
Calf-Machine Shoulder Shrug=Calf Machine Shrug;Knee/Hip Raise On Parallel Bars=Parallel Bar Knee Raise;Pull Through=Cable Pull-Through;Standing Cable Wood Chop=Cable Woodchop;Bent Over Two-Dumbbell Row=Dumbbell Row;
One-Arm Side Laterals=One-Arm Lateral Raise;Seated Side Lateral Raise=Seated Lateral Raise;Freehand Jump Squat=Jump Squat, Hands Crossed;Dumbbell Rear Lunge=Dumbbell Reverse Lunge;Dumbbell Step Ups=Dumbbell Step-up;
Barbell Step Ups=Barbell Step-up;Flutter Kicks=Flutter Kick;Mountain Climbers=Mountain Climber;EZ-Bar Skullcrusher=Skull Crusher;Farmer's Walk=Farmer's Carry'''.replace('\n', '').split(';'))
FIX_EQUIP = {'Chain Handle Extension': 'Other', 'Muscle Up': 'Bodyweight', 'Kipping Muscle Up': 'Bodyweight', 'Ring Dips': 'Suspension', 'Inverted Row with Straps': 'Suspension', 'Chair Squat': 'Smith machine',
             'Svend Press': 'Plate', 'Seated Band Hamstring Curl': 'Bands', 'Band Assisted Pull-Up': 'Bands', 'Dumbbell Seated Box Jump': 'Dumbbell', 'Seated Head Harness Neck Resistance': 'Other',
             'Weighted Ball Side Bend': 'Exercise ball', 'Bodyweight Flyes': 'Bodyweight', 'Weighted Sissy Squat': 'Plate', 'Plyo Kettlebell Pushups': 'Kettlebell', 'Weighted Crunches': 'Medicine ball',
             'Bosu Ball Cable Crunch With Side Bends': 'Cable', 'Weighted Squat': 'Other', 'Rope Climb': 'Bodyweight', 'Lying Cambered Barbell Row': 'Barbell', 'Donkey Calf Raises': 'Bodyweight',
             'Otis-Up': 'Plate', 'Weighted Bench Dip': 'Bodyweight', 'Weighted Pull Ups': 'Bodyweight', 'Glute Ham Raise': 'Machine', 'Reverse Hyperextension': 'Machine', 'Ab Roller': 'Other', 'Smith Incline Shoulder Raise': 'Smith machine',
             'Leverage Shrug': 'Machine', 'Bent Over Two-Arm Long Bar Row': 'Landmine', 'Bent Over One-Arm Long Bar Row': 'Landmine', 'One-Arm Long Bar Row': 'Landmine', "Landmine 180's": 'Landmine',
             'Landmine Linear Jammer': 'Landmine', 'Single-Arm Linear Jammer': 'Landmine', 'Sandbag Load': 'Sandbag', 'Trap Bar Deadlift': 'Trap bar'}
BODY = re.compile(r'chin|pull-?up|dip|inverted|back extension|hyperext|box jump|jump|mid row|hop|parallel|bar|leg high box', re.I)
FIX_MUSCLE = {'Barbell Glute Bridge': 'Glutes', 'Deadlift': 'Lower back', 'Barbell Rear Delt Row': 'Rear delts', 'Face Pull': 'Rear delts', 'Reverse Fly Machine': 'Rear delts', 'Dumbbell Reverse Fly': 'Rear delts',
              'Cable Rear Delt Fly': 'Rear delts', 'Russian Twist': 'Obliques', 'Pallof Press': 'Obliques', 'Dumbbell Side Bend': 'Obliques', 'Barbell Side Bend': 'Obliques', 'Cable Woodchop': 'Obliques',
              'Band Pull-apart': 'Rear delts', 'Muscle Up': 'Full body', 'Dip': 'Triceps', 'Cable Pull-Through': 'Glutes', 'Hip Thrust': 'Glutes', 'Sled Push': 'Full body', "Farmer's Carry": 'Full body'}
HOLD = {'Plank', 'Isometric Chest Squeezes', 'Isometric Neck Exercise - Front And Back', 'Isometric Neck Exercise - Sides', 'Plate Pinch', 'Crucifix', 'Side Plank With Leg Stack'}

# the first screen of the picker: what most people reach for
COMMON = '''Bench Press;Back Squat;Deadlift;Overhead Press;Barbell Row;Pull-up;Lat Pulldown;Incline Dumbbell Press;Dumbbell Bench Press;Lateral Raise;Dumbbell Curl;Triceps Pushdown;Romanian Deadlift;Leg Press;
Leg Extension;Lying Leg Curl;Seated Leg Curl;Hip Thrust;Bulgarian Split Squat;Calf Raise;Seated Cable Row;Face Pull;Chin-up;Dip;Push-up;Incline Bench Press;Cable Fly;Pec Deck;Chest Press Machine;Shoulder Press Machine;
Dumbbell Shoulder Press;Arnold Press;Hammer Curl;Barbell Curl;Preacher Curl;Skull Crusher;Rope Triceps Pushdown;Front Squat;Goblet Squat;Hack Squat;Dumbbell Lunge;One-Arm Dumbbell Row;Chest-Supported Dumbbell Row;
T-Bar Row;Dumbbell Romanian Deadlift;Sumo Deadlift;Trap Bar Deadlift;Glute Bridge;Hip Abduction Machine;Hip Adduction Machine;Seated Calf Raise;Cable Crunch;Hanging Leg Raise;Plank;Barbell Shrug;Dumbbell Shrug;
Cable Lateral Raise;Reverse Fly Machine;Close-Grip Barbell Bench Press;Kettlebell Swing;Band Pull-apart;Cable Kickback'''.replace('\n', '').split(';')
ALSO = {'Bench Press': 'barbell chest press flat', 'Overhead Press': 'ohp military press shoulder press barbell', 'Romanian Deadlift': 'rdl', 'Dumbbell Romanian Deadlift': 'rdl db', 'Back Squat': 'barbell squat',
        'Pec Deck': 'butterfly chest fly machine', 'Cable Fly': 'cable crossover flye', 'Skull Crusher': 'skullcrusher lying triceps extension', 'Hip Thrust': 'glute bridge barbell', 'Bulgarian Split Squat': 'bss rear foot elevated split squat rfess',
        'Lateral Raise': 'side raise db', 'Back Extension': 'hyperextension', 'Pull-up': 'pullup', 'Push-up': 'pushup press up', 'Chin-up': 'chinup', 'Calf Raise': 'standing', 'Seated Row Machine': 'chest row',
        'Triceps Pushdown': 'pressdown', 'Lat Pulldown': 'wide grip', 'Hip Abduction Machine': 'thigh outer', 'Hip Adduction Machine': 'thigh inner', 'Dip': 'triceps parallel bar'}
WRITTEN = {  # replaces a source entry, or adds a common one, with our own words
    'Cable Fly': ('Cable', 'Chest', ['Shoulders'], ['Stand between the pulleys with a slight bend in your elbows.', 'Bring your hands together in a wide arc.', 'Return slowly until you feel a stretch.']),
    'Kettlebell Swing': ('Kettlebell', 'Glutes', ['Hamstrings', 'Lower back'], ['Hinge and hike the bell back between your legs.', 'Snap your hips forward to swing it up.', 'Let it fall and hinge again.'])}


def clean(steps):
    out = []
    for s in steps:
        s = re.sub(r'\s*(This (will be|is) (your|the) (starting|initial) position\.?|(Now )?[Rr]epeat for the (recommended|prescribed|desired)[^.]*\.|Tip:\s*)', ' ', s)
        s = re.sub(r'\s+', ' ', s).strip()
        if len(s) > 3: out.append(s[0].upper() + s[1:])
    return out


def key(n):
    return re.sub(r'[^a-z0-9]', '', n.lower())


items = {}
def add(name, equip, muscle, also, steps, alias='', hold=False):
    k = key(name)
    if k in items: raise SystemExit(f'duplicate: {name} / {items[k]["n"]}')
    also = [m for m in dict.fromkeys(also) if m not in (muscle, 'None')]
    items[k] = dict(n=name, g=GROUP.get(muscle, muscle), m=muscle, e=equip, s=also, how=steps, a=f'{alias} {ALSO.get(name, "")}'.strip(), h=hold)

for line in open(f'{HERE}/extra.txt'):
    if line.startswith('#') or not line.strip(): continue
    n, e, m, s, how, *h = line.strip().split('|')
    add(n, e, m, s.split(', '), how.split(';'), hold=bool(h))
for n, (e, m, s, how) in WRITTEN.items(): add(n, e, m, s, how)

source = json.load(open(f'{HERE}/free-exercise-db.json')); names = {x['name'] for x in source}
for bad in (DROP | set(NAME) | set(FIX_EQUIP)) - names: raise SystemExit(f'not in source: {bad}')
skipped = 0
for x in source:
    old = x['name']
    if x['category'] in ('stretching', 'cardio') or old in DROP: continue
    name = NAME.get(old, old).replace('Flyes', 'Fly').replace(' - With Bands', ' With Bands').replace('Push-Up', 'Push-up').replace('Pull-Up', 'Pull-up')
    if key(name) in items: skipped += 1; continue
    e = FIX_EQUIP.get(old) or ('Smith machine' if 'Smith' in old else 'Suspension' if old.startswith('Suspended') else 'Plate' if 'Plate' in old else EQUIP.get(x['equipment']) or ('Bodyweight' if BODY.search(old) else 'Other'))
    mus = lambda m: MUSCLE.get(m, m.capitalize())
    m = FIX_MUSCLE.get(name) or ('Full body' if x['category'] in ('olympic weightlifting', 'strongman') and 'Shrug' not in old else mus(x['primaryMuscles'][0]))
    how = clean(x['instructions'])
    if not how: skipped += 1; continue
    add(name, e, m, [mus(q) for q in x['primaryMuscles'] + x['secondaryMuscles']], how, old if key(old) != key(name) else '', name in HOLD)

for c in COMMON:
    if key(c) not in items: raise SystemExit(f'common exercise missing: {c}')
rank = {key(c): i for i, c in enumerate(COMMON)}
order = sorted(items, key=lambda k: (rank.get(k, 999), items[k]['n'].lower()))
os.makedirs(OUT, exist_ok=True)
rows = [[k, *(items[k][f] for f in ('n', 'g', 'm', 'e', 's', 'a')), int(items[k]['h']), int(k in rank)] for k in order]
dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
with open(f'{OUT}/exercises.json', 'w') as f: f.write('[\n' + ',\n'.join(map(dump, rows)) + '\n]\n')
with open(f'{OUT}/how.json', 'w') as f: f.write('{\n' + ',\n'.join(f'{dump(k)}:{dump(items[k]["how"])}' for k in order) + '\n}\n')
# The app keeps its own copy, so the mockup can stay as it is.
for name in ('exercises.json', 'how.json'): shutil.copy(f'{OUT}/{name}', f'{HERE}/../../assets/data/{name}')
print(len(rows), 'exercises,', skipped, 'merged or skipped')
for f in 'g', 'e': print(collections.Counter(items[k][f] for k in order).most_common())
