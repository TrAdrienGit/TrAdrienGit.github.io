// Makes both CV files from content/cv.yaml and content/profile.yaml: npm run cv. One A4 page each, or the build stops.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
import { launch } from './browser.mjs';

const read = (file) => parse(readFileSync(file, 'utf8'));
const cv = read('content/cv.yaml');
const profile = read('content/profile.yaml');
const font = readFileSync('public/fonts/archivo.woff2').toString('base64');
const SITE = 'https://tradriengit.github.io/';

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WORDS = {
  fr: { experience: 'Expérience', projects: 'Projets', path: 'projets', education: 'Formation', skills: 'Compétences', languages: 'Langues', interests: "Centres d'intérêt", demos: 'Projets et démos à essayer' },
  en: { experience: 'Experience', projects: 'Projects', path: 'en/projects', education: 'Education', skills: 'Skills', languages: 'Languages', interests: 'Interests', demos: 'Projects and demos to try' },
};
const FILES = { fr: 'CV-Adrien-Tronchon.pdf', en: 'Resume-Adrien-Tronchon.pdf' };

function page(lang) {
  const w = WORDS[lang];
  const say = (text) => (typeof text === 'string' ? text : text[lang]);
  const entry = (e) => `<article><h3>${escape(e.title[lang])}</h3>
    <p class="where"><span>${escape(say(e.place))}${e.city ? `, ${escape(e.city)}` : ''}</span><span>${escape(e.period[lang])}</span></p>
    ${e.details[lang].length ? `<ul>${e.details[lang].map((d) => `<li>${escape(d)}</li>`).join('')}</ul>` : ''}</article>`;
  const skill = (g) => `<div><h3>${escape(g.name[lang])}</h3><p>${g.items.map(say).map((i) => (i.startsWith('**') ? `<b>${escape(i.replaceAll('**', ''))}</b>` : escape(i))).join(', ')}</p></div>`;
  const link = (href, text) => `<a href="${escape(href)}">${escape(text)}</a>`;
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${escape(profile.name)}, ${escape(cv.title[lang])}</title><style>
    @font-face { font-family: Archivo; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 210mm; height: 297mm; font: 400 8.7pt/1.4 Archivo; color: #0f1013; -webkit-print-color-adjust: exact; display: grid; grid-template-rows: auto 1fr; }
    a { color: inherit; text-decoration: none; }
    header { background: #1a33d6; color: #fff; padding: 10mm 14mm 7mm; }
    h1 { font-size: 39pt; font-weight: 850; font-stretch: 125%; letter-spacing: -.03em; line-height: .95; margin-left: -.04em; }
    header h2 { font-size: 12.5pt; font-weight: 650; font-stretch: 108%; margin-top: 3.2mm; }
    header p { margin-top: 1.6mm; max-width: 150mm; font-size: 9.4pt; }
    .contact { display: flex; flex-wrap: wrap; gap: 1mm 6mm; margin-top: 4.4mm; font-weight: 620; font-size: 9.2pt; }
    .contact a { text-decoration: underline; text-underline-offset: .2em; text-decoration-thickness: .06em; }
    main { display: grid; grid-template-columns: 1fr 57mm; gap: 10mm; padding: 8mm 14mm 0; }
    section + section { margin-top: 5.2mm; }
    section > h2 { font-size: 15pt; font-weight: 800; font-stretch: 116%; letter-spacing: -.025em; line-height: 1; margin-bottom: 3mm; }
    article + article { margin-top: 2.9mm; }
    h3 { font-size: 9.9pt; font-weight: 720; font-stretch: 104%; line-height: 1.25; }
    .where { display: flex; justify-content: space-between; gap: 4mm; color: #55575e; }
    .where span:last-child { white-space: nowrap; }
    ul { padding-left: 3.4mm; margin-top: .7mm; }
    li::marker { color: #1a33d6; }
    aside div + div { margin-top: 2.7mm; }
    aside h3 { color: #55575e; font-weight: 560; font-size: 8.9pt; font-stretch: 100%; }
    .projects article { margin-top: 1.7mm; }
    .projects a { text-decoration: underline; text-underline-offset: .2em; text-decoration-thickness: .06em; }
    b { font-weight: 740; }
    aside p + p { margin-top: .5mm; }
  </style><body>
    <header><h1>${escape(profile.name)}</h1><h2>${escape(cv.title[lang])}</h2><p>${escape(cv.summary[lang])}</p>
      <p>${escape(profile.availability[lang])}, ${escape(profile.places[lang])}.</p>
      <div class="contact">${link(`mailto:${profile.email}`, profile.email)}${link(`tel:${profile.phone.href}`, profile.phone.display)}${profile.linkedin ? link(profile.linkedin, 'LinkedIn') : ''}${link(profile.github, 'GitHub')}${link(lang === 'fr' ? SITE : `${SITE}en/`, w.demos)}</div>
    </header>
    <main><div>
      <section><h2>${w.experience}</h2>${cv.experience.map(entry).join('')}</section>
      ${cv.projects?.length ? `<section class="projects"><h2>${w.projects}</h2>${cv.projects.map((p) => `<article><h3>${link(`${SITE}${w.path}/${p.slug}/`, p.name)}</h3><p>${escape(p.line[lang])}</p></article>`).join('')}</section>` : ''}
      <section><h2>${w.education}</h2>${cv.education.map(entry).join('')}</section>
    </div><aside>
      <section><h2>${w.skills}</h2>${cv.skills.map(skill).join('')}</section>
      <section><h2>${w.languages}</h2>${cv.languages.map((l) => `<p>${escape(l[lang])}</p>`).join('')}</section>
      <section><h2>${escape(w.interests)}</h2>${cv.interests.map((l) => `<p>${escape(l[lang])}</p>`).join('')}</section>
    </aside></main></body></html>`;
}

mkdirSync('public/cv', { recursive: true });
const browser = await launch();
for (const lang of ['fr', 'en']) {
  const tab = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await tab.setContent(page(lang));
  await tab.evaluate(() => document.fonts.ready);
  await tab.emulateMedia({ media: 'print' });
  const spare = await tab.evaluate(() => {
    const bottom = Math.max(...[...document.querySelectorAll('main section')].map((s) => s.getBoundingClientRect().bottom));
    return Math.round(document.body.getBoundingClientRect().height - bottom);
  });
  if (spare < 20) throw new Error(`The ${lang} CV does not fit on one page (${spare}px left): shorten content/cv.yaml`);
  const pdf = await tab.pdf({ format: 'A4', printBackground: true, tagged: true, preferCSSPageSize: true });
  writeFileSync(`public/cv/${FILES[lang]}`, pdf);
  if (process.argv.includes('--image')) await tab.screenshot({ path: `.cache/cv-${lang}.png` });
  console.log(`public/cv/${FILES[lang]} (${Math.round(pdf.length / 1024)} KB, ${spare}px left)`);
}
await browser.close();
