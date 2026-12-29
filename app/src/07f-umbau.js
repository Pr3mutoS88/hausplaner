/* ---------- Umbau: Bestand, Neu und Abbruch ---------- */
// Bauteile mit ph: 'b' sind Bestand, ohne ph neu. Abgebrochene Bauteile liegen in S.umbau.ab und fehlen im geplanten Zustand.
const UM_KINDS = ['walls', 'ops', 'objects', 'wings', 'fences'];
const UM_N = { walls: 'Wand', ops: 'Öffnung', objects: 'Objekt', wings: 'Anbau', fences: 'Zaun' };
const UM_COL = { bestand: '#8a8f96', neu: '#d62828', abbruch: '#e6b800' };
const UM_VIEWS = [['nach', 'Geplant'], ['beide', 'Bestand · Neu · Abbruch'], ['vor', 'Vorher']];
const umbauOn = () => !!S.umbau?.on;
const umAb = () => { const a = S.umbau.ab ||= {}; for (const k of AB_KEYS) a[k] ||= []; return a; };
const umView = () => umbauOn() ? (ui.umv || 'beide') : 'nach';
const isBest = q => q?.ph === 'b';
const umState = q => !umbauOn() ? 'neu' : isBest(q) ? 'bestand' : 'neu';
let umSwapping = false;

// Zustand vorübergehend umstellen: 'vor' = Bestand samt Abbruch, ohne Neues; 'bestand' = nur Bestand, der bleibt
function umSwap(kind, fn) {
  const keys = [...AB_KEYS], keep = Object.fromEntries(keys.map(k => [k, S[k]])), A = umAb();
  for (const k of keys) if (Array.isArray(S[k])) S[k] = S[k].filter(isBest).concat(kind === 'vor' ? A[k] : []);
  umSwapping = true;
  try { return fn(); } finally { umSwapping = false; Object.assign(S, keep); }
}

function startUmbau() {
  ask('Umbau planen', `<p>Alles, was jetzt im Projekt steht, wird als <b>Bestand</b> festgehalten. Was du danach zeichnest oder setzt, gilt als <b>neu</b>.</p>
    <p>Bestehende Wände, Fenster, Anbauten und Objekte kannst du einzeln als <b>Abbruch</b> markieren. Pläne zeigen den Bestand grau, Neues rot und Abbruch gelb. Die Kosten zählen nur Neues, Abbrüche und Durchbrüche.</p>`,
  [['Abbrechen', ''], ['Bestand festhalten', 'ok', 1]]).then(r => {
    if (r?.v !== 'ok') return; push(); ensureOps();
    for (const k of AB_KEYS) for (const q of S[k] || []) q.ph = 'b';
    S.umbau = { on: true, date: new Date().toISOString().slice(0, 10), ab: Object.fromEntries(AB_KEYS.map(k => [k, []])) };
    ui.umv = 'beide'; commit(); toast('Bestand festgehalten – alles Neue wird rot markiert.');
  });
}
function endUmbau() {
  const A = umAb(), n = UM_KINDS.reduce((a, k) => a + A[k].length, 0);
  ask('Umbau abschließen', `<p>Der geplante Zustand wird zum neuen Bestand. ${n ? `<b>${n} Abbruch-Bauteile</b> werden endgültig entfernt.` : ''} Die Kennzeichnung verschwindet aus Plänen und Kosten.</p>`,
  [['Abbrechen', ''], ['Abschließen', 'ok', 1]]).then(r => {
    if (r?.v !== 'ok') return; push();
    for (const k of AB_KEYS) for (const q of S[k] || []) delete q.ph;
    delete S.umbau; ui.umv = 'nach'; commit(); toast('Umbau abgeschlossen.');
  });
}

// Bauteil umstufen: 'bestand', 'neu' oder 'abbruch'
function setPhase(kind, id, st) {
  if (!umbauOn() || !UM_KINDS.includes(kind)) return; const A = umAb(), L = S[kind] || [], q = L.find(x => x.id === id);
  if (st === 'zurueck') { const i = A[kind].findIndex(x => x.id === id); if (i < 0) return; push(); const [x] = A[kind].splice(i, 1); (S[kind] ||= []).push(x); umCarry(A, S, kind, id);
    if (kind === 'walls') { if (A.rooms.length) { S.rooms.push(...A.rooms.filter(r => !r.b)); A.rooms = A.rooms.filter(r => r.b); } for (const r of S.rooms) if (r.nm0) { r.name = r.nm0; delete r.nm0; } normalizeFree(); umMergeRooms(A); } commit(); return; }
  if (!q) return; push();
  if (st === 'bestand') q.ph = 'b'; else if (st === 'neu') delete q.ph;
  else if (st === 'abbruch') {
    if (!isBest(q)) { S[kind] = L.filter(x => x !== q); umCarryDrop(kind, id); toast('Neues Bauteil gelöscht – Abbruch gibt es nur für Bestand.'); }
    else { S[kind] = L.filter(x => x !== q); A[kind].push(q); umCarry(S, A, kind, id); }
    ui.selWall = ui.selWall === id ? null : ui.selWall; ui.selOp = ui.selOp === id ? null : ui.selOp; ui.selObj = ui.selObj === id ? null : ui.selObj;
    if (kind === 'walls') { normalizeFree(); umMergeRooms(A); }
  }
  commit();
}
// nach Wandabbruch fallen Räume zusammen: einen behalten (Namen zusammengefasst), die anderen bis zur Wiederherstellung beiseitelegen
function umMergeRooms(A) {
  if (!isFree()) return; const seen = new Map();
  for (const r of HR().filter(q => q.poly)) {
    const k = r.f + '|' + polyArea(r.poly).toFixed(2) + '|' + polyCentroid(r.poly).map(v => v.toFixed(2)).join(); const keep = seen.get(k);
    if (!keep) { seen.set(k, r); continue; }
    keep.nm0 ??= keep.name; keep.name = (keep.name + ' + ' + r.name).slice(0, 60); S.rooms = S.rooms.filter(q => q !== r); A.rooms.push(r);
  }
}
// abhängige Teile mitnehmen: Öffnungen einer Wand, Räume und Einrichtung eines Nebengebäudes
function umCarry(from, to, kind, id) {
  const mv = (k, pred) => { const src = kind === k ? null : from[k]; if (!src) return; const sel = src.filter(pred); if (!sel.length) return; if (from === S) S[k] = S[k].filter(x => !pred(x)); else from[k] = from[k].filter(x => !pred(x)); (to[k] ||= []).push(...sel); };
  if (kind === 'walls') mv('ops', o => o.wall === id);
  if (kind === 'objects') { mv('rooms', r => r.b === id); mv('items', i => i.b === id); }
}
function umCarryDrop(kind, id) {
  if (kind === 'walls' && S.ops) S.ops = S.ops.filter(o => o.wall !== id);
  if (kind === 'objects') { S.rooms = S.rooms.filter(r => r.b !== id); S.items = S.items.filter(i => i.b !== id); }
}

// Knöpfe für die Karten der Bauteile
function phaseBtns(kind, q) {
  if (!umbauOn() || !q) return '';
  const st = umState(q), B = (v, l) => `<button class="sm ph ${st === v ? 'on' : ''}" data-ph="${kind}|${esc(q.id)}|${v}" style="--phc:${UM_COL[v]}">${l}</button>`;
  return `<div class="phrow"><span>Umbau</span>${B('bestand', 'Bestand')}${B('neu', 'Neu')}${B('abbruch', 'Abbruch')}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-ph]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const [k, id, st] = b.dataset.ph.split('|'); setPhase(k, id, st); }, true);

/* --- Geometrie für Pläne und 3D --- */
const umWallOf = id => S.walls.find(w => w.id === id) || S.umbau?.ab?.walls?.find(w => w.id === id);
// Öffnung als Rechteck im Grundriss (Weltkoordinaten) und Mittelpunkt mit Richtung
function umOpGeo(o) {
  const h = H();
  if (o.wall) { const w = umWallOf(o.wall); if (!w) return null; const P = wallPath(w), m = pathAt(P, o.pos), n = [-m.d[1], m.d[0]], t = w.t / 2 + .03;
    const c = [h.x + m.p[0], h.z + m.p[1]], d = m.d, a = V2.sub(c, V2.mul(d, o.w / 2)), b = V2.add(c, V2.mul(d, o.w / 2));
    return { c, d, t: w.t, poly: [V2.add(a, V2.mul(n, t)), V2.add(b, V2.mul(n, t)), V2.sub(b, V2.mul(n, t)), V2.sub(a, V2.mul(n, t))], wall: w }; }
  const s = o.side, X = h.x, Z = h.z, p0 = o.pos - o.w / 2, p1 = o.pos + o.w / 2, e = .03;
  const r = s === 'front' ? [X + p0, Z - e, X + p1, Z + T + e] : s === 'back' ? [X + p0, Z + h.d - T - e, X + p1, Z + h.d + e] : s === 'left' ? [X - e, Z + p0, X + T + e, Z + p1] : [X + h.w - T - e, Z + p0, X + h.w + e, Z + p1];
  return { c: [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], d: s === 'front' || s === 'back' ? [1, 0] : [0, 1], t: T, poly: [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]] };
}
const umWallQuads = w => { const h = H(), P = wallPath(w), t = w.t / 2, out = [];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = V2.dist(a, b); if (L < .01) continue; const d = V2.mul(V2.sub(b, a), 1 / L), n = [-d[1], d[0]];
    out.push([V2.add(a, V2.mul(n, t)), V2.add(b, V2.mul(n, t)), V2.sub(b, V2.mul(n, t)), V2.sub(a, V2.mul(n, t))].map(p => [h.x + p[0], h.z + p[1]])); }
  return out; };
const umWingPoly = q => { const h = H(), [a, b, c, d] = wingRect(q); return [[h.x + a, h.z + b], [h.x + c, h.z + b], [h.x + c, h.z + d], [h.x + a, h.z + d]]; };
const umObjPoly = o => o.poly ? o.poly : o.shape === 'oval' ? ovalP(o, 28) : corners(o);
// ist eine neue Öffnung ein Durchbruch in eine bestehende Wand?
const umDurch = o => !isBest(o) && (o.wall ? isBest(S.walls.find(w => w.id === o.wall)) : true);

// Planzeichen: f = Geschoss oder 'site' für den Lageplan
function umbauPrims(f) {
  if (!umbauOn()) return []; const out = [], A = umAb(), pl = (L, p) => out.push({ L, t: 'pl', p, c: 1 });
  const showAb = true;
  if (f === 'site') {
    for (const o of S.objects) if (!isBest(o) && !KINDS[o.k].plant && KINDS[o.k].g !== 'pflanze') pl('UMBAU_NEU_K', umObjPoly(o));
    if (!isFree()) for (const q of S.wings) if (!isBest(q)) pl('UMBAU_NEU_K', umWingPoly(q));
    if (showAb) { for (const o of A.objects) pl('UMBAU_ABBRUCH_K', umObjPoly(o)); if (!isFree()) for (const q of A.wings) pl('UMBAU_ABBRUCH_K', umWingPoly(q));
      for (const z of A.fences) if (z.pts.length > 1) out.push({ L: 'UMBAU_ABBRUCH_K', t: 'pl', p: z.closed ? [...z.pts, z.pts[0]] : z.pts }); }
    for (const z of S.fences) if (!isBest(z) && z.pts.length > 1) out.push({ L: 'UMBAU_NEU_K', t: 'pl', p: z.closed ? [...z.pts, z.pts[0]] : z.pts });
  } else {
    for (const w of S.walls) if (w.f === f && !isBest(w)) umWallQuads(w).forEach(p => pl('UMBAU_NEU', p));
    if (!isFree()) for (const q of S.wings) if (!isBest(q) && wingOnFloor(q, f)) pl('UMBAU_NEU_K', umWingPoly(q));
    for (const o of S.ops || []) if (o.f === f && umDurch(o)) { const g = umOpGeo(o); if (g) pl('UMBAU_NEU', g.poly); }
    if (showAb) {
      for (const w of A.walls) if (w.f === f) umWallQuads(w).forEach(p => pl('UMBAU_ABBRUCH', p));
      if (!isFree()) for (const q of A.wings) if (wingOnFloor(q, f)) pl('UMBAU_ABBRUCH_K', umWingPoly(q));
      for (const o of A.ops) if (o.f === f && !A.walls.some(w => w.id === o.wall)) { const g = umOpGeo(o); if (g) pl('UMBAU_ABBRUCH', g.poly); }
    }
  }
  if (out.length || f === 'site') out.push({ L: 'TEXT', t: 'tx', x: H().x, y: H().z - 2.6, s: 'Umbau: Bestand schwarz · Neu rot · Abbruch gelb', h: .3, a: 'l' });
  return out;
}

// 3D: durchscheinende Körper über neuen (rot) und abzubrechenden (gelb) Bauteilen
function buildUmbau() {
  if (!umbauOn() || umView() !== 'beide') return; const A = umAb(), h = H();
  const ghost = (col, op, L, Hh, D, x, y, z, ang, f) => { const m = new THREE.Mesh(boxG, mat(col, { transparent: true, opacity: op, depthWrite: false })); m.scale.set(L, Hh, D); m.position.set(x, y, z); m.rotation.y = ang || 0; m.renderOrder = 3; add(m, { deco: 1, umbau: 1, ...(f !== undefined ? { f } : {}) }); };
  const wallG = (w, col, op, grow) => { const P = wallPath(w), y0 = fy(w.f), Hh = fH(w.f);
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = V2.dist(a, b); if (L < .01) continue; ghost(col, op, L + grow, Hh + grow, w.t + grow, h.x + (a[0] + b[0]) / 2, y0 + Hh / 2, h.z + (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), w.f); } };
  const opG = (o, col, op) => { const g = umOpGeo(o); if (!g) return; ghost(col, op, o.w, o.h, g.t + .08, g.c[0], fy(o.f) + (o.sill || 0) + o.h / 2, g.c[1], -Math.atan2(g.d[1], g.d[0]), o.f); };
  const objG = (o, col, op, grow) => { const K = KINDS[o.k], Hh = K.g === 'flaeche' ? .06 : Math.max(.1, o.h || (K.g === 'bau' ? 2.6 : .4)), y = tY(o.x, o.z);
    if (o.poly) { const b = polyBox(o.poly); ghost(col, op, b[2] - b[0] + grow, Hh + grow, b[3] - b[1] + grow, (b[0] + b[2]) / 2, y + Hh / 2, (b[1] + b[3]) / 2); return; }
    ghost(col, op, o.w + grow, Hh + (K.g === 'bau' ? .8 : 0) + grow, o.d + grow, o.x, y + (Hh + (K.g === 'bau' ? .8 : 0)) / 2, o.z, -o.rot * RAD); };
  const wingG = (q, col, op, grow) => { const [a, b, c, d] = wingRect(q), Hh = q.floors * h.fh; ghost(col, op, c - a + grow, Hh + grow, d - b + grow, h.x + (a + c) / 2, fy(0) + Hh / 2, h.z + (b + d) / 2, 0, 0); };
  const wings = isFree() ? [] : S.wings, abW = isFree() ? [] : A.wings;
  for (const w of S.walls) if (!isBest(w)) wallG(w, UM_COL.neu, .32, .03);
  for (const q of wings) if (!isBest(q)) wingG(q, UM_COL.neu, .22, .05);
  for (const o of S.ops || []) if (umDurch(o)) opG(o, UM_COL.neu, .45);
  for (const o of S.objects) if (!isBest(o) && ['bau', 'anbau', 'wasser', 'flaeche', 'garten'].includes(KINDS[o.k].g)) objG(o, UM_COL.neu, .28, .05);
  for (const w of A.walls) wallG(w, UM_COL.abbruch, .65, 0);
  for (const q of abW) wingG(q, UM_COL.abbruch, .4, 0);
  for (const o of A.ops) if (!A.walls.some(w => w.id === o.wall)) opG(o, UM_COL.abbruch, .6);
  for (const o of A.objects) objG(o, UM_COL.abbruch, .45, 0);
}

/* --- Mengen und Kosten --- */
function umbauMeasures() {
  const A = umAb(), M = {}, add = (k, v) => { if (v > 0) M[k] = (M[k] || 0) + v; };
  add('abbruch_wand', A.walls.reduce((a, w) => a + pathLen(wallPath(w)) * fH(w.f), 0));
  add('zumauern', A.ops.filter(o => !A.walls.some(w => w.id === o.wall)).length);
  add('durchbruch', (S.ops || []).filter(umDurch).length);
  add('abbruch_bau', A.objects.filter(o => ['bau', 'anbau'].includes(KINDS[o.k].g)).reduce((a, o) => a + (o.poly ? objArea(o) : o.w * o.d), 0) + A.wings.reduce((a, q) => a + q.w * q.d * q.floors, 0));
  add('abbruch_teil', A.objects.filter(o => !['bau', 'anbau'].includes(KINDS[o.k].g)).length + A.fences.length);
  return M;
}
// Neues = geplanter Zustand minus Bestand, der bleibt; dazu Abbruch und Durchbrüche
function costMeasuresU() {
  const M1 = costMeasures(); if (!umbauOn()) return M1;
  const keepM = model; let M0;
  try { M0 = umSwap('bestand', () => { model = compute(); return costMeasures(); }); } finally { model = keepM; }
  const M = {}; for (const [k, v] of Object.entries(M1)) { const d = v - (M0[k] || 0); if (d > 1e-6) M[k] = d; }
  return Object.assign(M, umbauMeasures());
}

/* --- Seitenleiste --- */
function renderUmbau() {
  const el = $('#pUmbau'); if (!el) return;
  if (!umbauOn()) {
    el.innerHTML = `<p class="note" style="margin-top:0">Für Anbau, Aufstockung oder Umbau an einem bestehenden Haus: den heutigen Stand als Bestand festhalten und dann planen, was neu kommt und was wegfällt.</p>
      <button class="sm" id="umStart">Umbau planen – heutigen Stand als Bestand festhalten</button>`;
    $('#umStart').onclick = startUmbau; return;
  }
  const A = umAb(), v = umView(), cnt = k => [(S[k] || []).filter(isBest).length, (S[k] || []).filter(q => !isBest(q)).length, A[k].length];
  const rows = UM_KINDS.map(k => [k, ...cnt(k)]).filter(r => r[1] + r[2] + r[3]);
  const nm = (k, q) => k === 'walls' ? `${WALLK[q.k]?.n || 'Wand'} ${fname(q.f)}, ${fmt(pathLen(wallPath(q)))} m` : k === 'ops' ? `${OPKINDS[q.k]?.n || 'Öffnung'} ${fname(q.f)}, ${fmt(q.w)} m` : k === 'objects' ? q.name : k === 'wings' ? q.name : FENCES[q.t]?.n || 'Zaun';
  const abl = UM_KINDS.flatMap(k => A[k].filter(q => k !== 'ops' || !A.walls.some(w => w.id === q.wall)).map(q => `<div class="umab"><span style="flex:1">${esc(nm(k, q))}</span><button class="sm" data-ph="${k}|${esc(q.id)}|zurueck">Wiederherstellen</button></div>`)).join('');
  const um = umbauMeasures(), M = costMeasuresU(), cs = costs(S, M), umRows = cs.rows.filter(r => r.g === 'Umbau');
  el.innerHTML = `<div class="umleg"><span style="--c:${UM_COL.bestand}">Bestand</span><span style="--c:${UM_COL.neu}">Neu</span><span style="--c:${UM_COL.abbruch}">Abbruch</span></div>
    <div class="seg" role="group" aria-label="Ansicht">${UM_VIEWS.map(([k, l]) => `<button class="sm ${v === k ? 'on' : ''}" data-umv="${k}">${l}</button>`).join('')}</div>
    <p class="note">Bestand seit ${S.umbau.date ? new Date(S.umbau.date).toLocaleDateString('de-DE') : '–'}. Bauteil anklicken und in seiner Karte als Bestand, Neu oder Abbruch einstufen. Neu Gezeichnetes ist automatisch neu.${ui.umv === 'vor' ? ' <b>In „Vorher“ nur ansehen, nicht zeichnen.</b>' : ''}</p>
    ${rows.length ? `<table class="qty"><tr><th></th><th style="text-align:right">Bestand</th><th style="text-align:right">Neu</th><th style="text-align:right">Abbruch</th></tr>${rows.map(([k, b, n, a]) => `<tr><td>${UM_N[k]}</td><td style="text-align:right">${b}</td><td style="text-align:right">${n}</td><td style="text-align:right">${a}</td></tr>`).join('')}</table>` : ''}
    ${abl ? `<div class="h3">Abbruch</div>${abl}` : ''}
    ${umRows.length ? `<div class="h3">Umbauarbeiten</div><table class="qty">${umRows.map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${fmt(r.q, r.u === 'Stück' ? 0 : 1)} ${r.u}</td><td style="text-align:right">${eur(r.sum)}</td></tr>`).join('')}</table>` : ''}
    <p class="note">Geschätzte Kosten nur für Neues und Umbauarbeiten: <b>${eur(cs.total)}</b> (Details unter „Kosten“). ${um.durchbruch ? 'Wanddurchbrüche in tragenden Wänden brauchen eine Statik.' : ''}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" id="umEnd">Umbau abschließen</button></div>`;
  el.querySelectorAll('[data-umv]').forEach(b => b.onclick = () => { ui.umv = b.dataset.umv; saveUi(); renderUmbau(); build(); });
  $('#umEnd').onclick = endUmbau;
}
