/* ---------- Garten, Teich und Außenbeleuchtung in 3D (2.0) ---------- */
const seeded = s => { let sd = [...String(s)].reduce((a, ch) => a * 31 + ch.charCodeAt(0) >>> 0, 7); return () => (sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296; };
const gblob = (g, r, x, y, z, col, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(col, { flatShading: true })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
const gcone = (g, r, h, x, y, z, col, seg = 6) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(col, { flatShading: true })); m.position.set(x, y + h / 2, z); m.castShadow = true; g.add(m); return m; };
const gcyl = (g, rt, rb, h, x, y, z, col, seg = 12, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m || mat(col)); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const lampMat = () => mat('#fff3c4', { emissive: '#ffd98a', emissiveIntensity: ui.night ? 2.5 : .5 });
function buildPlant(o) {
  const p = PLANTS[o.sp] || PLANTS.feldahorn, g = placed(o, { obj: o.id, tree: 1 }), R = seeded(o.id), sz = plantSize(p, ui.gy ?? 5), H0 = sz.h, B = sz.b, col = p.col, bl = p.bl;
  const flowers = (cx, cy, cz, r, n) => { if (!bl) return; for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, e = R() * Math.PI / 2; gblob(g, .04 + r * .03, cx + Math.cos(a) * Math.cos(e) * r, cy + Math.sin(e) * r * .8, cz + Math.sin(a) * Math.cos(e) * r, bl); } };
  if (['baum', 'kleinbaum', 'obst'].includes(p.t)) {
    const trunk = p.form === 'kugel' ? Math.min(2.2, H0 * .55) : H0 * (p.t === 'baum' ? .38 : .32); gcyl(g, .06 + H0 * .01, .09 + H0 * .012, trunk, 0, 0, 0, '#6b4a2f', 8);
    const ch = Math.max(.6, H0 - trunk), cw = p.form === 'schmal' ? B * .5 : B;
    if (p.form === 'schmal') gblob(g, 1, 0, trunk + ch / 2, 0, col, cw / 2, ch / 2, cw / 2);
    else { gblob(g, 1, 0, trunk + ch / 2, 0, col, cw / 2, ch / 2, cw / 2); gblob(g, 1, cw * .18, trunk + ch * .65, -cw * .1, col, cw / 3, ch / 3, cw / 3); }
    flowers(0, trunk + ch / 2, 0, cw / 2, p.t === 'obst' ? 14 : 10);
  } else if (p.t === 'hecke') { gbox(g, Math.max(.4, B), H0, Math.max(.4, B * .7), col, 0, H0 / 2, 0); }
  else if (p.t === 'gras') { const n = 9; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = B * .18 * R(); const c = gcone(g, .03 + B * .05, H0 * (.75 + R() * .25), Math.cos(a) * r, 0, Math.sin(a) * r, col, 4); c.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); } }
  else if (p.t === 'kletter') { for (const sx of [-1, 1]) gbox(g, .03, H0, .03, '#8a6845', sx * B / 2, H0 / 2, .05); for (let y = .4; y < H0; y += .4) gbox(g, B, .02, .02, '#8a6845', 0, y, .05); gblob(g, 1, 0, H0 * .55, 0, col, B / 2, H0 / 2, .2); flowers(0, H0 * .55, -.1, B / 2, 12); }
  else if (p.t === 'wasser') { if (p.zone === 'tief') for (let i = 0; i < 5; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(.12 + R() * .1, 12), mat(col)); pad.rotation.x = -Math.PI / 2; pad.position.set((R() - .5) * B, .045, (R() - .5) * B); g.add(pad); if (bl && i % 2 === 0) gblob(g, .06, pad.position.x, .09, pad.position.z, bl); }
    else { for (let i = 0; i < 7; i++) gcone(g, .02, H0 * (.6 + R() * .4), (R() - .5) * B * .6, 0, (R() - .5) * B * .6, col, 4); flowers(0, H0 * .8, 0, B / 4, 3); } }
  else if (p.t === 'bodendecker') { for (let i = 0; i < 5; i++) gblob(g, B / 3, (R() - .5) * B * .6, H0 * .4, (R() - .5) * B * .6, col, 1, H0 / (B / 1.5), 1); flowers(0, H0 * .6, 0, B / 2, 6); }
  else { // Sträucher, Rosen, Stauden, Farne, Kräuter
    const n = p.form === 'kugel' ? 1 : p.t === 'staude' || p.t === 'kraut' || p.t === 'farn' ? 3 : 4;
    for (let i = 0; i < n; i++) gblob(g, 1, n > 1 ? (R() - .5) * B * .35 : 0, H0 * .5, n > 1 ? (R() - .5) * B * .35 : 0, col, B / 2 * (n > 1 ? .8 : 1), H0 / 2, B / 2 * (n > 1 ? .8 : 1));
    flowers(0, H0 * .55, 0, B / 2, p.t === 'staude' || p.t === 'rose' || p.t === 'bluehstrauch' ? 12 : 4);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildGardenEl(o) {
  const K = KINDS[o.k], g = placed(o, { obj: o.id, garden: 1 }), w = o.w, d = o.d, h = o.h, c = K.col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m);
  switch (o.k) {
    case 'gartentreppe': { const n = Math.max(2, Math.round(h / .15)); for (let i = 0; i < n; i++) B(w, (i + 1) * h / n, d / n, 0, (i + 1) * h / n / 2, -d / 2 + (i + .5) * d / n); break; }
    case 'stuetzmauer': B(w, h, d, 0, h / 2, 0); B(w + .05, .06, d + .05, 0, h + .03, 0, '#d0cbc2'); break;
    case 'hochbeet': for (const s of [-1, 1]) { B(w, h, .05, 0, h / 2, s * (d / 2 - .025)); B(.05, h, d, s * (w / 2 - .025), h / 2, 0); } B(w - .1, .05, d - .1, 0, h - .1, 0, '#4a3524'); { const R = seeded(o.id); for (let i = 0; i < Math.round(w * d * 4); i++) gblob(g, .1 + R() * .06, (R() - .5) * (w - .3), h, (R() - .5) * (d - .3), R() > .5 ? '#5f8f45' : '#7aa457'); } break;
    case 'pergola': for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.12, h, .12, sx * (w / 2 - .06), h / 2, sz * (d / 2 - .06)); for (const sz of [-1, 1]) B(w + .3, .2, .08, 0, h - .1, sz * (d / 2 - .06)); for (let x = -w / 2; x <= w / 2 + .01; x += .5) B(.05, .14, d + .3, x, h + .07, 0); break;
    case 'sichtschutz': B(w, h, d, 0, h / 2, 0); for (let y = .2; y < h; y += .2) B(w + .01, .01, d + .01, 0, y, 0, '#6f5236'); break;
    case 'sonnenschirm': gcyl(g, .025, .025, h, 0, 0, 0, '#8d9399'); { const s = new THREE.Mesh(new THREE.ConeGeometry(w / 2, .5, 8, 1, true), mat(c)); s.position.y = h - .2; g.add(s); } B(.5, .08, .5, 0, .04, 0, '#3b3f44'); break;
    case 'loungeset': B(w, .4, .8, 0, .2, d / 2 - .4); B(w, .35, .15, 0, .55, d / 2 - .075); B(.8, .4, d - .8, -w / 2 + .4, .2, -.4); B(.15, .35, d, -w / 2 + .075, .55, 0); B(.9, .3, .6, .4, .15, -.4, '#8a6845'); break;
    case 'gartentisch': B(w * .75, .04, d * .5, 0, h - .02, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.05, h, .05, sx * (w * .375 - .05), h / 2, sz * (d * .25 - .05)); for (let i = 0; i < 3; i++) for (const sz of [-1, 1]) { const x = -w * .25 + i * w * .25; B(.45, .05, .45, x, .45, sz * (d / 2 - .25), '#5b5048'); B(.45, .45, .04, x, .7, sz * (d / 2 - .04), '#5b5048'); } break;
    case 'liege': B(w, .08, d * .7, 0, .35, -d * .15); { const back = B(w, .08, d * .35, 0, .55, d / 2 - .25); back.rotation.x = -.6; } for (const sz of [-1, 1]) B(w, .3, .04, 0, .15, sz * d * .45, '#8d9399'); break;
    case 'grill': B(w, .85, d, 0, .425, 0, '#3b3f44'); B(w, .05, d, 0, .9, 0, '#6d6a66'); B(w * .6, .25, d * .8, 0, 1.0, 0, c); break;
    case 'feuerschale': gcyl(g, w / 2, w / 4, .25, 0, .1, 0, c, 16); gcyl(g, .08, .12, .1, 0, 0, 0, '#3b3f44'); if (ui.night) gblob(g, w / 4, 0, .38, 0, '#ff7a3d').material = mat('#ff7a3d', { emissive: '#ff5a1f', emissiveIntensity: 2 }); break;
    case 'spielturm': for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.1, h, .1, sx * .7, h / 2, sz * .7 - d / 2 + .8); B(1.5, .06, 1.5, 0, 1.4, -d / 2 + .8); { const r = new THREE.Mesh(new THREE.ConeGeometry(1.1, .8, 4), mat('#c0392b')); r.position.set(0, h - .2, -d / 2 + .8); r.rotation.y = Math.PI / 4; g.add(r); } { const s = B(.5, .03, 2.0, .2, .75, .6, '#3fa9d6'); s.rotation.x = .62; } break;
    case 'trampolin': { const t = gcyl(g, w / 2, w / 2, .05, 0, h - .05, 0, '#2f3234', 32); const ring = new THREE.Mesh(new THREE.TorusGeometry(w / 2, .05, 6, 32), mat('#3fa9d6')); ring.rotation.x = Math.PI / 2; ring.position.y = h; g.add(ring); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B(.05, h, .05, Math.cos(a) * w / 2.1, h / 2, Math.sin(a) * w / 2.1, '#8d9399'); } void t; break; }
    case 'sandkasten': for (const s of [-1, 1]) { B(w, h, .08, 0, h / 2, s * (d / 2 - .04)); B(.08, h, d, s * (w / 2 - .04), h / 2, 0); } B(w - .16, .04, d - .16, 0, h - .08, 0, '#e3cf9a'); break;
    case 'kompost': B(w, h, d, 0, h / 2, 0); for (let y = .15; y < h; y += .15) B(w + .01, .02, d + .01, 0, y, 0, '#3a4630'); break;
    case 'regentonne': gcyl(g, w / 2, w / 2.3, h, 0, 0, 0, c, 16); break;
    case 'gartenbank': B(w, .05, .45, 0, .45, 0); B(w, .4, .05, 0, .72, d / 2 - .05); for (const sx of [-1, 1]) B(.06, .45, .45, sx * (w / 2 - .1), .225, 0, '#3b3f44'); break;
    case 'vogeltraenke': gcyl(g, .1, .15, h - .1, 0, 0, 0, c); gcyl(g, w / 2, w / 3, .1, 0, h - .1, 0, c, 18); { const wv = new THREE.Mesh(new THREE.CircleGeometry(w / 2 - .04, 18), mat('#3f7fa6')); wv.rotation.x = -Math.PI / 2; wv.position.y = h - .01; g.add(wv); } break;
    default: B(w, h, d, 0, h / 2, 0);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildIrrigation(o) {
  const K = KINDS[o.k], g = placed(o, { obj: o.id, irr: 1 });
  if (o.k === 'regner') { gcyl(g, .05, .05, .1, 0, 0, 0, '#3b3f44'); if (ui.mode !== 'begehen') { const r = new THREE.Mesh(new THREE.RingGeometry(K.r - .05, K.r, 48), new THREE.MeshBasicMaterial({ color: '#3fa9d6', transparent: true, opacity: .5, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = .06; g.add(r); } }
  else if (o.k === 'zapfsaeule') { gbox(g, .12, o.h, .12, '#5b6f7a', 0, o.h / 2, 0); gbox(g, .05, .05, .12, '#c8c8c3', 0, o.h - .2, -.1); }
  else if (o.k === 'tropfschlauch') gbox(g, o.w, .02, .02, '#2f3234', 0, .01, 0);
  else gbox(g, .2, .25, .15, '#3b6e8f', 0, .3, 0);
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
let nightLights = [];
function buildLight(o) {
  const K = KINDS[o.k], g = placed(o, { obj: o.id, lamp: 1 }), h = o.h, c = '#3b3f44', lm = lampMat(); let ly = h;
  switch (o.k) {
    case 'poller': gcyl(g, .07, .08, h - .12, 0, 0, 0, c, 12); gcyl(g, .075, .075, .1, 0, h - .12, 0, '', 12, lm); gcyl(g, .09, .09, .02, 0, h - .02, 0, c, 12); ly = h - .07; break;
    case 'mastleuchte': gcyl(g, .05, .07, h, 0, 0, 0, c, 10); gcyl(g, .2, .12, .15, 0, h, 0, c, 14); gcyl(g, .18, .18, .02, 0, h - .01, 0, '', 14, lm); ly = h - .05; break;
    case 'spiessstrahler': gbox(g, .02, .2, .02, c, 0, .1, 0); { const s = gcyl(g, .05, .06, .12, 0, .2, 0, c, 10); s.rotation.x = -.6; } ly = .3; break;
    case 'bodenstrahler': gcyl(g, .07, .07, .02, 0, 0, 0, '', 14, lm); ly = .05; break;
    case 'wandleuchte_a': gbox(g, .03, h, .03, '#8d9399', 0, h / 2, .05); gbox(g, .15, .2, .12, '', 0, h, 0, lm); gbox(g, .18, .03, .15, c, 0, h + .11, 0); break;
    case 'lichterkette': { const n = Math.max(6, Math.round(o.w * 3)); for (const sx of [-1, 1]) gbox(g, .06, h, .06, '#8a6845', sx * o.w / 2, h / 2, 0); for (let i = 0; i <= n; i++) { const t = i / n, x = -o.w / 2 + t * o.w, y = h - .05 - Math.sin(t * Math.PI) * .45; gblob(g, .035, x, y, 0, '#fff3c4').material = lm; } ly = h - .3; break; }
    case 'teichleuchte': gcyl(g, .06, .06, .04, 0, -.05, 0, '', 12, lm); ly = 0; break;
    case 'stufenleuchte': gbox(g, .1, .05, .03, '', 0, .25, 0, lm); ly = .25; break;
    default: gbox(g, .1, h, .1, c, 0, h / 2, 0);
  }
  if (ui.night && nightLights.length < 24) { const L = new THREE.PointLight('#ffd9a0', Math.min(6, K.lm / 120), Math.max(4, Math.sqrt(K.lm) / 3), 1.6); L.position.set(0, ly + .1, 0); g.add(L); nightLights.push(L); }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
// freie Gartenfläche (Vieleck relativ zur Objektmitte)
function buildPolySurface(o) {
  const g = placed(o, { obj: o.id, flat: 1 }), sf = SURFACES[o.mat] || SURFACES.pflaster, sh = new THREE.Shape(o.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }), m = new THREE.Mesh(geo, mat(sf[1])); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
  if (['beet', 'wiese'].includes(o.mat)) { const R = seeded(o.id), b = polyBox(o.poly), n = Math.min(80, Math.round(objArea(o) * (o.mat === 'beet' ? 1 : 2))); for (let i = 0; i < n; i++) { const x = b[0] + R() * (b[2] - b[0]), z = b[1] + R() * (b[3] - b[1]); if (!inPoly(x, z, o.poly)) continue; gblob(g, o.mat === 'beet' ? .2 + R() * .1 : .06, x, .12, z, o.mat === 'wiese' ? ['#f2bfd0', '#f0c419', '#f6f3ea', '#8a75c8'][i % 4] : R() > .5 ? '#5f8f45' : '#7aa457'); } }
  g.traverse(q => { if (q.isMesh) objPick.push(q); });
}
// Teichzonen: Sumpfpflanzen am Rand und Stufen im Erdreich-Schnitt
function buildPondExtra(o) {
  if (o.k !== 'teich' || o.zones === false) return; const g = placed(o, { obj: o.id, water: 1 }), R = seeded(o.id + 'z');
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + R() * .2, rx = o.w / 2 * .85, rz = o.d / 2 * .85; if (R() > .55) continue; gcone(g, .02, .5 + R() * .5, Math.cos(a) * rx, 0, Math.sin(a) * rz, '#6b8f46', 4); }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function applyNight() {
  const n = !!ui.night; scene.background = new THREE.Color(n ? '#0b1420' : dark ? '#1a2633' : '#d7e6f2');
  hemi.intensity = n ? .12 : dark ? 1.1 : 1.4; applySun();
}
/* ---------- Seitenleiste: Pflanzen, Gartenflächen, Teich und Licht ---------- */
function plantLib() {
  const groups = Object.entries(PLANT_TYPES).map(([t, n]) => { const ps = Object.entries(PLANTS).filter(([, p]) => p.t === t); return ps.length ? `<details class="libcat" data-pt="${t}" ${ui.plOpen === t ? 'open' : ''}><summary>${n} <small>${ps.length}</small></summary><div class="lib">${ps.map(([k, p]) => `<button data-plant="${k}" data-q="${esc((p.de + ' ' + p.bot + ' ' + n).toLowerCase())}" title="${esc(p.bot)} · ${fmt(p.h)} × ${fmt(p.b)} m · ${esc(p.licht)}">${esc(p.de)}<br><small><i>${esc(p.bot)}</i></small></button>`).join('')}</div></details>` : ''; }).join('');
  return `<div class="note" style="margin:0">Pflanzen (${Object.keys(PLANTS).length} Arten mit Endgröße)</div><input type="search" id="plQ" placeholder="Pflanze suchen, deutsch oder botanisch …" value="${esc(ui.plQ || '')}" style="width:100%"><div id="plCats">${groups}</div>
  <label class="f">Wuchs nach ${ui.gy ?? 5} Jahren<input type="range" id="gYears" min="0" max="25" step="1" value="${ui.gy ?? 5}"></label>
  <div class="lib"><button data-add="baum">Baum (frei)</button></div>`;
}
function bindGardenLib(el) {
  const filt = () => { const q = (ui.plQ || '').trim().toLowerCase(); el.querySelectorAll('#plCats [data-plant]').forEach(b => { b.hidden = !!q && !b.dataset.q.includes(q); }); el.querySelectorAll('#plCats details').forEach(d => { const any = [...d.querySelectorAll('[data-plant]')].some(b => !b.hidden); d.hidden = !any; if (q) d.open = any; }); };
  $('#plQ').oninput = e => { ui.plQ = e.target.value; filt(); }; filt();
  el.querySelectorAll('#plCats details').forEach(d => d.ontoggle = () => { if (d.open && !ui.plQ) ui.plOpen = d.dataset.pt; });
  el.querySelectorAll('[data-plant]').forEach(b => b.onclick = () => addObject('pflanze', { sp: b.dataset.plant }));
  $('#gYears').oninput = e => { ui.gy = +e.target.value; e.target.previousSibling.textContent = `Wuchs nach ${ui.gy} Jahren`; rebuildSoon(); };
  $('#gYears').onchange = () => saveUi();
  $('#aMat').onchange = e => { ui.areaMat = e.target.value; saveUi(); };
  $('#aDraw').onclick = () => { ui.areaMat = $('#aMat').value; ui.site = true; ui.bld = null; ui.tool = 'area'; draft = null; setMode('grundriss'); view.scrollIntoView({ block: 'nearest' }); toast('Ecken der Fläche im Lageplan anklicken, Klick auf den ersten Punkt oder Doppelklick beendet sie.'); };
}
function finishArea(pts) {
  if (pts.length < 3) return toast('Eine Fläche braucht mindestens drei Ecken.');
  const b = polyBox(pts), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, mt = ui.areaMat || 'rasen';
  push(); const o = newObject('beet', cx, cz, { name: SURFACES[mt][0], mat: mt, w: Math.max(.3, b[2] - b[0]), d: Math.max(.3, b[3] - b[1]), poly: pts.map(([x, z]) => [x - cx, z - cz]) }); S.objects.push(o); ui.selObj = o.id; ui.tool = 'select';
  commit(); toast(`${SURFACES[mt][0]}: ${fmt(objArea(o), 1)} m² angelegt.`);
}
function gardenCard(o) {
  const K = KINDS[o.k], opts = (list, v) => list.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('');
  if (K.plant) { const p = PLANTS[o.sp], sz = plantSize(p, ui.gy ?? 5);
    return `<label class="f">Art<select data-gd="sp">${Object.entries(PLANT_TYPES).map(([t, n]) => `<optgroup label="${n}">${Object.entries(PLANTS).filter(([, q]) => q.t === t).map(([k, q]) => `<option value="${k}" ${k === o.sp ? 'selected' : ''}>${esc(q.de)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <p class="note" style="margin:0"><i>${esc(p.bot)}</i> · Endgröße ${fmt(p.h)} m hoch, ${fmt(p.b)} m breit · nach ${ui.gy ?? 5} Jahren etwa ${fmt(sz.h)} × ${fmt(sz.b)} m · ${esc(p.licht)} · Blüte ${esc(p.bluete)} · ca. ${eur(p.price)} je Pflanze${p.t === 'hecke' ? ' · 3–4 Pflanzen je Meter' : ''}${p.zone ? ' · für die Teichzone' : ''}</p>
    <label class="f">Anzahl (gleiche Pflanzen an dieser Stelle)<input type="number" min="1" max="500" step="1" data-gd="n" value="${o.n || 1}"></label>`; }
  if (K.g === 'licht') { const W = Math.round(K.lm / 100);
    return `<div class="g2"><label class="f">Stromkreis<select data-gd="circ">${opts(['A', 'B', 'C', 'D'].map(c => [c, 'Kreis ' + c]), o.circ)}</select></label><label class="f">Schaltung<select data-gd="sw">${opts(Object.entries(SWITCHING), o.sw)}</select></label></div>
    <p class="note" style="margin:0">${K.lm} lm, etwa ${W} W LED · Leitung im Erdreich (NYY-J 3 × 1,5 mm², 60 cm tief, mit Trassenband) vom Haus${o.sw === 'smart' ? ' · Smart Home: Aktor in der Verteilung vorsehen; Auswahl des Systems mit der Elektrofachkraft' : ''}.</p>`; }
  if (K.g === 'garten' || K.g === 'bewaesserung' || K.g === 'anbau') return `${K.hint ? `<p class="note" style="margin:0">${esc(K.hint)}</p>` : ''}<div class="g2"><label class="f">Höhe m<input type="number" step=".05" data-o="h" value="${+(+o.h).toFixed(2)}"></label>${K.price ? `<p class="note" style="margin:0;align-self:end">Richtpreis ${eur(K.price)}${K.r ? ` · Wurfweite ${fmt(K.r)} m` : ''}</p>` : ''}</div>`;
  if (o.k === 'teich') { const c = pondCalc(o), t = o.tech || {};
    return `<label class="ck"><input type="checkbox" data-gd="zones" ${o.zones !== false ? 'checked' : ''}> mit Sumpf-, Flach- und Tiefwasserzone</label>
    <div style="display:flex;flex-wrap:wrap;gap:4px 14px">${[['pumpe', 'Pumpe'], ['filter', 'Filter'], ['skimmer', 'Skimmer'], ['uv', 'UV-Klärer'], ['bachlauf', 'Bachlauf'], ['licht', 'Beleuchtung']].map(([k, n]) => `<label class="ck"><input type="checkbox" data-tech="${k}" ${t[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <table class="tbl"><tbody><tr><td>Wasserfläche / Volumen</td><td>${fmt(c.A, 1)} m² · ca. ${fmt(c.vol, 1)} m³</td></tr><tr><td>Teichfolie (mit Rand)</td><td>${fmt(c.folieL, 1)} × ${fmt(c.folieB, 1)} m = ${fmt(c.folie, 1)} m²</td></tr><tr><td>Schutzvlies</td><td>${fmt(c.vlies, 1)} m²</td></tr><tr><td>Aushub</td><td>ca. ${fmt(c.aushub, 1)} m³</td></tr><tr><td>Uferrand</td><td>${fmt(c.rand, 1)} m</td></tr>
    ${t.pumpe || t.filter ? `<tr><td>Pumpe / Filter</td><td>${t.pumpe ? `ca. ${c.pump} l/h` : '–'} / ${t.filter ? `für ${fmt(c.vol, 0)} m³` : '–'}</td></tr>` : ''}${t.uv ? `<tr><td>UV-Klärer</td><td>ca. ${c.uv} W</td></tr>` : ''}</tbody></table>
    <ul class="chk">${c.hints.map(h => `<li class="${/sichern/.test(h) ? 'warn' : 'info'}">${esc(h)}</li>`).join('')}</ul>${(t.pumpe || t.filter || t.uv || t.licht || t.bachlauf) && !o.conn?.strom ? '<p class="note" style="margin:0"><b>Technik braucht Strom</b> – unten „Strom“ anhaken.</p>' : ''}`; }
  return '';
}
function bindGardenCard(c, o) {
  c.querySelectorAll('[data-gd]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.gd;
    if (k === 'sp') { const p = PLANTS[inp.value]; o.sp = inp.value; if (o.name === PLANTS[o.sp]?.de || !o.name || KINDS[o.k].plant) o.name = p.de; o.w = o.d = p.b; o.h = p.h; }
    else if (k === 'n') { const n = Math.round(clamp(+inp.value || 1, 1, 500)); if (n > 1) o.n = n; else delete o.n; }
    else if (k === 'zones') { if (inp.checked) delete o.zones; else o.zones = false; }
    else o[k] = inp.value; commit(); }));
  c.querySelectorAll('[data-tech]').forEach(inp => inp.addEventListener('change', () => { push(); o.tech ||= {}; o.tech[inp.dataset.tech] = inp.checked; if (inp.checked && o.conn && 'strom' in o.conn) o.conn.strom = true; commit(); }));
}
function gardenSummary() {
  const L = S.objects.filter(o => KINDS[o.k].g === 'licht'); if (!L.length) return '';
  const by = {}; for (const o of L) { (by[o.circ || 'A'] ||= []).push(o); }
  return `<div class="h3">Außenbeleuchtung</div><table class="tbl"><thead><tr><th>Kreis</th><th>Leuchten</th><th>Leistung</th><th>Schaltung</th></tr></thead><tbody>${Object.entries(by).sort().map(([c, os]) => `<tr><td>${c}</td><td>${os.length}</td><td>ca. ${Math.round(os.reduce((a, o) => a + KINDS[o.k].lm / 100, 0))} W</td><td>${[...new Set(os.map(o => SWITCHING[o.sw]))].map(esc).join(', ')}</td></tr>`).join('')}</tbody></table>
  <p class="note" style="margin:0">Außenstromkreise mit FI-Schutzschalter (30 mA), Leuchten mindestens IP44, im Boden IP67. Smart-Home-Steuerung ist hier nur als Hinweis vermerkt. Nachtansicht: Knopf „Nacht“ oben rechts.</p>`;
}
// Anbauten: Balkon, Glasdach, Wintergarten, Vordach, Markise (lokal: vorn −z, Hausseite +z)
function buildAnbau(o) {
  const g = placed(o, { obj: o.id, anbau: 1 }), w = o.w, d = o.d, h = o.h, c = KINDS[o.k].col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m), glass = mat('#bcd6e3', { transparent: true, opacity: .35, roughness: .05 });
  switch (o.k) {
    case 'balkon': B(w, .2, d, 0, h - .1, 0, '#b9b4ab'); for (const sx of [-1, 1]) B(.12, h - .2, .12, sx * (w / 2 - .1), (h - .2) / 2, -d / 2 + .1, '#8d9399'); B(w, 1.0, .02, 0, h + .5, -d / 2 + .02, '', glass); for (const sx of [-1, 1]) B(.02, 1.0, d, sx * w / 2, h + .5, 0, '', glass); B(w, .05, .06, 0, h + 1.02, -d / 2 + .02, '#8d9399'); break;
    case 'terrassendach': for (const sx of [-1, 1]) B(.12, h - .1, .12, sx * (w / 2 - .06), (h - .1) / 2, -d / 2 + .06); B(w, .16, .12, 0, h - .1, -d / 2 + .06); B(w, .16, .12, 0, h + .15, d / 2 - .06); { const roof = B(w, .02, d, 0, h + .03, 0, '', glass); roof.rotation.x = Math.atan2(.25, d); } for (let x = -w / 2; x <= w / 2 + .01; x += w / Math.max(2, Math.round(w / .8))) B(.06, .1, d, x, h + .05, 0); break;
    case 'wintergarten': B(w, .15, d, 0, .075, 0, '#b9b4ab'); for (const [x, z, ww, dd] of [[0, -d / 2, w, .02], [-w / 2, 0, .02, d], [w / 2, 0, .02, d]]) B(ww, h - .15, dd, x, .15 + (h - .15) / 2, z, '', glass); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.08, h, .08, sx * (w / 2 - .04), h / 2, sz * (d / 2 - .04)); for (let x = -w / 2; x <= w / 2 + .01; x += 1) B(.05, .05, d, x, h, 0); { const roof = B(w, .02, d, 0, h + .1, 0, '', glass); roof.rotation.x = Math.atan2(.3, d); } break;
    case 'vordach': B(w, .08, d, 0, h, 0, '', glass); B(w, .06, .06, 0, h - .03, -d / 2 + .03); for (const sx of [-1, 1]) { const s = B(.03, .03, d * 1.1, sx * (w / 2 - .1), h + .35, 0, '#8d9399'); s.rotation.x = -.45; } break;
    case 'markise': B(w, .25, .25, 0, h, d / 2 - .12, '#e8e6e1'); { const tuch = B(w, .01, d, 0, h - .4, 0); tuch.rotation.x = -Math.atan2(.6, d); } B(w, .2, .03, 0, h - .9, -d / 2, c); break;
    default: B(w, h, d, 0, h / 2, 0);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
