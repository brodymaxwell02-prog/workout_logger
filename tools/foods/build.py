"""Build the app's food list from USDA data.

usage: python3 build.py SR28_FOLDER SURVEY.json OUTPUT_FOLDER

Row: [name, calories, protein, carbs, fat, [[unit, grams], ...], amount, unit index, also search for]
Nutrition is per 100 g. Unit index -1 is grams and -2 is ounces.
"""
import json, os, re, shutil, sys

here = os.path.dirname(os.path.abspath(__file__))
sr_dir, survey_file, out = sys.argv[1:4]


def table(name):
    with open(os.path.join(sr_dir, name), encoding='latin1') as f:
        return {p[0]: p for p in ([q.strip('~') for q in l.rstrip('\r\n').split('^')] for l in f)}


def r1(v):
    v = round(float(v or 0), 1)
    return int(v) if v == int(v) else v


def unit(text, grams):
    """'1/2 cup' weighing 40 g becomes ('cup', 80.0, 0.5): unit, grams for one, usual amount."""
    if not text or not grams or 'yield' in text or 'grams' in text:
        return None
    m = re.match(r'(\d+)/(\d+) (.*)|(\d*\.?\d+) ?(.*)', text)
    if not m:
        return None
    n = int(m[1]) / int(m[2]) if m[1] else float(m[4])
    label = re.sub(r'\s+', ' ', re.sub(r'\([^)]*\)?', '', m[3] or m[5] or '')).strip(' ,').replace('NLEA ', '')
    if not n or not label or len(label) > 32:
        return None
    first, comma, more = label.partition(', ')
    first = {'tablespoon': 'tbsp', 'teaspoon': 'tsp', 'berries': 'berry', 'cookies': 'cookie', 'patties': 'patty'}.get(first, first)
    if re.search('[^su]s$', first):
        first = first[:-1]
    label = (first + comma + more).replace(', ,', ',')
    if n in (.33, .333):
        n = 1 / 3
    return label, round(float(grams) / n, 2), round(n, 2)


def row(name, food, portions, also=''):
    units, usual = [], None
    for u in filter(None, portions):
        label, grams, n = u
        if label in ('oz', 'ounce'):
            usual = usual or (n, -2)
            continue
        if all(label != x[0] and abs(grams - x[1]) > .6 for x in units):
            units.append([label, grams])
            usual = usual or (n, len(units) - 1)
    n, i = usual or (100, -1)
    return [name, *food, units, r1(n) if n == round(n, 1) else n, i, also]


def survey_portions(food):
    """USDA's typical amount first, then up to five other sizes."""
    usual, units = None, []
    for p in food['foodPortions']:
        text, grams = p['portionDescription'], p['gramWeight']
        if text == 'Quantity not specified':
            usual = grams
        elif not re.search('inch|guideline|yields', text, re.I):
            u = unit(re.sub(', (NFS|any size)', '', text).replace('MCD', 'McD'), grams)
            if u:
                units.append(u)
    if usual:
        for n in 1, 2, 3, 4, .5, 1.5:
            same = [u for u in units if abs(u[1] * n - usual) < .6]
            if same:
                units.remove(same[0])
                return [(same[0][0], same[0][1], n), *units[:5]]
        return [('usual serving', usual, 1), *units[:5]]
    return units[:6]


names, facts = table('FOOD_DES.txt'), table('ABBREV.txt')
nutrition = lambda p: [round(float(p[3] or 0)), r1(p[4]), r1(p[7]), r1(p[5])]
own = lambda p: [unit(p[-4], p[-5]), unit(p[-2], p[-3])]

common, used = [], set()
with open(os.path.join(here, 'common.txt')) as f:
    for line in f:
        if line.startswith('#') or not line.strip():
            continue
        name, i, serving, grams, also = line.rstrip('\n').split('|')
        used.add(i)
        common.append(row(name, nutrition(facts[i]), [unit(serving, grams), *own(facts[i])], also))

rest, seen = [], {r[0].lower() for r in common}
for i, p in names.items():
    if i in used or p[1] == '0300' or i not in facts:  # 0300 is baby food
        continue
    if p[2].lower() not in seen:
        seen.add(p[2].lower())
        rest.append(row(p[2], nutrition(facts[i]), own(facts[i])))
sr = len(rest)
with open(survey_file) as f:
    survey = json.load(f)['SurveyFoods']
for x in survey:
    if re.search('baby|formula|human milk|as ingredient|industrial', (x['wweiaFoodCategory']['wweiaFoodCategoryDescription'] + x['description']).lower()):
        continue
    name = re.sub(', NFS$', '', x['description'])
    if name.lower() not in seen:
        seen.add(name.lower())
        n = {q['nutrient']['number']: q.get('amount', 0) for q in x['foodNutrients']}
        rest.append(row(name, [round(n['208']), r1(n['203']), r1(n['205']), r1(n['204'])], survey_portions(x)))
rest.sort(key=lambda r: (len(r[0]), r[0]))

os.makedirs(out, exist_ok=True)
for name, rows in ('foods.json', common), ('foods-all.json', rest):
    with open(os.path.join(out, name), 'w') as f:
        json.dump(rows, f, separators=(',', ':'), ensure_ascii=False)
    # The app keeps its own copy, so the mockup can stay as it is.
    shutil.copy(os.path.join(out, name), os.path.join(here, '../../assets/data', name))
print(len(common), 'common,', sr, 'reference,', len(rest) - sr, 'survey,', len(common) + len(rest), 'in total')
