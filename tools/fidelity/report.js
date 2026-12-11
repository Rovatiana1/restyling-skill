// Tableau de bord de fidélité de tous les espaces : remplit le gabarit rapport.html (forme commune tools/rapport/ento.css).
//   node tools/fidelity/report.js <sortie> [--roles=client,agent,prestataire,admin]
// Toujours les mêmes questions (QUESTIONS), seulement des chiffres et des graphiques, sans image, sans tableau.
// Chiffres : base de la série (base.json) contre la dernière mesure (mesures.json), sur les mêmes écrans (rules.js tally).
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { tally, plan } = require('./rules');

const opt = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3);
const [out] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!out) { console.log('usage : node tools/fidelity/report.js <sortie> [--roles=…]'); process.exit(2); }
const ROOT = path.resolve(__dirname, '../..'), DATA = path.join(ROOT, 'build/fidelite'), MOCK = path.join(ROOT, 'docs/design-test/candy-pop-v4');
// rôle : [nom court, dossier de maquettes]
const ROLES = { client: ['Client', 'client'], agent: ['Agent', 'agent'], prestataire: ['Prestataire', 'provider'], admin: ['Admin', 'admin'] };
// Les questions du tableau de bord : les mêmes à chaque rapport, dans cet ordre. Les quatre premières sont des chiffres seuls.
const QUESTIONS = [
  'Combien d’écarts restent ?', 'Quelle part est réglée depuis la base ?', 'Combien d’écrans sont conformes ?', 'Quelle part des maquettes est mesurée ?',
  'Où en est chaque espace face à sa base ?', 'Comment le total baisse-t-il, passe après passe ?', 'Combien de passes sont faites sur les prévues ?',
  'Quelle part des maquettes de chaque espace est mesurée ?', 'Combien d’écrans sont conformes, par espace ?', 'Quels écrans ont le plus d’écarts ?',
  'De quoi sont faits les écarts ?', 'Quels réglages reviennent le plus ?', 'Quelles causes communes régleraient le plus d’écarts ?',
];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const day = (d) => (d ? new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '—');
const fmt = (n) => n.toLocaleString('fr-FR');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', cwd: ROOT }).trim(); } catch { return ''; } };
const color = (r) => `var(--c-${r})`;

const roles = (opt('roles') ? opt('roles').split(',') : Object.keys(ROLES)).filter((r) => fs.existsSync(path.join(DATA, r, 'mesures.json')));
const rows = roles.map((r) => {
  const dir = path.join(DATA, r), now = json(path.join(dir, 'mesures.json')), base = json(path.join(dir, 'base.json'), now);
  const set = json(path.join(dir, 'reglage.json'), { passes: 3, seuil: 15, serie: [] });
  const folder = path.join(MOCK, ROLES[r][1]);
  const mocks = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith('.html')).length : 0;
  return { r, name: ROLES[r][0], now, base, set, mocks, t: tally(base.screens, now.screens), total: now.screens.reduce((n, s) => n + s.count, 0) };
});
const sum = (f) => rows.reduce((n, x) => n + f(x), 0);
const measured = sum((x) => x.now.screens.length), mocks = sum((x) => x.mocks), failed = sum((x) => (x.now.failed || []).length);
const findings = rows.flatMap((x) => x.now.screens.flatMap((s) => (s.findings || []).map((f) => ({ ...f, role: x.r }))));

// Barres horizontales en HTML (le texte garde sa taille sur téléphone). Une barre : { label, value, of, color, ghost }.
const bars = (items, max = Math.max(1, ...items.map((i) => Math.max(i.value, i.ghost || 0)))) => items.map((i) => `<div class="hb" title="${esc(`${i.label} : ${i.text ?? fmt(i.value)}`)}">
<span class="hl">${esc(i.label)}</span><span class="ht">${i.ghost !== undefined ? `<i style="width:${(i.ghost / max) * 100}%;background:var(--c-base)"></i>` : ''}<i style="width:${(i.value / max) * 100}%;background:${i.color || 'var(--accent)'}"></i></span><span class="hv">${esc(i.text ?? fmt(i.value))}</span></div>`).join('');
const count = (key) => Object.entries(findings.reduce((o, f) => ((o[key(f)] = (o[key(f)] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]);

// Courbe : une ligne par espace, base puis chaque passe.
function line() {
  const series = rows.map((x) => ({ x, pts: [x.base.screens.reduce((n, s) => n + s.count, 0), ...(x.set.serie || []).map((p) => p.total)] }));
  const W = 560, H = 240, L = 48, B = 28, T = 12, R = 150;
  const n = Math.max(2, ...series.map((s) => s.pts.length)), top = Math.max(1, ...series.flatMap((s) => s.pts));
  const X = (i) => L + (i * (W - L - R)) / (n - 1), Y = (v) => T + (1 - v / top) * (H - T - B);
  const grid = [0, 0.5, 1].map((k) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(top * k)}" y2="${Y(top * k)}"/><text x="${L - 6}" y="${Y(top * k) + 4}" text-anchor="end">${fmt(Math.round(top * k))}</text>`).join('');
  const ticks = Array.from({ length: n }, (_, i) => `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${i ? `P${i}` : 'base'}</text>`).join('');
  const ends = series.map(({ pts }) => Y(pts[pts.length - 1])), order = ends.map((y, i) => i).sort((a, b) => ends[a] - ends[b]);
  for (let k = 1; k < order.length; k++) ends[order[k]] = Math.max(ends[order[k]], ends[order[k - 1]] + 18); // pas d'étiquettes superposées
  const drawn = series.map(({ x, pts }, si) => `<polyline fill="none" stroke="${color(x.r)}" stroke-width="2" points="${pts.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}"/>
${pts.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="${color(x.r)}" stroke="var(--surface)" stroke-width="2"><title>${esc(`${x.name}, ${i ? `passe ${i}` : 'base'} : ${fmt(v)} écarts`)}</title></circle>`).join('')}
<text x="${X(pts.length - 1) + 8}" y="${ends[si] + 4}">${esc(`${x.name} ${fmt(pts[pts.length - 1])}`)}</text>`).join('');
  return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Total des écarts par passe et par espace">${grid}${ticks}${drawn}</svg>`;
}

const tiles = [
  [fmt(sum((x) => x.total)), `base ${fmt(sum((x) => x.t.base))} · hors base ${fmt(sum((x) => x.t.extraCount))}`],
  [`${pct(sum((x) => x.t.base) - sum((x) => x.t.now), sum((x) => x.t.base))} %`, `${fmt(sum((x) => x.t.base) - sum((x) => x.t.now))} écarts réglés`, pct(sum((x) => x.t.base) - sum((x) => x.t.now), sum((x) => x.t.base))],
  [`${sum((x) => x.t.zero)}`, `sur ${measured} écrans mesurés`, pct(sum((x) => x.t.zero), measured)],
  [`${pct(measured, mocks)} %`, `${measured} sur ${mocks} maquettes · ${failed} non mesuré(s)`, pct(measured, mocks)],
].map(([n, r, p], i) => `<div class="kpi${i ? '' : ' hot'}"><span class="l">${esc(QUESTIONS[i])}</span><span class="n">${esc(n)}</span>${p !== undefined ? `<span class="bt"><i style="width:${p}%"></i></span>` : ''}<span class="r">${esc(r)}</span></div>`);

const top = rows.flatMap((x) => x.now.screens.map((s) => ({ label: s.mock.split('/').pop().replace('.html', ''), value: s.count, color: color(x.r) }))).sort((a, b) => b.value - a.value).slice(0, 10);
const causes = plan(rows.flatMap((x) => x.now.screens)).sort((a, b) => b.count - a.count).slice(0, 6)
  .map((g) => ({ label: `${g.element} · ${g.param}`, value: g.count, text: `${g.count} sur ${g.screens.length} écran(s)` }));
const charts = [
  bars(rows.map((x) => ({ label: x.name, value: x.t.now, ghost: x.t.base, color: color(x.r), text: `${fmt(x.t.base)} → ${fmt(x.t.now)}` }))),
  line(),
  bars(rows.map((x) => ({ label: x.name, value: (x.set.serie || []).length, ghost: x.set.passes || (x.set.serie || []).length, color: color(x.r), text: `${(x.set.serie || []).length}/${x.set.passes || '∞'}` }))),
  bars(rows.map((x) => ({ label: x.name, value: x.now.screens.length, ghost: x.mocks, color: color(x.r), text: `${x.now.screens.length}/${x.mocks}` }))),
  bars(rows.map((x) => ({ label: x.name, value: x.t.zero, ghost: x.now.screens.length, color: color(x.r), text: `${x.t.zero}/${x.now.screens.length}` }))),
  bars(top),
  bars(count((f) => (f.type === 'écart' ? 'espacement' : f.type)).map(([label, value]) => ({ label, value }))),
  bars(count((f) => f.param).slice(0, 8).map(([label, value]) => ({ label, value }))),
  bars(causes),
].map((html, i) => `<article class="q"><p class="k">Q${i + 5}</p><h2>${esc(QUESTIONS[i + 4])}</h2>${html}</article>`);

const legend = [...rows.map((x) => `<span><i style="background:${color(x.r)}"></i>${esc(x.name)}</span>`), '<span><i style="background:var(--c-base)"></i>base ou total prévu</span>'].join('');
const fill = {
  css: fs.readFileSync(path.join(ROOT, 'tools/rapport/ento.css'), 'utf8'),
  date: day(rows.map((x) => x.now.date).sort().pop()), legend, tiles: tiles.join(''), charts: charts.join('\n'),
  signature: `établi le ${esc(day(new Date()))} · branche <code>${esc(git('rev-parse', '--abbrev-ref', 'HEAD'))}</code> · commit <code>${esc(git('rev-parse', '--short', 'HEAD'))}</code> · ${rows.map((x) => `${esc(x.name)} ${x.set.passes || '∞'} passes, seuil ${x.set.seuil ?? 15} %`).join(' · ')}`,
};
const page = fs.readFileSync(path.join(__dirname, 'rapport.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k] ?? '');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), page);
console.log(`tableau de bord : ${path.join(out, 'index.html')} · ${QUESTIONS.length} questions · ${rows.map((x) => `${x.r} ${x.t.base}→${x.t.now}`).join(' · ')} · ${Math.round(page.length / 1024)} Ko`);
