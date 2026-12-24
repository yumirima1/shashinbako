"""写真箱の地図を作る。docs/map/ に、細かさの違う小さなファイルを並べる。

  pip install pyarrow shapely numpy
  python3 tools/map.py 作業フォルダ      （初回は Overture Maps から取り出すので数分かかる）

元のデータ：Overture Maps 2026-12-16.0（道路、水、緑、名前は OpenStreetMap。ODbL）
  建物は OpenStreetMap、Microsoft ML Buildings（ODbL）、doi:10.5281/zenodo.8174931（CC BY 4.0）
形：{"s": {層の名前: 線や面を文字にしたもの}, "t": [[種類, x, y, 名前, 角度?], ...]}
  文字は64種類で、1文字に5ビットずつ入れる。座標は前の点との差。docs/js/map.js が読む。
"""
import json, math, os, shutil, sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, shapely
from shapely.ops import linemerge

WORK, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'map')
W, S, E, N = 130.04, 33.41, 130.53, 33.74          # 写真箱の範囲（supabase 側の決まりと同じ）
Z = 14; TILE = 4096                                  # いちばん細かい1枚は z14 の1マス。約0.5m刻み
RELEASE = '2026-12-16.0'
KINDS = {'segment': ('transportation', 'class,subtype,names'), 'water': ('base', 'class,subtype,names'), 'land_use': ('base', 'class,subtype,names'),
         'land': ('base', 'class,subtype,names'), 'infrastructure': ('base', 'class,subtype,names'), 'building': ('buildings', 'class'), 'division': ('divisions', 'subtype,class,names')}


def fetch(kind):
    path = f'{WORK}/{kind}.parquet'
    if os.path.exists(path): return
    theme, cols = KINDS[kind]
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or None, tls_ca_file_path=os.environ.get('SSL_CERT_FILE', ''))
    files = [f.path for f in s3.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/')) if f.path.endswith('.parquet')]

    def one(p):
        f = pq.ParquetFile(s3.open_input_file(p)); md = f.metadata
        names = [md.row_group(0).column(i).path_in_schema for i in range(md.num_columns)]; ix = {k: names.index('bbox.' + k) for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        hit = [g for g in range(md.num_row_groups) if (lambda st: st('xmin').min <= E and st('xmax').max >= W and st('ymin').min <= N and st('ymax').max >= S)(lambda k: md.row_group(g).column(ix[k]).statistics)]
        if not hit: return None
        t = f.read_row_groups(hit, columns=['id', 'geometry', 'bbox', *cols.split(',')]); b = t.column('bbox').combine_chunks(); g = lambda k: pc.struct_field(b, k)
        return t.filter(pc.and_(pc.and_(pc.less_equal(g('xmin'), E), pc.greater_equal(g('xmax'), W)), pc.and_(pc.less_equal(g('ymin'), N), pc.greater_equal(g('ymax'), S))))
    with ThreadPoolExecutor(24) as ex: pq.write_table(pa.concat_tables([t for t in ex.map(one, files) if t is not None and len(t)], promote_options='permissive'), path)


def project(xy):
    n = TILE * 2 ** Z; r = np.radians(xy[:, 1])
    return np.column_stack([(xy[:, 0] + 180) / 360 * n, (1 - np.arcsinh(np.tan(r)) / math.pi) / 2 * n])


def load(kind):
    t = pq.read_table(f'{WORK}/{kind}.parquet'); g = shapely.transform(shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False)), project)
    names = [((n or {}).get('primary') or '') for n in t.column('names').to_pylist()] if 'names' in t.column_names else [''] * len(t)
    return g, t.column('class').to_pylist(), t.column('subtype').to_pylist() if 'subtype' in t.column_names else None, names


ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'


def num(v, out):
    while v > 31: out.append(ABC[32 + (v & 31)]); v >>= 5
    out.append(ABC[v])


class Pen:
    """線や面を文字にする。面は最後の点（＝最初の点）を省く"""
    def __init__(self): self.out, self.x, self.y = [], 0, 0

    def path(self, xy, area):
        p = np.rint(xy).astype(int).tolist(); q = [p[0]]
        for a in p[1:]:
            if a != q[-1]: q.append(a)
        if area and q[0] == q[-1]: q.pop()
        if len(q) < (3 if area else 2): return
        num(len(q), self.out); sx, sy = q[0]
        for x, y in q:
            for d in (x - self.x, y - self.y): num(d * 2 if d >= 0 else -d * 2 - 1, self.out)
            self.x, self.y = x, y
        self.x, self.y = sx, sy

    def geom(self, g):
        for p in shapely.get_parts(g):
            if p.geom_type == 'Polygon':
                p = shapely.orient_polygons(p)
                for r in (p.exterior, *p.interiors): self.path(shapely.get_coordinates(r), True)
            elif p.geom_type == 'LineString': self.path(shapely.get_coordinates(p), False)
            elif p.geom_type in ('MultiPolygon', 'MultiLineString', 'GeometryCollection'): self.geom(p)


ROAD = {'motorway': 'motorway', 'trunk': 'trunk', 'primary': 'primary', 'secondary': 'secondary', 'tertiary': 'tertiary', 'residential': 'minor', 'unclassified': 'minor', 'living_street': 'minor', 'unknown': 'minor',
        'service': 'service', 'footway': 'path', 'path': 'path', 'track': 'path', 'steps': 'path', 'cycleway': 'path', 'pedestrian': 'path', 'standard_gauge': 'rail', 'monorail': 'rail', 'subway': 'subway'}
AREA = {'land_use': {'park': 'park', 'village_green': 'park', 'garden': 'park', 'recreation_ground': 'park', 'golf_course': 'park', 'cemetery': 'park', 'grave_yard': 'park', 'grass': 'park', 'zoo': 'park', 'camp_site': 'park', 'dog_park': 'park', 'meadow': 'park',
                     'farmland': 'farm', 'orchard': 'farm', 'allotments': 'farm', 'greenhouse_horticulture': 'farm', 'farmyard': 'farm', 'school': 'site', 'university': 'site', 'college': 'site', 'hospital': 'site', 'pitch': 'pitch', 'track': 'pitch', 'plaza': 'site'},
        'land': {'forest': 'wood', 'wood': 'wood', 'scrub': 'park', 'grassland': 'park', 'heath': 'park', 'wetland': 'park', 'beach': 'sand', 'sand': 'sand', 'shingle': 'sand', 'bare_rock': 'sand'}}
WIDE = {'motorway', 'trunk', 'primary', 'secondary', 'rail'}


def cut(tree, geoms, box):  # 端の切れ目が見えないよう、少し外まで取る
    i = tree.query(shapely.box(*box)); return shapely.clip_by_rect(geoms[i], *box), i


def save(name, layers, texts, x, y, unit):
    s = {}
    for k, gs in layers.items():
        gs = np.asarray(gs, dtype=object)
        if not len(gs): continue
        pen = Pen(); gs = shapely.transform(gs, lambda a: (a - (x, y)) / unit)
        for g in gs:
            if g is not None and not g.is_empty: pen.geom(g)
        if pen.out: s[k] = ''.join(pen.out)
    t = [[k, round((tx - x) / unit), round((ty - y) / unit), n, *a] for k, tx, ty, n, *a in texts]
    if not s and not t: return 0
    with open(f'{OUT}/{name}.json', 'w') as f: json.dump({'s': s, 't': t}, f, ensure_ascii=False, separators=(',', ':'))
    return 1


def tile(job):
    kind, x, y = job; step = 4 if kind == 'b' else 1; u = 4 if kind == 'b' else 1; T = TILE * step; X, Y = x * TILE, y * TILE
    pad = 6 * u; box = (X - pad, Y - pad, X + T + pad, Y + T + pad); inside = lambda px, py: X <= px < X + T and Y <= py < Y + T
    if kind == 'h':
        g, _ = cut(D['h'][0], D['h'][1], box); return save(f'h{x}-{y}', {'house': g[shapely.area(g) > 40]}, [], X, Y, 1)
    L = {}
    for k, (tree, gs) in D['area'].items():
        if kind == 'b' and k in ('site', 'pitch'): continue
        g, _ = cut(tree, gs, box); g = g[~shapely.is_empty(g)]
        if kind == 'b': g = g[shapely.area(g) > (60000 if k in ('farm', 'park') else 6000)]
        if not len(g): continue
        g = shapely.make_valid(g)
        g = shapely.simplify(shapely.union_all(g, grid_size=.5), 1.2 if kind == 'c' else 10); L[k] = shapely.get_parts(g)
        if kind == 'b': L[k] = [p for p in L[k] if p.area > 8000]
    for k, (tree, gs) in D['line'].items():
        if kind == 'b' and k not in WIDE | {'tertiary', 'subway', 'river'} or kind == 'c' and k == 'river': continue
        g, _ = cut(tree, gs, box); g = g[~shapely.is_empty(g)]
        if not len(g): continue
        parts = [p for p in shapely.get_parts(g) if p.geom_type == 'LineString']
        if not parts: continue
        m = linemerge(parts); L[k] = shapely.simplify(shapely.get_parts(m), 1 if kind == 'c' else 8)
    texts = [t for t in D['text'] if inside(t[1], t[2]) and (kind == 'c' or t[0] in ('city', 'ward', 'station', 'peak', 'isle', 'bigpark'))]
    if kind == 'c':  # 道の名前は、いちばん長くまっすぐな所に、道に沿って置く
        by = defaultdict(list); i = D['road'][0].query(shapely.box(X, Y, X + T, Y + T))
        for j in i: by[D['road'][2][j]].append(D['road'][1][j])
        for n, ls in by.items():
            m = linemerge([p for p in shapely.get_parts(shapely.clip_by_rect(np.array(ls, dtype=object), X, Y, X + T, Y + T)) if p.geom_type == 'LineString' and p.length > 1] or [shapely.LineString([(0, 0), (1, 1)])])
            p = max(shapely.get_parts(m), key=lambda q: q.length)
            if p.length < 500: continue
            a, b, c = (p.interpolate(p.length / 2 + d) for d in (-110, 0, 110)); r = math.degrees(math.atan2(c.y - a.y, c.x - a.x)); r = r - 180 if r > 90 else r + 180 if r < -90 else r
            if a.distance(b) + b.distance(c) < 1.04 * a.distance(c): texts.append(('road', b.x, b.y, n, round(r)))
    return save(f'{kind}{x}-{y}', L, texts, X, Y, u)


D = {}


def main():
    os.makedirs(WORK, exist_ok=True); [fetch(k) for k in KINDS]
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    x0, y1 = project(np.array([[W, S]]))[0]; x1, y0 = project(np.array([[E, N]]))[0]
    line, area, text, road = defaultdict(list), defaultdict(list), [], ([], [])
    point = lambda g: shapely.get_coordinates(shapely.point_on_surface(g))[0].tolist()
    ok = lambda n: n and any('぀' <= c <= '鿿' for c in n) and len(n) <= 14
    g, c, s, n = load('segment')
    for a, k, name in zip(g, c, n):
        if k in ROAD:
            line[ROAD[k]].append(a)
            if ok(name) and ROAD[k] in ('trunk', 'primary', 'secondary', 'tertiary', 'minor', 'path'): road[0].append(a); road[1].append(name)
    g, c, s, n = load('water')
    for a, k, t, name in zip(g, c, s, n):
        if 'Polygon' in a.geom_type and k not in ('swimming_pool', 'wastewater', 'bay', 'strait'):
            area['sea' if t == 'ocean' else 'water'].append(a)
        elif 'Line' in a.geom_type and k in ('river', 'canal', 'stream'): line['stream'].append(a); k == 'river' and line['river'].append(a)
    for kind in ('land_use', 'land'):
        g, c, s, n = load(kind)
        for a, k, t, name in zip(g, c, s, n):
            if 'Polygon' in a.geom_type and k in AREA[kind]: area[AREA[kind][k]].append(a)
            if k == 'peak' and ok(name): text.append(('peak', *point(a), name))
            if k in ('island', 'islet') and ok(name) and a.area > 40000: text.append(('isle', *point(a), name))
            if ok(name) and k in ('park', 'garden', 'golf_course', 'zoo') and a.area > 8000: text.append(('bigpark' if a.area > 400000 else 'park', *point(a), name))
            if ok(name) and k in ('school', 'university', 'hospital', 'stadium') and a.area > 8000: text.append(('site', *point(a), name))
    g, c, s, n = load('infrastructure'); seen = set()
    for a, k, name in zip(g, c, n):
        if k in ('railway_station', 'subway_station', 'ferry_terminal') and ok(name):
            p = point(a); key = (name, round(p[0] / 900), round(p[1] / 900))
            if key not in seen: seen.add(key); text.append(('ferry' if k == 'ferry_terminal' else 'station', *p, name))
        if k in ('pier', 'breakwater') and 'Polygon' in a.geom_type: area['pier'].append(a)
    g, c, s, n = load('division')
    for a, k, t, name in zip(g, c, s, n):
        if ok(name) and t in ('locality', 'macrohood', 'neighborhood', 'microhood'):
            text.append(({'macrohood': 'ward', 'neighborhood': 'town', 'microhood': 'town'}.get(t) or ('city' if name[-1] in '市町' else 'town'), *point(a), name))
    text[:] = list(dict.fromkeys(t for t in text if x0 <= t[1] <= x1 and y0 <= t[2] <= y1))
    arr = lambda l: np.array(l, dtype=object)
    D['line'] = {k: (shapely.STRtree(arr(v)), arr(v)) for k, v in line.items()}; D['area'] = {k: (shapely.STRtree(arr(v)), arr(v)) for k, v in area.items()}
    D['text'] = text; D['road'] = (shapely.STRtree(arr(road[0])), arr(road[0]), road[1])
    h = load('building')[0]; h = h[shapely.area(h) > 40]; D['h'] = (shapely.STRtree(h), h)
    # 全体を1枚で。最初に出す絵なので、小さく
    u, box, A = 32, (x0 - 400, y0 - 400, x1 + 400, y1 + 400), {}
    for k, small, soft in (('sea', 6e4, 30), ('water', 8e4, 24), ('wood', 6e5, 60), ('sand', 1e5, 30), ('park', 4e5, 40)):
        g = shapely.make_valid(cut(*D['area'][k], box)[0]); g = g[shapely.area(g) > small / 4]; g = shapely.union_all(g, grid_size=2)
        if k == 'wood': g = g.buffer(20).buffer(-20)
        A[k] = [p for p in shapely.get_parts(shapely.simplify(g, soft)) if p.area > small]
    for k in ('motorway', 'trunk', 'primary', 'secondary', 'rail', 'river'):
        g = cut(*D['line'][k], box)[0]; m = linemerge([p for p in shapely.get_parts(g) if p.geom_type == 'LineString' and not p.is_empty]); A[k] = [p for p in shapely.simplify(shapely.get_parts(m), 26) if p.length > (300 if k != 'river' else 3000)]
    ox, oy = math.floor(x0 / TILE) * TILE, math.floor(y0 / TILE) * TILE
    save('a', A, [t for t in text if t[0] in ('city', 'ward', 'isle') or t[0] == 'station' and t[3] in ('博多', '天神', '姪浜', '筑前前原', '福岡空港', '唐人町', '西新')], ox, oy, u)
    tx = range(int(x0 // TILE), int(x1 // TILE) + 1); ty = range(int(y0 // TILE), int(y1 // TILE) + 1)
    jobs = [('b', x, y) for x in tx if x % 4 == 0 or x == tx[0] for y in ty if y % 4 == 0 or y == ty[0]]
    jobs = sorted({('b', x // 4 * 4, y // 4 * 4) for _, x, y in jobs}) + [(k, x, y) for k in 'ch' for x in tx for y in ty]
    with ProcessPoolExecutor(os.cpu_count()) as ex: made = [j for j, r in zip(jobs, ex.map(tile, jobs, chunksize=4)) if r]
    have = lambda k: [[x, y] for j, x, y in made if j == k]
    with open(f'{OUT}/index.json', 'w') as f: json.dump({'o': [ox, oy], 'b': have('b'), 'c': have('c'), 'h': have('h')}, f, separators=(',', ':'))
    size = defaultdict(list); [size[n[0]].append(os.path.getsize(f'{OUT}/{n}')) for n in os.listdir(OUT)]
    print({k: (len(v), sum(v) // 1024, max(v) // 1024) for k, v in size.items()})


if __name__ == '__main__': main()
