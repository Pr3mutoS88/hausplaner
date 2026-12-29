/* ---------- Kamera / Modi ---------- */
const walk = { yaw: 0, pitch: 0, pos: new THREE.Vector3(), keys: {} };
const HINTS = {
  aussen: 'Ziehen: drehen · Rechtsklick: verschieben · Rad: zoomen',
  innen: 'Geschoss oben links wählen · Raum anklicken zum Bearbeiten',
  schnitt: 'Lage der Schnittebene unten einstellen · Erdreich wird mitgeschnitten',
  begehen: 'Ziehen: umsehen · W A S D oder Pfeile: gehen'
};
const TOOLHINT = {
  select: 'Raum, Möbel oder Steckdose ziehen: verschieben · Rand rechts/hinten: Raumgröße · R: drehen · Entf: löschen',
  siteselect: 'Ziehen: Haus, Gebäude, Fläche oder Zaun verschieben · Kante rechts/hinten: Größe · R: drehen · Entf: löschen',
  fence: 'Punkte anklicken · Doppelklick oder Enter: fertig · Klick auf ersten Punkt: geschlossen · Esc: abbrechen',
  gate: 'Auf einen Zaun klicken, um dort ein Tor zu setzen',
  draw: 'Rechteck über den Plan ziehen: neuer Raum',
  sitedraw: 'Rechteck ziehen: Hausumriss festlegen',
  move: 'Unterlage ziehen, bis sie zum Haus passt · Drehung in der Seitenleiste',
  calib: 'Zwei Punkte mit bekanntem Abstand anklicken, z. B. Enden einer Maßkette',
  opening: 'Auf eine Außenwand klicken: Fenster oder Tür setzen · vorhandene ziehen: verschieben · Entf: löschen',
  place: 'In den Grundriss klicken, um das Element zu setzen · Esc: fertig · Steckdosen und Schalter rasten an der Wand ein',
  area: 'Ecken der Gartenfläche anklicken · Klick auf den ersten Punkt oder Doppelklick beendet sie · Belag in der Seitenleiste unter Außenanlagen',
  wall: 'Punkte anklicken: Wandzug · Enden rasten ein, Winkel in 15°-Schritten · L: Länge eingeben · Doppelklick oder Enter: fertig · Klick auf ersten Punkt: geschlossen · Esc: abbrechen',
  arc: 'Drei Klicks: Anfang, Ende, dann einen Punkt auf dem Bogen',
  roomfind: 'In eine von Wänden umschlossene Fläche klicken: Raum anlegen',
  asbuilt: 'Verlauf der verlegten Leitung anklicken · Doppelklick oder Enter: fertig · danach Tiefe und Datum eintragen'
};
function setMode(m, keepCam) {
  ui.mode = m; document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  if (m !== 'grundriss') ui.site = false;
  const h = H(), cx = h.x + h.w / 2, cz = h.z + h.d / 2, s = secS(), fi = typeof ui.f === 'number' ? ui.f : 0;
  cam = m === 'grundriss' ? ocam : pcam; ctl.enabled = m !== 'grundriss' && m !== 'begehen';
  if (!keepCam) {
    if (m === 'aussen') { pcam.position.copy(Wv(h.x - 12, 13, h.z - 15)); ctl.target.copy(Wv(cx, 2, cz)); }
    if (m === 'innen') { const b = curBld(), tx = b ? b.x : cx, tz = b ? b.z : cz, z0 = b ? b.z - b.d / 2 : h.z; pcam.position.copy(Wv(tx - 6, fy(fi) + 14, z0 - 9)); ctl.target.copy(Wv(tx, fy(fi), tz)); }
    if (m === 'schnitt') { const ty = (hTop() - 3) / 2, d = Math.max(26, (h.z + h.d - STREET0) * 1.25); if (ui.axis === 'x') { pcam.position.copy(Wv(s + d, ty + 2, (STREET0 + h.z + h.d) / 2)); ctl.target.copy(Wv(s, ty, (STREET0 + h.z + h.d) / 2)); } else { pcam.position.copy(Wv(cx, ty + 2, s - d)); ctl.target.copy(Wv(cx, ty, s)); } }
    if (m === 'begehen') { walk.pos.copy(Wv(cx, fy(fi) + 1.65, cz)); walk.yaw = 0; walk.pitch = 0; }
  }
  ctl.maxPolarAngle = m === 'schnitt' || m === 'begehen' ? Math.PI * .9 : Math.PI * .495;
  $('#walk').style.display = m === 'begehen' ? 'grid' : 'none';
  renderFloors(); renderTools(); build(); resize(); save();
}
function setHint() { $('#hint').textContent = ui.mode === 'grundriss' ? TOOLHINT[(ui.site && (ui.tool === 'select' || ui.tool === 'draw') ? 'site' : '') + ui.tool] || '' : HINTS[ui.mode]; }
const curBld = () => ui.bld && S.objects.find(o => o.id === ui.bld && KINDS[o.k].rooms);

function resize() {
  const w = view.clientWidth, h = view.clientHeight; if (!w || !h || !S) return; // vor dem Laden des Projekts noch nichts zu tun
  renderer.setSize(w, h); lab.setSize(w, h); pcam.aspect = w / h; pcam.updateProjectionMatrix(); invalidate();
  const hh = H(), P = S.plot, a = w / h;
  const b = !ui.site && curBld();
  const hb = houseBox(), sz = ui.site ? Math.max(P.w, P.d + 9) / 2 + 2 : b ? Math.max(b.w, b.d) / 2 + 1.5 : Math.max(hb[2] - hb[0], hb[3] - hb[1]) / 2 + 1.5;
  let hw = sz * a, hv = sz; if (a < 1) { hw = sz; hv = sz / a; }
  Object.assign(ocam, { left: -hw, right: hw, top: hv, bottom: -hv }); ocam.updateProjectionMatrix();
  const cx = ui.site ? P.w / 2 : b ? b.x : hh.x + (hb[0] + hb[2]) / 2, cz = ui.site ? (P.d - 9) / 2 : b ? b.z : hh.z + (hb[1] + hb[3]) / 2, y = ui.site ? 0 : fy(ui.f);
  ocam.up.set(0, 0, -1); ocam.position.copy(Wv(cx, y + 60, cz)); ocam.lookAt(Wv(cx, y, cz));
}
new ResizeObserver(resize).observe(view);

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  if (ui.mode === 'begehen') {
    const k = walk.keys, sp = 2.2 * dt, fw = new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw)), rt = new THREE.Vector3(Math.cos(walk.yaw), 0, -Math.sin(walk.yaw));
    if (k.f) walk.pos.addScaledVector(fw, sp); if (k.b) walk.pos.addScaledVector(fw, -sp); if (k.r) walk.pos.addScaledVector(rt, sp); if (k.l) walk.pos.addScaledVector(rt, -sp);
    pcam.position.copy(walk.pos); pcam.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
    if (k.f || k.b || k.l || k.r || drag?.walk) needRender = true;
  } else if (ctl.enabled) ctl.update();
  if (ui.flow && !reduceMotion && !document.hidden && Object.keys(flowMeshes).length) { stepFlow(clock.elapsedTime); needRender = true; }
  if (!needRender || document.hidden) return;
  needRender = false;
  renderer.render(scene, cam); lab.render(scene, cam);
}
ctl.addEventListener('change', invalidate);
document.addEventListener('visibilitychange', invalidate);

/* ---------- Grundriss-Werkzeuge ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const toNdc = e => { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); };
const planeY = () => ui.site ? .1 : fy(ui.f) + .05;
const groundAt = e => { toNdc(e); ray.setFromCamera(ndc, cam); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY()), p)) return null; return { x: p.x, z: -p.z }; };
const snap = v => Math.round(v * 4) / 4;
const levelUnderlays = () => S.underlays.filter(u => u.on !== false && u.f === (ui.site ? 'site' : ui.f));
let drag = null, down = null, raf = 0, calib = [], draft = null, hover = null;
const rebuildSoon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; build(); }); };

function drawFx() {
  fx.traverse(o => { o.material?.dispose(); if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); });
  fx.clear(); invalidate(); const y = planeY() + .05;
  calib.forEach(p => { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); m.position.set(p.x, y, p.z); m.scale.setScalar(.12 * Math.max(1, (ocam.right - ocam.left) / 20)); fx.add(m); });
  if (calib.length === 2) fx.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(calib.map(p => new THREE.Vector3(p.x, y, p.z))), new THREE.LineBasicMaterial({ color: '#ff5a1f' })));
  if (draft) {
    const wd = draft.kind === 'wall' || draft.kind === 'arc', dy = wd ? y + .3 : .25;
    let pts = [...draft.pts, ...(hover ? [hover] : [])];
    if (draft.kind === 'arc' && pts.length === 3) pts = wallPath({ a: pts[0], b: pts[1], m: pts[2] });
    if (pts.length > 1) fx.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], dy, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })));
    draft.pts.forEach((p, i) => { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: i ? '#ff5a1f' : '#ffffff', depthTest: false })); m.position.set(p[0], dy, p[1]); m.scale.setScalar(.18); fx.add(m); });
    if (draft.kind === 'wall' && hover && draft.pts.length) { const p = draft.pts.at(-1); $('#hint').textContent = `Länge ${fmt(Math.hypot(hover[0] - p[0], hover[1] - p[1]))} m · Richtung ${Math.round(((Math.atan2(hover[1] - p[1], hover[0] - p[0]) * 180 / Math.PI) + 360) % 360)}° · L: Maß eingeben · Doppelklick oder Enter: fertig · Shift: ohne Winkelraster`; }
  }
}
// Bearbeitungsraum im Grundriss: Haupthaus (Geschoss ui.f) oder ein Nebengebäude mit Räumen
function space() {
  const o = curBld();
  if (o) { const bf = Math.min(ui.f || 0, (o.floors || 1) - 1); return { b: o.id, f: Math.max(0, bf), w: o.w, d: o.d, toL: (X, Z) => { const [lx, lz] = w2o(o, X, Z); return [lx + o.w / 2, lz + o.d / 2]; }, rooms: () => S.rooms.filter(r => r.b === o.id && (r.f || 0) === Math.max(0, bf)) }; }
  const h = H(), bb = houseBox(); return { b: null, f: ui.f, w: h.w, d: h.d, x0: bb[0], z0: bb[1], x1: bb[2], z1: bb[3], toL: (X, Z) => [X - h.x, Z - h.z], rooms: () => HR().filter(r => r.f === ui.f) };
}
// Punkt im Lageplan einrasten: 25-cm-Raster, Grundstücksecken und -grenzen
function snapPt(g) {
  const P = S.plot; let x = snap(g.x), z = snap(g.z);
  if (Math.abs(g.x) < .4) x = 0; if (Math.abs(g.x - P.w) < .4) x = P.w; if (Math.abs(g.z) < .4) z = 0; if (Math.abs(g.z - P.d) < .4) z = P.d;
  return [x, z];
}
// Was liegt im Lageplan unter dem Mauszeiger?
function siteHit(g) {
  const h = H(), objs = [...S.objects].reverse(), order = ['bau', 'wasser', 'pflanze'];
  for (const grp of order) for (const o of objs.filter(q => KINDS[q.k].g === grp)) if (inside(o, g.x, g.z, .3)) {
    const [lx, lz] = w2o(o, g.x, g.z); let mode = 'move';
    if (grp !== 'pflanze') { const rx = Math.abs(lx - o.w / 2) < .35, rz = Math.abs(lz - o.d / 2) < .35; mode = rx && rz ? 'rxz' : rx ? 'rx' : rz ? 'rz' : 'move'; }
    return { o, mode };
  }
  let best = null;
  for (const f of S.fences) {
    const vi = f.pts.findIndex(p => Math.hypot(p[0] - g.x, p[1] - g.z) < .5);
    if (vi >= 0 && ui.selObj === f.id) return { f, vi };
    const ht = fenceHit(f, g.x, g.z); if (ht && ht.d < .35 && (!best || ht.d < best.d)) best = { f, vi: -1, d: ht.d };
  }
  if (best) return best;
  if (g.x >= h.x && g.x <= h.x + h.w && g.z >= h.z && g.z <= h.z + h.d) return { house: 1 };
  for (const o of objs.filter(q => KINDS[q.k].g === 'flaeche')) if (inside(o, g.x, g.z, .2)) {
    const [lx, lz] = w2o(o, g.x, g.z), rx = Math.abs(lx - o.w / 2) < .35, rz = Math.abs(lz - o.d / 2) < .35;
    return { o, mode: rx && rz ? 'rxz' : rx ? 'rx' : rz ? 'rz' : 'move' };
  }
  return null;
}
function finishFence(closed) {
  const pts = draft.pts.filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .05), kind = draft.kind;
  draft = null; hover = null; drawFx();
  if (kind === 'asbuilt') return finishAsbuilt(pts);
  if (kind === 'area') return finishArea(pts);
  if (pts.length < 2) return;
  push(); const f = newFence(pts, ui.fenceType || 'doppelstab', { closed: closed && pts.length > 2 }); S.fences.push(f); ui.selObj = f.id; ui.tool = 'select';
  commit(); toast(`Zaun mit ${fmt(fenceLength(f), 1)} m angelegt.`);
}
async function finishAsbuilt(pts) {
  if (!pts.length) return;
  const r = await ask('Verlegte Leitung einmessen', `<div class="g2"><label class="f">Leitung<select name="m">${Object.entries(MED).map(([k, m]) => `<option value="${k}">${m.n}</option>`).join('')}</select></label><label class="f">Bezeichnung<input name="n" placeholder="z. B. Hausanschluss Wasser" autofocus></label>
    <label class="f">Tiefe unter Gelände (m)<input name="t" type="number" step="0.05" min="0" max="8" value="0.8"></label><label class="f">Datum<input name="dt" type="date" value="${today()}"></label></div>
    <label class="f">Notiz<textarea name="nt" rows="2" placeholder="Material, Schutzrohr, Warnband, Besonderheiten"></textarea></label><p class="note" style="margin:0">${pts.length} Punkt${pts.length > 1 ? 'e' : ''}, ${fmt(polyLen(pts), 1)} m. Fotos ordnest du danach unter „Pläne und Fotos“ zu.</p>`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]]);
  if (!r) return;
  push(); const a = { id: uid('b'), m: r.m, name: (r.n || '').trim() || MED[r.m].n, date: r.dt || '', depth: clamp(parseFloat(String(r.t).replace(',', '.')) || 0, 0, 8), note: r.nt || '', pts };
  S.asbuilt.push(a); ui.selAsb = a.id; ui.tool = 'select'; commit(); $('#dAsb').open = true; toast('Bestandsleitung gespeichert.');
}
async function addGateAt(g) {
  let best = null; for (const f of S.fences) { const ht = fenceHit(f, g.x, g.z); if (ht && (!best || ht.d < best.d)) best = { ...ht, f }; }
  if (!best || best.d > .8) return toast('Dort ist kein Zaun – bitte näher an den Zaun klicken.');
  const r = await ask('Tor setzen', `${Object.entries(GATES).map(([k, [n, w]], i) => `<label class="opt"><input type="radio" name="k" value="${k}" ${i ? '' : 'checked'}><span><b>${n}</b> · ${fmt(w)} m</span></label>`).join('')}<label class="f">Breite in m (leer = Standard)<input name="w" type="number" step="0.1" min="0.6" max="8"></label>`, [['Abbrechen', ''], ['Tor setzen', 'ok', 1]]);
  if (!r) return;
  const w = parseFloat(String(r.w).replace(',', '.')) || GATES[r.k][1];
  push(); best.f.gates.push({ s: best.s, pos: clamp(best.pos, w / 2, best.L - w / 2), w: Math.min(w, best.L), k: r.k }); ui.selObj = best.f.id; commit();
}
// Fenster und Türen von „automatisch“ auf eine bearbeitbare Liste umstellen
function ensureOps() {
  if (S.ops) return; S.ops = [];
  for (const f of FL()) for (const side of ['front', 'back', 'left', 'right']) for (const o of autoOpenings(side, f)) S.ops.push({ id: uid('w'), f, side, k: o.door ? 'tuer' : 'fenster', pos: (o.a + o.b) / 2, w: o.b - o.a, h: o.y1 - o.y0, sill: o.y0 });
}
const sideLen = side => side === 'front' || side === 'back' ? H().w : H().d;
// Nächste Außenwand zu einem Punkt im Haus (lokal): Seite, Lage entlang der Wand, Abstand
function nearSide(lx, lz) {
  const h = H(), c = [['front', Math.abs(lz), lx], ['back', Math.abs(lz - h.d), lx], ['left', Math.abs(lx), lz], ['right', Math.abs(lx - h.w), lz]].sort((a, b) => a[1] - b[1])[0];
  return { side: c[0], d: c[1], pos: c[2] };
}
// Elemente an Wände anlegen: Steckdosen und Schalter an die nächste Raumwand, Türen in die nächste Raumkante
function snapItem(it, rooms) {
  const L = LIB[it.k];
  if (isFree() && !it.b && (isWallMount(it) || it.k === 'innentuer')) {
    let best = null; for (const w of wallsOf(it.f)) { const d = wallDist(w, it.x, it.z); if (!best || d.d < best.d.d) best = { w, d }; }
    if (!best || best.d.d > 1.2) return; const { w, d } = best, P = wallPath(w), at = pathAt(P, d.s), nrm0 = [-at.d[1], at.d[0]], side = Math.sign((it.x - at.p[0]) * nrm0[0] + (it.z - at.p[1]) * nrm0[1]) || 1, nrm = V2.mul(nrm0, side);
    if (it.k === 'innentuer') { const Lw = pathLen(P), s = clamp(d.s, it.w / 2 + .05, Lw - it.w / 2 - .05), q = pathAt(P, s); it.x = q.p[0]; it.z = q.p[1]; it.rot = Math.round(Math.atan2(q.d[1], q.d[0]) * 180 / Math.PI); return; }
    const q = V2.add(at.p, V2.mul(nrm, w.t / 2 + .015)); it.x = q[0]; it.z = q[1]; it.rot = Math.round(Math.atan2(nrm[0], -nrm[1]) * 180 / Math.PI); return;
  }
  if (isWallMount(it)) {
    const rm = roomAt(rooms, it.x, it.z, .3) || rooms[0]; if (!rm) return;
    const e = [[Math.abs(it.z - rm.z), 180], [Math.abs(it.x - rm.x - rm.w), -90], [Math.abs(it.z - rm.z - rm.d), 0], [Math.abs(it.x - rm.x), 90]].sort((a, b) => a[0] - b[0])[0];
    it.rot = e[1]; if (e[1] === 180) it.z = rm.z + .07; else if (e[1] === 0) it.z = rm.z + rm.d - .07; else if (e[1] === 90) it.x = rm.x + .07; else it.x = rm.x + rm.w - .07;
    it.x = clamp(it.x, rm.x + .07, rm.x + rm.w - .07); it.z = clamp(it.z, rm.z + .07, rm.z + rm.d - .07);
  } else if (it.k === 'innentuer') {
    let best = null;
    for (const rm of rooms) for (const [hor, line, a, b] of [[1, rm.z, rm.x, rm.x + rm.w], [1, rm.z + rm.d, rm.x, rm.x + rm.w], [0, rm.x, rm.z, rm.z + rm.d], [0, rm.x + rm.w, rm.z, rm.z + rm.d]]) {
      const c = hor ? it.x : it.z, dd = Math.abs((hor ? it.z : it.x) - line); if (c < a - .3 || c > b + .3) continue;
      if (!best || dd < best.dd) best = { hor, line, a, b, dd };
    }
    if (best && best.dd < .8) { it.rot = best.hor ? 0 : 90; if (best.hor) { it.z = best.line; it.x = clamp(it.x, best.a + it.w / 2 + .05, best.b - it.w / 2 - .05); } else { it.x = best.line; it.z = clamp(it.z, best.a + it.w / 2 + .05, best.b - it.w / 2 - .05); } }
  }
  void L;
}
const spaceItems = sp => S.items.filter(i => (i.b || null) === (sp.b || null) && (sp.b || i.f === sp.f));
function itemHit(sp, lx, lz) {
  let best = null;
  for (const it of spaceItems(sp)) {
    const small = LIB[it.k].g === 'elektro', b = itemBox(it), tol = small ? .2 : .05;
    if (lx >= b[0] - tol && lx <= b[2] + tol && lz >= b[1] - tol && lz <= b[3] + tol) { const a = small ? 0 : (b[2] - b[0]) * (b[3] - b[1]); if (!best || a < best.a) best = { it, a }; }
  }
  return best?.it || null;
}
function opHit(lx, lz) {
  if (isFree()) return curBld() ? null : freeOpHit(lx, lz);
  if (!S.ops || curBld()) return null; const ns = nearSide(lx, lz); if (ns.d > .6) return null;
  return S.ops.find(o => o.f === ui.f && o.side === ns.side && ns.pos >= o.pos - o.w / 2 - .1 && ns.pos <= o.pos + o.w / 2 + .1) || null;
}
function selectItem(id) { ui.selItem = id; ui.selOp = null; renderAus(); build(); if (id) { $('#dAus').open = true; document.querySelector('#pAus .selcard')?.scrollIntoView({ block: 'nearest' }); } }
function pickAt(e) {
  toNdc(e); ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObjects([...pickables, ...objPick].filter(p => { let o = p; while (o && o !== world) { if (!o.visible) return false; o = o.parent; } return true; }))[0];
  if (!hit) return null; let o = hit.object;
  if (o.userData.item2) return { item: o.userData.item2 };
  if (o.userData.room) return { room: o.userData.room };
  if (o.userData.fence) return { fence: o.userData.fence };
  while (o && o !== world) { if (o.userData.obj) return { obj: o.userData.obj }; if (o.userData.fence) return { fence: o.userData.fence }; o = o.parent; }
  return null;
}
function selectObj(id, scroll = true) {
  ui.selObj = id; renderSite(); build();
  if (id && scroll) { $('#dSite').open = true; document.querySelector(`[data-oid="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
}
async function finishCalib() {
  const [a, b] = calib, dm = Math.hypot(b.x - a.x, b.z - a.z), us = levelUnderlays(), u = us[us.length - 1];
  if (!u) { calib = []; drawFx(); return toast('Auf dieser Ebene liegt keine Unterlage.'); }
  const r = await ask('Maßstab festlegen', `<p style="margin:0">Abstand der beiden Punkte im Modell: <b>${fmt(dm)} m</b></p><label class="f">Tatsächlicher Abstand laut Plan (m)<input name="d" type="number" step="0.01" min="0.1" autofocus required></label>`);
  calib = []; drawFx();
  const real = r ? parseFloat(String(r.d).replace(',', '.')) : 0; if (!real || dm < .01) return;
  push(); const k = real / dm;
  u.x = a.x + (u.x - a.x) * k; u.z = a.z + (u.z - a.z) * k; u.w *= k;
  ui.tool = 'move'; commit(); toast(`Maßstab gesetzt (Faktor ${fmt(k, 3)}). Jetzt die Unterlage passend verschieben.`);
}

renderer.domElement.addEventListener('pointerdown', e => {
  down = { x: e.clientX, y: e.clientY };
  if (ui.mode === 'begehen') { drag = { walk: 1, x: e.clientX, y: e.clientY, yaw: walk.yaw, pitch: walk.pitch }; renderer.domElement.setPointerCapture(e.pointerId); return; }
  if (ui.mode !== 'grundriss') return;
  const g = groundAt(e); if (!g) return; const h = H(), tool = ui.tool;
  if (tool === 'calib') { calib.push(g); drawFx(); if (calib.length === 2) finishCalib(); return; }
  if (tool === 'move') { const us = levelUnderlays(); if (!us.length) return toast('Auf dieser Ebene liegt keine Unterlage.'); push(); const u = us[us.length - 1]; drag = { under: u, g, o: { x: u.x, z: u.z } }; }
  else if (!ui.site && tool === 'place' && LIB[ui.placeK]) {
    const sp = space(), [l0, m0] = sp.toL(g.x, g.z), it = newItem(ui.placeK, sp.f, sp.b, clamp(Math.round(l0 * 20) / 20, sp.x0 ?? 0, sp.x1 ?? sp.w), clamp(Math.round(m0 * 20) / 20, sp.z0 ?? 0, sp.z1 ?? sp.d));
    snapItem(it, sp.rooms()); push(); S.items.push(it); ui.selItem = it.id; commit(); return;
  }
  else if (!ui.site && !curBld() && isFree() && (tool === 'wall' || tool === 'arc')) {
    const prev = draft?.pts.at(-1), p = snapWallPt(g.x - h.x, g.z - h.z, tool === 'wall' && prev ? [prev[0] - h.x, prev[1] - h.z] : null, e.shiftKey), pw = [p[0] + h.x, p[1] + h.z];
    if (!draft) draft = { pts: [], kind: tool };
    if (tool === 'arc') { if (e.detail >= 2) return; draft.pts.push(pw); if (draft.pts.length === 3) finishArc(); else drawFx(); return; }
    if (draft.pts.length > 2 && (V2.dist(pw, draft.pts[0]) < .3 || V2.dist([g.x, g.z], draft.pts[0]) < .4)) return finishWalls(true);
    if (e.detail >= 2 && draft.pts.length >= 2) return finishWalls(false);
    draft.pts.push(pw); drawFx(); return;
  }
  else if (!ui.site && !curBld() && isFree() && tool === 'roomfind') { addRoomAt(g.x - h.x, g.z - h.z); return; }
  else if (!ui.site && !curBld() && isFree() && tool === 'opening') {
    const lx = g.x - h.x, lz = g.z - h.z, hit = freeOpHit(lx, lz);
    if (hit) { push(); ui.selOp = hit.id; ui.selItem = null; ui.selWall = null; drag = { op: hit, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const wh = wallHit(lx, lz); if (!wh) return toast('Bitte auf eine Wand klicken.');
    const K = ui.opK || 'fenster', D = OPKINDS[K], L = pathLen(wallPath(wh.w)); if (L < D.w + .3) return toast('Die Wand ist zu kurz für dieses Element.');
    push(); S.ops ||= []; const o = { id: uid('w'), f: ui.f, side: null, wall: wh.w.id, k: K, w: D.w, h: D.h, sill: D.sill, pos: clamp(Math.round(wh.s * 20) / 20, D.w / 2 + .1, L - D.w / 2 - .1) };
    S.ops.push(o); ui.selOp = o.id; ui.selItem = null; commit(); return;
  }
  else if (!ui.site && tool === 'opening' && !curBld()) {
    const h = H(), lx = g.x - h.x, lz = g.z - h.z, hit = opHit(lx, lz);
    if (hit) { push(); ui.selOp = hit.id; ui.selItem = null; drag = { op: hit, pos0: hit.pos, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const ns = nearSide(lx, lz); if (ns.d > 1) return toast('Bitte auf oder nahe an eine Außenwand klicken.');
    if (ui.f < 0 && (ui.opK || 'fenster') !== 'fenster' && sideGround(ns.side) > .2) return toast('Hier liegt die Kellerwand im Erdreich – Türen nur an freiliegenden Wänden.');
    push(); ensureOps(); const o = newOp(ui.f, ns.side, 0, ui.opK || 'fenster'); o.pos = clamp(Math.round(ns.pos * 20) / 20, o.w / 2 + .2, sideLen(ns.side) - o.w / 2 - .2); if (ui.f < 0) { o.sill = Math.min(o.sill, 1.6); o.h = Math.min(o.h, .8); o.sill = fH(-1) - SL - .3 - o.h; }
    S.ops.push(o); ui.selOp = o.id; ui.selItem = null; commit(); return;
  }
  else if (ui.site && (tool === 'fence' || tool === 'asbuilt' || tool === 'area')) {
    const p = snapPt(g);
    if (!draft) draft = { pts: [], kind: tool };
    if (draft.pts.length > 2 && Math.hypot(p[0] - draft.pts[0][0], p[1] - draft.pts[0][1]) < .5) return finishFence(true);
    if (e.detail >= 2 && draft.pts.length >= 2) return finishFence(false);
    draft.pts.push(p); drawFx(); return;
  }
  else if (ui.site && tool === 'gate') { addGateAt(g); return; }
  else if (tool === 'draw') {
    push();
    if (ui.site) { drag = { house: 1, draw: 1, g }; }
    else { const sp = space(), [l0, m0] = sp.toL(g.x, g.z), lx = clamp(snap(l0), sp.x0 ?? 0, sp.x1 ?? sp.w), lz = clamp(snap(m0), sp.z0 ?? 0, sp.z1 ?? sp.d); const r = { id: uid('r'), f: sp.f, ...(sp.b ? { b: sp.b } : {}), name: 'Raum', type: 'wohnen', x: lx, z: lz, w: .25, d: .25 }; S.rooms.push(r); ui.sel = r.id; drag = { draw: 1, r, x0: lx, z0: lz, sp }; }
  } else if (ui.site) {
    const pvi = S.plot.poly ? S.plot.poly.findIndex(p => Math.hypot(p[0] - g.x, p[1] - g.z) < .6) : -1;
    if (pvi >= 0) { push(); ui.selPv = pvi; drag = { pv: pvi }; build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    if (ui.selPv != null) ui.selPv = null;
    const hit = siteHit(g);
    if (!hit) { if (ui.selObj) selectObj(null, false); return; }
    push();
    if (hit.house) drag = { house: 1, g, o: { x: h.x, z: h.z } };
    else if (hit.f) { drag = hit.vi >= 0 ? { fence: hit.f, vi: hit.vi } : { fence: hit.f, g, o: hit.f.pts.map(p => [...p]) }; if (ui.selObj !== hit.f.id) selectObj(hit.f.id); }
    else { drag = { obj: hit.o, mode: hit.mode, g, o0: { ...hit.o } }; if (ui.selObj !== hit.o.id) selectObj(hit.o.id); }
  } else {
    const sp = space(), [lx, lz] = sp.toL(g.x, g.z), rs = sp.rooms(); let hit = null, mode = 'move';
    const ih = itemHit(sp, lx, lz);
    if (ih) { push(); if (ui.selItem !== ih.id) { ui.selItem = ih.id; ui.selOp = null; renderAus(); } drag = { item: ih, lx, lz, o: { x: ih.x, z: ih.z }, sp }; build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const oh = !sp.b && opHit(g.x - H().x, g.z - H().z);
    if (oh) { push(); ui.selOp = oh.id; ui.selItem = null; drag = { op: oh, pos0: oh.pos, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    if (isFree() && !sp.b) {
      const wh = wallHit(lx, lz);
      if (wh) { const w = wh.w, P = [lx, lz], end = V2.dist(w.a, P) < .35 ? 'a' : V2.dist(w.b, P) < .35 ? 'b' : w.m && V2.dist(w.m, P) < .35 ? 'm' : null;
        push(); ui.selWall = w.id; ui.sel = null; ui.selItem = ui.selOp = null; drag = { wall: w, end, lx, lz, o: JSON.parse(JSON.stringify(wallsOf(w.f))) }; renderRooms(); renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
      if (ui.selWall) ui.selWall = null;
      const r = rs.find(q => roomHas(q, lx, lz)); ui.sel = r?.id || null; if (ui.selItem || ui.selOp) { ui.selItem = null; ui.selOp = null; renderAus(); } renderRooms(); renderPhotos(); build(); return;
    }
    if (ui.selItem || ui.selOp) { ui.selItem = null; ui.selOp = null; renderAus(); }
    for (const r of rs) { const nx = Math.abs(lx - (r.x + r.w)) < .3 && lz > r.z && lz < r.z + r.d, nz = Math.abs(lz - (r.z + r.d)) < .3 && lx > r.x && lx < r.x + r.w; if (nx || nz) { hit = r; mode = nx && nz ? 'rxz' : nx ? 'rx' : 'rz'; break; } }
    if (!hit) hit = rs.find(r => lx >= r.x && lx <= r.x + r.w && lz >= r.z && lz <= r.z + r.d);
    if (!hit) { ui.sel = null; renderRooms(); renderPhotos(); build(); return; }
    push(); ui.sel = hit.id; drag = { r: hit, mode, lx, lz, o: { ...hit }, sp }; renderRooms(); renderPhotos();
  }
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag) {
    if (draft && ui.mode === 'grundriss') { const g = groundAt(e); if (g) { const h = H(), pv = draft.pts.at(-1); if (draft.kind === 'wall' || draft.kind === 'arc') { const p = snapWallPt(g.x - h.x, g.z - h.z, draft.kind === 'wall' && pv ? [pv[0] - h.x, pv[1] - h.z] : null, e.shiftKey); hover = [p[0] + h.x, p[1] + h.z]; } else hover = snapPt(g); drawFx(); } }
    return;
  }
  if (drag.walk) { walk.yaw = drag.yaw - (e.clientX - drag.x) * .005; walk.pitch = clamp(drag.pitch - (e.clientY - drag.y) * .005, -1.2, 1.2); return; }
  const g = groundAt(e); if (!g) return; const h = H(); drag.moved = true;
  if (drag.pv != null) { S.plot.poly[drag.pv] = snapPt(g).map(v => Math.max(0, v)); }
  else if (drag.wall) dragWall(drag, g.x - h.x, g.z - h.z, e.shiftKey);
  else if (drag.under) { drag.under.x = drag.o.x + g.x - drag.g.x; drag.under.z = drag.o.z + g.z - drag.g.z; }
  else if (drag.item) {
    const it = drag.item, [lx, lz] = drag.sp.toL(g.x, g.z), st = LIB[it.k].g === 'moebel' || it.k === 'treppe' ? .05 : .05;
    it.x = Math.round((drag.o.x + lx - drag.lx) / st) * st; it.z = Math.round((drag.o.z + lz - drag.lz) / st) * st; snapItem(it, drag.sp.rooms());
  }
  else if (drag.op && drag.op.wall) { const o = drag.op, w = S.walls.find(q => q.id === o.wall); if (w) { const L = pathLen(wallPath(w)); o.pos = clamp(Math.round(wallDist(w, g.x - h.x, g.z - h.z).s * 20) / 20, o.w / 2 + .1, L - o.w / 2 - .1); } }
  else if (drag.op) { const o = drag.op, along = o.side === 'front' || o.side === 'back' ? g.x - drag.g.x : g.z - drag.g.z; o.pos = clamp(Math.round((drag.pos0 + along) * 20) / 20, o.w / 2 + .15, sideLen(o.side) - o.w / 2 - .15); }
  else if (drag.house && drag.draw) { const x0 = snap(Math.min(drag.g.x, g.x)), z0 = snap(Math.min(drag.g.z, g.z)); h.x = Math.max(0, x0); h.z = Math.max(0, z0); h.w = Math.max(4, snap(Math.abs(g.x - drag.g.x))); h.d = Math.max(4, snap(Math.abs(g.z - drag.g.z))); ui.s = null; }
  else if (drag.house) { h.x = snap(drag.o.x + g.x - drag.g.x); h.z = snap(drag.o.z + g.z - drag.g.z); ui.s = null; }
  else if (drag.fence) {
    if (drag.vi >= 0 && drag.vi !== undefined) drag.fence.pts[drag.vi] = snapPt(g);
    else { const dx = snap(g.x - drag.g.x), dz = snap(g.z - drag.g.z); drag.fence.pts = drag.o.map(p => [p[0] + dx, p[1] + dz]); }
  }
  else if (drag.obj) {
    const o = drag.obj, o0 = drag.o0, dx = g.x - drag.g.x, dz = g.z - drag.g.z, c = Math.cos(o0.rot * RAD), sn = Math.sin(o0.rot * RAD);
    if (drag.mode === 'move') { o.x = snap(o0.x + dx); o.z = snap(o0.z + dz); }
    else {
      const dl = dx * c + dz * sn, dm = -dx * sn + dz * c; let ox = o0.x, oz = o0.z;
      if (drag.mode.includes('x')) { o.w = Math.max(.5, snap(o0.w + dl)); const dw = (o.w - o0.w) / 2; ox += dw * c; oz += dw * sn; }
      if (drag.mode === 'rz' || drag.mode === 'rxz') { o.d = Math.max(.5, snap(o0.d + dm)); const dd = (o.d - o0.d) / 2; ox -= dd * sn; oz += dd * c; }
      o.x = ox; o.z = oz;
    }
  }
  else if (drag.draw) { const [l0, m0] = drag.sp.toL(g.x, g.z), lx = clamp(snap(l0), drag.sp.x0 ?? 0, drag.sp.x1 ?? drag.sp.w), lz = clamp(snap(m0), drag.sp.z0 ?? 0, drag.sp.z1 ?? drag.sp.d), r = drag.r; r.x = Math.min(drag.x0, lx); r.z = Math.min(drag.z0, lz); r.w = Math.max(.25, Math.abs(lx - drag.x0)); r.d = Math.max(.25, Math.abs(lz - drag.z0)); }
  else {
    const sp = drag.sp, [lx, lz] = sp.toL(g.x, g.z), dx = lx - drag.lx, dz = lz - drag.lz, r = drag.r, o = drag.o;
    if (drag.mode === 'move') { r.x = snap(clamp(o.x + dx, sp.x0 ?? 0, (sp.x1 ?? sp.w) - r.w)); r.z = snap(clamp(o.z + dz, sp.z0 ?? 0, (sp.z1 ?? sp.d) - r.d)); }
    if (drag.mode.includes('x')) r.w = Math.max(1, snap(clamp(o.w + dx, 1, (sp.x1 ?? sp.w) - r.x)));
    if (drag.mode === 'rz' || drag.mode === 'rxz') r.d = Math.max(1, snap(clamp(o.d + dz, 1, (sp.z1 ?? sp.d) - r.z)));
  }
  rebuildSoon();
});
renderer.domElement.addEventListener('pointerup', async e => {
  const d = drag; drag = null;
  if (d && d.draw && d.r) {
    if (d.r.w < .75 || d.r.d < .75) { S.rooms = S.rooms.filter(r => r !== d.r); hist.pop(); build(); }
    else {
      const r = d.r, n = S.rooms.filter(q => q.f === r.f && q.b === r.b).length;
      const a = await ask('Neuer Raum', `<div class="g2"><label class="f">Name<input name="n" value="Raum ${n}" autofocus></label><label class="f">Typ<select name="t">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div><p class="note" style="margin:0">${fmt(r.w)} × ${fmt(r.d)} m = ${fmt(roomArea(r), 1)} m²</p>`);
      if (a) { r.name = a.n || r.name; r.type = a.t; } else { S.rooms = S.rooms.filter(q => q !== r); }
      commit();
    }
  } else if (d && d.pv != null) { if (d.moved) { plotNorm(); commit(); } else { hist.pop(); build(); } }
  else if (d && d.wall) { if (d.moved) { normalizeFree(); commit(); } else { hist.pop(); renderRooms(); build(); } }
  else if (d && (d.item || d.op)) { if (d.moved) commit(); else { hist.pop(); renderAus(); build(); } }
  else if (d && !d.walk) { if (d.moved) commit(); else { hist.pop(); renderRooms(); renderPhotos(); build(); } }
  if (down && !d && (ui.mode === 'innen' || ui.mode === 'aussen') && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
    const hit = pickAt(e);
    if (hit?.item) { const it = S.items.find(q => q.id === hit.item); if (it) { if (it.b) ui.bld = it.b; else { ui.bld = null; ui.f = it.f; } selectItem(it.id); } }
    else if (hit?.room) { ui.sel = hit.room; const r = S.rooms.find(q => q.id === hit.room); if (r?.b) ui.bld = r.b; else if (r) { ui.bld = null; ui.f = r.f; } renderRooms(); renderPhotos(); build(); document.querySelector(`.room[data-id="${ui.sel}"]`)?.scrollIntoView({ block: 'nearest' }); }
    else if (hit?.obj || hit?.fence) selectObj(hit.obj || hit.fence);
    else if (ui.sel || ui.selObj) { ui.sel = null; ui.selObj = null; renderRooms(); renderSite(); build(); }
  }
  down = null;
});
renderer.domElement.addEventListener('pointercancel', () => { drag = null; });
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('#dlg').open) return;
  const mod = e.ctrlKey || e.metaKey;
  if (!NATIVE && mod) {
    if (e.key === 'z') { e.preventDefault(); undo(); return; }
    if (e.key === 's') { e.preventDefault(); saveProject(e.shiftKey); return; }
    if (e.key === 'o') { e.preventDefault(); openProject(); return; }
    if (e.key === 'i') { e.preventDefault(); $('#fileIn').click(); return; }
    if (e.key === 'e') { e.preventDefault(); exportMenu(); return; }
  }
  const hadD = !!(calib.length || draft);
  if (e.key === 'Escape' && hadD) { calib = []; draft = null; hover = null; drawFx(); }
  if (e.key === 'Escape' && !hadD && ['place', 'opening', 'wall', 'arc', 'roomfind'].includes(ui.tool)) { ui.tool = 'select'; renderTools(); }
  const si = S.items.find(i => i.id === ui.selItem), sop = S.ops?.find(o => o.id === ui.selOp);
  if ((e.key === 'Delete' || e.key === 'Backspace') && (si || sop)) { e.preventDefault(); push(); if (si) S.items = S.items.filter(i => i !== si); else S.ops = S.ops.filter(o => o !== sop); ui.selItem = ui.selOp = null; commit(); return; }
  if (e.code === 'KeyR' && si && ui.mode !== 'begehen' && !mod) { push(); si.rot = ((si.rot + (e.shiftKey ? -90 : 90)) + 540) % 360 - 180; commit(); return; }
  if (e.key === 'Enter' && draft) { e.preventDefault(); setTimeout(() => draft?.kind === 'wall' ? finishWalls(false) : finishFence(false), 0); return; }
  if (e.code === 'KeyL' && draft?.kind === 'wall' && draft.pts.length && !mod) { e.preventDefault(); wallByLength(); return; }
  const sw = S.walls.find(w => w.id === ui.selWall);
  if ((e.key === 'Delete' || e.key === 'Backspace') && sw && !si && !sop) { e.preventDefault(); push(); S.walls = S.walls.filter(q => q !== sw); S.ops = (S.ops || []).filter(o => o.wall !== sw.id); ui.selWall = null; normalizeFree(); commit(); return; }
  const so = S.objects.find(o => o.id === ui.selObj), sf = S.fences.find(f => f.id === ui.selObj);
  if ((e.key === 'Delete' || e.key === 'Backspace') && (so || sf)) { e.preventDefault(); removeSel(); return; }
  if (e.code === 'KeyR' && so && ui.mode !== 'begehen' && !mod) { push(); so.rot = ((so.rot + (e.shiftKey ? -15 : 15)) + 540) % 360 - 180; commit(); return; }
  if (ui.mode === 'begehen' && KEYS[e.code]) { walk.keys[KEYS[e.code]] = 1; e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYS[e.code]) walk.keys[KEYS[e.code]] = 0; });
document.querySelectorAll('#walk button').forEach(b => { const k = b.dataset.k; b.onpointerdown = () => walk.keys[k] = 1; b.onpointerup = b.onpointerleave = () => walk.keys[k] = 0; });

