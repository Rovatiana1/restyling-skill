// node tools/fidelity/rules.test.js
const assert = require('assert');
const { mergePatch, compare, plan, describe, progress, stop, settings, tally, uncovered } = require('./rules');

const text = (over) => ({ key: 'planifiée', text: 'PLANIFIÉE', size: 10, weight: '600', family: 'mono', line: 14, spacing: 0, color: 'rgb(15, 23, 42)', x: 0, y: 0, w: 60, h: 14, ...over });
const box = (over) => ({ key: 'à payer', label: 'à payer', x: 20, y: 100, w: 335, h: 66, top: 14, bottom: 14, left: 14, right: 14, radius: 16, border: 1, borderColor: 'rgb(241, 245, 249)', bg: 'rgb(255, 255, 255)', shadow: false, style: '', children: [], ...over });
const screen = (over) => ({ texts: [], boxes: [], icons: [], dots: [], ...over });

// Deux écrans identiques : aucun écart.
assert.deepStrictEqual(compare(screen({ texts: [text()], boxes: [box()] }), screen({ texts: [text()], boxes: [box()] })), []);

// Un état vide centré dans l'espace restant : la maquette a 225 px de vide, l'app 46 (bloc collé en haut, y 198 après un bloc fini à 152).
const topBox = box({ key: 'nouveau', label: 'nouveau', y: 108, h: 44 });
const gapMock = compare(screen({ boxes: [topBox, box({ y: 377, h: 100 })] }), screen({ boxes: [topBox, box({ y: 198, h: 100 })] }));
assert.ok(gapMock.some((f) => f.param === 'espace entre blocs' && /centrer/.test(f.fix)), 'grand vide non centré');
assert.deepStrictEqual(compare(screen({ boxes: [topBox, box({ y: 377, h: 100 })] }), screen({ boxes: [topBox, box({ y: 380, h: 100 })] })).filter((f) => f.param === 'espace entre blocs'), []);

// Un pixel d'arrondi de rendu ne compte pas ; la graisse si, avec la classe à mettre.
const weight = compare(screen({ texts: [text()] }), screen({ texts: [text({ weight: '500', h: 15 })] }));
assert.strictEqual(weight.length, 1);
assert.strictEqual(weight[0].param, 'graisse');
assert.match(weight[0].fix, /font-/);

// Une boîte qui gonfle est signalée avec sa hauteur et la marge qui a changé.
const tall = compare(screen({ boxes: [box()] }), screen({ boxes: [box({ h: 121, bottom: 30 })] })).map((f) => f.param);
assert.ok(tall.includes('hauteur') && tall.includes('marge basse') && tall.includes('centrage'), tall.join());

// Un élément de la maquette absent de l'application est signalé.
assert.strictEqual(compare(screen({ boxes: [box()] }), screen())[0].param, 'absent');

// Le même défaut sur deux écrans forme une seule ligne du plan.
const groups = plan([{ mock: 'client/a.html', findings: weight }, { mock: 'client/b.html', findings: weight }]);
assert.strictEqual(groups.length, 1);
assert.strictEqual(groups[0].screens.length, 2);
assert.match(describe(groups[0]), /2 écrans/);

// D'une passe à l'autre : ce qui est réglé et ce qui est apparu, sur les écrans remesurés seulement.
const other = { type: 'boîte', element: 'x', param: 'hauteur', mock: '1', app: '2', fix: '' };
const step = progress([{ mock: 'client/a.html', findings: weight }, { mock: 'client/z.html', findings: weight }], [{ mock: 'client/a.html', findings: [other] }]);
assert.strictEqual(step.solved, 1);
assert.deepStrictEqual(step.added.map((x) => x.param), ['hauteur']);
// Un écran mesuré pour la première fois n'a rien « d'apparu ».
assert.strictEqual(progress([], [{ mock: 'client/a.html', findings: [other] }]).added.length, 0);

// Une feuille du bas ouverte : seul son contenu se compare, à partir de son haut. L'écran caché derrière n'est pas le même des deux côtés.
const sheet = (y) => ({ x: 0, y, w: 375, h: 812 - y });
const inSheet = (over) => text({ key: 'prise en charge', text: 'Prise en charge', ...over });
assert.deepStrictEqual(compare(
  screen({ sheet: sheet(409), texts: [inSheet({ size: 11, y: 900 }), inSheet({ size: 13, y: 490 })] }),
  screen({ sheet: sheet(383), texts: [inSheet({ size: 13, y: 464 }), inSheet({ size: 18, y: 120 })] }),
), []);

// « MISSIONS » et « Missions » ont la même clé : le texte exact passe avant.
const title = (t, size, y, w) => text({ key: 'missions', text: t, size, y, w });
assert.deepStrictEqual(compare(
  screen({ texts: [title('MISSIONS', 10, 100, 60), title('Missions', 24, 110, 70)] }),
  screen({ texts: [title('Missions', 24, 100, 60), title('MISSIONS', 10, 110, 70)] }),
), []);

// Deux nombres différents d'une donnée à l'autre se reconnaissent à leur place, pas à leur largeur.
const figure = (t, x, w, color) => text({ key: '#', text: t, x, w, color });
assert.deepStrictEqual(compare(
  screen({ texts: [figure('12', 40, 14, 'rgb(255, 0, 0)'), figure('3', 220, 7, 'rgb(0, 0, 0)')] }),
  screen({ texts: [figure('7', 40, 7, 'rgb(255, 0, 0)'), figure('45', 220, 14, 'rgb(0, 0, 0)')] }),
), []);

// Deux textes différents et éloignés ne se comparent pas.
assert.deepStrictEqual(compare(
  screen({ texts: [text({ key: 'volume', text: 'Volume', size: 11, x: 20, y: 600 })] }),
  screen({ texts: [text({ key: 'forfait actuel', text: 'FORFAIT', size: 10, x: 300, y: 650 })] }),
), []);

// Un bloc manque entre deux autres : on signale le bloc, pas l'espace qu'il laisse.
const block = (key, y, over) => box({ key, label: key, y, h: 50, ...over });
assert.deepStrictEqual(compare(
  screen({ boxes: [block('a', 0), block('b', 60, { w: 200 }), block('c', 120)] }),
  screen({ boxes: [block('a', 0), block('c', 60)] }),
).map((f) => `${f.param} ${f.element}`), ['absent b']);

// La même pastille absente plusieurs fois ne compte qu'une fois.
const pill = (y) => box({ key: 'payée', label: 'PAYÉE', w: 59, h: 19, y });
const repeated = compare(screen({ boxes: [pill(0), pill(100), pill(200)] }), screen());
assert.strictEqual(repeated.length, 1);
assert.match(repeated[0].mock, /3 fois/);

// Le réglage : trois passes par défaut, changeables (--passes=N, 0 = sans limite) ; seuil de gain de 15 % par défaut.
assert.deepStrictEqual(settings({}, []), { passes: 3, seuil: 15 });
assert.deepStrictEqual(settings({ passes: 3, seuil: 15 }, ['--passes=5']), { passes: 5, seuil: 15 });
assert.deepStrictEqual(settings({ passes: 5, seuil: 15 }, ['--seuil=20', '--jusqua-zero']), { passes: 0, seuil: 20 });

// L'arrêt est un conseil : passes faites, ou passe qui gagne moins que le seuil.
const cap = { passes: 3, seuil: 15 };
assert.strictEqual(stop({ before: 100, after: 80, pass: 2, ...cap }), null);
assert.match(stop({ before: 100, after: 90, pass: 2, ...cap }), /10 %/);
assert.strictEqual(stop({ before: 100, after: 90, pass: 2, ...cap, communes: 2 }), null); // cause commune restante : on continue
assert.match(stop({ before: 100, after: 50, pass: 3, ...cap }), /3\/3 passes/);
assert.strictEqual(stop({ before: 100, after: 99, pass: 9, passes: 0, seuil: 15 }), null);
assert.strictEqual(stop({ before: 0, after: 0, pass: 1, ...cap }), null);

// Les chiffres : la base et maintenant sur les mêmes écrans ; un écran hors base est compté à part.
const t = tally([{ mock: 'a', count: 10 }, { mock: 'b', count: 5 }], [{ mock: 'a', count: 4 }, { mock: 'b', count: 0 }, { mock: 'c', count: 7 }]);
assert.deepStrictEqual(t, { screens: 2, base: 15, now: 4, gain: 73, zero: 1, extra: 1, extraCount: 7 });
assert.strictEqual(tally([], [{ mock: 'a', count: 3 }]).extra, 1);

// Les maquettes sans entrée : les « ?query » comptent pour leur fichier, le dossier web est écarté.
assert.deepStrictEqual(uncovered(['a/x.html', 'a/y.html', 'web/z.html', 'a/k.css'], ['a/x.html?etat=1']), { total: 2, missing: ['a/y.html'] });
console.log('rules : ok');

assert.deepStrictEqual(mergePatch({ user: { id: 1, onboarded_at: 'x' }, roles: [1] }, { user: { onboarded_at: null } }), { user: { id: 1, onboarded_at: null }, roles: [1] });
