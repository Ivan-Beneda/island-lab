import { $, t, download, capture, number, read, store, toast, ready } from './ui.js';
import { terrain, inspect, obj, raw, config, defaults } from './terrain.ts';
import { viewer } from './scene.js';
import './style.css';
const select = (key, label, items) =>
  '<label>' +
  label +
  '<select id="' +
  key +
  '">' +
  items
    .map(
      (s, i) =>
        '<option value="' +
        (key === 'size' ? s : i) +
        '">' +
        s +
        (key === 'size' ? ' × ' + s : '') +
        '</option>'
    )
    .join('') +
  '</select></label>';
const slider = (key, label, min, max) =>
  '<label>' +
  label +
  '<output id="' +
  key +
  'V"></output><input type="range" min="' +
  min +
  '" max="' +
  max +
  '" id="' +
  key +
  '"></label>';
$('#app').innerHTML = `
<header class="row"><svg viewBox="0 0 42 39" width="40" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 30 Q1 24 11 19 C17 16 15 3 23 3 C31 2 28 11 34 14 Q44 22 38 29 Q33 36 22 34 Q0 41 1 30Z M8 28 Q8 25 15 21 C20 18 19 9 23 9 C27 9 25 15 31 18 Q40 31 23 29 Q9 34 8 28Z M17 25 Q23 19 23 15 Q26 21 29 22 Q28 26 17 25Z"/></svg>
<h1>Island Lab</h1><span class="title">${t('Generátor terénu', 'Terrain generator')}</span>
<button id="load" class="push">${t('Načítať', 'Load')}</button><button id="save">${t('Uložiť', 'Save')} JSON ↓</button><input id="file" type="file" accept=".json,application/json" hidden></header>
<div class="layout">
<section class="stage">
<canvas id="scene" tabindex="0" aria-label="${t('Terén, na otáčanie použi šípky alebo ťahaj myšou', 'Terrain, drag or use the arrow keys to rotate')}"></canvas>
<div class="caption"><b id="ident"></b><span>1.2 × 1.2 km</span></div>
<div class="modes row"><button id="top">${t('Zhora', 'Top')}</button><button id="home">3D</button><button id="mesh" aria-pressed="false">${t('Sieť', 'Wire')}</button></div>
<div class="zoom"><button id="plus" aria-label="${t('Priblížiť', 'Zoom in')}">+</button><button id="minus" aria-label="${t('Oddialiť', 'Zoom out')}">−</button></div>
<button id="snapshot">${t('Snímka', 'Snapshot')} ↗</button>
</section>
<aside>
<div class="seed"><label>${t('Číslo mapy', 'Seed')}<input type="number" id="seed" min="0" max="999999" step="1"></label>
<button id="shuffle" class="primary" aria-label="${t('Vygenerovať nový terén', 'Generate another seed')}">⤨ ${t('Nová', 'Shuffle')}</button></div>
${select('shape', t('Tvar', 'Landform'), [t('Masív', 'Massif'), t('Atol', 'Atoll'), t('Súostrovie', 'Archipelago')])}
${select('climate', t('Podnebie', 'Climate'), [t('Mierne', 'Temperate'), t('Severské', 'Subarctic'), t('Suché', 'Arid')])}
${select('size', t('Rozlíšenie', 'Resolution'), [65, 129, 257])}
${slider('sea', t('Hladina mora', 'Sea level'), 18, 70)}
${slider('rough', t('Členitosť', 'Roughness'), 0, 100)}
${slider('erosion', t('Kroky erózie', 'Erosion passes'), 0, 48)}
<div class="row"><label class="details"><input id="forest" type="checkbox" checked> ${t('Porast a skaly', 'Trees & rocks')}</label><button class="push" id="reset">${t('Obnoviť', 'Reset')}</button></div>
</aside>
</div>
<section class="stats">
<div><small>${t('Pevnina', 'Land')}</small><strong id="land"></strong></div>
<div><small>${t('Najvyšší bod', 'Highest point')}</small><strong id="peak"></strong></div>
<div><small>${t('Pobrežie, odhad', 'Coast estimate')}</small><strong id="coast"></strong></div>
<div><small>${t('Trojuholníky', 'Triangles')}</small><strong id="faces"></strong></div>
</section>
<footer class="row"><p>${t('Ťahom otočíš ostrov. Výšková mapa obsahuje aj morské dno.', 'Drag to orbit. The heightmap includes the seabed.')}</p>
<button id="png">${t('Výšky', 'Heights')} PNG</button><button id="raw">RAW 16-bit</button><button id="obj" class="primary">${t('Model', 'Mesh')} OBJ ↓</button></footer>
`;
const world = viewer($('#scene'));
let options = { ...defaults },
  field,
  mode = 'land';
try {
  options = config(read('island', defaults));
} catch {}
function controls() {
  for (const [key, value] of Object.entries(options)) {
    $('#' + key).value = value;
    if ($('#' + key + 'V'))
      $('#' + key + 'V').textContent = value + (key === 'erosion' ? '' : ' %');
  }
}
function generate(next, reset = false) {
  const again =
    field && ['size', 'seed', 'shape', 'rough', 'erosion'].every((k) => next[k] === options[k]);
  options = config(next);
  controls();
  if (!again) field = terrain(options);
  store('island', options);
  const s = inspect(field, options);
  $('#ident').textContent = 'IL / ' + String(options.seed).padStart(6, '0');
  $('#land').textContent = number(s.land, 1) + ' %';
  $('#peak').textContent = number(Math.round(s.peak)) + ' m';
  $('#coast').textContent = number(s.coast / 1000, 2) + ' km';
  $('#faces').textContent = number(s.faces);
  if (reset) world.reset();
  world.build(field, options);
}
for (const key of Object.keys(defaults)) {
  const el = $('#' + key);
  el.addEventListener('change', () => {
    try {
      if (el.value === '') throw Error();
      generate({ ...options, [key]: Number(el.value) });
    } catch {
      controls();
      toast(t('Použi celé číslo od 0 do 999999.', 'Use an integer between 0 and 999999.'));
    }
  });
  if (el.type === 'range')
    el.addEventListener(
      'input',
      () => ($('#' + key + 'V').textContent = el.value + (key === 'erosion' ? '' : ' %'))
    );
}
function style() {
  world.style(mode, $('#forest').checked);
  $('#mesh').setAttribute('aria-pressed', String(mode === 'mesh'));
}
$('#mesh').onclick = () => {
  mode = mode === 'land' ? 'mesh' : 'land';
  style();
};
$('#forest').onchange = style;
$('#top').onclick = () => world.reset(true);
$('#home').onclick = () => world.reset();
$('#minus').onclick = () => world.scale(0.85);
$('#plus').onclick = () => world.scale(1.18);
$('#reset').onclick = () => {
  mode = 'land';
  $('#forest').checked = true;
  generate(defaults, true);
  style();
};
$('#shuffle').onclick = () =>
  generate({ ...options, seed: crypto.getRandomValues(new Uint32Array(1))[0] % 1000000 });
const name = () => 'island-' + options.seed + '-' + options.size;
$('#save').onclick = () =>
  download(name() + '.json', JSON.stringify(options, null, 2), 'application/json');
$('#load').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 4096) throw Error();
    generate(config(JSON.parse(await file.text())), true);
  } catch {
    toast(t('Neplatný súbor nastavení', 'Invalid settings file'));
  }
};
$('#raw').onclick = () => download(name() + '.r16', raw(field));
$('#png').onclick = () => {
  const c = document.createElement('canvas'),
    n = options.size;
  c.width = c.height = n;
  const ctx = c.getContext('2d'),
    img = ctx.createImageData(n, n);
  field.forEach((v, i) => {
    const a = Math.round(v * 255);
    img.data.set([a, a, a, 255], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  capture(c, name() + '-height.png');
};
$('#obj').onclick = () => download(name() + '.obj', obj(field, options), 'text/plain');
$('#snapshot').onclick = () => {
  world.render();
  capture($('#scene'), name() + '-view.png');
};
generate(options, true);
ready();
