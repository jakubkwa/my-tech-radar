// Turns the data from tech-radar.json into HTML: a drawing (SVG) and lists.
// A small script at the end of the HTML shows names on hover and zooms into a quarter on click.

const texts = {
  en: {
    Development: 'Development', Test: 'Testing', Infrastructure: 'Infrastructure', Others: 'Other',
    experienced: 'Experienced', intermediate: 'Intermediate', basics: 'Basics', forgotten: 'Forgotten',
    label: 'Technology radar',
    all: 'Whole radar',
    help: 'The closer to the centre, the better I know the technology. Click a dot to zoom in.',
  },
  pl: {
    Development: 'Programowanie', Test: 'Testy', Infrastructure: 'Infrastruktura', Others: 'Inne',
    experienced: 'Zaawansowane', intermediate: 'Umiarkowane', basics: 'Podstawy', forgotten: 'Zapomniane',
    label: 'Radar technologii',
    all: 'Cały radar',
    help: 'Im bliżej środka, tym lepiej znam daną technologię. Kliknij kropkę, aby przybliżyć.',
  },
};

const RING_EDGES = [0, 160, 255, 330, 390];
const QUADRANT_STARTS = [270, 180, 90, 0]; // where each quarter starts, in degrees
const DOT_RADIUS = 15;

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Gives every technology a number and a place on the radar. */
export function placeBlips(data) {
  for (const blip of data.blips) {
    if (!data.quadrants.includes(blip.quadrant)) throw new Error(`${blip.name}: unknown quadrant "${blip.quadrant}"`);
    if (!data.rings.includes(blip.ring)) throw new Error(`${blip.name}: unknown ring "${blip.ring}"`);
  }

  let number = 0;
  return data.quadrants.flatMap((quadrant, q) =>
    data.rings.flatMap((ring, r) => {
      const blips = data.blips.filter((b) => b.quadrant === quadrant && b.ring === ring);
      return blips.map((blip, i) => {
        // Spread the dots evenly over the quarter, in two rows, so that they do not touch.
        const angle = ((QUADRANT_STARTS[q] + 7 + (76 * (i + 0.5)) / blips.length) * Math.PI) / 180;
        const rows = r === 0 ? [0.8, 0.45] : [0.3, 0.7];
        const distance = RING_EDGES[r] + (RING_EDGES[r + 1] - RING_EDGES[r]) * rows[i % 2];
        return { ...blip, number: ++number, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
      });
    }),
  );
}

/**
 * headingLevel is the level of the quadrant names: 2 gives <h2>, with the ring names in <h3>.
 * short hides the lists until the visitor picks a quarter. Without JavaScript they always show.
 */
export function renderRadar(data, lang, { headingLevel = 2, short = false } = {}) {
  const t = texts[lang];
  const label = (key) => escapeHtml(t[key] ?? key);
  const blips = placeBlips(data);

  const rings = [4, 3, 2, 1].map((i) => `<circle r="${RING_EDGES[i]}" class="tr-ring tr-ring-${i}"/>`).join('');
  const dots = blips
    .map((b) => `<g transform="translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})" class="tr-dot" ` +
      `data-q="${data.quadrants.indexOf(b.quadrant)}" data-n="${b.number}" data-name="${escapeHtml(b.name)}"><circle r="${DOT_RADIUS}"/><text dy="5">${b.number}</text></g>`)
    .join('\n');

  const lists = data.quadrants.map((quadrant, q) => {
    const groups = data.rings.map((ring) => {
      const items = blips.filter((b) => b.quadrant === quadrant && b.ring === ring);
      if (items.length === 0) return '';
      const rows = items.map((b) => `<li class="tr-item" data-n="${b.number}"><span>${b.number}</span> ${escapeHtml(b.name)}</li>`);
      return `<h${headingLevel + 1}>${label(ring)}</h${headingLevel + 1}>\n<ul>${rows.join('')}</ul>`;
    });
    return `<section data-q="${q}"><h${headingLevel}>${label(quadrant)}</h${headingLevel}>\n${groups.filter(Boolean).join('\n')}</section>`;
  });

  const buttons = [`<button type="button" data-q="" aria-pressed="true">${label('all')}</button>`]
    .concat(data.quadrants.map((quadrant, q) => `<button type="button" data-q="${q}" aria-pressed="false">${label(quadrant)}</button>`))
    .join('');

  return `<div class="tech-radar${short ? ' tr-short' : ''}">
<style>${styles}</style>
<div class="tr-buttons" hidden>${buttons}</div>
<div class="tr-view">
<figure>
<svg viewBox="-400 -400 800 800" role="img" aria-label="${label('label')}">
<g class="tr-zoom">${rings}<path d="M-390 0H390M0-390V390" class="tr-axis"/>
${dots}</g>
</svg>
<div class="tr-name" aria-hidden="true" hidden></div>
<figcaption>${label('help')}</figcaption>
</figure>
<div class="tr-lists">
${lists.join('\n')}
</div>
</div>
<script>(${browserScript})(document.currentScript.parentElement)</script>
</div>`;
}

// Runs in the browser. It is written into the page as text, so it can't use anything from this file.
function browserScript(root) {
  const name = root.querySelector('.tr-name');
  const buttons = root.querySelectorAll('.tr-buttons button');

  function showName(dot) {
    name.textContent = dot.dataset.name;
    name.hidden = false;
    const place = dot.getBoundingClientRect();
    const figure = name.parentElement.getBoundingClientRect();
    const half = name.offsetWidth / 2;
    const middle = place.left + place.width / 2 - figure.left;
    name.style.left = `${Math.max(half, Math.min(figure.width - half, middle))}px`;
    name.style.top = `${place.top - figure.top - 8}px`;
  }

  function mark(n) {
    root.querySelectorAll('.tr-marked').forEach((e) => e.classList.remove('tr-marked'));
    if (n) root.querySelectorAll(`[data-n="${n}"]`).forEach((e) => e.classList.add('tr-marked'));
  }

  // q is the number of the quarter, or '' for the whole radar.
  function zoom(q, n) {
    root.dataset.zoom = q;
    if (q === '') delete root.dataset.zoom;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === q)));
    name.hidden = true;
    mark(n);
  }

  root.classList.add('tr-ready');
  root.querySelector('.tr-buttons').hidden = false;
  // A second click on the same button goes back to the whole radar.
  buttons.forEach((b) => b.addEventListener('click', () => zoom(root.dataset.zoom === b.dataset.q ? '' : b.dataset.q)));
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') zoom(''); });

  root.querySelectorAll('.tr-dot').forEach((dot) => {
    dot.addEventListener('pointerenter', () => showName(dot));
    dot.addEventListener('pointerleave', () => { name.hidden = true; });
    dot.addEventListener('click', () => zoom(dot.dataset.q, dot.dataset.n));
  });
  root.querySelectorAll('.tr-item').forEach((item) => {
    item.addEventListener('pointerenter', () => mark(item.dataset.n));
    item.addEventListener('pointerleave', () => mark());
  });
}

// The colours come from the page that shows the radar: --bg, --text, --soft, --card, --line, --accent.
const styles = `
.tr-buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 24px; }
.tr-buttons[hidden], .tr-name[hidden] { display: none; }
.tr-buttons button { padding: 8px 16px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: inherit; font-size: 16px; cursor: pointer; }
.tr-buttons button[aria-pressed=true] { background: var(--text); color: var(--bg); }
.tr-buttons button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.tech-radar figure { position: relative; margin: 0 0 40px; }
.tr-name { position: absolute; z-index: 1; transform: translate(-50%, -100%); padding: 4px 12px; background: var(--text); color: var(--bg); font-size: 16px; font-weight: 600; white-space: nowrap; pointer-events: none; }
.tr-zoom { transition: transform 0.35s; }
.tr-dot { cursor: pointer; transition: opacity 0.2s; }
.tech-radar svg { display: block; width: 100%; max-width: 680px; margin: 0 auto; }
.tech-radar figcaption { margin-top: 16px; color: var(--soft); font-size: 16px; text-align: center; }
.tr-ring { fill: var(--card); stroke: var(--line); stroke-width: 1.5; }
.tr-ring-4 { fill: var(--bg); }
.tr-axis { stroke: var(--line); stroke-width: 1.5; }
.tr-dot circle { fill: var(--text); }
.tr-dot text { fill: var(--bg); font-size: 14px; font-weight: 600; text-anchor: middle; }
.tr-dot.tr-marked circle, .tr-dot:hover circle { fill: var(--accent); }
.tr-dot.tr-marked text, .tr-dot:hover text { fill: #031d44; }
.tr-item.tr-marked { background: var(--accent); color: #031d44; }
.tr-item.tr-marked span { color: inherit; }
.tr-lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; }
.tr-lists section { padding: 20px; background: var(--card); border-top: 4px solid var(--accent); font-size: 16px; }
.tr-lists :is(h2, h3, h4) { margin: 16px 0 4px; color: var(--soft); font-size: 15px; font-weight: 600; }
.tr-lists section > :first-child { margin: 0; color: var(--text); font-size: 20px; font-weight: 700; }
.tr-lists ul { margin: 0; padding: 0; list-style: none; }
.tr-lists li span { display: inline-block; min-width: 26px; color: var(--soft); }
/* Zoomed in: one quarter of the drawing, with its list beside it. */
[data-zoom] .tr-view { display: grid; grid-template-columns: minmax(0, 1fr) minmax(220px, 320px); gap: 32px; align-items: start; }
[data-zoom] .tr-lists { display: block; }
[data-zoom="0"] .tr-zoom { transform: scale(1.95) translate(-200px, 200px); }
[data-zoom="1"] .tr-zoom { transform: scale(1.95) translate(200px, 200px); }
[data-zoom="2"] .tr-zoom { transform: scale(1.95) translate(200px, -200px); }
[data-zoom="3"] .tr-zoom { transform: scale(1.95) translate(-200px, -200px); }
${[0, 1, 2, 3].map((q) => `[data-zoom="${q}"] .tr-dot:not([data-q="${q}"]) { opacity: 0; pointer-events: none; }
[data-zoom="${q}"] section:not([data-q="${q}"]) { display: none; }`).join('\n')}
@media (prefers-reduced-motion: reduce) { .tr-zoom, .tr-dot { transition: none; } }
/* The short version shows a list only after a quarter is picked. */
.tr-short.tr-ready:not([data-zoom]) .tr-lists { display: none; }
.tr-short.tr-ready:not([data-zoom]) figure { margin-bottom: 0; }
/* On phones the numbers would be too small to read, so only the lists stay. */
@media (max-width: 600px) {
  .tech-radar figure, .tech-radar:not(.tr-short) .tr-buttons, .tr-buttons button[data-q=""] { display: none; }
  [data-zoom] .tr-view { display: block; }
}
`;
