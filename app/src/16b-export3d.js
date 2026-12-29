/* ---------- 3D-Modell weitergeben: glTF, OBJ und eine Ansicht für den Browser ---------- */
const THREE_MIT = `The MIT License

Copyright © 2010-2023 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.`;

// Szene der Außenansicht als flache Gruppe: Instanzen werden zu einzelnen Körpern, Beschriftungen und Hilfskörper fallen weg
function exportGroup() {
  const keepMode = ui.mode; if (isCut() || ui.mode === 'schnitt') { ui.mode = 'aussen'; build(); applyVis(); }
  world.updateMatrixWorld(true);
  const out = new THREE.Group(), nm = new Map(S.objects.map(o => [o.id, o.name])), m4 = new THREE.Matrix4();
  out.name = S.name || 'Haus';
  const name = (o, u) => u.obj ? nm.get(u.obj) || 'Objekt' : u.fence ? 'Zaun' : u.roof ? 'Dach' : u.m ? 'Leitung ' + (MED[u.m]?.n || u.m) : u.item2 || u.item ? 'Einrichtung' : u.room ? 'Raum' : u.deco ? 'Umgebung' : 'Haus';
  const put = (src, mat, ud) => { const m = new THREE.Mesh(src.geometry, src.material); mat.decompose(m.position, m.quaternion, m.scale); m.updateMatrix(); m.name = name(src, ud); m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; out.add(m); };
  world.traverseVisible(o => {
    let u = {}, p = o; while (p && p !== world) { u = { ...p.userData, ...u }; p = p.parent; }
    if (u.umbau || u.secf || u.north || u.m) return; // Leitungen liegen im Boden und gehören nicht in die Ansicht
    const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.some(m => m && m.visible === false)) return;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); put(o, new THREE.Matrix4().multiplyMatrices(o.matrixWorld, m4), u); } }
    else if (o.isMesh) put(o, o.matrixWorld, u);
  });
  if (keepMode !== ui.mode) { ui.mode = keepMode; build(); applyVis(); }
  return out;
}
const b64Of = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function exportBin(name, buf, ext, mime) {
  name = safeName(name);
  if (NATIVE) { try { const p = await NATIVE.exportFile({ name, data: b64Of(buf), base64: true, ext }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('Export fehlgeschlagen: ' + (e.message || e)); } }
  else download(name, new Blob([buf], { type: mime }), mime);
}

async function buildGlb() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  return new GLTFExporter().parseAsync(exportGroup(), { binary: true, onlyVisible: true });
}
async function exportGlb() { toast('3D-Modell wird erstellt …'); await exportBin(`${S.name || 'Haus'} – 3D-Modell.glb`, await buildGlb(), 'glb', 'model/gltf-binary'); }

// OBJ mit MTL: Farben je Material, ohne Bildtexturen (die bleiben im glTF erhalten)
function buildObj() {
  const g = exportGroup(), o = [`# ${S.name} – Hausplaner 3D ${APP_VERSION}`, `mtllib ${safeName(S.name || 'Haus')} – 3D-Modell.mtl`], mtl = [`# ${S.name} – Hausplaner 3D ${APP_VERSION}`], mats = new Map();
  let vOff = 1, nOff = 1; const v = new THREE.Vector3(), nm3 = new THREE.Matrix3();
  const matName = m => { if (!mats.has(m.uuid)) { const id = 'm' + mats.size, c = m.color || new THREE.Color('#cccccc'); mats.set(m.uuid, id); mtl.push(`newmtl ${id}`, `Kd ${c.r.toFixed(4)} ${c.g.toFixed(4)} ${c.b.toFixed(4)}`, `Ka 0 0 0`, `Ks 0.05 0.05 0.05`, `d ${(m.transparent ? m.opacity : 1).toFixed(3)}`, ''); } return mats.get(m.uuid); };
  g.updateMatrixWorld(true);
  for (const m of g.children) {
    const geo = m.geometry, P = geo.attributes.position, N = geo.attributes.normal; if (!P) continue;
    o.push(`o ${m.name.replace(/\s+/g, '_')}_${o.length}`); nm3.getNormalMatrix(m.matrixWorld); const flip = m.matrixWorld.determinant() < 0;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); o.push(`v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`); }
    if (N) for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i).applyMatrix3(nm3).normalize(); o.push(`vn ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`); }
    const idx = geo.index, cnt = idx ? idx.count : P.count, at = i => idx ? idx.getX(i) : i;
    const groups = Array.isArray(m.material) ? (geo.groups.length ? geo.groups : [{ start: 0, count: cnt, materialIndex: 0 }]) : [{ start: 0, count: cnt, materialIndex: -1 }];
    for (const gr of groups) {
      const mat = gr.materialIndex < 0 ? m.material : m.material[gr.materialIndex]; if (!mat) continue; o.push(`usemtl ${matName(mat)}`);
      for (let i = gr.start; i + 2 < Math.min(cnt, gr.start + gr.count) + 0; i += 3) { const f = flip ? [at(i), at(i + 2), at(i + 1)] : [at(i), at(i + 1), at(i + 2)]; o.push('f ' + f.map(k => N ? `${k + vOff}//${k + nOff}` : `${k + vOff}`).join(' ')); }
    }
    vOff += P.count; if (N) nOff += N.count;
  }
  return { obj: o.join('\n') + '\n', mtl: mtl.join('\n') + '\n' };
}
async function exportObj() { const r = buildObj(); await exportFile(`${S.name || 'Haus'} – 3D-Modell.obj`, r.obj, 'obj', 'text/plain'); await exportFile(`${S.name || 'Haus'} – 3D-Modell.mtl`, r.mtl, 'mtl', 'text/plain'); }

// Eine einzelne HTML-Datei: öffnet in jedem aktuellen Browser, ohne Installation und ohne Internet
async function buildViewer() {
  const src = async p => (await fetch(new URL(p, import.meta.url))).text();
  const [three, orbit] = await Promise.all([src('./vendor/three/three.module.js'), src('./vendor/three/OrbitControls.js')]);
  const json = JSON.stringify(exportGroup().toJSON()).replace(/</g, '\\u003c');
  const h = H(), c = [h.x + h.w / 2, fy(0) + 2, -(h.z + h.d / 2)], esc2 = s => esc(s || 'Haus');
  const raw = s => s.replace(/<\/script/gi, '<\\/script');
  return `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc2(S.name)} – 3D-Ansicht</title>
<!-- Erstellt mit Hausplaner 3D ${APP_VERSION} · Programm © Maximilian Baumbach, alle Rechte vorbehalten. Enthält three.js (siehe Lizenztext am Ende). -->
<style>html,body{margin:0;height:100%;background:#cfdbe6;font:14px/1.4 system-ui,sans-serif;color:#13202c}canvas{display:block;width:100%;height:100%;touch-action:none}
.bar{position:fixed;left:12px;top:12px;max-width:min(420px,calc(100% - 24px));background:rgba(255,255,255,.93);padding:10px 14px;border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.15)}
.bar b{font-size:17px}.bar small{color:#5a6774;display:block;margin-top:2px}.load{position:fixed;inset:0;display:grid;place-items:center;font-size:16px}
.btns{position:fixed;right:12px;bottom:12px;display:flex;gap:6px}.btns button{font:inherit;border:0;border-radius:9px;padding:8px 12px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);cursor:pointer}</style></head>
<body><div class="load" id="load">3D-Ansicht wird geladen …</div>
<div class="bar"><b>${esc2(S.name)}</b><small>Ziehen: drehen · Rechte Maustaste oder zwei Finger: verschieben · Rad oder Spreizen: zoomen</small><small>Erstellt mit Hausplaner 3D ${APP_VERSION} am ${new Date().toLocaleDateString('de-DE')}</small></div>
<div class="btns"><button id="bHome">Ansicht zurücksetzen</button><button id="bTop">Draufsicht</button></div>
<script type="text/plain" id="three">${raw(three)}</script>
<script type="text/plain" id="orbit">${raw(orbit)}</script>
<script type="application/json" id="scene">${json}</script>
<script type="module">
const txt = id => document.getElementById(id).textContent.replace(/<\\\\\\/script/gi, '</' + 'script');
const u1 = URL.createObjectURL(new Blob([txt('three')], { type: 'text/javascript' }));
const u2 = URL.createObjectURL(new Blob([txt('orbit').replace(/from\\s*'three'/g, "from '" + u1 + "'")], { type: 'text/javascript' }));
const THREE = await import(u1), { OrbitControls } = await import(u2);
const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color('#cfdbe6'); sc.fog = new THREE.Fog('#cfdbe6', 120, 260);
sc.add(new THREE.HemisphereLight('#ffffff', '#7a8a6a', 1.1));
const sun = new THREE.DirectionalLight('#fff6e8', 2.2); sun.position.set(${c[0] - 30}, 45, ${c[2] + 25}); sun.target.position.set(${c.join(', ')}); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 }); sc.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(45, 1, .1, 600), ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .495;
const home = () => { cam.position.set(${c[0] + 18}, ${c[1] + 16}, ${c[2] + 26}); ctl.target.set(${c.join(', ')}); };
const top = () => { cam.position.set(${c[0]}, ${c[1] + 48}, ${c[2] + .01}); ctl.target.set(${c.join(', ')}); };
home(); document.getElementById('bHome').onclick = home; document.getElementById('bTop').onclick = top;
new THREE.ObjectLoader().parse(JSON.parse(document.getElementById('scene').textContent), g => { sc.add(g); document.getElementById('load').remove(); });
const size = () => { r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 45 + 30 * (1 - cam.aspect) : 45; cam.updateProjectionMatrix(); };
addEventListener('resize', size); size();
r.setAnimationLoop(() => { ctl.update(); r.render(sc, cam); });
</script>
<!--
three.js – ${THREE_MIT.replace(/--/g, '- -')}
-->
</body></html>`;
}
async function exportViewer() { toast('3D-Ansicht wird erstellt …'); await exportFile(`${S.name || 'Haus'} – 3D-Ansicht.html`, await buildViewer(), 'html', 'text/html'); toast('Die HTML-Datei kannst du per E-Mail oder Messenger teilen – sie öffnet in jedem Browser.'); }
