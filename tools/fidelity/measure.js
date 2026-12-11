// Mesure maquette ↔ app au pixel : chaque boîte (carte, bouton, champ, pastille), texte, icône et point, avec les paramètres de rules.js.
//   DEMO_PASSWORD=… node tools/fidelity/measure.js <liste.json> [téléphone] [--only=nom,nom] [--note="ce qui vient d'être corrigé"]
//   node tools/fidelity/measure.js <liste.json> --status                 où on en est (dernière passe), sans navigateur
//   node tools/fidelity/measure.js <liste.json> --screen=client-home     détail d'un écran, sans navigateur
//   node tools/fidelity/measure.js <liste.json> --rejouer                refait la comparaison sur les derniers relevés (brut/), sans navigateur
// Réglage de la boucle, à donner au départ puis changeable à tout moment (gardé dans reglage.json) :
//   --passes=N (3 par défaut, 0 = sans limite) · --seuil=N (15 % par défaut) · --jusqua-zero (= --passes=0)
//   --spec=<maquette>   fiche de construction d'une maquette (boîtes, textes, icônes, classes), pour écrire un écran qui n'existe pas
//   --depart : cette mesure devient la base (nouvelle série de passes). Sans base, la première mesure en tient lieu.
// Tout est gardé dans build/fidelite/<liste>/ : progression.md, mesures.json, base.json (+ base/ pour ses images), reglage.json, les images.
// liste : [{ "mock": "client/client-home.html", "url": "/(client)", "click": ["Reporter"] }]
//   état introuvable dans la base ? l'écran le simule, sans toucher aux données :
//   "api": [{ "url": "missions/today", "data": { … } }]   réponse simulée du serveur (url = morceau, "method", "status" en option ; "data" comme le vrai serveur)
//   "api": [{ "url": "auth/me", "patch": { "user": { "onboarded_at": null } } }]   la vraie réponse, avec seulement ces champs changés
//   "fill": [["Sujet", "Collecte non effectuée"]]         champs à remplir (libellé, texte), avant les touchers de « click »
//   "queue": [{ "type": "stop_validate", "endpoint": "…", "payload": {…}, "status": "failed", "tries": 2 }]   remplit la file « Envois »
//   "deny": ["geolocation"]                                 permission refusée
//   "api": [{ "url": "auth/login/verify", "status": 401, "errors": [{ "code": "X", "message": "…", "details": { … } }] }]   erreur simulée du serveur
//   "offline": true                                        l'application sans réseau
//   "eval": "globalThis.__biometric = { hold: true }"      JavaScript exécuté dans la page avant d'ouvrir l'écran (état en mémoire : seconde étape, biométrie simulée)
//   "prepare": "tour"                                      lance d'abord tools/fidelity/demo_states.py tour (jamais reset)
// Sortie 0 : conforme. 1 : il reste des écarts (corriger, relancer). 2 : pas de maquette, rien à faire.
// Il faut l'app web sur :8081 (EXPO_PUBLIC_E2E=1), ou son export statique (APP_URL) et le serveur sur :8080. BROWSER_CHANNEL=msedge utilise Edge.
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { mergePatch, compare, plan, describe, line, short, progress, stop, settings, tally, spec, uncovered } = require('./rules');

const opt = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3);
const [listFile, phone] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const OUT = opt('out') || path.resolve(__dirname, '../../build/fidelite', path.basename(listFile || 'liste', '.json'));
const JOURNAL = path.join(OUT, 'progression.md');
const ONLY = opt('only') ? opt('only').split(',') : null;
const MOCK = path.resolve(__dirname, '../../docs/design-test/candy-pop-v4');
const BASE = process.env.APP_URL || 'http://localhost:8081'; // APP_URL=http://localhost:8082 : l'export statique (tools/fidelity/serve.js), sans Metro
const RESULTS = path.join(OUT, 'mesures.json');
const STARTED = Date.now();
const previous = () => (fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : { screens: [], failed: [] });
const BASEFILE = path.join(OUT, 'base.json'), SETFILE = path.join(OUT, 'reglage.json');
const saved = fs.existsSync(SETFILE) ? JSON.parse(fs.readFileSync(SETFILE, 'utf8')) : { serie: [] };
const reglage = { ...saved, ...settings(saved, process.argv), serie: saved.serie || [] };
// La base : l'état de départ d'une série, avec ses images, pour comparer toujours les mêmes écrans.
const keepBase = (data) => {
  fs.mkdirSync(path.join(OUT, 'base'), { recursive: true });
  for (const x of data.screens) if (fs.existsSync(path.join(OUT, x.image))) fs.copyFileSync(path.join(OUT, x.image), path.join(OUT, 'base', x.image));
  fs.writeFileSync(BASEFILE, JSON.stringify({ ...data, screens: data.screens.map(({ mock, url, image, count }) => ({ mock, url, image, count })) }, null, 1));
  reglage.serie = []; reglage.depart = data.date;
};

if (process.argv.includes('--status')) {
  console.log(`Réglage : ${reglage.passes || 'sans limite de'} passes, seuil ${reglage.seuil} %, ${reglage.serie.length} passe(s) faite(s) depuis la base.`);
  console.log(fs.existsSync(JOURNAL) ? '## ' + fs.readFileSync(JOURNAL, 'utf8').split('\n## ').pop() : 'Aucune passe encore : lancer la mesure.');
  process.exit(0);
}
if (opt('screen')) {
  // Une ligne par élément : tous ses paramètres d'un coup, la correction du premier, la composition de la hauteur.
  for (const s of previous().screens.filter((x) => x.mock.includes(opt('screen')))) {
    console.log(`== ${s.mock} : ${s.count} écarts`);
    const byElement = new Map();
    for (const f of s.findings) byElement.set(`${f.type} « ${f.element} »`, [...(byElement.get(`${f.type} « ${f.element} »`) || []), f]);
    for (const [name, list] of byElement) {
      console.log(`${name} : ${list.map((f) => `${f.param} ${f.mock}→${f.app}`).join(' ; ')} ⇒ ${list[0].fix}`);
      const height = list.find((f) => f.param === 'hauteur' && f.cause);
      if (height) console.log(height.cause.map((c) => '     ' + c).join('\n'));
    }
  }
  process.exit(0);
}
if (process.argv.includes('--rejouer')) {
  const dir = path.join(OUT, 'brut');
  const acceptedFile = path.join(__dirname, 'exceptions.json');
  const accepted = fs.existsSync(acceptedFile) ? JSON.parse(fs.readFileSync(acceptedFile, 'utf8')).filter((e) => e.raison) : [];
  let total = 0;
  const counts = fs.readdirSync(dir).map((f) => {
    const { mock, m, a } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const n = compare(m, a).filter((x) => !accepted.some((e) => new RegExp(e.element || '', 'i').test(x.element) && new RegExp(e.param || '', 'i').test(x.param))).length;
    total += n;
    return `${short(mock)} ${n}`;
  });
  console.log(`REJOUÉ sur ${counts.length} relevés : ${total} écarts\n${counts.join(' · ')}`);
  process.exit(0);
}

// Exécuté dans la page : relève textes, boîtes, icônes et points visibles, en coordonnées du téléphone.
function collect(rootSelector) {
  const root = rootSelector ? document.querySelector(rootSelector) : document.body;
  const origin = root.getBoundingClientRect();
  // Les dates, références et nombres changent d'une donnée à l'autre : ils ne comptent pas pour reconnaître un élément.
  const words = (s) => s.replace(/[\uE000-\uF8FF]/g, '').replace(/\s+/g, ' ').trim(); // sans les caractères d'icône
  const norm = (s) => words(s).toLowerCase().replace(/[’']/g, "'")
    .replace(/(fac-|#)[0-9a-f]{6}/g, '§')
    .replace(/(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|février|mars|avril|juin|juillet|août|septembre|octobre|novembre|décembre|(janv|févr|avr|juil|sept|oct|nov|déc)\.)/g, '§')
    .replace(/\d[\d\s]*/g, '#');
  const seen = (el) => {
    if (el.closest('.status, .notch, .proto-chip, [hidden]')) return false;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true; // sous le pli : on le garde
    const hit = document.elementFromPoint(x, y); // caché par l'écran du dessus ou par le voile d'une feuille
    return !hit || el.contains(hit) || hit.contains(el);
  };
  const px = (v) => Math.round(parseFloat(v) || 0);
  const rel = (r) => ({ x: Math.round(r.left - origin.left), y: Math.round(r.top - origin.top), w: Math.round(r.width), h: Math.round(r.height) });
  const clear = (c) => c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
  const painted = (cs) => !clear(cs.backgroundColor) || cs.backgroundImage !== 'none'
    || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && !clear(cs.borderTopColor)) || cs.boxShadow !== 'none';
  const around = (el) => { // le texte qui entoure une icône ou un point sert à le reconnaître
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) { const t = norm(p.innerText || ''); if (t) return t.slice(0, 60); }
    return '';
  };
  const textRects = (el) => {
    const out = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim() || n.parentElement.closest('.proto-chip')) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      out.push(...[...range.getClientRects()].filter((q) => q.width > 0 && q.height > 0));
    }
    return out;
  };
  // Ce qui compose la hauteur d'une boîte : marges, hauteur minimale, écart.
  const style = (e) => {
    const s = getComputedStyle(e), p = [`h=${Math.round(e.getBoundingClientRect().height)}`];
    if (px(s.paddingTop) || px(s.paddingBottom)) p.push(`padding=${px(s.paddingTop)}/${px(s.paddingBottom)}`);
    if (px(s.marginTop) || px(s.marginBottom)) p.push(`marge=${px(s.marginTop)}/${px(s.marginBottom)}`);
    if (px(s.minHeight)) p.push(`min=${px(s.minHeight)}`);
    if (px(s.rowGap) && s.flexDirection === 'column') p.push(`gap=${px(s.rowGap)}`);
    return p.join(' ');
  };

  const texts = [], boxes = [], icons = [], dots = [];
  let sheet = null; // feuille du bas ouverte : coins hauts arrondis, pleine largeur, collée en bas
  for (const el of root.querySelectorAll('*')) {
    if (el.tagName.toLowerCase() === 'svg') {
      if (!el.parentElement.closest('svg') && seen(el)) {
        const cs = getComputedStyle(el), stroke = el.querySelector('[stroke]')?.getAttribute('stroke');
        const color = cs.stroke !== 'none' ? cs.stroke : stroke;
        icons.push({ key: around(el), color: !color ? null : color.startsWith('#') ? `rgb(${[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(', ')})` : color, ...rel(el.getBoundingClientRect()) });
      }
      continue;
    }
    if (el.closest('svg') || !seen(el)) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!sheet && px(cs.borderTopLeftRadius) >= 24 && !px(cs.borderBottomLeftRadius) && r.width >= origin.width - 8 && r.height > 120 && r.height < 780
      && Math.abs(r.bottom - (rootSelector ? origin.bottom : innerHeight)) <= 6 && cs.backgroundColor === 'rgb(255, 255, 255)') sheet = rel(r);
    const before = getComputedStyle(el, '::before'); // le point d'une pastille de la maquette
    if (before.content !== 'none' && px(before.width) > 0 && px(before.width) <= 16 && painted(before)) {
      dots.push({ key: norm(el.innerText || '').slice(0, 60), w: px(before.width), h: px(before.height), color: before.backgroundColor, ...{ x: rel(r).x, y: rel(r).y } });
    }
    const own = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).map((c) => c.textContent).join(' ');
    if (own && /feather|ionicons|material/i.test(cs.fontFamily)) {
      icons.push({ key: around(el), color: cs.color, ...rel(r), w: px(cs.fontSize), h: px(cs.fontSize) });
      continue;
    }
    if (own) {
      // Dans l'app, la police et la graisse sont dans le nom de la famille (Inter_600SemiBold).
      const family = /space ?grotesk/i.test(cs.fontFamily.split(',')[0]) ? 'display' : /mono/i.test(cs.fontFamily.split(',')[0]) ? 'mono' : 'sans';
      texts.push({ key: norm(own), text: own.replace(/\s+/g, ' ').trim(), family, size: parseFloat(cs.fontSize), weight: (cs.fontFamily.match(/_(\d{3})/) || [])[1] || cs.fontWeight,
        line: cs.lineHeight === 'normal' ? null : px(cs.lineHeight), spacing: Math.round((parseFloat(cs.letterSpacing) || 0) * 10) / 10, color: cs.color, ...rel(r) });
    }
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || !painted(cs) || (r.width >= origin.width - 8 && r.height >= 600)) continue;
    // Un fond blanc pleine largeur sur la page blanche ne se voit pas (barre du haut de la maquette).
    if (cs.backgroundColor === 'rgb(255, 255, 255)' && cs.backgroundImage === 'none' && cs.boxShadow === 'none' && !parseFloat(cs.borderTopWidth) && r.width >= origin.width - 8) continue;
    const label = words(el.innerText || el.querySelector('input, textarea')?.placeholder || '');
    if (!label && r.width <= 16 && r.height <= 16) { dots.push({ key: around(el), color: cs.backgroundColor, ...rel(r) }); continue; }
    const inside = [...textRects(el), ...[...el.querySelectorAll('svg, input, textarea')].map((s) => s.getBoundingClientRect()).filter((q) => q.width > 0)];
    const inset = (edge, f) => (inside.length ? Math.round(edge === 'top' ? f(...inside.map((q) => q.top)) - r.top : edge === 'bottom' ? r.bottom - f(...inside.map((q) => q.bottom))
      : edge === 'left' ? f(...inside.map((q) => q.left)) - r.left : r.right - f(...inside.map((q) => q.right))) : null);
    const bordered = cs.borderTopStyle !== 'none' && !clear(cs.borderTopColor);
    const near = label ? '' : around(el);
    boxes.push({ key: label ? norm(label).slice(0, 90) : `∅${near.slice(0, 40)}`, label: label ? label.slice(0, 40) : `sans texte, près de ${near.slice(0, 28)}`, top: inset('top', Math.min), bottom: inset('bottom', Math.max), left: inset('left', Math.min), right: inset('right', Math.max),
      radius: Math.min(px(cs.borderTopLeftRadius), Math.round(r.height / 2)), border: bordered ? px(cs.borderTopWidth) : 0, borderColor: bordered && px(cs.borderTopWidth) ? cs.borderTopColor : null,
      bg: cs.backgroundImage !== 'none' ? 'dégradé' : cs.backgroundColor, shadow: cs.boxShadow !== 'none', style: style(el),
      children: [...el.children].filter((c) => c.getBoundingClientRect().height > 0).map((c) => `${style(c)} « ${(c.innerText || c.tagName.toLowerCase()).replace(/\s+/g, ' ').trim().slice(0, 28)} »`), ...rel(r) });
  }
  // Deux boîtes superposées (bouton + son dégradé) ne comptent qu'une fois.
  const unique = [];
  for (const b of boxes) {
    const same = unique.find((a) => a.key === b.key && Math.abs(a.y - b.y) <= 2 && Math.abs(a.h - b.h) <= 3 && Math.abs(a.w - b.w) <= 3);
    if (!same) unique.push(b);
    else if (b.bg === 'dégradé') same.bg = 'dégradé';
  }
  return { texts, boxes: unique, icons, dots, sheet };
}

if (opt('spec')) {
  (async () => {
    const file = fs.readdirSync(MOCK, { recursive: true }).find((f) => f.endsWith(opt('spec') + '.html'));
    if (!file) { console.log('maquette introuvable : ' + opt('spec')); process.exit(2); }
    const b = await require('playwright').chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    const page = await (await b.newContext({ viewport: { width: 460, height: 900 }, reducedMotion: 'reduce' })).newPage();
    await page.goto(pathToFileURL(path.join(MOCK, file)).href); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
    await page.addStyleTag({ content: '.navbar{height:68px!important;padding-bottom:6px!important}.footer,.cta-bar{padding-bottom:12px!important}' });
    const lines = spec(await page.evaluate(collect, '.phone'));
    console.log(`FICHE de ${file} : ${lines.length} éléments, de haut en bas (taille, place, marges, arrondi, fond, classes)\n${lines.join('\n')}`);
    await b.close();
  })();
} else (async () => {
  const all = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  const missing = all.filter((s) => !s.mock || !fs.existsSync(path.join(MOCK, s.mock.split('?')[0])));
  const list = all.filter((s) => !missing.includes(s) && (!ONLY || ONLY.some((n) => s.mock.includes(n))));
  missing.forEach((s) => console.log(`SANS MAQUETTE ${s.mock || s.url} : je ne peux rien faire pour cet écran`));
  if (!list.length) {
    console.log('Je ne peux rien faire sans maquette : ce travail est une copie conforme.');
    process.exit(2);
  }
  // Les écarts acceptés gardent leur raison écrite : [{ "element": "regex", "param": "regex", "raison": "…" }]
  const acceptedFile = path.join(__dirname, 'exceptions.json');
  const accepted = fs.existsSync(acceptedFile) ? JSON.parse(fs.readFileSync(acceptedFile, 'utf8')).filter((e) => e.raison) : [];
  const isAccepted = (f) => accepted.some((e) => new RegExp(e.element || '', 'i').test(f.element) && new RegExp(e.param || '', 'i').test(f.param));

  fs.mkdirSync(OUT, { recursive: true });
  if (!fs.existsSync(BASEFILE) && !process.argv.includes('--depart') && previous().screens.length) keepBase(previous());
  const { chromium } = require('playwright');
  // L'outil dit ce qu'il fait : une ligne par étape et par écran, au fil de la mesure.
  console.log(`MESURE de ${list.length} écran(s), environ ${Math.ceil((list.length * 14) / 60)} min. J'ouvre l'application…`);
  const was = Object.fromEntries(previous().screens.map((x) => [x.mock, x.count]));
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  const app = await (await b.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce', permissions: ['geolocation'], geolocation: { latitude: -18.9, longitude: 47.52 } })).newPage();
  const mock = await (await b.newContext({ viewport: { width: 460, height: 900 }, reducedMotion: 'reduce' })).newPage();
  // Réponses simulées par écran : on prend une vraie réponse du serveur (curl), on la change, on la met dans la liste.
  let simulated = [];
  await app.route(/:8080\/api\/v1\//, async (route) => {
    const hit = simulated.find((x) => route.request().url().includes(x.url) && (!x.method || x.method === route.request().method()));
    if (!hit) return route.continue();
    if (hit.patch) { // la vraie réponse, avec seulement quelques champs changés
      const real = await route.fetch(), body = await real.json();
      return route.fulfill({ response: real, json: { ...body, data: mergePatch(body.data, hit.patch) } });
    }
    return route.fulfill({ status: hit.status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ success: !hit.status || hit.status < 400, data: hit.data, ...(hit.errors ? { errors: hit.errors } : {}) }) });
  });
  app.setDefaultNavigationTimeout(90000); // le serveur de développement est parfois lent à recharger
  // Un serveur chargé fait dépasser le délai des polices : on recharge tant que l'écran d'erreur est là.
  const broken = () => app.getByText('Uncaught Error').first().isVisible().catch(() => false);
  // L'écran est prêt quand il ne bouge plus : plus de squelette, plus de requête vers le serveur, texte et nombre d'éléments stables.
  let pending = 0;
  const idle = (r) => { if (r.url().includes(':8080')) pending = Math.max(0, pending - 1); };
  app.on('request', (r) => { if (r.url().includes(':8080')) pending++; });
  app.on('requestfinished', idle); app.on('requestfailed', idle);
  const settle = async (max) => {
    const start = Date.now();
    let last = '', same = 0;
    await app.waitForTimeout(300);
    while (Date.now() - start < max) {
      const now = await app.evaluate(() => (document.querySelector('[aria-label="Chargement"]') ? 'chargement' : `${document.body.innerText.length}:${document.querySelectorAll('*').length}`)).catch(() => 'erreur');
      same = now === last && now !== 'chargement' && pending === 0 ? same + 1 : 0;
      last = now;
      if (same >= 3) return;
      await app.waitForTimeout(250);
    }
  };
  const open = async (max) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      await app.goto(BASE + '/', { timeout: 240000 });
      await app.waitForFunction(() => globalThis.__router, null, { timeout: 60000 }).catch(() => {});
      await app.waitForTimeout(1200); await settle(max);
      if (!(await broken())) return;
      console.log(`L'application affiche une erreur au chargement, je recharge (${attempt}/3)…`);
    }
    throw new Error('l’application affiche une erreur au chargement');
  };
  await open(12000);
  if (phone) {
    console.log('Connexion avec le compte de démonstration…');
    if (!process.env.DEMO_PASSWORD) throw new Error('DEMO_PASSWORD manquant (mot de passe des comptes de démonstration, voir AGENTS.md)');
    await app.getByRole('button', { name: /Se connecter|J’ai déjà un compte/ }).first().click(); await settle(4000);
    await app.getByLabel('Téléphone').fill(phone); await app.getByPlaceholder('Votre mot de passe').fill(process.env.DEMO_PASSWORD);
    await app.getByRole('button', { name: 'Se connecter' }).last().click(); await settle(10000);
  }
  const results = [], failed = [];
  for (const [i, s] of list.entries()) {
    const step = `[${i + 1}/${list.length}] ${short(s.mock)}`;
    try {
      await mock.goto(pathToFileURL(path.join(MOCK, s.mock)).href); await mock.evaluate(() => document.fonts.ready); await mock.waitForTimeout(200);
      // La maquette réserve 22 px en bas pour le trait d'accueil ; sur téléphone la zone sûre les ajoute, pas le navigateur.
      await mock.addStyleTag({ content: '.navbar{height:68px!important;padding-bottom:6px!important}.footer,.cta-bar{padding-bottom:12px!important}' });
      const m = await mock.evaluate(collect, '.phone');
      simulated = s.api || []; // avant open() : la tournée est lue au chargement de l'espace, puis gardée en cache
      // Le cache disque (staleTime 5 min) montrerait la vraie réponse : on l'efface pour que l'écran lise la simulation.
      if (s.api) await app.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes('ento_rq_cache')) localStorage.removeItem(k); });
      if (phone) await open(8000);
      if (s.prepare) require('child_process').execFileSync('python', [path.join(__dirname, 'demo_states.py'), ...s.prepare.split(' ')], { env: process.env, stdio: 'ignore' });
      if (s.eval) await app.evaluate(s.eval);
      if (s.queue) await app.evaluate((items) => { // la file « Envois » (la base du navigateur est un leurre, lib/db.web.ts) : { type, endpoint, payload, status: pending|in_flight|failed|conflict, tries }
        globalThis.__queueRows = items.map((it, i) => ({ id: 'q' + i, mutation_type: it.type, payload: JSON.stringify(it.payload), idempotency_key: 'k' + i, endpoint: it.endpoint, method: 'POST', created_at: Date.now() - i * 60000,
          retry_count: it.tries || 0, status: it.status || 'pending', server_response: null, last_attempt_at: null, last_error: null }));
      }, s.queue);
      if (s.queue) { await app.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); }); await app.waitForTimeout(1500); } // le bandeau relit la file
      if (s.deny) await app.context().clearPermissions(); // « deny »: ["geolocation"] : la permission est refusée pour cet écran
      await app.context().setOffline(!!s.offline);
      await app.evaluate((u) => globalThis.__router.navigate(u), s.url); await settle(10000);
      if (!s.coach && await app.getByText(/ASTUCE \d SUR 3/).first().isVisible().catch(() => false)) { await app.getByText('Passer', { exact: true }).last().click(); await settle(4000); }
      for (const [label, text] of s.fill || []) { await app.getByLabel(label).first().fill(text); await app.waitForTimeout(150); }
      for (const label of s.click || []) {
        if (typeof label === 'object') { // { "text": "…", "file": "chemin" } : le clic ouvre un sélecteur de fichier
          const [chooser] = await Promise.all([app.waitForEvent('filechooser'), app.getByLabel(label.text).last().click({ timeout: 5000 })]);
          await chooser.setFiles(path.resolve(__dirname, label.file)); await settle(5000);
        } else { await app.getByText(label, { exact: true }).last().click({ timeout: 5000 }); await settle(5000); }
      }
      // Un serveur chargé fait parfois dépasser le délai des polices : l'écran d'erreur ne se mesure pas.
      if (await broken()) throw new Error('erreur affichée par l’application');
      const seen = await app.evaluate(collect, null);
      await app.context().setOffline(false); simulated = [];
      if (s.deny) await app.context().grantPermissions(s.deny);
      // Les relevés bruts sont gardés : la comparaison se rejoue sans navigateur (--rejouer).
      fs.mkdirSync(path.join(OUT, 'brut'), { recursive: true });
      fs.writeFileSync(path.join(OUT, 'brut', short(s.mock) + '.json'), JSON.stringify({ mock: s.mock, m, a: seen }));
      const found = compare(m, seen);
      const findings = found.filter((f) => !isAccepted(f));
      const image = s.mock.replace(/\.html.*$/, '').replace(/\//g, '__') + '.jpg';
      const left = await mock.locator('.phone').screenshot(), right = await app.screenshot();
      const page = await b.newPage({ viewport: { width: 770, height: 812 } });
      await page.setContent(`<body style="margin:0;display:flex;gap:20px;background:#e2e8f0"><img src="data:image/png;base64,${left.toString('base64')}"><img src="data:image/png;base64,${right.toString('base64')}"></body>`);
      await page.screenshot({ path: path.join(OUT, image), type: 'jpeg', quality: 70 });
      await page.close();
      results.push({ mock: s.mock, url: s.url, image, count: findings.length, accepted: found.length - findings.length, findings,
        lines: findings.flatMap((f) => [line(f), ...(f.cause || []).map((c) => '     ' + c)]) });
      console.log(`${step} : ${findings.length ? `${findings.length} écarts` : 'conforme'}${s.mock in was ? ` (avant : ${was[s.mock]})` : ''}`);
    } catch (e) {
      if (!s.retried && !e.message.includes('ERR_CONNECTION_REFUSED')) { console.log(`${step} : échec, je réessaie une fois à la fin`); list.push(Object.assign(s, { retried: true })); continue; }
      failed.push(`${s.mock} : ${e.message.split('\n')[0].slice(0, 140)}`);
      console.log(`${step} : non mesuré, ${e.message.split('\n')[0].slice(0, 100)}`);
      if (e.message.includes('ERR_CONNECTION_REFUSED')) { console.log(`L'application ne répond plus sur ${BASE} : la relancer, puis relancer la mesure.`); process.exit(1); }
    }
  }
  await b.close();

  // --only ne remplace que les écrans remesurés.
  const before = previous();
  const screens = ONLY ? [...before.screens.filter((x) => !results.some((r) => r.mock === x.mock)), ...results] : results;
  fs.writeFileSync(RESULTS, JSON.stringify({ date: new Date().toISOString(), screens, failed }, null, 1));
  const total = screens.reduce((n, s) => n + s.count, 0);
  if (process.argv.includes('--depart') || !fs.existsSync(BASEFILE)) keepBase({ date: new Date().toISOString(), screens, failed });
  else reglage.serie.push({ date: new Date().toISOString(), total, only: ONLY ? ONLY.join(',') : '', note: opt('note') });
  const pass = reglage.serie.length;
  fs.writeFileSync(SETFILE, JSON.stringify(reglage, null, 1));
  const { solved, added } = progress(before.screens, results);
  const base = JSON.parse(fs.readFileSync(BASEFILE, 'utf8'));
  const t = tally(base.screens, screens);
  const remeasured = results.filter((r) => before.screens.some((x) => x.mock === r.mock));
  const sumBefore = remeasured.reduce((n, r) => n + before.screens.find((x) => x.mock === r.mock).count, 0), sumAfter = remeasured.reduce((n, r) => n + r.count, 0);
  const listed = JSON.parse(fs.readFileSync(listFile, 'utf8')).length;
  const dir = path.dirname(listFile), entries = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !/-limite|reglage/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).map((s) => s.mock));
  const unc = uncovered(fs.readdirSync(MOCK, { recursive: true }).map((f) => f.replace(/\\/g, '/')), entries);

  // Sortie courte : l'analyse de la passe et le petit plan suivant (causes communes d'abord). Le détail se demande avec --screen.
  const groups = plan(screens);
  const cut = (t) => (t.length > 170 ? t.slice(0, 169) + '…' : t);
  const verdict = !total && !failed.length ? 'CONFORME : zéro écart.'
    : added.length > solved && sumAfter > sumBefore ? 'RÉGRESSION : la dernière correction crée plus d’écarts qu’elle n’en règle. La revoir avant de continuer.'
      : stop({ before: sumBefore, after: sumAfter, pass, passes: reglage.passes, seuil: reglage.seuil, communes: groups.filter((g) => g.screens.length >= 3).length })
        || 'PAS CONFORME : appliquer le petit plan, puis relancer.';
  const minutes = Math.round((Date.now() - STARTED) / 6000) / 10;
  const text = [
    pass ? `PASSE ${pass}/${reglage.passes || '∞'} · depuis la base : ${t.base} → ${t.now} écarts sur les mêmes ${t.screens} écrans (${t.gain} % réglés)`
      : `BASE : ${total} écarts sur ${screens.length} écrans. Réglage : ${reglage.passes || 'sans limite de'} passes, seuil ${reglage.seuil} % (--passes=N, --seuil=N pour changer).`,
    pass ? `Cette passe : ${sumBefore} → ${sumAfter} sur ${remeasured.length} écran(s) remesuré(s) · ${solved} réglés · ${added.length} apparus` : '',
    `Couverture : ${screens.length}/${listed} écrans de la liste mesurés${t.extra && pass ? ` · ${t.extra} hors base (${t.extraCount} écarts)` : ''}${failed.length ? ` · ${failed.length} non mesuré(s)` : ''} · ${t.zero} conforme(s)`,
    `Maquettes sans entrée dans une liste : ${unc.missing.length} sur ${unc.total}${unc.missing.length ? ' (à lister, puis à construire si l’écran manque) : ' + unc.missing.slice(0, 12).map(short).join(', ') + (unc.missing.length > 12 ? ` … +${unc.missing.length - 12}` : '') : ''}`,
    (() => { const top = screens.filter((s) => s.count).sort((a, b) => b.count - a.count); return top.slice(0, 6).map((s) => `${short(s.mock)} ${s.count}`).join(' · ') + (top.length > 6 ? ` · … ${top.length - 6} autres` : ''); })(),
    ...(added.length ? ['APPARUS, à regarder d’abord :', ...added.slice(0, 5).map((f) => cut(`- ${line(f)} [${short(f.screen)}]`))] : []),
    ...(groups.length ? [`PETIT PLAN (${Math.min(5, groups.length)} causes sur ${groups.length}) :`, ...groups.slice(0, 5).map((g, i) => cut(`${i + 1}. ${describe(g)}`))] : []),
    ...failed.map((f) => cut('NON MESURÉ ' + f)),
    `Durée : ${minutes} min.`,
    verdict,
  ].filter(Boolean).join('\n');
  console.log(text);
  const stamp = new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  if (!fs.existsSync(JOURNAL)) fs.writeFileSync(JOURNAL, '# Progression de /restyling\n');
  fs.appendFileSync(JOURNAL, `\n## ${pass ? `Passe ${pass}` : 'Base'} · ${stamp}\n${opt('note') ? `Corrigé avant cette passe : ${opt('note')}\n` : ''}\n${text}\n`);
  process.exit(total || failed.length ? 1 : 0);
})();
