#!/usr/bin/env node
// PREVIEW BRANCH ONLY (preview/*): mark every page of dist/ noindex,nofollow so the preview copy is never indexed.
// Never merge this commit into main: production must stay indexable. Run it again after every rebuild on a preview branch:
//   node tools/build-pages.mjs && node tools/preview-noindex.mjs
// A meta tag, not robots.txt: the preview is served under a sub-path, where robots.txt is not read, and a Disallow would
// also stop crawlers from seeing the noindex. Search-engine verification files (google*.html, yandex_*.html) are left alone.
import fs from 'node:fs';
import path from 'node:path';
const DIST = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'dist');
const TAG = '<meta name="robots" content="noindex,nofollow">';
let n = 0, total = 0;
const walk = d => fs.readdirSync(d, {withFileTypes: true}).forEach(e => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return walk(p);
  if (!e.name.endsWith('.html') || /^(google[0-9a-f]+|yandex_[0-9a-f]+)\.html$/.test(e.name)) return;
  total++;
  const s = fs.readFileSync(p, 'utf8');
  // A page that is already noindex (dragon/, book/) keeps its own tag; any other robots meta is replaced.
  if (/<meta name="robots" content="[^"]*noindex[^"]*">/.test(s)) return;
  let t = s.replace(/<meta name="robots" content="[^"]*">/g, TAG);
  if (!t.includes(TAG)) t = t.replace(/<meta charset="utf-8">/i, m => m + TAG);
  if (!t.includes(TAG)) throw new Error('no <meta charset> to put the noindex after: ' + p);
  if (t !== s) { fs.writeFileSync(p, t); n++; }
});
walk(DIST);
console.log(`preview noindex: ${n} of ${total} pages changed`);
