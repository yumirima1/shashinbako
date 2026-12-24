// docs/sw.js を作り直す。docs/ の中を変えたら、コミットの前に必ず動かす：node tools/sw.mjs
// （--check を付けると、作り直しを忘れていないかだけを確かめる）
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const root = path.join(import.meta.dirname, '../docs'), sha = b => createHash('sha256').update(b).digest('hex');
const all = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name)]);
const list = all('.').sort(), skip = /^(map\/|licenses\/|sw\.js|\.nojekyll|img\/smp-|js\/(store-local|sample|spots)\.js)/;
const files = Object.fromEntries(list.filter(f => !skip.test(f)).map(f => [f, sha(fs.readFileSync(path.join(root, f)))]));
const maps = sha(list.filter(f => f.startsWith('map/')).map(f => f + sha(fs.readFileSync(path.join(root, f)))).join()).slice(0, 12), version = sha(JSON.stringify(files) + maps).slice(0, 12);
const out = `// tools/sw.mjs が作る。手で直さない
const VERSION = '${version}', MAPS = 'map-${maps}', FILES = ${JSON.stringify(files, null, 1)};
${fs.readFileSync(path.join(import.meta.dirname, 'sw-body.js'), 'utf8')}`, to = path.join(root, 'sw.js');
if (process.argv.includes('--check')) { const ok = fs.existsSync(to) && fs.readFileSync(to, 'utf8') === out; console.log(ok ? 'ok   sw.js は最新' : 'FAIL sw.js が古い。node tools/sw.mjs を動かす'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(to, out); console.log(version, Object.keys(files).length + '個', Math.round(Object.keys(files).reduce((n, f) => n + fs.statSync(path.join(root, f)).size, 0) / 1024) + 'KB');
