/* ---------- 3D-Szene ---------- */
const view = $('#view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (e) {
  view.innerHTML = '<div style="padding:32px;max-width:60ch;font-size:16px"><h2 style="margin:0 0 10px">3D-Ansicht nicht verfügbar</h2><p>Dieses System stellt kein WebGL bereit. Bitte den Grafiktreiber aktualisieren oder die App mit <code>hausplaner --disable-gpu</code> starten. Schnitt, Leitungsliste und alle Eingaben funktionieren trotzdem.</p></div>';
  renderer = { domElement: document.createElement('canvas'), setPixelRatio() {}, setSize() {}, render() {}, shadowMap: {}, clippingPlanes: [] };
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
view.prepend(renderer.domElement);
const lab = new CSS2DRenderer(); Object.assign(lab.domElement.style, { position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }); view.appendChild(lab.domElement);
const scene = new THREE.Scene();
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
scene.background = new THREE.Color(dark ? '#1a2633' : '#d7e6f2');
const hemi = new THREE.HemisphereLight('#ffffff', '#7a6a55', dark ? 1.1 : 1.4); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e8', dark ? 1.4 : 2.2); sun.position.set(-20, 30, 25); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; scene.add(sun, sun.target);
// Schattenbereich an die Grundstücksgröße anpassen
function fitSun() {
  const P = S.plot, cx = P.w / 2, cz = -(P.d - 9) / 2, r = Math.max(P.w + 28, P.d + 17) / 2 + 4;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - 20, 32, cz + 25);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 140 + r }); sun.shadow.camera.updateProjectionMatrix();
}
// Modellkoordinaten: x nach rechts, z von der Straße weg. Spiegeln, damit die Straße in der Draufsicht unten liegt.
const world = new THREE.Group(); world.scale.z = -1; scene.add(world);
const fx = new THREE.Group(); fx.scale.z = -1; scene.add(fx);
const pcam = new THREE.PerspectiveCamera(42, 1, .05, 600), ocam = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 300);
let cam = pcam;
const ctl = new OrbitControls(pcam, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .495;
const Wv = (x, y, z) => new THREE.Vector3(x, y, -z);

const mats = {};
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: .85, side: THREE.DoubleSide, ...o })); };
const soilTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#8b6a48'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#6e5238'; g.lineWidth = 3; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 3); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const soilM = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1, side: THREE.DoubleSide });
const grassM = new THREE.MeshStandardMaterial({ color: '#7fa35a', roughness: 1, side: THREE.DoubleSide });
const soilMats = [soilM, soilM, grassM, soilM, soilM, soilM];
const cylG = new THREE.CylinderGeometry(1, 1, 1, 12), sphG = new THREE.SphereGeometry(1, 10, 8), boxG = new THREE.BoxGeometry(1, 1, 1);
const SHARED = new Set([cylG, sphG, boxG]);
// Gerendert wird nur, wenn sich etwas geändert hat (spart Akku und Lüfter)
let needRender = true;
const invalidate = () => { needRender = true; };
const texCache = {};
const texFor = id => { if (texCache[id]) return texCache[id]; const t = new THREE.TextureLoader().load(S.assets[id].data, invalidate); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return texCache[id] = t; };
let labels = [], pickables = [];

function add(o, ud = {}) { o.userData = ud; world.add(o); return o; }
function box(w, h, d, c, x, y, z, ud, m) { const g = new THREE.Mesh(boxG, m || mat(c)); g.scale.set(w, h, d); g.position.set(x, y, z); g.castShadow = g.receiveShadow = true; return add(g, ud); }
function label(text, pos, cls = '', ud = {}, col) {
  const d = document.createElement('div'); d.className = 'lbl ' + cls; if (col) d.style.setProperty('--c', col);
  if (Array.isArray(text)) { d.textContent = text[0]; const s = document.createElement('span'); s.textContent = text[1]; d.appendChild(s); } else d.textContent = text;
  const o = new CSS2DObject(d); o.position.set(...pos); add(o, { ...ud, label: 1, pos }); labels.push(o); return o;
}
// Leitungen als Instanzen: ein Zeichenaufruf je Medium statt einer pro Rohrstück
const pipeMats = {};
const pipeMat = m => pipeMats[m] ||= new THREE.MeshStandardMaterial({ color: MED[m].c, roughness: .45, emissive: MED[m].c, emissiveIntensity: .12 });
const UPY = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _m4 = new THREE.Matrix4();
function segMatrix(p, q, r) {
  _a.set(...p); _b.set(...q); const L = _a.distanceTo(_b); if (L < 1e-3) return null;
  _q.setFromUnitVectors(UPY, _b.clone().sub(_a).normalize()); _sc.set(r, L, r);
  return _m4.compose(_a.add(_b).multiplyScalar(.5), _q, _sc).clone();
}
function instanced(geo, m, list, ud) {
  if (!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length);
  list.forEach((mx, i) => im.setMatrixAt(i, mx)); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); add(im, ud);
}
function clearWorld() {
  labels.forEach(l => l.removeFromParent()); labels = [];
  world.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.userData?.ownMat) o.material.dispose(); });
  world.clear(); pickables = [];
}

function wallPieces(side, f, H0, col, ud) {
  const h = H(), len = (side === 'front' || side === 'back') ? h.w : h.d, y = fy(f), ops = openings(side, f);
  const put = (a, b, y0, y1, c = col, th = T, m) => {
    if (b - a < .01 || y1 - y0 < .01) return; const cx = (a + b) / 2, cy = y + (y0 + y1) / 2, L = b - a, Hh = y1 - y0;
    if (side === 'front') box(L, Hh, th, c, h.x + cx, cy, h.z + T / 2, ud, m); else if (side === 'back') box(L, Hh, th, c, h.x + cx, cy, h.z + h.d - T / 2, ud, m);
    else if (side === 'left') box(th, Hh, L, c, h.x + T / 2, cy, h.z + cx, ud, m); else box(th, Hh, L, c, h.x + h.w - T / 2, cy, h.z + cx, ud, m);
  };
  const glass = mat('#9cc3dc', { transparent: true, opacity: .45, roughness: .1 });
  let x = 0; for (const o of ops) {
    put(x, o.a, 0, H0); if (o.y0 > 0) put(o.a, o.b, 0, Math.min(o.y0, H0)); if (o.y1 < H0) put(o.a, o.b, o.y1, H0);
    if (!o.door && o.y0 < H0) put(o.a, o.b, o.y0, Math.min(o.y1, H0), '#9cc3dc', .04, glass);
    if (o.door) put(o.a, o.b, 0, Math.min(o.y1, H0), o.garage ? '#a2a8ae' : '#5b4636', .06); x = o.b;
  }
  put(x, len, 0, H0);
}

// Dach für ein Gebäude: q = { w, d, roof, pitch, ridge, base, ov }, Wand- und Dachfarbe, Wanddicke tw.
// Liefert eine Gruppe in Koordinaten ab der linken vorderen Ecke (0..w, 0..d).
function roofGroup(q, wallCol, roofCol, tw) {
  const g = new THREE.Group(), p = q.pitch * Math.PI / 180, t = Math.tan(p), b = q.base, L = q.ridge === 'x' ? q.w : q.d, Sp = q.ridge === 'x' ? q.d : q.w, m = mat(roofCol), wm = mat(wallCol), ov = q.ov, T = tw;
  const OV = ov;
  const mk = (geo, mm, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; g.add(o); };
  const gable = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(q => s.lineTo(...q)); const geo = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }); mk(geo, wm, T, b, 0, 0, -Math.PI / 2); mk(geo.clone(), wm, L, b, 0, 0, -Math.PI / 2); };
  if (q.roof === 'sattel') {
    const half = Sp / 2 + OV, len = half / Math.cos(p), yc = b + (-OV * t + Sp / 2 * t) / 2 + .12;
    mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, yc, (-OV + Sp / 2) / 2, -p); mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, yc, (Sp / 2 + Sp + OV) / 2, p);
    gable([[0, 0], [Sp, 0], [Sp / 2, Sp / 2 * t]]);
  } else if (q.roof === 'pult') { const len = (Sp + 2 * OV) / Math.cos(p); mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, b + Sp / 2 * t + .12, Sp / 2, -p); gable([[0, 0], [Sp, 0], [Sp, Sp * t]]); }
  else {
    mk(new THREE.BoxGeometry(L, .3, Sp), mat(roofCol), L / 2, b + .15, Sp / 2); const a = Math.min(.25, tw), ah = tw < .2 ? .12 : .5, y = b + .3 + ah / 2;
    mk(new THREE.BoxGeometry(L, ah, a), wm, L / 2, y, a / 2); mk(new THREE.BoxGeometry(L, ah, a), wm, L / 2, y, Sp - a / 2); mk(new THREE.BoxGeometry(a, ah, Sp), wm, a / 2, y, Sp / 2); mk(new THREE.BoxGeometry(a, ah, Sp), wm, L - a / 2, y, Sp / 2);
  }
  if (q.ridge === 'x') return g;
  const w = new THREE.Group(); g.rotation.y = Math.PI / 2; g.position.set(0, 0, q.d); w.add(g); return w;
}
function buildRoof() {
  if (!simpleRoof()) return buildFieldRoof();
  const h = H(), g = roofGroup(houseRoof(), h.color, h.roofColor, T); g.position.set(h.x, 0, h.z); add(g, { roof: 1 });
}

const isCut = () => ui.mode === 'innen' || (ui.mode === 'grundriss' && !ui.site);

/* ---------- Fluss-Ansicht: leuchtende Teilchen laufen in Flussrichtung durch die Leitungen ---------- */
// v: Geschwindigkeit in m/s (nur zur Anschauung), gap: Abstand der Teilchen in m
const FLOW = {
  strom: { c: '#ffe14d', v: 3.2, gap: .7 }, telekom: { c: '#7cf29a', v: 3.2, gap: 1.1 }, wasser: { c: '#4fb2ff', v: 1.1, gap: .55 }, warmwasser: { c: '#ff4a3d', v: 1.1, gap: .55 },
  heizung: { c: '#ffa24a', v: .55, gap: .8 }, gas: { c: '#c79bff', v: .9, gap: .9 }, oel: { c: '#a8875a', v: .3, gap: .9 }, abwasser: { c: '#c48a52', v: .5, gap: .9 }, regen: { c: '#9fd0ea', v: .7, gap: .9 }
};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let flowPaths = {}, flowMeshes = {};
function buildFlow() {
  flowPaths = {}; flowMeshes = {};
  if (!ui.flow || !model) return;
  for (const rt of model.rts) {
    if (!FLOW[rt.m]) continue;
    let pts = rt.pts.map(p => new THREE.Vector3(...p)); if (/Fallleitung/.test(rt.name)) pts.reverse();
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    if (cum.at(-1) < .05) continue;
    (flowPaths[rt.m] ||= []).push({ pts, cum, len: cum.at(-1), r: Math.max(.045, (rt.r || (rt.fbh ? .014 : MED[rt.m].r)) * 1.5), main: rt.scope === 'main' });
  }
  for (const m in flowPaths) {
    const F = FLOW[m], n = flowPaths[m].reduce((a, p) => a + Math.ceil(p.len / F.gap) + 1, 0);
    const im = new THREE.InstancedMesh(sphG, new THREE.MeshBasicMaterial({ color: F.c, toneMapped: false }), n);
    im.frustumCulled = false; im.userData.ownMat = 1; flowMeshes[m] = add(im, { m, flow: 1 });
  }
  stepFlow(reduceMotion ? 0 : clock.elapsedTime);
}
const _fp = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fs = new THREE.Vector3();
function stepFlow(t) {
  for (const m in flowMeshes) {
    const F = FLOW[m], im = flowMeshes[m]; let i = 0;
    for (const p of flowPaths[m]) {
      const v = p.main ? F.v * .4 : F.v; let seg = 1;
      for (let d = (t * v) % F.gap; d < p.len; d += F.gap) {
        while (seg < p.cum.length - 1 && p.cum[seg] < d) seg++;
        const a = p.pts[seg - 1], b = p.pts[seg], L = p.cum[seg] - p.cum[seg - 1] || 1;
        _fp.lerpVectors(a, b, (d - p.cum[seg - 1]) / L); _fs.setScalar(p.r);
        im.setMatrixAt(i++, _m4.compose(_fp, _fq, _fs));
      }
    }
    im.count = i; im.instanceMatrix.needsUpdate = true;
  }
}

