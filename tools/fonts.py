# 書体を、サイトで使う字だけに切り出して docs/font/ と docs/css/font.css を作る。
# 最初の画面で使う字（1）と、残り（2）に分け、残りは必要になった時だけブラウザが取りに行く。
# 使い方：pip install fonttools brotli のあと、python3 tools/fonts.py 元の書体を置くフォルダ
# 元の書体は https://github.com/google/fonts の ofl/zenkakugothicnew と ofl/zenantique（どちらも SIL OFL 1.1）
# 画面の文言に新しい漢字を足したら、動かし直す。入っていない字は、端末の書体で出る
import glob, json, os, re, subprocess, sys, tempfile, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs') + '/'
FACES = [('kaku-500', 'ZenKakuGothicNew-Medium.ttf', 'Zen Kaku Gothic New', 500), ('kaku-700', 'ZenKakuGothicNew-Bold.ttf', 'Zen Kaku Gothic New', 700), ('antique', 'ZenAntique-Regular.ttf', 'Zen Antique', 400)]

def text(path):
    s = open(ROOT + path, encoding='utf8').read()
    return re.sub(r'(?m)(^|\s)//.*$|/\*.*?\*/|<!--.*?-->', '', s)  # 説明書きの字は要らない

def row(a, b):  # JIS X 0208 の区
    return {bytes([k + 160, t + 160]).decode('euc_jp', 'ignore') for k in range(a, b) for t in range(1, 95)} - {''}

def ranges(cs):
    out = []
    for n in sorted(map(ord, cs)):
        if out and out[-1][1] == n - 1: out[-1][1] = n
        else: out.append([n, n])
    return ','.join(f'U+{a:X}' + (f'-{b:X}' if b != a else '') for a, b in out)

mine = [os.path.relpath(p, ROOT) for p in glob.glob(ROOT + 'js/**/*.js', recursive=True) if 'vendor' not in p]
first = ['index.html', 'js/config.js', 'js/main.js', 'js/moment.js', 'js/themes.js', 'js/dice.js', 'js/town/town.js', 'js/town/fest.js', 'js/town/mood.js']
one = set(map(chr, range(32, 127))) | row(4, 6) | set('、。・「」（）！？〜ー：…／％＝') | set(''.join(map(text, first)))
two = set(''.join(map(text, mine))) | row(1, 9)
for name in ('contests', 'spots'):  # 登録ずみの大会とスポットの名前（誰でも見られる記録）
    api = re.search(r"api: '([^']+)'", open(ROOT + 'js/config.js').read())[1]
    q = urllib.request.Request(f'{api}/{name}', b'{}', {'content-type': 'application/json', 'origin': 'https://yumirima1.github.io'})
    two |= set(json.dumps(json.load(urllib.request.urlopen(q, timeout=20)), ensure_ascii=False))
one = {c for c in one if ord(c) > 31}; two = {c for c in two if ord(c) > 126} - one

os.makedirs(ROOT + 'font', exist_ok=True); css = '/* tools/fonts.py が作る。手で直さない */\n'
for key, file, family, weight in FACES:
    for n, cs in ((1, one), (2, two)):
        with tempfile.NamedTemporaryFile('w', suffix='.txt', encoding='utf8') as f:
            f.write(''.join(sorted(cs))); f.flush(); out = f'{ROOT}font/{key}-{n}.woff2'
            subprocess.run([sys.executable, '-m', 'fontTools.subset', os.path.join(sys.argv[1], file), '--text-file=' + f.name, '--flavor=woff2', '--layout-features=kern,palt,vert', '--no-hinting', '--output-file=' + out], check=True)
        print(key, n, len(cs), '字', os.path.getsize(out) // 1000, 'KB')
        css += f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url("../font/{key}-{n}.woff2") format("woff2");unicode-range:{ranges(cs)}}}\n'
open(ROOT + 'css/font.css', 'w').write(css)
