// Minify the generated data.js / catalog.js into .min.js siblings. Run after tools/build-catalog.py (and whatever writes data.js).
// Usage: node tools/minify-data.mjs   (uses esbuild via npx; no repo dependency)
import {execFileSync} from 'node:child_process';
import {statSync, readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const dir = new URL('../dist/assets/js/', import.meta.url).pathname;
const gz = p => gzipSync(readFileSync(p)).length;
for (const f of ['data', 'catalog']) {
  execFileSync('npx', ['--yes', 'esbuild', `${dir}${f}.js`, '--minify', '--charset=utf8', '--target=es2019', `--outfile=${dir}${f}.min.js`], {stdio: 'inherit'});
  console.log(f, statSync(`${dir}${f}.js`).size, '->', statSync(`${dir}${f}.min.js`).size, 'B; gzip', gz(`${dir}${f}.js`), '->', gz(`${dir}${f}.min.js`));
}
