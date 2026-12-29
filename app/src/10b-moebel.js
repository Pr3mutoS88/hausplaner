/* ---------- Einbauschränke nach Maß und eigene 3D-Modelle ---------- */
const itemPrice = i => { const L = LIB[i.k]; return L.ppm ? Math.round(L.ppm * i.w * (i.h ?? L.h) / 10) * 10 : L.price || 0; };
const itemH = i => i.h ?? LIB[i.k].h;

// Schrankkörper mit Türen oder Fächern; mit Schräge: vorn hoch, hinten niedrig
function einbauShape(it, g) {
  const L = LIB[it.k], w = it.w, d = it.d, h = itemH(it), h2 = L.slope ? Math.min(h, it.h2 ?? .9) : h, c = it.c || L.col, line = '#8d877c';
  const sh = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2, h2), new THREE.Vector2(-d / 2, h)]);
  // Profil liegt in (z, y): vorn ist z = -d/2 (Möbel schauen nach -z)
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); geo.rotateY(-Math.PI / 2); geo.translate(w / 2, 0, 0);
  const body = new THREE.Mesh(geo, mat(c)); body.castShadow = body.receiveShadow = true; g.add(body);
  const n = it.doors || Math.max(1, Math.round(w / (L.open ? .8 : .5)));
  if (L.open) { for (let y = .38; y < h2 - .05; y += .38) gbox(g, w - .04, .025, d - .03, '#9c8466', 0, y, .01); for (let i = 1; i < n; i++) gbox(g, .02, h - .04, d - .03, '#9c8466', -w / 2 + i * w / n, h / 2, .01); return; }
  for (let i = 1; i < n; i++) gbox(g, .006, h - .06, .006, line, -w / 2 + i * w / n, h / 2, -d / 2 - .003);
  for (let i = 0; i < n; i++) gbox(g, .02, .16, .02, '#b9b4aa', -w / 2 + (i + (i % 2 ? .12 : .88)) * w / n, Math.min(1.05, h * .55), -d / 2 - .015);
}
// Höhe aus Decke oder Dachschräge am Standort
function fitAdj(it) {
  const L = LIB[it.k], f = it.f, cx = it.x, cz = it.z, a = it.rot * RAD, fx = Math.sin(a), fz = -Math.cos(a);
  const clr = (x, z) => { try { const c = clearAt(f, x, z, []); return Number.isFinite(c) ? c : fH(f) - SL; } catch (e) { return fH(f) - SL; } };
  let front = clr(cx + fx * it.d / 2, cz + fz * it.d / 2), back = clr(cx - fx * it.d / 2, cz - fz * it.d / 2); const room = it.b ? 2.45 : fH(f) - SL;
  if (L.slope && back > front + .05) { it.rot = ((it.rot + 180 + 540) % 360) - 180; [front, back] = [back, front]; } // Rücken zur niedrigen Seite
  it.h = Math.round(Math.max(.4, Math.min(front, room) - .02) * 100) / 100;
  if (L.slope) it.h2 = Math.round(Math.max(.3, Math.min(it.h, back - .02)) * 100) / 100;
}
function adjCard(si, L) {
  const n = si.doors || Math.max(1, Math.round(si.w / (L.open ? .8 : .5)));
  return `<div class="g4"><label class="f">Höhe${L.slope ? ' vorn' : ''}<input type="number" step=".05" data-adj="h" value="${itemH(si)}"></label>${L.slope ? `<label class="f">Höhe hinten<input type="number" step=".05" data-adj="h2" value="${si.h2 ?? .9}"></label>` : ''}${L.shape === 'einbau' ? `<label class="f">${L.open ? 'Felder' : 'Türen'}<input type="number" step="1" min="1" max="12" data-adj="doors" value="${n}"></label>` : ''}</div>
  ${L.shape === 'einbau' ? `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" id="adjFit">${L.slope ? 'An Dachschräge anpassen' : 'Bis unter die Decke'}</button></div>` : ''}
  ${si.k === 'eigen' ? `<p class="note" style="margin:0">Modell „${esc(S.models?.[si.mdl]?.name || '')}“ · Breite, Tiefe und Höhe skalieren es.</p>` : ''}`;
}
function bindAdj(el, si) {
  el.querySelectorAll('[data-adj]').forEach(i => i.onchange = () => { push(); const k = i.dataset.adj, v = +i.value; if (k === 'doors') si.doors = Math.round(clamp(v || 1, 1, 12)); else si[k] = clamp(v || .3, .05, 6); if (si.h2 > si.h) si.h2 = si.h; si.auto = false; commit(); });
  const b = el.querySelector('#adjFit'); if (b) b.onclick = () => { push(); fitAdj(si); commit(); toast(`Höhe ${fmt(si.h)} m${si.h2 !== undefined ? `, hinten ${fmt(si.h2)} m` : ''}`); };
}

/* --- eigene Modelle --- */
const mdlCache = new Map();
async function loadModel(id) {
  const m = S.models?.[id]; if (!m) return null;
  if (m.kind === 'obj') { const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js'); return new OBJLoader().parse(m.data); }
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), bin = Uint8Array.from(atob(m.data), c => c.charCodeAt(0));
  return new Promise((res, rej) => new GLTFLoader().parse(bin.buffer, '', gl => res(gl.scene), rej));
}
// auf Einheitsgröße bringen: Boden auf 0, Mitte auf 0, Ausmaße 1 × 1 × 1
function normModel(o) {
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), g = new THREE.Group(), inner = new THREE.Group();
  inner.add(o); o.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); inner.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1)); g.add(inner);
  o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return g;
}
function eigenShape(it, g) {
  const ent = mdlCache.get(it.mdl);
  if (ent?.obj) { const c = ent.obj.clone(true); c.scale.set(it.w, itemH(it), it.d); g.add(c); return; }
  gbox(g, it.w, itemH(it), it.d, '#c8c4bc', 0, itemH(it) / 2, 0, mat('#c8c4bc', { transparent: true, opacity: .5 }));
  if (!ent) { mdlCache.set(it.mdl, { p: loadModel(it.mdl).then(o => { if (o) { mdlCache.get(it.mdl).obj = normModel(o); rebuildSoon(); } }).catch(() => toast('3D-Modell konnte nicht geladen werden.')) }); }
}
async function importModel(file) {
  if (file.size > 30e6) return toast(`${file.name}: größer als 30 MB – bitte verkleinern.`);
  const kind = /\.obj$/i.test(file.name) ? 'obj' : 'glb'; let data, obj;
  try {
    if (kind === 'obj') { data = await file.text(); } else if (/\.gltf$/i.test(file.name)) {
      const txt = await file.text(); if (/"uri"\s*:\s*"(?!data:)/.test(txt)) return toast('Diese .gltf-Datei verweist auf weitere Dateien. Bitte als .glb (eine Datei) exportieren.');
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const sc = await new Promise((res, rej) => new GLTFLoader().parse(txt, '', gl => res(gl.scene), rej)); data = b64Of(await new GLTFExporter().parseAsync(sc, { binary: true }));
    } else data = b64Of(await file.arrayBuffer());
    S.models ||= {}; const id = uid('m'); S.models[id] = { name: file.name.replace(/\.[^.]+$/, '').slice(0, 80), kind, data, w: 1, d: 1, h: 1 };
    obj = await loadModel(id); delete S.models[id];
    const s = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()), mx = Math.max(s.x, s.y, s.z);
    const guess = mx > 200 ? 'mm' : mx > 12 ? 'cm' : 'm', F = { m: 1, cm: .01, mm: .001 }, sz = u => [s.x, s.z, s.y].map(v => fmt(v * F[u])).join(' × ');
    const r = await ask('3D-Modell einfügen', `<label class="f">Name<input name="n" type="text" value="${esc(file.name.replace(/\.[^.]+$/, ''))}"></label>
      <p class="note">Im Modell gespeicherte Einheit:</p>${['m', 'cm', 'mm'].map(u => `<label class="opt"><input type="radio" name="u" value="${u}" ${u === guess ? 'checked' : ''}><span><b>${{ m: 'Meter', cm: 'Zentimeter', mm: 'Millimeter' }[u]}</b> – ergibt ${sz(u)} m (B × T × H)</span></label>`).join('')}
      <p class="note">Das Modell wird im Projekt gespeichert und mitten im aktuellen Geschoss abgestellt. Größe und Drehung kannst du danach ändern.</p>`, [['Abbrechen', ''], ['Einfügen', 'ok', 1]]);
    if (!r) return;
    const k = F[r.u] || 1; push(); S.models[id] = { name: (r.n || 'Modell').slice(0, 80), kind, data, w: s.x * k, d: s.z * k, h: s.y * k };
    const sp = space(), it = newItem('eigen', sp.f, sp.b, (sp.x0 ?? 0) + ((sp.x1 ?? sp.w) - (sp.x0 ?? 0)) / 2, (sp.z0 ?? 0) + ((sp.z1 ?? sp.d) - (sp.z0 ?? 0)) / 2, { name: S.models[id].name.slice(0, 60) });
    Object.assign(it, { mdl: id, w: clamp(s.x * k, .05, 12), d: clamp(s.z * k, .05, 12), h: clamp(s.y * k, .05, 6) });
    mdlCache.set(id, { obj: normModel(obj) }); S.items.push(it); ui.selItem = it.id; if (ui.mode === 'aussen') setMode('innen'); commit(); toast(`„${S.models[id].name}“ eingefügt.`);
  } catch (e) { toast(`${file.name}: kein lesbares 3D-Modell (${e.message || e})`); }
}
