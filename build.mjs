// Makes the files that GitHub Pages publishes:
//   dist/index.html                       the radar's own page, in English
//   dist/embed-pl.html, embed-en.html     a short version for quasoft-site: lists only after a click
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderRadar } from './radar.mjs';

const data = JSON.parse(readFileSync(new URL('tech-radar.json', import.meta.url), 'utf8'));
const dist = new URL('dist/', import.meta.url);

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${data.title}</title>
<link rel="icon" href="data:,">
<style>
:root { --bg: #f1f3f5; --text: #031d44; --soft: #526174; --card: #ffffff; --line: #cbd2d9; --accent: #ff8500; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #101820; --text: #f3f5f7; --soft: #b9c4cf; --card: #1c2935; --line: #43515d; --accent: #ff9b2f; }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 18px/1.65 system-ui, sans-serif; }
main { max-width: 1120px; margin: 0 auto; padding: 48px 24px 64px; }
h1 { margin: 0 0 32px; font-size: clamp(32px, 4.5vw, 52px); line-height: 1.15; }
</style>
</head>
<body>
<main>
<h1>${data.title}</h1>
${renderRadar(data, 'en')}
</main>
</body>
</html>
`;

mkdirSync(dist, { recursive: true });
writeFileSync(new URL('index.html', dist), page);
for (const lang of ['pl', 'en']) {
  writeFileSync(new URL(`embed-${lang}.html`, dist), renderRadar(data, lang, { headingLevel: 3, short: true }));
}
console.log(`Built the radar with ${data.blips.length} technologies.`);
