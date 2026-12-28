/* ---------- Dächer über beliebigen Grundflächen (2.0): Walm, Zelt, Mansard, Sattel, Pult ---------- */
const ROOFS = [['sattel', 'Satteldach'], ['walm', 'Walmdach'], ['zelt', 'Zeltdach'], ['mansard', 'Mansarddach'], ['pult', 'Pultdach'], ['flach', 'Flachdach']];
const MANS = { pitch: 70, rise: 2.3 }; // unterer Teil des Mansarddachs
// Grundfläche des Dachs (Außenkante der obersten Wände) in Hauskoordinaten
function roofFootprint() {
  const h = H(); if (!isFree()) return [[0, 0], [h.w, 0], [h.w, h.d], [0, h.d]];
  const top = FL().filter(f => f >= 0 && !isDG(f)).at(-1) ?? 0; return footprint(top);
}
const isRectPoly = p => p && p.length === 4 && p.every((q, i) => { const r = p[(i + 1) % 4]; return Math.abs(q[0] - r[0]) < .01 || Math.abs(q[1] - r[1]) < .01; });
// Dächer, die Gauben, Dachfenster und PV-Belegung kennen: Sattel, Pult und Flach über einem Rechteck
const simpleRoof = () => ['sattel', 'pult', 'flach'].includes(H().roof) && (!isFree() || isRectPoly(roofFootprint()));
// Höhenfeld des Dachs über der Traufe: liefert (lx, lz) → Höhe über Traufhöhe
function roofField(fp, kind, pitch, ridge, ov = OV) {
  const t = Math.tan(pitch * RAD), P = polyArea(fp) < 0 ? [...fp].reverse() : fp, n = P.length;
  const E = P.map((a, i) => { const b = P[(i + 1) % n], d = V2.sub(b, a), L = V2.len(d) || 1; return { a, n: [-d[1] / L, d[0] / L], d: [d[0] / L, d[1] / L] }; });
  const cross = (u, v) => u[0] * v[1] - u[1] * v[0], reflex = E.map((e, i) => cross(E[(i - 1 + n) % n].d, e.d) < -1e-6);
  const D = (i, x, z) => (x - E[i].a[0]) * E[i].n[0] + (z - E[i].a[1]) * E[i].n[1];
  // kleinster Abstand zu den Wänden, deren Dachfläche diesen Punkt erreicht (gerades Skelett, für L-, U- und T-Formen genau)
  const arg = (x, z) => { let m = Infinity, k = -1; for (let i = 0; i < n; i++) { const d = D(i, x, z); if (d < -ov - .05 || d >= m) continue; if (reflex[i] && d < D((i - 1 + n) % n, x, z) - 1e-9) continue; if (reflex[(i + 1) % n] && d < D((i + 1) % n, x, z) - 1e-9) continue; m = d; k = i; } return k; };
  // kleinster Abstand zu den Wänden, deren Dachfläche diesen Punkt erreicht (gerades Skelett, für L-, U- und T-Formen genau)
  const dist = (x, z) => { const k = arg(x, z); return k < 0 ? 0 : D(k, x, z); };
  const b = polyBox(P), axis = ridge === 'x' ? 1 : 0, v0 = b[axis], v1 = b[axis + 2], Sp = v1 - v0, vm = (v0 + v1) / 2, V = (x, z) => axis ? z : x;
  // Jedes Feld: Höhe f(x, z), Fläche lab(x, z) und Kehle/Grat zwischen zwei Flächen als lineare Funktion (Nullstelle = Kante)
  const mk = (f, lab = () => 0, cut = () => null) => Object.assign(f, { lab, cut });
  if (kind === 'flach') return mk(() => .3);
  if (kind === 'pult') return mk((x, z) => (V(x, z) - v0) * t);
  if (kind === 'sattel') return mk((x, z) => (Sp / 2 - Math.abs(V(x, z) - vm)) * t, (x, z) => V(x, z) < vm ? 0 : 1, () => (x, z) => V(x, z) - vm);
  const edgeCut = (a, c) => (x, z) => D(a, x, z) - D(c, x, z);
  if (kind === 'mansard') {
    const t1 = Math.tan(MANS.pitch * RAD), dm = MANS.rise / t1;
    return mk((x, z) => { const d = dist(x, z); return d < dm ? d * t1 : MANS.rise + (d - dm) * t; }, (x, z) => { const k = arg(x, z); return k * 2 + (k >= 0 && D(k, x, z) >= dm ? 1 : 0); },
      (a, c) => (a >> 1) === (c >> 1) ? (x, z) => D(a >> 1, x, z) - dm : edgeCut(a >> 1, c >> 1));
  }
  if (kind === 'zelt') {
    const c = polyCentroid(P), dc = E.map((e, i) => D(i, ...c)), hc = Math.min(...dc) * t;
    if (hc > 0 && dc.every(d => d > 0)) { // Spitze über der Mitte, ebene Dreiecke zu jeder Wand
      const ratio = (i, x, z) => -((x - c[0]) * E[i].n[0] + (z - c[1]) * E[i].n[1]) / dc[i], top = (x, z) => { let k = 0, m = -Infinity; for (let i = 0; i < n; i++) { const r = ratio(i, x, z); if (r > m) { m = r; k = i; } } return k; };
      return mk((x, z) => hc * (1 - Math.max(0, ratio(top(x, z), x, z))), top, (a, q) => (x, z) => ratio(a, x, z) - ratio(q, x, z));
    }
  }
  return mk((x, z) => dist(x, z) * t, arg, edgeCut); // Walmdach (auch Zelt bei nicht sternförmiger Fläche)
}
// höchster Punkt eines Dachs über der Traufe
function roofRiseOf(fp, f) { const b = polyBox(fp); let m = 0; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = b[0] + (b[2] - b[0]) * i / 40, z = b[1] + (b[3] - b[1]) * j / 40; if (inPoly(x, z, fp)) m = Math.max(m, f(x, z)); } return m; }
// Dachparameter des Hauses; bei freiem oder nicht rechteckigem Dach mit Höhenfeld (roofG nutzt es)
function fieldRoof() {
  const h = H(), fp = roofFootprint(); if (!fp) return null;
  const ov = h.roof === 'flach' ? 0 : OV, f = roofField(fp, h.roof, h.pitch, h.ridge, ov), eaves = offsetPoly(polyArea(fp) < 0 ? [...fp].reverse() : fp, ov);
  return { fp, eaves, f, ov };
}
// Dachfläche als Netz: Traufvieleck in Dreiecke zerlegen, gleichmäßig verfeinern, Höhe aus dem Feld
function roofMesh(poly, f, y0, maxEdge = 1.2) {
  const v2 = poly.map(([x, z]) => new THREE.Vector2(x, z)); let tris = THREE.ShapeUtils.triangulateShape(v2, []).map(t => t.map(i => poly[i]));
  let longest = 0; for (const t of tris) for (let i = 0; i < 3; i++) longest = Math.max(longest, V2.dist(t[i], t[(i + 1) % 3]));
  const lv = Math.min(5, Math.max(0, Math.ceil(Math.log2(longest / maxEdge))));
  for (let k = 0; k < lv; k++) tris = tris.flatMap(([a, b, c]) => { const ab = V2.mul(V2.add(a, b), .5), bc = V2.mul(V2.add(b, c), .5), ca = V2.mul(V2.add(c, a), .5); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; });
  // Dreiecke an Graten und Kehlen genau teilen, damit jede Dachfläche eben bleibt
  const out = [], split = (tri, depth) => {
    const c = V2.mul(V2.add(V2.add(tri[0], tri[1]), tri[2]), 1 / 3), labs = [...tri, c].map(p => f.lab(...p)), other = labs.find(l => l !== labs[0]);
    if (other === undefined || depth > 10) return out.push(tri);
    const g = f.cut(labs[0], other); if (!g) return out.push(tri);
    const s = tri.map(p => g(...p)), A = [], B = [];
    for (let i = 0; i < 3; i++) { const p = tri[i], q = tri[(i + 1) % 3], sp = s[i], sq = s[(i + 1) % 3]; (sp >= 0 ? A : B).push(p); if ((sp >= 0) !== (sq >= 0) && Math.abs(sp - sq) > 1e-12) { const x = V2.add(p, V2.mul(V2.sub(q, p), sp / (sp - sq))); A.push(x); B.push(x); } }
    if (A.length < 3 || B.length < 3) return out.push(tri);
    for (const Q of [A, B]) for (let i = 1; i < Q.length - 1; i++) split([Q[0], Q[i], Q[i + 1]], depth + 1);
  };
  tris.forEach(tr => split(tr, 0));
  const pos = new Float32Array(out.length * 9); let o = 0;
  for (const t of out) for (const [x, z] of t) { pos[o++] = x; pos[o++] = y0 + f(x, z); pos[o++] = z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// senkrechtes Band unter einer Linie bis zur Dachfläche (Giebel, Kniestock, Traufblende)
function ribbon(pts, yA, yB, step = .25) {
  const P = []; for (let i = 1; i < pts.length; i++) { const L = V2.dist(pts[i - 1], pts[i]), n = Math.max(1, Math.ceil(L / step)); for (let k = i === 1 ? 0 : 1; k <= n; k++) P.push(V2.add(pts[i - 1], V2.mul(V2.sub(pts[i], pts[i - 1]), k / n))); }
  const pos = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], a0 = yA(a), a1 = yB(a), b0 = yA(b), b1 = yB(b); if (a1 - a0 < .01 && b1 - b0 < .01) continue; pos.push(a[0], a0, a[1], b[0], b0, b[1], b[0], Math.max(b0, b1), b[1], a[0], a0, a[1], b[0], Math.max(b0, b1), b[1], a[0], Math.max(a0, a1), a[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function buildFieldRoof() {
  const h = H(), R = fieldRoof(); if (!R) return; const base = hTop(), grp = new THREE.Group(), mm = mat(h.roofColor), wm = mat(h.color);
  const put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; grp.add(o); };
  if (h.roof === 'flach') {
    const sh = new THREE.Shape(R.fp.map(([x, z]) => new THREE.Vector2(x, -z))), geo = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false }), o = new THREE.Mesh(geo, mm); o.rotation.x = -Math.PI / 2; o.position.y = base; o.castShadow = o.receiveShadow = true; grp.add(o);
    const ring = [...R.fp, R.fp[0]], inner = offsetPoly(R.fp, -.25); put(ribbon(ring, () => base + .3, () => base + .8), wm); put(ribbon([...inner, inner[0]], () => base + .3, () => base + .8), wm);
  } else {
    put(roofMesh(R.eaves, R.f, base + .2), mm); put(roofMesh(R.eaves, R.f, base), mat('#d9d2c6'));
    const ring = [...R.eaves, R.eaves[0]]; put(ribbon(ring, p => base + R.f(...p), p => base + R.f(...p) + .2), mat('#6d4c3d'));
    // Giebel und Wandstücke bis unter das Dach (Außenkante der obersten Geschosswände)
    const ring2 = [...R.fp, R.fp[0]]; put(ribbon(ring2, () => base, p => base + Math.max(0, R.f(...p) - .02)), wm);
  }
  grp.position.set(h.x, 0, h.z); add(grp, { roof: 1 });
}
