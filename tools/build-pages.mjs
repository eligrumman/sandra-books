#!/usr/bin/env node
// Build the pages search engines read: a home page per language (/, /ru/, /en/) with the
// texts already in the HTML, a page per work per language (works/<id>/), sitemap.xml and
// robots.txt. Everything comes from data.js, catalog.js and images.js.
//
// Usage: node tools/build-pages.mjs   (run after build-catalog.py / build-images.py, or after editing data.js)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {NG} from '../src/site/neurographica.mjs';
import {NG_PAGES, NG_UPDATED, NG_UPDATED_HE} from '../src/site/ng-pages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const SITE_URL = 'https://sandraleifer.com/';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
// Every work / body-art image goes in a <picture> with its AVIF files first (same srcset and sizes), the webp <img> as the fallback.
// Only when every file of the srcset has its .avif next to it in dist (tools: WP-B encoder); other images stay as they are.
const avifPictures = html => html.replace(/<img\b[^>]*\bsrc="[^"]*assets\/img\/(?:works|body-art)\/[^"]+\.webp"[^>]*>/g, tag => {
  const set = (tag.match(/\bsrcset="([^"]+)"/) || [])[1] || tag.match(/\bsrc="([^"]+)"/)[1], sizes = (tag.match(/\bsizes="([^"]+)"/) || [])[1];
  const urls = set.split(',').map(x => x.trim().split(/\s+/)[0]);
  const onDisk = u => fs.existsSync(path.join(DIST, u.replace(/^(\.\.\/)+/, '').replace(/\.webp$/, '.avif')));
  if (!urls.every(onDisk)) return tag;
  return `<picture><source type="image/avif" srcset="${set.replace(/\.webp(?=[\s,]|$)/g, '.avif')}"${sizes ? ` sizes="${sizes}"` : ''}>${tag}</picture>`;
});
const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(DIST, p)), {recursive: true}); fs.writeFileSync(path.join(DIST, p), p.endsWith('.html') ? avifPictures(s) : s); };

const ctx = vm.createContext({window: {}});
vm.runInContext(read('dist/assets/js/images.js') + read('dist/assets/js/data.js') + read('dist/assets/js/catalog.js') + read('dist/assets/js/body-art-data.js'), ctx);
const {SITE, IMAGES, BODY_ART} = ctx.window;

const LANGS = ['he', 'ru', 'en'];
const L = (arr, lang) => arr[LANGS.indexOf(lang)] ?? arr[0];
const dir = lang => lang === 'he' ? 'rtl' : 'ltr';
const prefix = lang => lang === 'he' ? '' : lang + '/';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ltr = s => '\u2066' + s + '\u2069';
const SAME_AS = ['https://sites.google.com/view/sandra-leifer-art'];
const PHONE = '+972-53-538-0014';

// How Sandra is named and described in each language
const SEO = {
  he: {name: 'סנדרה לייפר', job: 'אמנית ומורה לאמנות', locale: 'he_IL', title: SITE.text.he.title,
    desc: 'סנדרה לייפר, אמנית מקצועית עם יותר מעשרים שנות ניסיון בהוראת אמנות חזותית וחברה באיגוד אמני אונסק״ו. ציורים מקוריים, נוירוגרפיקה וסדנאות.',
    works: 'עבודות', allWorks: 'כל העבודות', by: 'מאת', about: 'על היצירה', ask: 'לפרטים ולרכישה', museum: 'לראות בתערוכה', prev: 'היצירה הקודמת', next: 'היצירה הבאה',
    cm: 'ס״מ', home: 'סנדרה לייפר', series: 'סדרה', artwork: 'יצירה', imgAlt: (t, n) => `${t} — ${n}`, original: 'עבודה מקורית', onRequest: 'מחיר לפי פנייה'},
  ru: {name: 'Сандра Лейфер', job: 'Художница и педагог', locale: 'ru_RU', title: SITE.text.ru.title,
    desc: 'Сандра Лейфер — художница, более 20 лет преподаёт изобразительное искусство, член Союза художников ЮНЕСКО. Оригинальные картины, НейроГрафика и мастер-классы.',
    works: 'Работы', allWorks: 'Все работы', by: 'Автор', about: 'О работе', ask: 'Узнать о покупке', museum: 'Посмотреть на выставке', prev: 'Предыдущая работа', next: 'Следующая работа',
    cm: 'см', home: 'Сандра Лейфер', series: 'Серия', artwork: 'Работа', imgAlt: (t, n) => `${t} — ${n}`, original: 'Оригинал', onRequest: 'Цена по запросу'},
  en: {name: 'Sandra Leifer', job: 'Artist and art teacher', locale: 'en_US', title: SITE.text.en.title,
    desc: 'Sandra Leifer: professional artist, 20+ years teaching visual arts, member of the UNESCO Artists’ Union. Original paintings, NeuroGraphica and workshops.',
    works: 'Works', allWorks: 'All works', by: 'By', about: 'About the work', ask: 'Details and purchase', museum: 'See it in the exhibition', prev: 'Previous work', next: 'Next work',
    cm: 'cm', home: 'Sandra Leifer', series: 'Series', artwork: 'Artwork', imgAlt: (t, n) => `${t} — ${n}`, original: 'Original work', onRequest: 'Price on request'}
};
const NAMES = LANGS.map(l => SEO[l].name);
// UI labels of the body-art page (no facts about the photos: they have no titles, years or sizes)
const BA = {
  he: {title: 'בודי־ארט ופייס־ארט', art: 'בודי־ארט ופייס־ארט', events: 'תחרויות ואירועים', alt: 'בודי־ארט מאת סנדרה לייפר', altEvents: 'תחרויות ואירועים, סנדרה לייפר',
    photo: (n, t) => `תמונה ${n} מתוך ${t}`, credit: n => `צילום: ${n}`, more: 'עוד בודי־ארט ופייס־ארט', back: 'כל העבודות', close: 'סגירה', prev: 'התמונה הקודמת', next: 'התמונה הבאה', gallery: 'גלריית תמונות'},
  ru: {title: 'Боди-арт и фейс-арт', art: 'Боди-арт и фейс-арт', events: 'Конкурсы и мероприятия', alt: 'Боди-арт, Сандра Лейфер', altEvents: 'Конкурсы и мероприятия, Сандра Лейфер',
    photo: (n, t) => `фото ${n} из ${t}`, credit: n => `Фото: ${n}`, more: 'Ещё боди-арт и фейс-арт', back: 'Все работы', close: 'Закрыть', prev: 'Предыдущее фото', next: 'Следующее фото', gallery: 'Галерея фотографий'},
  en: {title: 'Body art & face art', art: 'Body art & face art', events: 'Contests & events', alt: 'Body art by Sandra Leifer', altEvents: 'Contests and events, Sandra Leifer',
    photo: (n, t) => `photo ${n} of ${t}`, credit: n => `Photo: ${n}`, more: 'More body art & face art', back: 'All works', close: 'Close', prev: 'Previous photo', next: 'Next photo', gallery: 'Photo gallery'}
};

const works = SITE.works.filter(w => IMAGES.works[w.id]);
const medium = (w, lang) => w.med ? L(w.med, lang) : SITE.text[lang][w.m];
const metaLine = (w, lang) => [medium(w, lang), w.s ? `${ltr(w.s)} ${SEO[lang].cm}` : '', w.y ? ltr(String(w.y)) : ''].filter(Boolean).join(' · ');
const priceOf = w => w.status ? null : (w.price ? Number(w.price.replace(/[^\d]/g, '')) : null);
// srcset of a grid card from the files that exist (480 when present, then 800 and 1600), widths capped at the original
const cardSrcset = (id, up) => { const m = IMAGES.works[id];
  return [480, 800, 1600].filter(x => x === 800 || m.s.includes(x) || fs.existsSync(path.join(DIST, imgUrl(id, x))))
    .map(x => `${up}${imgUrl(id, x)} ${Math.min(x, m.w)}w`).join(', '); };
const largest = (id, max = 1600) => { const s = IMAGES.works[id].s.filter(x => x <= max); return s[s.length - 1]; };
const imgUrl = (id, w) => `assets/img/works/${id}-${w}.webp`;
const homeUrl = lang => SITE_URL + prefix(lang);
const workPath = (id, lang) => `${prefix(lang)}works/${id}/`;
const bioPath = lang => `${prefix(lang)}about/`;
// keyword link to the NeuroGraphica landing, added to the footer of the works, about and body-art pages (SEO, investor#893)
const NG_LINK = {he: 'סדנת נוירוגרפיקה – מה זה ואיך מתחילים', ru: 'Мастер-класс по нейрографике – что это и как начать', en: 'Neurographica workshop – what it is and how to start'};
const ngLink = (lang, up) => `<a href="${up}${prefix(lang)}neurographica/" data-ng-landing>${esc(NG_LINK[lang])}</a>`;
const bodyPath = lang => `${prefix(lang)}body-art/`;

const PERSON = {
  he: {desc: SITE.text.he.aboutLead, alumni: ['בית הספר לאמנות מספר 1, ירוסלבל', 'המכללה לאמנות בירוסלבל'], member: ['איגוד האמנים המקצועיים בישראל', 'איגוד אמני אונסק״ו'],
    award: ['פרסים בינלאומיים באיפור יצירתי ובאיפור אמנותי', 'מקום ראשון בתחרויות בינלאומיות בישראל, 2025 ו־2026'], org: 'ילדים אמנים',
    know: ['ציור', 'נוירוגרפיקה', 'צבעי מים', 'בודי־ארט', 'הוראת אמנות חזותית', 'אימון אסתטי', 'עבודה עם הגוף']},
  ru: {desc: SITE.text.ru.aboutLead, alumni: ['Художественная школа № 1, Ярославль', 'Ярославское художественное училище'], member: ['Союз профессиональных художников Израиля', 'Союз художников ЮНЕСКО'],
    award: ['Международные награды в области креативного макияжа и художественного грима', 'Первые места на международных конкурсах в Израиле, 2025 и 2026'], org: 'Дети-художники',
    know: ['Живопись', 'Нейрографика', 'Акварель', 'Боди-арт', 'Преподавание изобразительного искусства', 'Эстетический коучинг', 'Телесные практики']},
  en: {desc: SITE.text.en.aboutLead, alumni: ['Art School No. 1, Yaroslavl', 'Yaroslavl Art College'], member: ['Union of Professional Artists of Israel', 'UNESCO Artists’ Union'],
    award: ['International awards in creative makeup and artistic makeup', 'First prizes at international competitions in Israel, 2025 and 2026'], org: 'Children Artists',
    know: ['Painting', 'NeuroGraphica', 'Watercolor', 'Body art', 'Visual arts education', 'Aesthetic coaching', 'Bodywork']}
};
function person(lang) {
  const X = PERSON[lang];
  return {'@type': 'Person', '@id': SITE_URL + '#sandra', name: SEO[lang].name, alternateName: NAMES.filter(n => n !== SEO[lang].name),
    jobTitle: SEO[lang].job, description: X.desc, url: homeUrl(lang), image: SITE_URL + 'assets/img/portrait-900.webp?v=2', sameAs: SAME_AS, telephone: PHONE,
    contactPoint: {'@type': 'ContactPoint', telephone: PHONE, contactType: 'sales', availableLanguage: ['Hebrew', 'Russian', 'English']},
    alumniOf: X.alumni.map(name => ({'@type': 'EducationalOrganization', name})),
    memberOf: X.member.map(name => ({'@type': 'Organization', name})),
    award: X.award, knowsAbout: X.know,
    nationality: 'Israel'};
}
function alternates(pathFor) {
  return LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE_URL}${pathFor(l)}">`).join('\n') +
    `\n<link rel="alternate" hreflang="x-default" href="${SITE_URL}${pathFor('he')}">`;
}
// Self-hosted fonts (assets/css/fonts.css, before site.css): preload only the files this language's text uses
const FONT_PRELOAD = {he: ['amaticsc-latin-700', 'amaticsc-hebrew-700', 'fredoka-hebrew-300-500'], ru: ['amaticsc-latin-700', 'amaticsc-cyrillic-700', 'comfortaa-cyrillic-300-500'], en: ['amaticsc-latin-700']};
const fontLinks = (up, lang) => FONT_PRELOAD[lang].map(f => `<link rel="preload" href="${up}assets/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('\n') + `\n<link rel="stylesheet" href="${up}assets/css/fonts.css">`;
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

/* ---------- home pages ---------- */
const template = read('src/site/home.html');
function homePage(lang) {
  const T = SITE.text[lang], base = lang === 'he' ? '' : '../', S = SEO[lang];
  let html = template;
  html = html.replace(/<html[^>]*>/, `<html lang="${lang}" dir="${dir(lang)}" data-base="${base}">`);
  // texts in the page's language, already in the HTML
  html = html.replace(/(<([a-z0-9]+)\b[^>]*\sdata-t="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (m, open, tag, key, inner, close) => key in T ? open + T[key] + close : m);
  html = html.replace(/(<[^>]*\sdata-t-label="([^"]+)"[^>]*>)/g, (m, tag, key) => tag.replace(/aria-label="[^"]*"/, `aria-label="${esc(T[key])}"`));
  html = html.replace(/(<[^>]*\sdata-t-alt="([^"]+)"[^>]*>)/g, (m, tag, key) => tag.replace(/alt="[^"]*"/, `alt="${esc(T[key])}"`));
  // language links
  html = html.replace(/<a data-lang-link="(\w+)"/g, (m, l) => `<a data-lang-link="${l}" href="${base}${prefix(l)}"${l === lang ? ' aria-current="page"' : ''}`);
  // every work as a link, in the page's language (the script then lays them out as the gallery)
  const cards = works.map(w => {
    const m = IMAGES.works[w.id], title = L(w.t, lang);
    return `<a class="work" href="works/${w.id}/"><span class="frame" style="--bg:${m.c}"><img src="${base}${imgUrl(w.id, 800)}" srcset="${cardSrcset(w.id, base)}" sizes="(max-width:520px) 46vw, (max-width:900px) 45vw, 30vw" width="${m.w}" height="${m.h}" alt="${esc(S.imgAlt(title, S.name))}" loading="lazy" decoding="async"></span><span class="cap"><span><h3>${esc(title)}</h3><p>${esc(metaLine(w, lang))}</p></span></span></a>`;
  }).join('');
  const head = [
    `<title>${esc(S.title)}</title>`,
    `<meta name="description" content="${esc(S.desc)}">`,
    `<link rel="canonical" href="${homeUrl(lang)}">`,
    alternates(l => prefix(l)),
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(S.name)}">`,
    `<meta property="og:locale" content="${S.locale}">`,
    ...LANGS.filter(l => l !== lang).map(l => `<meta property="og:locale:alternate" content="${SEO[l].locale}">`),
    `<meta property="og:title" content="${esc(S.title)}">`,
    `<meta property="og:description" content="${esc(S.desc)}">`,
    `<meta property="og:url" content="${homeUrl(lang)}">`,
    `<meta property="og:image" content="${SITE_URL}assets/img/og.jpg">`,
    `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(S.name)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ld({'@context': 'https://schema.org', '@graph': [
      person(lang),
      {'@type': 'WebSite', '@id': SITE_URL + '#site', url: SITE_URL, name: S.name, inLanguage: LANGS, publisher: {'@id': SITE_URL + '#sandra'}},
      {'@type': 'Organization', '@id': SITE_URL + '#children-artists', name: PERSON[lang].org, founder: {'@id': SITE_URL + '#sandra'}},
      {'@type': 'ProfilePage', url: homeUrl(lang), name: S.title, inLanguage: lang, mainEntity: {'@id': SITE_URL + '#sandra'}}
    ]})
  ].join('\n');
  html = html.replace('<!--seo-->', head);
  // the language suggestion banner: Hebrew home only (src/site/lang-suggest.html; see check-site.mjs)
  html = html.replace('<!--lang-suggest-->\n', lang === 'he' ? read('src/site/lang-suggest.html') : '');
  html = html.replace(/href="https:\/\/wa\.me\/[^"]*"(?= target="_blank" rel="noopener" data-wa)/, `href="${esc(SITE.waHello(lang))}"`);
  // relative links from /ru/ and /en/ lead back to the site root
  if (base) html = html.replace(/\b(src|href)="(?!https?:|#|data:|mailto:|tel:|\/|\.\.\/)([^"]+)"/g, (m, a, u) => `${a}="${base}${u}"`);
  html = html.replace('<!--fonts-->', fontLinks(base, lang));
  // the biography page of this language (about/ next to the home page)
  if (base) html = html.split('href="../about/" data-bio-link').join(`href="../${lang}/about/" data-bio-link`);
  // the NeuroGraphica landing page of this language (Hebrew and Russian only), next to this home page
  html = html.replace('<!--ng-landing-->', NG[lang] ? `<p class="studio-ng-more"><a class="link-arrow" href="neurographica/" data-ng-landing>${esc(NG[lang].homeLink)}</a>${lang === 'he' ? ' <a class="link-arrow" href="neurographica/workshop/">פרטי סדנת נוירוגרפיקה: מה כוללת ואיך מתאמים</a>' : ''}</p>` : '');
  // links to the works of this language: works/<id>/ next to this page
  return html.replace(/<!--works-->[\s\S]*?(?=<\/div>)/, '<!--works-->' + cards);
}
for (const lang of LANGS) write(prefix(lang) + 'index.html', homePage(lang));

/* ---------- a page per work ---------- */
// Meta description of at most 160 characters: whole sentences when they fit, otherwise whole words and an ellipsis
// bio: a long first sentence is cut at its last list break (", " / " and " / " и ") so it ends as a whole sentence, not with "…"
function bioDesc(text, max = 160) {
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1), at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(' and '), cut.lastIndexOf(' и '));
  return at > 60 ? text.slice(0, at).replace(/[,;\s]+$/, '') + '.' : trimDesc(text, max);
}
function trimDesc(text, max = 160) {
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const end = Math.max(...['. ', '! ', '? ', '.', '!', '?'].map(p => cut.lastIndexOf(p)));
  if (end >= 70 && /[.!?]/.test(cut[end])) return cut.slice(0, end + 1);
  const word = cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:\-–—(«“"]+$/, '');
  return word + '…';
}
// The home page's main links for the inner pages, as a .subnav row (site.css: one row, scrolls sideways on phones);
// labels from data.js as on the home page
const siteNav = (lang, up, current) => {
  const T = SITE.text[lang], home = up + prefix(lang);
  const links = [[home + '#works', 'navWorks'], [home + '#studio', 'navStudio'], [`${up}museum/?lang=${lang}`, 'navMuseum'],
    [up + bioPath(lang), 'navAbout'], [`${up}book/?lang=${lang}`, 'navStories'], [home + '#contact', 'navContact']];
  return `<nav class="subnav" aria-label="${esc(T.navLabel)}">${links.map(([href, key]) => `<a href="${href}"${key === current ? ' aria-current="page"' : ''}>${esc(T[key])}</a>`).join('')}</nav>`;
};
function workPage(w, i, lang) {
  const S = SEO[lang], T = SITE.text[lang], up = '../'.repeat(lang === 'he' ? 2 : 3);
  const title = L(w.t, lang), m = IMAGES.works[w.id], big = largest(w.id), desc = w.d ? L(w.d, lang) : [];
  const series = SITE.series.find(s => s.id === w.kind)[lang][0];
  const price = priceOf(w), prev = works[(i - 1 + works.length) % works.length], next = works[(i + 1) % works.length];
  const priceLine = w.status ? L(w.status, lang) : w.price ? w.price : S.onRequest;
  const plain = metaLine(w, lang).replace(/[\u2066\u2069]/g, '');
  const summary = desc.length ? desc.join(' ') : `${title}, ${S.by.toLowerCase()} ${S.name}. ${plain}.${plain.startsWith(series) ? '' : ` ${S.series}: ${series}.`} ${priceLine}.`;
  const metaDesc = trimDesc(summary);
  const pageTitle = `${title} — ${S.name}`;
  const askHref = SITE.waWork(lang, w, SITE_URL + workPath(w.id, lang)); // a WhatsApp message to Sandra about this work
  const [cw, ch] = (w.s || '').split('×').map(n => parseFloat(n));
  const art = {'@type': 'VisualArtwork', '@id': SITE_URL + workPath(w.id, lang) + '#work', name: title, url: SITE_URL + workPath(w.id, lang), inLanguage: lang,
    image: SITE_URL + imgUrl(w.id, big), creator: {'@id': SITE_URL + '#sandra'}, artMedium: medium(w, lang), artform: series,
    ...(w.y ? {dateCreated: String(w.y)} : {}), ...(desc.length ? {description: desc.join(' ')} : {}),
    ...(cw && ch ? {width: {'@type': 'QuantitativeValue', value: cw, unitCode: 'CMT'}, height: {'@type': 'QuantitativeValue', value: ch, unitCode: 'CMT'}} : {}),
    ...(price ? {offers: {'@type': 'Offer', price, priceCurrency: 'ILS', availability: 'https://schema.org/InStock', url: SITE_URL + workPath(w.id, lang), seller: {'@id': SITE_URL + '#sandra'}}} : {})};
  const crumbs = {'@type': 'BreadcrumbList', itemListElement: [
    {'@type': 'ListItem', position: 1, name: S.name, item: homeUrl(lang)},
    {'@type': 'ListItem', position: 2, name: S.allWorks, item: homeUrl(lang) + '#works'},
    {'@type': 'ListItem', position: 3, name: title, item: SITE_URL + workPath(w.id, lang)}]};
  const srcset = m.s.map(x => `${up}${imgUrl(w.id, x)} ${Math.min(x, m.w)}w`).join(', ');
  return `<!doctype html>
<html lang="${lang}" dir="${dir(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0e0c13">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(metaDesc)}">
<link rel="canonical" href="${SITE_URL}${workPath(w.id, lang)}">
${alternates(l => workPath(w.id, l))}
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:locale" content="${S.locale}">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(metaDesc)}">
<meta property="og:url" content="${SITE_URL}${workPath(w.id, lang)}">
<meta property="og:image" content="${SITE_URL}${imgUrl(w.id, big)}">
<meta property="og:image:alt" content="${esc(S.imgAlt(title, S.name))}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}assets/img/favicon.svg" type="image/svg+xml">
${fontLinks(up, lang)}
<link rel="stylesheet" href="${up}assets/css/site.css">
<link rel="stylesheet" href="${up}assets/css/work.css">
<script src="${up}assets/js/analytics.js" defer></script>
${ld({'@context': 'https://schema.org', '@graph': [art, person(lang), crumbs]})}
</head>
<body class="work-page">
<header class="wp-head">
  <a class="wordmark" href="${up}${prefix(lang)}"><span class="wordmark-name">Sandra Leifer</span><span class="wordmark-mark" aria-hidden="true">✳</span></a>
  ${siteNav(lang, up)}
  <nav class="lang" aria-label="שפה / Язык / Language">${LANGS.map(l => `<a href="${up}${workPath(w.id, l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ''}>${{he: 'עב', ru: 'RU', en: 'EN'}[l]}</a>`).join('')}</nav>
</header>
<main class="wp">
  <nav class="wp-crumbs" aria-label="${esc(S.allWorks)}"><a href="${up}${prefix(lang)}">${esc(S.name)}</a> / <a href="${up}${prefix(lang)}#works">${esc(S.allWorks)}</a> / <span>${esc(series)}</span></nav>
  <div class="wp-grid">
    <figure class="wp-figure" style="--bg:${m.c}"><a href="${up}${imgUrl(w.id, m.s[m.s.length - 1])}"><img src="${up}${imgUrl(w.id, big)}" srcset="${srcset}" sizes="(max-width:900px) 100vw, 60vw" width="${m.w}" height="${m.h}" alt="${esc(S.imgAlt(title, S.name))}" decoding="async" fetchpriority="high"></a></figure>
    <article class="wp-info">
      <p class="wp-kicker">${esc(series)}</p>
      <h1>${esc(title)}</h1>
      <p class="wp-artist">${esc(S.by)} <a href="${up}${prefix(lang)}#about">${esc(S.name)}</a></p>
      <p class="wp-meta">${esc(metaLine(w, lang))}</p>
      ${w.status ? `<p class="wp-price muted">${esc(L(w.status, lang))}</p>` : w.price ? `<p class="wp-price">${esc(w.price)}</p>` : `<p class="wp-price muted">${esc(S.onRequest)}</p>`}
      ${desc.length ? `<h2>${esc(S.about)}</h2>\n      ${desc.map(p => `<p>${esc(p)}</p>`).join('\n      ')}` : ''}${w.kind === 'body' ? `
      <p class="wp-more"><a href="${up}${bodyPath(lang)}" data-body-art-link>${esc(BA[lang].more)} →</a></p>` : ''}
      <p class="wp-actions">${!w.status ? `<a class="wp-ask" href="${esc(askHref)}" target="_blank" rel="noopener">${esc(S.ask)}</a>` : ''}${w.no ? `<a class="wp-museum" href="${up}museum/?lang=${lang}&amp;work=${w.id}">${esc(S.museum)}</a>` : ''}</p>
    </article>
  </div>
  <nav class="wp-next" aria-label="${esc(S.allWorks)}">
    <a href="${up}${workPath(prev.id, lang)}" rel="prev"><small>${esc(S.prev)}</small>${esc(L(prev.t, lang))}</a>
    <a href="${up}${prefix(lang)}#works">${esc(S.allWorks)}</a>
    <a href="${up}${workPath(next.id, lang)}" rel="next"><small>${esc(S.next)}</small>${esc(L(next.t, lang))}</a>
  </nav>
</main>
<footer class="footer"><span>© ${new Date().getFullYear()} Sandra Leifer</span><span>${esc(T.rights)}</span><span class="foot-titles">${esc(T.footTitles)}</span><a href="${up}${bioPath(lang)}" data-bio-link>${esc(T.navAbout)}</a>${ngLink(lang, up)}</footer>
<script>
// Every WhatsApp ask fires 'sl:wa' on document; assets/js/analytics.js sends it to PostHog as whatsapp_click.
document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('.wp-ask'); if (a) document.dispatchEvent(new CustomEvent('sl:wa', {detail: {type: 'work', slug: ${JSON.stringify(w.id)}}})); });
</script>
</body>
</html>
`;
}
for (const lang of LANGS) {
  const dirOf = path.join(DIST, prefix(lang), 'works');
  if (fs.existsSync(dirOf)) fs.rmSync(dirOf, {recursive: true}); // works that left the site leave no page behind
  works.forEach((w, i) => write(workPath(w.id, lang) + 'index.html', workPage(w, i, lang)));
}


/* ---------- biography page per language (/about/, /ru/about/, /en/about/) ---------- */
// The text is src/site/bio.md, verbatim: three sections (HE, EN, RU). Per section: name (h1), a **roles** line,
// "# " headings (h2), paragraphs, "- " bullets (ul), a closing *quote* and the signature line.
/* ---------- closing block (about, body-art): WhatsApp, workshops, works ---------- */
// Labels are existing site text (contactBtn) plus two short link labels (closeStudio, closeWorks: draft for Sandra, in data.js).
const closingBlock = (lang, up, slug, cls = '') => {
  const T = SITE.text[lang];
  return `<section class="closing${cls ? ' ' + cls : ''}" aria-label="${esc(T.contactBtn)}">
<a class="btn btn-solid" href="${esc(SITE.waHello(lang))}" target="_blank" rel="noopener" data-wa>${esc(T.contactBtn)}</a>
<a class="btn btn-ghost" href="${up}${prefix(lang)}#studio">${esc(T.closeStudio)}</a>
<a class="btn btn-ghost" href="${up}${prefix(lang)}#works">${esc(T.closeWorks)}</a>
</section>
<script>document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('.closing [data-wa]'); if (a) document.dispatchEvent(new CustomEvent('sl:wa', {detail: {type: 'hello', slug: '${slug}'}})); });</script>
`;
};

const bioSrc = read('src/site/bio.md').split(/^={10,} .*$/m).slice(1);
const BIO_ORDER = ['he', 'en', 'ru'];
const BIO_LABEL = {he: 'אודות', ru: 'О художнице', en: 'About'};
function bioPage(lang) {
  const S = SEO[lang], T = SITE.text[lang];
  const lines = bioSrc[BIO_ORDER.indexOf(lang)].split('\n').map(l => l.trim()).filter(Boolean);
  const name = lines.shift(), roles = lines.shift().replace(/^\*\*|\*\*$/g, '');
  const signature = lines.pop(), quote = lines.pop().replace(/^\*|\*$/g, '');
  const up = '../'.repeat(lang === 'he' ? 1 : 2);
  let body = '', list = false, h2n = 0;
  const ALT = {he: ['סנדרה לייפר', 'סנדרה לייפר מנחה סדנת אמנות סביב שולחן עבודה'], en: ['Sandra Leifer', 'Sandra Leifer leading an art workshop at a work table'], ru: ['Сандра Лейфер', 'Сандра Лейфер ведёт арт-мастерскую у рабочего стола']}[lang];
  for (const l of lines) {
    const li = l.startsWith('- ');
    if (list && !li) { body += '</ul>\n'; list = false; }
    if (li) { if (!list) { body += '<ul class="bio-list">\n'; list = true; } body += `<li>${esc(l.slice(2))}</li>\n`; }
    else if (l.startsWith('# ')) {
      if (++h2n === 3) body += `<figure class="bio-photo"><img src="${up}assets/img/studio/ws-4.webp" width="1400" height="933" alt="${esc(ALT[1])}" loading="lazy" decoding="async"></figure>\n`;
      body += `<h2>${esc(l.slice(2))}</h2>\n`;
    }
    else body += `<p>${esc(l)}</p>\n`;
  }
  if (list) body += '</ul>\n';
  const first = lines.find(l => !l.startsWith('#') && !l.startsWith('- ')), desc = bioDesc(first.match(/^.*?[.!?](?=\s|$)/)[0]);
  const title = `${S.name} · ${BIO_LABEL[lang]}`, url = SITE_URL + bioPath(lang);
  return `<!doctype html>
<html lang="${lang}" dir="${dir(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0e0c13">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
${alternates(bioPath)}
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:locale" content="${S.locale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}assets/img/favicon.svg" type="image/svg+xml">
${fontLinks(up, lang)}
<link rel="stylesheet" href="${up}assets/css/site.css">
<link rel="stylesheet" href="${up}assets/css/bio.css">
<script src="${up}assets/js/analytics.js" defer></script>
${ld({'@context': 'https://schema.org', '@graph': [person(lang), {'@type': 'ProfilePage', '@id': url + '#profile', url, name: title, inLanguage: lang, mainEntity: {'@id': SITE_URL + '#sandra'}}]})}
</head>
<body class="bio-page">
<header class="bio-head">
  <a class="wordmark" href="${up}${prefix(lang)}" aria-label="Sandra Leifer"><span class="wordmark-name">Sandra Leifer</span><span class="wordmark-mark" aria-hidden="true">✳</span></a>
  ${siteNav(lang, up, 'navAbout')}
  <div class="bio-tools">
    <nav class="lang" aria-label="שפה / Язык / Language">${LANGS.map(l => `<a href="${up}${bioPath(l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ''}>${{he: 'עב', ru: 'RU', en: 'EN'}[l]}</a>`).join('')}</nav>
  </div>
</header>
<main class="bio" id="bio">
<div class="bio-intro">
<img class="bio-portrait" src="${up}assets/img/portrait-900.webp?v=2" width="580" height="725" alt="${esc(ALT[0])}" decoding="async">
<div class="bio-intro-text">
<h1>${esc(name)}</h1>
<p class="bio-roles">${esc(roles)}</p>
</div>
</div>
${body}<figure class="bio-quote"><blockquote><p><em>${esc(quote)}</em></p></blockquote><figcaption>${esc(signature)}</figcaption></figure>
</main>
${closingBlock(lang, up, 'about', 'bio-closing')}
<footer class="footer"><span>© 2026 Sandra Leifer</span><span>${esc(T.rights)}</span><span class="foot-titles">${esc(T.footTitles)}</span><a href="${up}${prefix(lang)}">${esc(S.name)}</a>${ngLink(lang, up)}</footer>
<script>try{localStorage.setItem('sl-lang','${lang}')}catch(e){}</script>
</body>
</html>
`;
}
for (const lang of LANGS) write(bioPath(lang) + 'index.html', bioPage(lang));

/* ---------- body-art gallery page per language (/body-art/, /ru/body-art/, /en/body-art/) ---------- */
// Photos from BODY_ART (body-art-data.js). Two groups: studio/face-art photos and contest/event photos. Items tagged
// review:'nudity' carry data-review="nudity" and drop out when BODY_ART.hideReview lists their tag.
const bodyItems = BODY_ART.items.filter(i => !BODY_ART.hideReview.includes(i.review));
const bioSections = read('src/site/bio.md').split(/^={10,} .*$/m).slice(1);
// the bio's own sentence about the first places in contests, verbatim, per language
const contestSentence = lang => bioSections[BIO_ORDER.indexOf(lang)].split('\n').map(l => l.trim()).find(l => /2025/.test(l) && !l.startsWith('#'));
// The 3D mirror room (mirror-room/), linked from the top of the body-art page.
const ROOM_LINK = {he: 'כניסה לחדר הבודי־ארט ←', ru: 'Войти в зал боди-арта →', en: 'Enter the body art room →'}; // the room's name: בודי־ארט (Owner, 2026-11-15)
function bodyPage(lang) {
  const S = SEO[lang], T = SITE.text[lang], B = BA[lang], up = '../'.repeat(lang === 'he' ? 1 : 2);
  const url = SITE_URL + bodyPath(lang);
  const groups = [['art', B.art, B.alt, null], ['events', B.events, B.altEvents, contestSentence(lang)]];
  let n = 0, sections = '';
  const ld_imgs = [];
  for (const [g, heading, alt, intro] of groups) {
    const items = bodyItems.filter(i => i.group === g).sort((a, b) => (a.year || '').localeCompare(b.year || ''));
    if (!items.length) continue;
    const fig = (i, k) => {
      const label = `${alt}, ${B.photo(k + 1, items.length)}`;
      ld_imgs.push({'@type': 'ImageObject', contentUrl: `${SITE_URL}assets/img/body-art/${i.id}-1600.webp`, name: label, creator: {'@id': SITE_URL + '#sandra'}});
      return `<figure class="ba-item"${i.review ? ` data-review="${i.review}"` : ''}><a href="${up}assets/img/body-art/${i.id}-1600.webp" data-w="${i.w}" data-h="${i.h}"><img src="${up}assets/img/body-art/${i.id}-800.webp" srcset="${up}assets/img/body-art/${i.id}-800.webp ${i.w8}w, ${up}assets/img/body-art/${i.id}-1600.webp ${i.w}w" sizes="(max-width:700px) 50vw, (max-width:1100px) 33vw, 25vw" width="${i.w8}" height="${i.h8}" alt="${esc(label)}" loading="lazy" decoding="async"></a>${i.credit ? `<figcaption class="ba-credit">${esc(B.credit(i.credit))}</figcaption>` : ''}</figure>`;
    };
    // items with a year (the contests) get one h3 + grid per year, oldest first; the year is the same digits in every language
    const years = [...new Set(items.map(i => i.year || ''))];
    const figs = years.map(y => {
      const grid = `<div class="ba-grid">\n${items.map((i, k) => [i, k]).filter(([i]) => (i.year || '') === y).map(([i, k]) => fig(i, k)).join('\n')}\n</div>`;
      return y ? `<h3 class="ba-year">${esc(y)}</h3>\n${grid}` : grid;
    }).join('\n');
    // the first group needs no h2 of its own: the page h1 already names it (same words), so it is labelled by aria-label
    const head = g === 'art' ? '' : `<h2 id="h-${g}">${esc(heading)}</h2>\n`;
    // the catalog's body-art works come first (the page is the one home for body art): cards to their own work pages, titles as in the catalog; the photos that duplicate them were dropped from BODY_ART
    const cards = g === 'art' ? `<div class="ba-works" data-body-works>\n${works.filter(w => w.kind === 'body').map(w => { const m = IMAGES.works[w.id], title = L(w.t, lang); return `<a class="ba-work" href="${up}${workPath(w.id, lang)}" style="--bg:${m.c}"><img src="${up}${imgUrl(w.id, 800)}" srcset="${cardSrcset(w.id, up)}" sizes="(max-width:700px) 50vw, (max-width:1100px) 33vw, 20vw" width="${m.w}" height="${m.h}" alt="${esc(S.imgAlt(title, S.name))}" loading="lazy" decoding="async"><span class="ba-work-t">${esc(title)}</span></a>`; }).join('\n')}\n</div>\n` : '';
    sections += `<section class="ba-group" id="${g}" ${g === 'art' ? `aria-label="${esc(heading)}"` : `aria-labelledby="h-${g}"`}>\n${head}${intro ? `<p class="ba-intro">${esc(intro)}</p>\n` : ''}${cards}${figs}\n</section>\n`;
  }
  const desc = `${B.title}, ${S.name}.`;
  const title = `${B.title} · ${S.name}`;
  return `<!doctype html>
<html lang="${lang}" dir="${dir(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0e0c13">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)} ${esc(SITE.series.find(s => s.id === 'body')[lang][1])}">
<link rel="canonical" href="${url}">
${alternates(bodyPath)}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:locale" content="${S.locale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}assets/img/body-art/${bodyItems.find(i => i.group === 'art').id}-1600.webp">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}assets/img/favicon.svg" type="image/svg+xml">
${fontLinks(up, lang)}
<link rel="stylesheet" href="${up}assets/css/site.css">
<link rel="stylesheet" href="${up}assets/css/body-art.css">
<script src="${up}assets/js/analytics.js" defer></script>
<script src="${up}assets/js/body-art.js" defer></script>
${ld({'@context': 'https://schema.org', '@graph': [person(lang), {'@type': 'ImageGallery', '@id': url + '#gallery', url, name: title, inLanguage: lang, creator: {'@id': SITE_URL + '#sandra'}, image: ld_imgs}]})}
</head>
<body class="ba-page">
<header class="ba-head">
  <a class="wordmark" href="${up}${prefix(lang)}" aria-label="Sandra Leifer"><span class="wordmark-name">Sandra Leifer</span><span class="wordmark-mark" aria-hidden="true">✳</span></a>
  ${siteNav(lang, up)}
  <nav class="lang" aria-label="שפה / Язык / Language">${LANGS.map(l => `<a href="${up}${bodyPath(l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ''}>${{he: 'עב', ru: 'RU', en: 'EN'}[l]}</a>`).join('')}</nav>
</header>
<main class="ba" id="main">
<nav class="ba-crumbs" aria-label="${esc(S.allWorks)}"><a href="${up}${prefix(lang)}">${esc(S.name)}</a> / <a href="${up}${prefix(lang)}#works">${esc(B.back)}</a></nav>
<h1>${esc(B.title)}</h1>
<p class="ba-room"><a href="${up}museum/?room=mirror&amp;lang=${lang}" data-mirror-room-link>${esc(ROOM_LINK[lang])}</a></p>
${sections}${closingBlock(lang, up, 'body-art')}</main>
<footer class="footer"><span>© ${new Date().getFullYear()} Sandra Leifer</span><span>${esc(T.rights)}</span><span class="foot-titles">${esc(T.footTitles)}</span><a href="${up}${bioPath(lang)}" data-bio-link>${esc(T.navAbout)}</a><a href="${up}${prefix(lang)}">${esc(S.name)}</a>${ngLink(lang, up)}</footer>
<dialog class="ba-lb" id="baLb" aria-label="${esc(B.gallery)}">
  <div class="ba-lb-top"><span id="baLbCount" dir="ltr"></span><button type="button" class="ba-lb-btn" id="baLbClose" aria-label="${esc(B.close)}">✕</button></div>
  <div class="ba-lb-stage">
    <button type="button" class="ba-lb-btn ba-lb-nav" id="baLbPrev" aria-label="${esc(B.prev)}"><span aria-hidden="true">‹</span></button>
    <img id="baLbImg" alt="" draggable="false">
    <button type="button" class="ba-lb-btn ba-lb-nav" id="baLbNext" aria-label="${esc(B.next)}"><span aria-hidden="true">›</span></button>
  </div>
  <div class="ba-lb-cap" id="baLbCap"></div>
</dialog>
<script>try{localStorage.setItem('sl-lang','${lang}')}catch(e){}</script>
</body>
</html>
`;
}
for (const lang of LANGS) write(bodyPath(lang) + 'index.html', bodyPage(lang));

/* ---------- NeuroGraphica landing page (/ru/neurographica/, /neurographica/, /en/neurographica/) ---------- */
// Russian is the main search language, Hebrew the x-default (SEO phase 1, investor#893); Hebrew the second, English the third (Owner, 2026-11-20, investor#893).
// All words are in src/site/neurographica.mjs (drafts for Sandra). Plain HTML: the text, steps, FAQ and gallery need no script.
const NG_LANGS = ['ru', 'he', 'en'];
const ngPath = lang => `${prefix(lang)}neurographica/`;
function ngAlternates() {
  return NG_LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE_URL}${ngPath(l)}">`).join('\n') +
    `\n<link rel="alternate" hreflang="x-default" href="${SITE_URL}${ngPath('he')}">`;
}
// the two lines of the guide's step 2 (the same seeded drawing as neurographics/app.js): a habit line that repeats and a neuro-line that never does
const NG_LINES = (() => {
  const hab = []; for (let i = 0; i <= 40; i++) hab.push([10 + i * 9.75, 80 + Math.sin(i * 0.9) * 38]);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const np = []; let a = 0, x = 12, y = 80;
  for (let i = 0; i < 70; i++) { a += (rnd() - 0.5) * 1.6 + 0.25 * Math.sin(i * 0.37); a = Math.max(-1.3, Math.min(1.3, a)); x += 5.4 + rnd() * 2.2; y += Math.sin(a) * 9 + (80 - y) * 0.06; np.push([x, Math.max(14, Math.min(146, y))]); }
  const d = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return {habit: d(hab), neuro: d(np)};
})();
// Search-result titles of at most 60 characters (audit S3); the longer X.title stays in og:title and JSON-LD
const NG_TITLE = {ru: 'Мастер-класс по нейрографике в Израиле | Сандра Лейфер', en: 'Neurographica Workshop in Israel | Sandra Leifer'};
function ngLanding(lang) {
  const X = NG[lang], S = SEO[lang], T = SITE.text[lang], up = '../'.repeat(lang === 'he' ? 1 : 2);
  const url = SITE_URL + ngPath(lang), sim = `${up}neurographics/?lang=${lang}`;
  const wa = SITE.waLink(X.wa + '\n' + url);
  // Owner 2026-12-20: Gaze of Nature (tree-tears) and Self-Portrait (stargaze) are not NeuroGraphica works: they stay in the other galleries, not on this landing
  const NG_NOT = new Set(['tree-tears', 'stargaze']);
  const ngWorks = works.filter(w => w.kind === 'neuro' && !NG_NOT.has(w.id));
  const hero = works.find(w => w.id === 'spiral'), hm = IMAGES.works.spiral;
  const thumb = id => IMAGES.works[id].s.includes(480) || fs.existsSync(path.join(DIST, imgUrl(id, 480))) ? 480 : 800;
  const ogImage = `${SITE_URL}assets/img/og-neurographica-${lang}.jpg`;
  const studio = id => SITE.studio.find(x => x.id === id);
  const graph = [
    {'@type': 'WebPage', '@id': url + '#page', url, name: X.title, description: X.desc, inLanguage: lang,
      isPartOf: {'@id': SITE_URL + '#site'}, about: {'@type': 'Thing', name: X.crumb, alternateName: ['NeuroGraphica', 'Neurographics', 'Нейрографика', 'НейроГрафика', 'נוירוגרפיקה']},
      author: {'@id': SITE_URL + '#sandra'}, primaryImageOfPage: {'@type': 'ImageObject', url: ogImage, width: 1200, height: 630},
      breadcrumb: {'@id': url + '#crumbs'}, mainEntity: {'@id': url + '#faq'}},
    person(lang),
    {'@type': 'WebSite', '@id': SITE_URL + '#site', url: SITE_URL, name: S.name, inLanguage: LANGS, publisher: {'@id': SITE_URL + '#sandra'}},
    {'@type': 'HowTo', '@id': url + '#steps', name: X.howName, description: X.stepsIntro, inLanguage: lang,
      supply: [1, 2, 3, 4].map(i => ({'@type': 'HowToSupply', name: T['ngMat' + i]})),
      step: X.steps.map(([name, text], i) => ({'@type': 'HowToStep', position: i + 1, name, text, url: `${url}#step-${i + 1}`}))},
    {'@type': 'FAQPage', '@id': url + '#faq', inLanguage: lang,
      mainEntity: X.faq.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))},
    {'@type': 'Service', '@id': url + '#service', name: X.svc[0], serviceType: X.svc[0], description: X.svc[1], inLanguage: lang,
      provider: {'@type': 'Person', '@id': SITE_URL + '#sandra', name: S.name, url: SITE_URL}, areaServed: {'@type': 'Country', name: 'Israel'},
      availableChannel: {'@type': 'ServiceChannel', servicePhone: '+972535380014'}},
    {'@type': 'BreadcrumbList', '@id': url + '#crumbs', itemListElement: [
      {'@type': 'ListItem', position: 1, name: S.name, item: homeUrl(lang)},
      {'@type': 'ListItem', position: 2, name: X.crumb, item: url}]}
  ];
  const card = w => { const m = IMAGES.works[w.id], title = L(w.t, lang), t = thumb(w.id);
    return `<a class="ngl-work" href="${up}${workPath(w.id, lang)}" style="--bg:${m.c}"><img src="${up}${imgUrl(w.id, t)}" srcset="${cardSrcset(w.id, up)}" sizes="(max-width:900px) 46vw, 280px" width="${m.w}" height="${m.h}" alt="${esc(S.imgAlt(title, S.name))}" loading="lazy" decoding="async"><span class="ngl-work-t">${esc(title)}</span></a>`; };
  const photo = id => `<figure class="ngl-photo"><img src="${up}assets/img/studio/${id}.webp" width="1400" height="933" alt="${esc(studio(id)[lang])}" loading="lazy" decoding="async"><figcaption>${esc(studio(id)[lang])}</figcaption></figure>`;
  const hsizes = hm.s.filter(x => x <= 1600);
  return `<!doctype html>
<html lang="${lang}" dir="${dir(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0e0c13">
<title>${esc(NG_TITLE[lang] || X.title)}</title>
<meta name="description" content="${esc(X.desc)}">
<link rel="canonical" href="${url}">
${ngAlternates()}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:locale" content="${S.locale}">
${NG_LANGS.filter(l => l !== lang).map(l => `<meta property="og:locale:alternate" content="${SEO[l].locale}">`).join('\n')}
<meta property="og:title" content="${esc(X.title)}">
<meta property="og:description" content="${esc(X.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(X.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}assets/img/favicon.svg" type="image/svg+xml">
${fontLinks(up, lang)}
<link rel="stylesheet" href="${up}assets/css/site.css">
<link rel="stylesheet" href="${up}assets/css/neurographica.css">
<script src="${up}assets/js/analytics.js" defer></script>
${ld({'@context': 'https://schema.org', '@graph': graph})}
</head>
<body class="ngl-page">
<header class="ngl-head">
  <a class="wordmark" href="${up}${prefix(lang)}" aria-label="Sandra Leifer"><span class="wordmark-name">Sandra Leifer</span><span class="wordmark-mark" aria-hidden="true">✳</span></a>
  <nav class="ngl-nav" aria-label="${esc(T.navLabel || X.crumb)}">
    <a href="${sim}" data-ng-link>${esc(X.nav.guide)}</a>
    <a href="#works">${esc(X.nav.works)}</a>
    <a href="#faq">${esc(X.nav.faq)}</a>
    <a href="${up}${bioPath(lang)}" data-bio-link>${esc(X.nav.about)}</a>
    <a href="${up}book/?lang=${lang}" data-book-link>${esc(X.nav.tales)}</a>
  </nav>
  <nav class="lang" aria-label="שפה / Язык / Language">${NG_LANGS.map(l => `<a href="${up}${ngPath(l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ''}>${{he: 'עב', ru: 'RU', en: 'EN'}[l]}</a>`).join('')}</nav>
</header>
<main class="ngl" id="main">
<nav class="ngl-crumbs" aria-label="${esc(X.crumb)}"><a href="${up}${prefix(lang)}">${esc(S.name)}</a> / <span aria-current="page">${esc(X.crumb)}</span></nav>
<section class="ngl-hero">
  <div class="ngl-hero-text">
    <h1>${esc(X.h1)}<span class="ngl-h1-sub"> ${esc(X.h1Sub)}</span></h1>
    <p class="ngl-lead">${esc(X.lead)}</p>
    <p class="ngl-cta"><a class="btn btn-solid" href="${esc(wa)}" target="_blank" rel="noopener" data-wa>${esc(X.ctaBook)}</a><a class="btn btn-ghost" href="${sim}" data-ng-link>${esc(X.ctaTry)}</a></p>
    <p class="ngl-by">${esc(X.by)}</p>
  </div>
  <figure class="ngl-hero-art" style="--bg:${hm.c}"><a href="${up}${workPath('spiral', lang)}"><img src="${up}${imgUrl('spiral', 800)}" srcset="${hsizes.map(x => `${up}${imgUrl('spiral', x)} ${Math.min(x, hm.w)}w`).join(', ')}" sizes="(max-width:900px) 92vw, 40vw" width="${hm.w}" height="${hm.h}" alt="${esc(S.imgAlt(L(hero.t, lang), S.name))}" decoding="async" fetchpriority="high"></a><figcaption>${esc(X.heroCap.replace('{title}', L(hero.t, lang)))}</figcaption></figure>
</section>

<section class="ngl-sec" id="what" aria-labelledby="h-what">
  <h2 id="h-what">${esc(X.whatH)}</h2>
  ${X.what.map(p => `<p>${esc(p)}</p>`).join('\n  ')}
</section>

<section class="ngl-sec ngl-sim" id="guide" aria-labelledby="h-guide">
  <h2 id="h-guide">${esc(X.simH)}</h2>
  <div class="ngl-sim-grid">
    <div>
      ${X.sim.map(p => `<p>${esc(p)}</p>`).join('\n      ')}
      <p class="ngl-cta"><a class="btn btn-solid" href="${sim}" data-ng-link>${esc(X.simBtn)}</a></p>
    </div>
    <a class="ngl-lines" href="${sim}" data-ng-link aria-label="${esc(X.simBtn)}">
      <span class="ngl-line"><svg viewBox="0 0 400 160" aria-hidden="true"><path class="habit" pathLength="1" d="${NG_LINES.habit}"/></svg><span>${esc(T.ngLineHabit)}</span></span>
      <span class="ngl-line"><svg viewBox="0 0 400 160" aria-hidden="true"><path class="neuro" pathLength="1" d="${NG_LINES.neuro}"/></svg><span>${esc(T.ngLineNeuro)}</span></span>
    </a>
  </div>
</section>

<section class="ngl-sec" id="algorithm" aria-labelledby="h-algo">
  <h2 id="h-algo">${esc(X.algoH)}</h2>
  <p>${esc(X.algo)}</p>
</section>

<section class="ngl-sec" id="steps" aria-labelledby="h-steps">
  <h2 id="h-steps">${esc(X.stepsH)}</h2>
  <p>${esc(X.stepsIntro)}</p>
  <ol class="ngl-steps">
${X.steps.map(([name, text], i) => `    <li id="step-${i + 1}"><h3>${esc(name)}</h3><p>${esc(text)}</p></li>`).join('\n')}
  </ol>
  <p class="ngl-cta"><a class="btn btn-ghost" href="${sim}" data-ng-link>${esc(X.simBtn)}</a></p>
</section>

<section class="ngl-sec ngl-wide" id="works" aria-labelledby="h-works">
  <h2 id="h-works">${esc(X.worksH)}</h2>
  <p>${esc(X.worksNote)}</p>
  <div class="ngl-works">
${ngWorks.map(card).join('\n')}
  </div>
  <p class="ngl-more"><a class="link-arrow" href="${up}${prefix(lang)}#works">${esc(X.allWorks)}</a> <a class="link-arrow" href="${up}museum/?lang=${lang}" data-museum-link>${esc(X.museum)}</a></p>
</section>

<section class="ngl-sec ngl-about" id="sandra" aria-labelledby="h-sandra">
  <img class="ngl-portrait" src="${up}assets/img/portrait-900.webp?v=2" width="580" height="725" alt="${esc(X.portraitAlt)}" loading="lazy" decoding="async">
  <div>
    <h2 id="h-sandra">${esc(X.aboutH)}</h2>
    <ul class="ngl-facts">
${X.facts.map(f => `      <li>${esc(f)}</li>`).join('\n')}
    </ul>
    <p><a class="link-arrow" href="${up}${bioPath(lang)}" data-bio-link>${esc(X.bio)}</a></p>
  </div>
</section>

<section class="ngl-sec ngl-wide" id="classes" aria-labelledby="h-classes">
  <h2 id="h-classes">${esc(X.classH)}</h2>
  <p>${esc(X.class)}</p>
${X.classTry ? `  <p>${esc(X.classTry[0])} <a href="${sim}">${esc(X.classTry[1])}</a>.</p>
` : ''}${lang === 'he' ? `  <p class="ngl-more"><a class="link-arrow" href="workshop/">סדנת נוירוגרפיקה עם סנדרה: מה כוללת ואיך מתאמים</a> <a class="link-arrow" href="${up}neurographics/for-beginners/">נוירוגרפיקה למתחילים</a> <a class="link-arrow" href="${up}neurographics/algorithm/">האלגוריתם להסרת מגבלות, צעד אחר צעד</a> <a class="link-arrow" href="${up}neurographics/materials/">חומרים לנוירוגרפיקה</a></p>
` : ''}  <div class="ngl-photos">${photo('ws-1')}${photo('ws-8')}</div>
  <p class="ngl-cta"><a class="btn btn-solid" href="${esc(wa)}" target="_blank" rel="noopener" data-wa>${esc(X.ctaBook)}</a></p>
  <p class="ngl-phone">${esc(X.phone)} <a href="tel:+972535380014"><bdi dir="ltr">+972 53-538-0014</bdi></a></p>
</section>

<section class="ngl-sec" id="faq" aria-labelledby="h-faq">
  <h2 id="h-faq">${esc(X.faqH)}</h2>
${X.faq.map(([q, a]) => `  <div class="ngl-qa"><h3>${esc(q)}</h3><p>${esc(a).replace(/(\+972 53-538-0014|053-538-0014)/g, '<bdi dir="ltr" class="ngl-tel">$1</bdi>')}</p></div>`).join('\n')}
</section>

<section class="ngl-end" aria-labelledby="h-end">
  <h2 id="h-end">${esc(X.endH)}</h2>
  <p>${esc(X.end)}</p>
  <p class="ngl-cta"><a class="btn btn-solid" href="${esc(wa)}" target="_blank" rel="noopener" data-wa>${esc(X.ctaBook)}</a><a class="btn btn-ghost" href="${sim}" data-ng-link>${esc(X.ctaTry)}</a></p>
</section>
</main>
<footer class="footer"><span>© ${new Date().getFullYear()} Sandra Leifer</span><span>${esc(T.rights)}</span><span class="foot-titles">${esc(T.footTitles)}</span><a href="${up}${bioPath(lang)}" data-bio-link>${esc(T.navAbout)}</a><a href="${up}${prefix(lang)}">${esc(S.name)}</a></footer>
<script>document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-wa]'); if (a) document.dispatchEvent(new CustomEvent('sl:wa', {detail: {type: 'neuro', slug: 'neurographica-${lang}'}})); });</script>
</body>
</html>
`;
}
for (const lang of NG_LANGS) write(ngPath(lang) + 'index.html', ngLanding(lang));

/* ---------- NeuroGraphica workshop page and method guides (Hebrew only, no ru/en twins; src/site/ng-pages.mjs) ---------- */
function ngExtra(key) {
  const P = NG_PAGES[key], X = NG.he, S = SEO.he, T = SITE.text.he, lang = 'he';
  const url = SITE_URL + P.dir, up = '../../', guide = `${up}neurographics/?lang=he`;
  const wa = SITE.waLink(P.wa + '\n' + url);
  const ogImage = `${SITE_URL}assets/img/og-neurographica-he.jpg`;
  const parent = P.kind === 'workshop' ? {name: NG.he.crumb, item: SITE_URL + 'neurographica/'} : {name: 'מדריך נוירוגרפיקה', item: SITE_URL + 'neurographics/'};
  const graph = [
    {'@type': 'WebPage', '@id': url + '#page', url, name: P.title, description: P.desc, inLanguage: 'he', isPartOf: {'@id': SITE_URL + '#site'},
      author: {'@id': SITE_URL + '#sandra'}, primaryImageOfPage: {'@type': 'ImageObject', url: ogImage, width: 1200, height: 630}, breadcrumb: {'@id': url + '#crumbs'}, dateModified: NG_UPDATED},
    person(lang),
    {'@type': 'WebSite', '@id': SITE_URL + '#site', url: SITE_URL, name: S.name, inLanguage: LANGS, publisher: {'@id': SITE_URL + '#sandra'}}
  ];
  if (P.kind === 'guide') graph.push({'@type': 'Article', '@id': url + '#article', headline: P.h1 + (P.h1Sub ? ': ' + P.h1Sub : ''), description: P.desc, inLanguage: 'he',
    datePublished: NG_UPDATED, dateModified: NG_UPDATED, mainEntityOfPage: {'@id': url + '#page'}, image: [ogImage],
    author: {'@id': SITE_URL + '#sandra'}, publisher: {'@id': SITE_URL + '#sandra'}});
  graph.push({'@type': 'BreadcrumbList', '@id': url + '#crumbs', itemListElement: [
    {'@type': 'ListItem', position: 1, name: S.name, item: homeUrl(lang)},
    {'@type': 'ListItem', position: 2, name: parent.name, item: parent.item},
    {'@type': 'ListItem', position: 3, name: P.crumb, item: url}]});
  const abs = h => up + h.replace(/^\//, '');
  const section = (sec, i) => `<section class="ngl-sec" aria-labelledby="h-${key}-${i}">
  <h2 id="h-${key}-${i}">${esc(sec.h)}</h2>
  ${sec.p.map(t => `<p>${esc(t)}</p>`).join('\n  ')}${sec.list ? `\n  <ul class="ngl-facts">\n${sec.list.map(t => `    <li>${esc(t)}</li>`).join('\n')}\n  </ul>` : ''}${sec.links ? `\n  <p>${sec.links.map(([h, t]) => `<a class="link-arrow" href="${abs(h)}">${esc(t)}</a>`).join(' ')}</p>` : ''}
</section>`;
  const telFix = t => esc(t).replace(/(053-538-0014)/g, '<bdi dir="ltr" class="ngl-tel">$1</bdi>');
  const related = [['neurographica/', 'נוירוגרפיקה עם סנדרה: מה זה, מדריך ועבודות'], ['neurographica/workshop/', 'סדנת נוירוגרפיקה עם סנדרה: מה כוללת ואיך מתאמים'],
    ['neurographics/', 'נוירוגרפיקה: מה זה ואיך מציירים, מדריך אונליין חינמי'], ['neurographics/for-beginners/', 'נוירוגרפיקה למתחילים'],
    ['neurographics/algorithm/', 'האלגוריתם להסרת מגבלות בנוירוגרפיקה, צעד אחר צעד'], ['neurographics/materials/', 'חומרים לנוירוגרפיקה']].filter(([h]) => h !== P.dir);
  const ctaHref = P.ctaHref === 'GUIDE' ? guide : wa;
  const ctaAttrs = P.ctaHref === 'GUIDE' ? ' data-ng-link' : ' target="_blank" rel="noopener" data-wa';
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0e0c13">
<title>${esc(P.title)}</title>
<meta name="description" content="${esc(P.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${P.kind === 'guide' ? 'article' : 'website'}">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:locale" content="${S.locale}">
<meta property="og:title" content="${esc(P.title)}">
<meta property="og:description" content="${esc(P.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(P.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}assets/img/favicon.svg" type="image/svg+xml">
${fontLinks(up, lang)}
<link rel="stylesheet" href="${up}assets/css/site.css">
<link rel="stylesheet" href="${up}assets/css/neurographica.css">
<script src="${up}assets/js/analytics.js" defer></script>
${ld({'@context': 'https://schema.org', '@graph': graph})}
</head>
<body class="ngl-page">
<header class="ngl-head">
  <a class="wordmark" href="${up}" aria-label="Sandra Leifer"><span class="wordmark-name">Sandra Leifer</span><span class="wordmark-mark" aria-hidden="true">✳</span></a>
  <nav class="ngl-nav" aria-label="${esc(T.navLabel || X.crumb)}">
    <a href="${guide}" data-ng-link>${esc(X.nav.guide)}</a>
    <a href="${up}neurographica/">${esc(X.crumb)}</a>
    <a href="${up}neurographica/workshop/">סדנת נוירוגרפיקה</a>
    <a href="${up}${bioPath(lang)}" data-bio-link>${esc(X.nav.about)}</a>
  </nav>
</header>
<main class="ngl" id="main">
<nav class="ngl-crumbs" aria-label="פירורי לחם"><a href="${up}">${esc(S.name)}</a> / <a href="${parent.item.replace(SITE_URL, up)}">${esc(parent.name)}</a> / <span aria-current="page">${esc(P.crumb)}</span></nav>
<section class="ngl-hero ngl-hero-plain">
  <div class="ngl-hero-text">
    <h1>${esc(P.h1)}<span class="ngl-h1-sub"> ${esc(P.h1Sub)}</span></h1>
    <p class="ngl-lead">${esc(P.lead)}</p>
    <p class="ngl-updated">עודכן: <time datetime="${NG_UPDATED}">${NG_UPDATED_HE}</time> · מאת סנדרה לייפר, מדריכה וסופרוויזרית בנוירוגרפיקה</p>
    <p class="ngl-cta"><a class="btn btn-solid" href="${esc(ctaHref)}"${ctaAttrs}>${esc(P.cta)}</a></p>
  </div>
</section>
${P.sections.map(section).join('\n')}
${P.steps ? `<section class="ngl-sec" id="steps" aria-labelledby="h-${key}-steps">
  <h2 id="h-${key}-steps">${esc(P.stepsH)}</h2>
  <ol class="ngl-steps">
${P.steps.map(([n, t], i) => `    <li id="step-${i + 1}"><h3>${esc(n)}</h3><p>${esc(t)}</p></li>`).join('\n')}
  </ol>
</section>` : ''}
${(P.sectionsAfter || []).map((s, i) => section(s, 'a' + i)).join('\n')}
${P.facts ? `<section class="ngl-sec" aria-labelledby="h-${key}-who">
  <h2 id="h-${key}-who">${esc(X.aboutH)}</h2>
  <ul class="ngl-facts">
${X.facts.map(f => `    <li>${esc(f)}</li>`).join('\n')}
  </ul>
  <p><a class="link-arrow" href="${up}${bioPath(lang)}" data-bio-link>${esc(X.bio)}</a></p>
</section>` : ''}
${P.faq.length ? `<section class="ngl-sec" id="faq" aria-labelledby="h-${key}-faq">
  <h2 id="h-${key}-faq">שאלות נפוצות</h2>
${P.faq.map(([q, a]) => `  <div class="ngl-qa"><h3>${esc(q)}</h3><p>${telFix(a)}</p></div>`).join('\n')}
</section>` : ''}
<section class="ngl-sec ngl-related" aria-labelledby="h-${key}-rel">
  <h2 id="h-${key}-rel">${esc(P.relatedH)}</h2>
  <ul class="ngl-facts">
${related.map(([h, t]) => `    <li><a href="${up}${h}">${esc(t)}</a></li>`).join('\n')}
  </ul>
</section>
<section class="ngl-end" aria-labelledby="h-${key}-end">
  <h2 id="h-${key}-end">${esc(P.ctaTitle)}</h2>
  <p>${esc(P.ctaText)}</p>
  <p class="ngl-cta"><a class="btn btn-solid" href="${esc(wa)}" target="_blank" rel="noopener" data-wa>${esc(X.ctaBook)}</a><a class="btn btn-ghost" href="${guide}" data-ng-link>${esc(X.ctaTry)}</a></p>
  <p class="ngl-phone">${esc(X.phone)} <a href="tel:+972535380014"><bdi dir="ltr">+972 53-538-0014</bdi></a></p>
</section>
</main>
<footer class="footer"><span>© ${new Date().getFullYear()} Sandra Leifer</span><span>${esc(T.rights)}</span><span class="foot-titles">${esc(T.footTitles)}</span><a href="${up}${bioPath(lang)}" data-bio-link>${esc(T.navAbout)}</a><a href="${up}">${esc(S.name)}</a></footer>
<script>document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-wa]'); if (a) document.dispatchEvent(new CustomEvent('sl:wa', {detail: {type: 'neuro', slug: 'ng-${key}'}})); });</script>
</body>
</html>
`;
}
for (const key of Object.keys(NG_PAGES)) write(NG_PAGES[key].dir + 'index.html', ngExtra(key));

/* ---------- sitemap and robots ---------- */
// lastmod of a page = the date of the last git commit of its HTML file; a page that differs from that commit
// (changed by this build, not yet committed) gets today's date. Without git, every page gets today's date.
const today = new Date().toISOString().slice(0, 10);
const GIT_DATE = {}, GIT_DIRTY = new Set();
try {
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], {encoding: 'utf8', maxBuffer: 64 << 20});
  let d = '';
  for (const line of git('log', '--format=@%cs', '--name-only', '--', 'dist').split('\n')) {
    if (line.startsWith('@')) d = line.slice(1); else if (line && !(line in GIT_DATE)) GIT_DATE[line] = d;
  }
  for (const line of git('status', '--porcelain', '--untracked-files=all', '--', 'dist').split('\n')) if (line) GIT_DIRTY.add(line.slice(3));
} catch (e) { /* no git: today's date */ }
const lastmod = p => { const f = 'dist/' + p + 'index.html'; return GIT_DIRTY.has(f) || !GIT_DATE[f] ? today : GIT_DATE[f]; };
const entry = (pathFor, priority) => LANGS.map(l => `  <url>\n    <loc>${SITE_URL}${pathFor(l)}</loc>\n` +
  LANGS.map(k => `    <xhtml:link rel="alternate" hreflang="${k}" href="${SITE_URL}${pathFor(k)}"/>`).join('\n') +
  `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}${pathFor('he')}"/>\n    <lastmod>${lastmod(pathFor(l))}</lastmod>\n    <priority>${priority}</priority>\n  </url>`).join('\n');
const single = (p, priority) => `  <url>\n    <loc>${SITE_URL}${p}</loc>\n    <lastmod>${lastmod(p)}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entry(prefix, '1.0')}
${works.map(w => entry(l => workPath(w.id, l), '0.8')).join('\n')}
${entry(bioPath, '0.7')}
${entry(bodyPath, '0.7')}
${single('museum/', '0.7')}
${single('neurographics/', '0.7')}
${NG_LANGS.map(l => `  <url>\n    <loc>${SITE_URL}${ngPath(l)}</loc>\n` + NG_LANGS.map(k => `    <xhtml:link rel="alternate" hreflang="${k}" href="${SITE_URL}${ngPath(k)}"/>`).join('\n') + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}${ngPath('he')}"/>\n    <lastmod>${lastmod(ngPath(l))}</lastmod>\n    <priority>0.9</priority>\n  </url>`).join('\n')}
${Object.values(NG_PAGES).map(P => single(P.dir, P.kind === 'workshop' ? '0.8' : '0.6').replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${NG_UPDATED}</lastmod>`)).join('\n')}
${single('book/', '0.6')}
</urlset>
`);
write('robots.txt', `User-agent: *
Allow: /

Sitemap: ${SITE_URL}sitemap.xml
`);
console.log(`${LANGS.length} home pages, ${works.length * LANGS.length} work pages, sitemap with ${(works.length + 3) * LANGS.length + 3 + NG_LANGS.length + Object.keys(NG_PAGES).length} addresses`);

// data.min.js / catalog.min.js are what the pages load: rebuild them from data.js / catalog.js on every build so they never go stale
// (tools/minify-data.mjs, esbuild via npx). SKIP_MINIFY=1 skips it, e.g. offline; then run `node tools/minify-data.mjs` before publishing.
if (!process.env.SKIP_MINIFY) execFileSync(process.execPath, [new URL('./minify-data.mjs', import.meta.url).pathname], {stdio: 'inherit'});
