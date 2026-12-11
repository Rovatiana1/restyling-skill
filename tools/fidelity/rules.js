// Ce que measure.js compare, par type d'élément : le paramètre, sa tolérance, et la correction à appliquer.
// Sans navigateur ici : testé par rules.test.js. Les tailles de la table viennent de collector-mobile/tailwind.config.js.
const SIZES = { 9: 'text-2xs', 10: 'text-xs', 11: 'text-sm', 13: 'text-base', 14: 'text-md', 15: 'text-lg', 16: 'text-title-lg', 18: 'text-xl', 20: 'text-title-xl', 22: 'text-2xl', 24: 'text-screen', 26: 'text-avatar', 28: 'text-3xl' };
const WEIGHTS = {
  sans: { 400: 'font-sans', 500: 'font-sans-medium', 600: 'font-sans-semibold', 700: 'font-sans-bold' },
  display: { 400: 'font-display-regular', 500: 'font-display-medium', 700: 'font-display' },
  mono: { 400: 'font-mono-regular', 500: 'font-mono', 600: 'font-mono-semibold' },
};

const channels = (c) => (String(c).match(/[\d.]+/g) || []).map(Number);
const hex = (c) => {
  const [r, g, b, a = 1] = channels(c);
  if (b === undefined) return String(c);
  return a === 0 ? 'transparent' : '#' + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('') + (a < 1 ? ` à ${Math.round(a * 100)} %` : '');
};
const sameColor = (m, a) => {
  const x = channels(m), y = channels(a);
  if (x.length < 3 || y.length < 3) return m === a;
  if ((x[3] ?? 1) === 0 && (y[3] ?? 1) === 0) return true;
  return [0, 1, 2].every((i) => Math.abs(x[i] - y[i]) <= 4) && Math.abs((x[3] ?? 1) - (y[3] ?? 1)) <= 0.03;
};

// [nom, champ, tolérance ('color' = comparaison de couleurs), correction(valeur maquette, élément maquette)]
const PARAMS = {
  texte: [
    ['police', 'family', 0, (v) => `police ${v} (font-${v}*)`],
    ['taille', 'size', 0.5, (v) => (SIZES[v] ? `classe ${SIZES[v]}` : `${v}px manque à l'échelle : l'ajouter dans tailwind.config.js`)],
    ['graisse', 'weight', 0, (v, el) => (WEIGHTS[el.family]?.[v] ? `classe ${WEIGHTS[el.family][v]}` : `font-${el.family} en ${v} : police à charger dans app/_layout.tsx et tailwind.config.js`)],
    ['interligne', 'line', 2, (v) => `leading-[${v}px]`],
    ['interlettre', 'spacing', 0.5, (v) => `letterSpacing ${v}px (classe tracking-*)`],
    ['couleur', 'color', 'color', (v) => `couleur ${hex(v)} (token candy-* ou slate-*)`],
  ],
  boîte: [
    ['hauteur', 'h', 1.5, () => 'voir la cause : min-height, padding, gap, enfant en trop'],
    ['largeur', 'w', 3, (v) => `largeur ${v}px`],
    ['marge haute', 'top', 2, (v) => `${v}px entre le bord et le contenu (padding du haut)`],
    ['marge basse', 'bottom', 2, (v) => `${v}px entre le contenu et le bord (padding du bas)`],
    ['marge gauche', 'left', 2, (v) => `${v}px à gauche`],
    ['marge droite', 'right', 3, (v) => `${v}px à droite`],
    ['arrondi', 'radius', 1.5, (v) => `rounded : ${v}px`],
    ['bordure', 'border', 0, (v) => `bordure de ${v}px`],
    ['fond', 'bg', 'color', (v) => `fond ${hex(v)}`],
    ['couleur de bordure', 'borderColor', 'color', (v) => `bordure ${hex(v)}`],
    ['ombre', 'shadow', 0, (v) => (v ? 'ajouter l’ombre (shadow-candy-*)' : 'retirer l’ombre')],
  ],
  icône: [
    ['taille', 'w', 1.5, (v) => `<Icon size={${v}}>`],
    ['couleur', 'color', 'color', (v) => `couleur ${hex(v)}`],
  ],
  point: [
    ['taille', 'w', 1, (v) => `point de ${v}px`],
    ['couleur', 'color', 'color', (v) => `point ${hex(v)}`],
  ],
};

const show = (field, v) => (/color|bg/i.test(field) ? hex(v) : typeof v === 'boolean' ? (v ? 'oui' : 'non') : String(v));

// Apparie par contenu (les chiffres et les dates ne comptent pas), puis par place et largeur voisines.
function pair(mock, app) {
  const free = new Set(app), pairs = [], rest = [], alone = [];
  // Le texte exact passe avant (« MISSIONS » et « Missions » ont la même clé), puis la largeur et la place, x comprise (les nombres se ressemblent tous).
  const name = (e) => e.text ?? e.label;
  const cost = (m, a) => (name(a) === name(m) ? 0 : 1000) + Math.abs(a.w - m.w) + Math.abs(a.y - m.y) / 10 + Math.abs(a.x - m.x) / 10;
  const take = (m, list) => {
    const best = list.sort((a, b) => cost(m, a) - cost(m, b))[0];
    if (best) { free.delete(best); pairs.push([m, best]); }
    return !!best;
  };
  for (const m of mock) if (!take(m, [...free].filter((a) => a.key === m.key))) rest.push(m);
  for (const m of rest) {
    // Une boîte sans texte ne s'apparie qu'à une boîte sans texte de taille proche.
    if (m.key.startsWith('∅')) {
      if (!take(m, [...free].filter((a) => a.key.startsWith('∅') && Math.abs(a.w - m.w) <= 16 && Math.abs(a.h - m.h) <= 16))) alone.push(m);
    } else if (!take(m, [...free].filter((a) => a.key.slice(0, 14) === m.key.slice(0, 14) && Math.abs(a.w - m.w) < 60))
      && !take(m, [...free].filter((a) => Math.abs(a.w - m.w) <= 8 && Math.abs(a.y - m.y) <= 60 && Math.abs(a.x - m.x) <= 40))) alone.push(m);
  }
  return { pairs: pairs.sort((x, y) => x[0].y - y[0].y), alone, extra: [...free] };
}

// Une feuille du bas est ouverte : seul son contenu se compare, à partir de son haut. L'écran caché derrière n'est pas le même des deux côtés.
function crop(side) {
  const sheet = side.sheet;
  const keep = (e) => e.y >= sheet.y - 1 && e.y < sheet.y + sheet.h && !(e.w >= sheet.w - 8 && Math.abs(e.y - sheet.y) <= 2);
  const move = (list) => list.filter(keep).map((e) => ({ ...e, y: e.y - sheet.y }));
  return { ...side, texts: move(side.texts), boxes: move(side.boxes), icons: move(side.icons), dots: move(side.dots) };
}

function compare(mock, app) {
  if (mock.sheet && app.sheet) { mock = crop(mock); app = crop(app); }
  const findings = [];
  const add = (type, element, param, m, a, fix, cause) => findings.push({ type, element, param, mock: m, app: a, fix, cause });
  for (const [type, list] of [['boîte', 'boxes'], ['texte', 'texts'], ['icône', 'icons'], ['point', 'dots']]) {
    const { pairs, alone, extra } = pair(mock[list], app[list]);
    for (const [m, a] of pairs) {
      const name = (m.text || m.label || m.key || type).slice(0, 40);
      // Quand le contenu diffère (autre montant, autre date), la largeur et la marge de droite ne disent rien.
      const sameText = m.key === a.key;
      for (const [param, field, tolerance, fix] of PARAMS[type]) {
        if (m[field] === undefined || a[field] === undefined || m[field] === null || a[field] === null) continue;
        if (!sameText && (field === 'w' || field === 'right')) continue;
        const equal = tolerance === 'color' ? sameColor(m[field], a[field])
          : typeof m[field] === 'number' ? Math.abs(m[field] - a[field]) <= tolerance
            : String(m[field]) === String(a[field]);
        if (equal) continue;
        add(type, name, param, show(field, m[field]), show(field, a[field]), fix(m[field], m),
          param === 'hauteur' ? [`maquette : ${m.style}`, `app : ${a.style}`, ...(a.children || []).map((c) => `  └ ${c}`)] : undefined);
      }
      if (type === 'boîte' && m.top !== null && a.top !== null && Math.abs(m.top - m.bottom) <= 2 && Math.abs(a.top - a.bottom) > 3) {
        add(type, name, 'centrage', 'centré', `${a.top} en haut, ${a.bottom} en bas`, 'justify-center / items-center, ou le padding d’un seul côté');
      }
    }
    if (type === 'boîte') {
      for (let i = 1; i < pairs.length; i++) {
        const [pm, pa] = pairs[i - 1], [m, a] = pairs[i];
        const gm = m.y - (pm.y + pm.h), ga = a.y - (pa.y + pa.h);
        const between = (list, top, bottom) => list.some((e) => e.y >= top - 2 && e.y + e.h <= bottom + 2);
        if (between(alone, pm.y + pm.h, m.y) || between(extra, pa.y + pa.h, a.y)) continue;
        if (gm >= 0 && ga >= 0 && gm < 80 && Math.abs(ga - gm) > 2) add('écart', `${pm.label.slice(0, 24)} / ${m.label.slice(0, 24)}`, 'espace entre blocs', String(gm), String(ga), `gap ou marge du parent : ${gm}px`);
        // Un grand vide (bloc centré dans l'espace restant, pied d'écran) : seul un écart net compte, la hauteur du contenu pouvant varier.
        else if (gm >= 80 && ga >= 0 && Math.abs(ga - gm) > 12) add('écart', `${pm.label.slice(0, 24)} / ${m.label.slice(0, 24)}`, 'espace entre blocs', String(gm), String(ga), 'bloc à centrer dans l’espace restant (flex-1 + justify-center) ou à coller en bas (flex-1 + justify-end)');
      }
    }
    // Un texte absent se voit déjà dans la boîte qui le porte : on ne signale que les boîtes et les icônes.
    if (type === 'boîte' || type === 'icône') {
      const same = new Map();
      for (const m of alone) if (m.h >= 12) same.set(`${m.key}|${m.w}|${m.h}`, [...(same.get(`${m.key}|${m.w}|${m.h}`) || []), m]);
      for (const list of same.values()) {
        const m = list[0];
        add(type, (m.label || m.key || type).slice(0, 40), 'absent', `${m.w}×${m.h}${list.length > 1 ? ` (${list.length} fois)` : ''}`, 'rien', 'élément à créer, ou donnée fictive à ajouter pour qu’il apparaisse');
      }
    }
  }
  return findings;
}

// Le plan : un défaut de style revient souvent sur plusieurs écrans ; une seule correction les règle tous.
function plan(screens) {
  const groups = new Map();
  for (const { mock, findings } of screens) {
    for (const f of findings) {
      const key = f.type === 'texte' || f.type === 'icône' || f.type === 'point'
        ? `${f.type}|${f.param}|${f.mock}|${f.app}` : `${f.type}|${f.param}|${f.element}`;
      const g = groups.get(key) || { ...f, count: 0, screens: [] };
      g.count += 1;
      if (!g.screens.includes(mock)) g.screens.push(mock);
      groups.set(key, g);
    }
  }
  return [...groups.values()].sort((a, b) => b.screens.length - a.screens.length || b.count - a.count);
}

const short = (mock) => mock.split('/').pop().replace('.html', '');
const line = (f) => `${f.type} « ${f.element} » ${f.param} : ${f.mock} → ${f.app} ⇒ ${f.fix}`;
const describe = (g) => `${line(g)} [${g.screens.length > 1 ? `${g.screens.length} écrans, ${g.count} fois` : short(g.screens[0])}]`;

// L'analyse d'une passe : comparée à la précédente, sur les mêmes écrans.
function progress(before, now) {
  const id = (f) => `${f.type}|${f.param}|${f.element}`;
  let solved = 0;
  const added = [];
  for (const screen of now) {
    const old = before.find((s) => s.mock === screen.mock);
    if (!old?.findings) continue;
    const was = new Set(old.findings.map(id)), is = new Set(screen.findings.map(id));
    solved += [...was].filter((x) => !is.has(x)).length;
    added.push(...screen.findings.filter((f) => !was.has(id(f))).map((f) => ({ ...f, screen: screen.mock })));
  }
  return { solved, added };
}

// Le réglage de la boucle, choisi au départ et changeable ensuite : passes prévues (0 = sans limite) et seuil de gain en %.
function settings(saved, argv) {
  const get = (name) => (argv.find((x) => x.startsWith(`--${name}=`)) || '').slice(name.length + 3);
  const out = { passes: saved.passes ?? 3, seuil: saved.seuil ?? 15 };
  if (get('passes') !== '') out.passes = Number(get('passes'));
  if (get('seuil') !== '') out.seuil = Number(get('seuil'));
  if (argv.includes('--jusqua-zero')) out.passes = 0;
  return out;
}

// L'arrêt conseillé : les passes prévues sont faites, ou la passe a gagné moins que le seuil. On peut continuer si des causes restent claires.
// communes : causes communes restantes dans le petit plan (touchant au moins 3 écrans). Tant qu'il y en a, un gain faible n'est pas une raison de s'arrêter.
function stop({ before, after, pass, passes, seuil, communes = 0 }) {
  if (!after || passes === 0) return null; // 0 : « jusqu’à zéro », ni plafond ni seuil
  const more = 'On peut encore itérer si le petit plan montre des causes claires ; sinon écrire ce qui reste et pourquoi.';
  if (passes && pass >= passes) return `ARRÊT conseillé : ${pass}/${passes} passes faites. ${more}`;
  if (!before || pass < 1) return null;
  const gain = Math.round(((before - after) / before) * 100);
  return gain < seuil && !communes ? `ARRÊT conseillé : la passe n’a gagné que ${gain} % (seuil ${seuil} %) et aucune cause commune ne reste. ${more}` : null;
}

// Les maquettes qui n'ont aucune entrée dans les listes d'écrans : elles ne sont ni mesurées ni corrigées, et la couverture d'une liste ne les voit pas.
// files : chemins relatifs des maquettes (« client/client-home.html »), entries : les « mock » de toutes les listes. Le dossier web (site Collectis) n'est pas l'application mobile.
function uncovered(files, entries) {
  const seen = new Set(entries.map((m) => String(m).split('?')[0]));
  const all = files.filter((f) => f.endsWith('.html') && !f.startsWith('web/'));
  return { total: all.length, missing: all.filter((f) => !seen.has(f)) };
}

// Les chiffres d'un rôle : base et maintenant sur les mêmes écrans ; les écrans hors base sont comptés à part.
function tally(base, now) {
  const was = new Map(base.map((s) => [s.mock, s.count]));
  const same = now.filter((s) => was.has(s.mock)), extra = now.filter((s) => !was.has(s.mock));
  const b = same.reduce((n, s) => n + was.get(s.mock), 0), n = same.reduce((m, s) => m + s.count, 0);
  return { screens: same.length, base: b, now: n, gain: b ? Math.round(((b - n) / b) * 100) : 0, zero: now.filter((s) => !s.count).length,
    extra: extra.length, extraCount: extra.reduce((m, s) => m + s.count, 0) };
}

// La fiche de construction d'une maquette : ce qu'il faut écrire pour que le premier jet soit déjà proche.
function spec(m) {
  const cls = (t) => [SIZES[t.size] || `${t.size}px (à ajouter à tailwind.config.js)`, WEIGHTS[t.family]?.[t.weight] || `font-${t.family} ${t.weight}`, t.line ? `leading-[${t.line}px]` : '', t.spacing ? `tracking ${t.spacing}px` : ''].filter(Boolean).join(' ');
  const rows = [
    ...m.boxes.map((b) => ({ y: b.y, x: b.x, t: `boîte « ${(b.label || b.key).slice(0, 30)} » ${b.w}×${b.h} à ${b.x},${b.y} · haut ${b.top} bas ${b.bottom} gauche ${b.left} droite ${b.right} · rounded ${b.radius}${b.border ? ` · bordure ${b.border} ${hex(b.borderColor)}` : ''} · fond ${hex(b.bg)}${b.shadow ? ' · ombre' : ''} · ${b.style}` })),
    ...m.texts.map((t) => ({ y: t.y, x: t.x, t: `texte « ${t.text.slice(0, 30)} » ${t.w}×${t.h} à ${t.x},${t.y} · ${cls(t)} · ${hex(t.color)}` })),
    ...m.icons.map((i) => ({ y: i.y, x: i.x, t: `icône près de « ${(i.key || '').slice(0, 24)} » ${i.w}px à ${i.x},${i.y} · ${hex(i.color)}` })),
    ...m.dots.map((d) => ({ y: d.y, x: d.x, t: `point ${d.w}px à ${d.x},${d.y} · ${hex(d.color)}` })),
  ];
  return rows.sort((a, b) => a.y - b.y || a.x - b.x).map((r) => r.t);
}

// Une réponse simulée « par retouche » : la vraie réponse du serveur, avec seulement les champs de `patch` changés (objets fusionnés, le reste remplacé).
function mergePatch(data, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) || !data || typeof data !== 'object' || Array.isArray(data)) return patch;
  const out = { ...data };
  for (const [k, v] of Object.entries(patch)) out[k] = mergePatch(data[k], v);
  return out;
}

module.exports = { mergePatch, spec, compare, plan, describe, line, short, progress, stop, settings, tally, uncovered };
