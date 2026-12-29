/* ---------- Pläne des Architekten übernehmen: DXF und IFC zu Wänden und Räumen (2.2) ---------- */
// DXF lesen: LINE, LWPOLYLINE/POLYLINE (mit Bögen), ARC, TEXT/MTEXT; Einheit aus $INSUNITS
function parseDxf(txt) {
  const L = txt.replace(/\r/g, '').split('\n'), pairs = []; for (let i = 0; i + 1 < L.length; i += 2) pairs.push([+L[i].trim(), L[i + 1].trim()]);
  let units = 0, i = 0; const ents = [];
  for (let k = 0; k < pairs.length; k++) if (pairs[k][0] === 9 && pairs[k][1] === '$INSUNITS') { units = +pairs[k + 1]?.[1] || 0; break; }
  while (i < pairs.length && !(pairs[i][0] === 2 && pairs[i][1] === 'ENTITIES')) i++;
  let cur = null, vtxOwner = null;
  const close = () => { if (!cur) return; if (cur.type === 'VERTEX' && vtxOwner) vtxOwner.pts.push([cur.x, cur.y, cur.bulge || 0]); else if (cur.type !== 'SEQEND' && cur.type !== 'VERTEX') { ents.push(cur); if (cur.type === 'POLYLINE') vtxOwner = cur; } if (cur.type === 'SEQEND') vtxOwner = null; cur = null; };
  for (i++; i < pairs.length; i++) {
    const [c, v] = pairs[i]; if (c === 0) { close(); if (v === 'ENDSEC') break; cur = { type: v, layer: '0', pts: [] }; continue; } if (!cur) continue;
    if (c === 8) cur.layer = v; else if (c === 1 || c === 3) cur.text = (cur.text || '') + v.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, x) => String.fromCharCode(parseInt(x, 16)));
    else if (c === 10) { if (cur.type === 'LWPOLYLINE') cur.pts.push([+v, 0, 0]); else cur.x = +v; } else if (c === 20) { if (cur.type === 'LWPOLYLINE') cur.pts.at(-1)[1] = +v; else cur.y = +v; }
    else if (c === 42) { if (cur.type === 'LWPOLYLINE' && cur.pts.length) cur.pts.at(-1)[2] = +v; else cur.bulge = +v; }
    else if (c === 11) cur.x2 = +v; else if (c === 21) cur.y2 = +v; else if (c === 40) cur.r = +v; else if (c === 50) cur.a0 = +v; else if (c === 51) cur.a1 = +v; else if (c === 70) cur.flags = +v;
  }
  close();
  const scale = { 1: .0254, 2: .3048, 4: .001, 5: .01, 6: 1 }[units] || 0;
  return { ents, units, scale };
}
// Segmente aus DXF-Elementen (Bögen in Stücken)
function dxfSegments(ents, layers) {
  const segs = [], arc = (cx, cy, r, a0, a1) => { let s = a0 * RAD, e = a1 * RAD; if (e <= s) e += Math.PI * 2; const n = Math.max(2, Math.ceil((e - s) * r / .3)); const out = []; for (let k = 0; k <= n; k++) { const t = s + (e - s) * k / n; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return out; };
  const bulgePts = (p, q, b) => { if (!b) return [p, q]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]), th = 4 * Math.atan(b), r = d / (2 * Math.sin(th / 2)), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, h = r * Math.cos(th / 2), nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d, cx = mx + nx * h * Math.sign(b), cy = my + ny * h * Math.sign(b), a0 = Math.atan2(p[1] - cy, p[0] - cx), a1 = Math.atan2(q[1] - cy, q[0] - cx); return b > 0 ? arc(cx, cy, Math.abs(r), a0 / RAD, a1 / RAD) : arc(cx, cy, Math.abs(r), a1 / RAD, a0 / RAD).reverse(); };
  for (const e of ents) { if (!layers.has(e.layer)) continue;
    if (e.type === 'LINE') segs.push({ a: [e.x, e.y], b: [e.x2, e.y2], layer: e.layer });
    else if ((e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') && e.pts.length > 1) { const P = e.pts, closed = (e.flags & 1) === 1; for (let k = 0; k < P.length - (closed ? 0 : 1); k++) { const p = P[k], q = P[(k + 1) % P.length], pts = bulgePts(p, q, p[2]); for (let j = 1; j < pts.length; j++) segs.push({ a: pts[j - 1], b: pts[j], layer: e.layer }); } }
    else if (e.type === 'ARC') { const pts = arc(e.x, e.y, e.r, e.a0, e.a1); for (let j = 1; j < pts.length; j++) segs.push({ a: pts[j - 1], b: pts[j], layer: e.layer }); }
  }
  return segs.filter(s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 1e-6);
}
// Wandkanten zu Wänden: parallele Linienpaare im Abstand 8–60 cm werden zur Mittelachse mit Dicke; übrige Linien als Wände mit Standarddicke
function segsToWalls(segs, singleT = .175) {
  const used = new Set(), walls = [], dir = s => { const d = V2.sub(s.b, s.a), L = V2.len(d); return { d: V2.mul(d, 1 / L), L }; };
  const idx = segs.map((s, i) => ({ s, i, ...dir(s) })).sort((x, y) => y.L - x.L);
  for (const A of idx) { if (used.has(A.i) || A.L < .2) continue;
    let best = null;
    for (const B of idx) { if (B.i === A.i || used.has(B.i) || B.L < .1) continue; const cr = Math.abs(A.d[0] * B.d[1] - A.d[1] * B.d[0]); if (cr > .02) continue;
      const v = V2.sub(B.s.a, A.s.a), dist = Math.abs(v[0] * A.d[1] - v[1] * A.d[0]); if (dist < .07 || dist > .62) continue;
      const pr = p => (p[0] - A.s.a[0]) * A.d[0] + (p[1] - A.s.a[1]) * A.d[1], b0 = Math.min(pr(B.s.a), pr(B.s.b)), b1 = Math.max(pr(B.s.a), pr(B.s.b)), o0 = Math.max(0, b0), o1 = Math.min(A.L, b1);
      if (o1 - o0 < Math.min(A.L, B.L) * .5) continue; if (!best || dist < best.dist || (Math.abs(dist - best.dist) < .01 && o1 - o0 > best.o1 - best.o0)) best = { B, dist, o0, o1 }; }
    if (best) { used.add(A.i); used.add(best.B.i); const n = [-A.d[1], A.d[0]], side = Math.sign((best.B.s.a[0] - A.s.a[0]) * n[0] + (best.B.s.a[1] - A.s.a[1]) * n[1]) || 1, off = V2.mul(n, side * best.dist / 2);
      walls.push({ a: V2.add(V2.add(A.s.a, V2.mul(A.d, best.o0)), off), b: V2.add(V2.add(A.s.a, V2.mul(A.d, best.o1)), off), t: Math.round(best.dist * 1000) / 1000 }); }
  }
  for (const A of idx) if (!used.has(A.i) && A.L >= .3) walls.push({ a: A.s.a, b: A.s.b, t: singleT, single: 1 });
  return joinWallEnds(walls);
}
// Wandenden zusammenführen: Enden nahe einer anderen Achse auf deren Achse oder deren Ende ziehen, damit Räume geschlossen werden
function joinWallEnds(walls) {
  for (const w of walls) for (const k of ['a', 'b']) {
    let best = null; for (const q of walls) { if (q === w) continue; const d = V2.sub(q.b, q.a), L2 = d[0] ** 2 + d[1] ** 2 || 1, t = clamp(((w[k][0] - q.a[0]) * d[0] + (w[k][1] - q.a[1]) * d[1]) / L2, 0, 1), p = V2.add(q.a, V2.mul(d, t)), dist = V2.dist(p, w[k]), lim = Math.max(w.t, q.t) * .75 + .02; if (dist < lim && (!best || dist < best.dist)) best = { p: t < .02 ? q.a : t > .98 ? q.b : p, dist }; }
    if (best) w[k] = [...best.p];
  }
  return walls.filter(w => V2.dist(w.a, w.b) > .1);
}
// Übernehmen: Wände in ein Geschoss, Räume aus geschlossenen Flächen, Namen aus Texten
function applyImport(walls, texts, f, opts = {}) {
  const xs = walls.flatMap(w => [w.a[0], w.b[0]]), ys = walls.flatMap(w => [w.a[1], w.b[1]]); if (!xs.length) return toast('Keine Wände gefunden.');
  const x0 = opts.origin ? opts.origin[0] : Math.min(...xs), y0 = opts.origin ? opts.origin[1] : Math.min(...ys), tr = p => [Math.round((p[0] - x0) * 1000) / 1000, Math.round((p[1] - y0) * 1000) / 1000];
  push(); const h = H();
  if (!isFree()) toFree(); void h;
  if (opts.replace !== false) { const ids = new Set(S.walls.filter(w => w.f === f).map(w => w.id)); S.walls = S.walls.filter(w => w.f !== f); S.ops = (S.ops || []).filter(o => !ids.has(o.wall)); S.rooms = S.rooms.filter(r => r.b || r.f !== f); }
  const outerT = Math.max(...walls.map(w => w.t)), made = walls.map(w => ({ id: uid('w'), f, a: tr(w.a), b: tr(w.b), k: w.t >= .3 || (w.t >= outerT - .02 && outerT >= .24) ? 'aussen' : w.t <= .13 ? 'trocken' : 'innen', t: clamp(w.t, .05, 1) }));
  S.walls.push(...made);
  // Außenwände: Wände auf dem äußeren Rand als Außenwand markieren
  const fpAll = wallFaces(made).filter(q => q.area < -.5).sort((a, b) => a.area - b.area)[0]?.p;
  if (fpAll) for (const w of made) { const m = V2.mul(V2.add(w.a, w.b), .5); if (fpAll.some((p, i) => { const q = fpAll[(i + 1) % fpAll.length], d = V2.sub(q, p), L2 = d[0] ** 2 + d[1] ** 2 || 1, t = clamp(((m[0] - p[0]) * d[0] + (m[1] - p[1]) * d[1]) / L2, 0, 1); return V2.dist(m, V2.add(p, V2.mul(d, t))) < .05; })) { w.k = 'aussen'; w.t = Math.max(w.t, .24); } }
  // Räume
  const faces = wallFaces(made).filter(q => q.area > 1.5); let n = 0;
  for (const q of faces) { const b = polyBox(q.p), c = polyCentroid(q.p), tx = texts.map(t => ({ ...t, p: tr(t.p) })).filter(t => inPoly(t.p[0], t.p[1], q.p) && /[A-Za-zÄÖÜäöü]{2}/.test(t.s) && !/m²|m2\b|qm\b/i.test(t.s)).sort((a, b2) => V2.dist(a.p, c) - V2.dist(b2.p, c));
    const name = (tx[0]?.s || `Raum ${++n}`).replace(/\\P/g, ' ').replace(/\{\\[^;]*;|\}/g, '').trim().slice(0, 40), type = roomTypeOf(name, Math.abs(q.area));
    S.rooms.push({ id: uid('r'), f, name, type, x: b[0], z: b[1], w: b[2] - b[0], d: b[3] - b[1], poly: q.p.map(p => [...p]) }); }
  for (const o of opts.ops || []) { const w = made[o.wi]; if (w) S.ops.push({ id: uid('o'), f, wall: w.id, side: null, k: o.door ? 'tuer' : 'fenster', w: o.w, h: o.h, sill: o.sill, pos: o.pos }); }
  normalizeFree(); commit(); ui.f = f;
  toast(`${made.length} Wände und ${faces.length} Räume übernommen${opts.ops?.length ? `, ${opts.ops.length} Öffnungen` : ''}. Bitte Wandarten und Raumtypen prüfen.`);
}
function roomTypeOf(name, a) {
  const n = name.toLowerCase(), M = [[/bad|dusche/, 'bad'], [/wc|gäste-?wc|toilette/, 'wc'], [/küche|kochen/, 'kueche'], [/wohn|essen|living/, 'wohnen'], [/schlaf|eltern/, 'schlafen'], [/kind/, 'kind'], [/flur|diele|gang|eingang|treppe|garderobe/, 'flur'], [/hwr|hauswirt|wasch/, 'hwr'], [/technik|heiz|hausanschl/, 'technik'], [/büro|arbeit|gast/, 'arbeiten'], [/abstell|vorrat|keller|ankleide/, 'abstell'], [/garage/, 'garage'], [/hobby/, 'hobby']];
  for (const [re, t] of M) if (re.test(n) && TYPES[t]) return t; return a < 4 ? 'abstell' : 'wohnen';
}
async function importDxf(txt, name) {
  let D; try { D = parseDxf(txt); } catch (e) { return toast('DXF nicht lesbar: ' + (e.message || e)); }
  const layers = {}; for (const e of D.ents) if (['LINE', 'LWPOLYLINE', 'POLYLINE', 'ARC'].includes(e.type)) layers[e.layer] = (layers[e.layer] || 0) + 1;
  const names = Object.keys(layers).sort((a, b) => layers[b] - layers[a]); if (!names.length) return toast('Im DXF wurden keine Linien gefunden.');
  const pre = l => /wand|wall|mauer|a-wall|tragend|waende/i.test(l), anyPre = names.some(pre);
  const sizes = D.ents.flatMap(e => e.type === 'LINE' ? [Math.hypot(e.x2 - e.x, e.y2 - e.y)] : []), med = sizes.sort((a, b) => a - b)[sizes.length >> 1] || 1, auto = D.scale || (med > 100 ? .001 : med > 10 ? .01 : 1);
  const r = await ask('DXF übernehmen', `<p class="note" style="margin:0">${esc(name)} · ${D.ents.length} Elemente. Gewählte Layer werden zu Wänden: parallele Linien im Abstand 8–60 cm ergeben eine Wand mit dieser Dicke, Räume entstehen aus geschlossenen Flächen, Raumnamen aus Texten darin.</p>
    <div class="g2"><label class="f">Einheit der Zeichnung<select name="u">${[[.001, 'Millimeter'], [.01, 'Zentimeter'], [1, 'Meter']].map(([v, n]) => `<option value="${v}" ${v === auto ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Geschoss<select name="f">${FL().filter(f => !isDG(f)).map(f => `<option value="${f}" ${f === ui.f ? 'selected' : ''}>${fname(f)}</option>`).join('')}</select></label></div>
    <div class="note" style="margin:0">Layer:</div><div style="max-height:180px;overflow:auto">${names.map((l, i) => `<label class="ck" style="display:block"><input type="checkbox" name="L${i}" ${(anyPre ? pre(l) : i === 0) ? 'checked' : ''}> ${esc(l)} <small>(${layers[l]})</small></label>`).join('')}</div>
    <label class="ck"><input type="checkbox" name="rep" checked> Wände und Räume dieses Geschosses ersetzen</label>`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return; const sel = new Set(names.filter((l, i) => r['L' + i])); if (!sel.size) return toast('Kein Layer gewählt.');
  const s = +r.u, segs = dxfSegments(D.ents, sel).map(q => ({ a: V2.mul(q.a, s), b: V2.mul(q.b, s) })), texts = D.ents.filter(e => (e.type === 'TEXT' || e.type === 'MTEXT') && e.text).map(e => ({ s: e.text, p: [e.x * s, e.y * s] }));
  if (segs.length > 6000) return toast('Zu viele Linien auf den gewählten Layern – bitte nur den Wand-Layer wählen.');
  applyImport(segsToWalls(segs), texts, +r.f, { replace: !!r.rep });
}
/* ---------- IFC (STEP) ---------- */
function parseStep(txt) {
  const map = new Map(), re = /#(\d+)\s*=\s*([A-Z0-9_]+)\s*\(([\s\S]*?)\);\s*(?=#\d+\s*=|ENDSEC)/g; let m;
  const parseArgs = s => { let i = 0; const val = () => { while (s[i] === ' ' || s[i] === '\n' || s[i] === '\r' || s[i] === '\t') i++; const c = s[i];
      if (c === '(') { i++; const arr = []; while (true) { while (/\s/.test(s[i])) i++; if (s[i] === ')') { i++; break; } arr.push(val()); while (/\s/.test(s[i])) i++; if (s[i] === ',') i++; } return arr; }
      if (c === "'") { let j = i + 1, out = ''; while (j < s.length) { if (s[j] === "'" && s[j + 1] === "'") { out += "'"; j += 2; continue; } if (s[j] === "'") break; out += s[j++]; } i = j + 1; return { str: out.replace(/\\X2\\([0-9A-F]+)\\X0\\/g, (_, h) => h.match(/.{4}/g).map(x => String.fromCharCode(parseInt(x, 16))).join('')).replace(/\\X\\([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) }; }
      if (c === '#') { let j = i + 1; while (/\d/.test(s[j])) j++; const r = +s.slice(i + 1, j); i = j; return { ref: r }; }
      if (c === '.') { const j = s.indexOf('.', i + 1); const e = s.slice(i + 1, j); i = j + 1; return { en: e }; }
      if (c === '$' || c === '*') { i++; return null; }
      if (/[A-Z]/.test(c)) { let j = i; while (/[A-Z0-9_]/.test(s[j])) j++; const t = s.slice(i, j); i = j; const v = val(); return { typed: t, v: Array.isArray(v) ? v[0] : v }; }
      let j = i; while (j < s.length && !/[,)\s]/.test(s[j])) j++; const n = +s.slice(i, j); i = j; return n; };
    const out = []; while (i < s.length) { while (/\s/.test(s[i])) i++; if (i >= s.length) break; out.push(val()); while (/\s/.test(s[i])) i++; if (s[i] === ',') i++; else break; } return out; };
  while ((m = re.exec(txt))) { try { map.set(+m[1], { t: m[2], a: parseArgs(m[3]) }); } catch (e) { /* Zeile überspringen */ } }
  return map;
}
function ifcModel(txt) {
  const M = parseStep(txt), get = r => r && M.get(r.ref), byType = t => [...M.entries()].filter(([, e]) => e.t === t);
  let unit = 1; for (const [, e] of byType('IFCSIUNIT')) if (e.a[1]?.en === 'LENGTHUNIT') unit = e.a[2]?.en === 'MILLI' ? .001 : e.a[2]?.en === 'CENTI' ? .01 : 1;
  const pt = r => { const e = get(r); return e ? e.a[0].map(Number) : [0, 0, 0]; }, dirv = r => { const e = get(r); return e ? e.a[0].map(Number) : null; };
  // 2D-Transformation (x, y, Drehung) und Höhe einer Platzierungskette
  const ax = r => { const e = get(r); if (!e) return { x: 0, y: 0, z: 0, c: 1, s: 0 }; const p = pt(e.a[0]), d = e.t === 'IFCAXIS2PLACEMENT3D' ? dirv(e.a[2]) : dirv(e.a[1]); const L = d ? Math.hypot(d[0], d[1]) || 1 : 1; return { x: p[0], y: p[1], z: p[2] || 0, c: d ? d[0] / L : 1, s: d ? d[1] / L : 0 }; };
  const comp = (A, B) => ({ x: A.x + A.c * B.x - A.s * B.y, y: A.y + A.s * B.x + A.c * B.y, z: A.z + B.z, c: A.c * B.c - A.s * B.s, s: A.s * B.c + A.c * B.s });
  const place = r => { const e = get(r); if (!e) return ax(null); const rel = ax(e.a[1]); return e.a[0] ? comp(place(e.a[0]), rel) : rel; };
  const apply = (T, p) => [T.x + T.c * p[0] - T.s * p[1], T.y + T.s * p[0] + T.c * p[1]];
  // Grundriss eines Körpers: Profil des ersten extrudierten Körpers
  const body = e => { const rep = get(e.a[6]); if (!rep) return null; for (const sr of rep.a[2] || []) { const s = get(sr); for (const ir of s?.a[3] || []) { let it = get(ir); if (it?.t === 'IFCBOOLEANCLIPPINGRESULT' || it?.t === 'IFCBOOLEANRESULT') it = get(it.a[1]); if (it?.t !== 'IFCEXTRUDEDAREASOLID') continue;
        const prof = get(it.a[0]), P = ax(it.a[1]), depth = +it.a[3] * unit; let pts = null;
        if (prof?.t === 'IFCRECTANGLEPROFILEDEF') { const pp = ax(prof.a[2]), X = +prof.a[3] / 2, Y = +prof.a[4] / 2; pts = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]].map(q => apply(pp, q)); }
        else if (prof?.t === 'IFCARBITRARYCLOSEDPROFILEDEF') { const c = get(prof.a[2]); if (c?.t === 'IFCPOLYLINE') pts = c.a[0].map(r => pt(r).slice(0, 2)); else if (c?.t === 'IFCINDEXEDPOLYCURVE') pts = get(c.a[0]).a[0].map(q => q.map(Number)); }
        if (pts) return { pts: pts.map(q => apply(P, q)), depth, z0: P.z }; } } return null; };
  const bldOf = new Map(); for (const [, e] of byType('IFCRELAGGREGATES')) { if (get(e.a[4])?.t === 'IFCBUILDING') for (const r of e.a[5] || []) bldOf.set(r.ref, e.a[4].ref); }
  const storeys = byType('IFCBUILDINGSTOREY').map(([id, e]) => ({ id, bld: bldOf.get(id), bname: get({ ref: bldOf.get(id) })?.a[2]?.str || '', name: e.a[2]?.str || 'Geschoss', elev: (+e.a[9] || place(e.a[5]).z) * unit })).sort((a, b) => a.elev - b.elev);
  const contIn = new Map(); for (const [, e] of byType('IFCRELCONTAINEDINSPATIALSTRUCTURE')) for (const r of e.a[4] || []) contIn.set(r.ref, e.a[5]?.ref);
  for (const [, e] of byType('IFCRELAGGREGATES')) for (const r of e.a[5] || []) if (!contIn.has(r.ref)) contIn.set(r.ref, e.a[4]?.ref);
  const voids = new Map(); for (const [, e] of byType('IFCRELVOIDSELEMENT')) voids.set(e.a[5]?.ref, e.a[4]?.ref);
  const fills = new Map(); for (const [, e] of byType('IFCRELFILLSELEMENT')) fills.set(e.a[4]?.ref, get(e.a[5])?.t);
  const walls = [], spaces = [], ops = [];
  for (const [id, e] of [...byType('IFCWALL'), ...byType('IFCWALLSTANDARDCASE')]) { const b = body(e); if (!b || b.pts.length < 3) continue; const T = place(e.a[5]), P = b.pts.map(q => apply(T, q).map(v => v * unit));
    // längste Kante = Wandrichtung, Dicke = Abstand der Gegenseite
    let best = 0, bi = 0; P.forEach((p, i) => { const L = V2.dist(p, P[(i + 1) % P.length]); if (L > best) { best = L; bi = i; } }); const a = P[bi], c = P[(bi + 1) % P.length], u = V2.mul(V2.sub(c, a), 1 / best), n = [-u[1], u[0]];
    const ds = P.map(p => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]), t = Math.max(...ds) - Math.min(...ds), off = (Math.max(...ds) + Math.min(...ds)) / 2, ss = P.map(p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]), s0 = Math.min(...ss), s1 = Math.max(...ss);
    walls.push({ id, st: contIn.get(id), a: V2.add(V2.add(a, V2.mul(u, s0)), V2.mul(n, off)), b: V2.add(V2.add(a, V2.mul(u, s1)), V2.mul(n, off)), t: Math.max(.05, t), u, base: T.z * unit }); }
  for (const [id, e] of byType('IFCSPACE')) { const b = body(e); if (!b) continue; const T = place(e.a[5]); spaces.push({ st: contIn.get(id), name: e.a[7]?.str || e.a[2]?.str || 'Raum', long: e.a[2]?.str, pts: b.pts.map(q => apply(T, q).map(v => v * unit)) }); }
  for (const [id, e] of byType('IFCOPENINGELEMENT')) { const wid = voids.get(id), w = walls.find(q => q.id === wid); if (!w) continue; const b = body(e); if (!b) continue; const T = place(e.a[5]), P = b.pts.map(q => apply(T, q).map(v => v * unit)), ss = P.map(p => (p[0] - w.a[0]) * w.u[0] + (p[1] - w.a[1]) * w.u[1]);
    ops.push({ wall: wid, pos: (Math.min(...ss) + Math.max(...ss)) / 2, w: Math.max(...ss) - Math.min(...ss), h: b.depth, sill: Math.max(0, (T.z + b.z0) * unit - w.base), door: /DOOR/.test(fills.get(id) || '') }); }
  return { storeys, walls, spaces, ops, unit };
}
async function importIfc(txt, name) {
  let D; try { D = ifcModel(txt); } catch (e) { return toast('IFC nicht lesbar: ' + (e.message || e)); }
  if (!D.walls.length) return toast('Im IFC wurden keine Wände mit lesbarer Geometrie gefunden.');
  const cnt = new Map(); for (const w of D.walls) { const s = D.storeys.find(q => q.id === w.st); if (s) cnt.set(s.bld, (cnt.get(s.bld) || 0) + 1); }
  const main = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0], others = cnt.size - 1;
  const sts = D.storeys.filter(s => s.bld === main && D.walls.some(w => w.st === s.id)), fl = FL().filter(f => !isDG(f)), below = sts.filter(s => s.elev < -.5).length;
  const defF = i => { const k = i < below ? fl.filter(f => f < 0).at(-(below - i)) : fl.filter(f => f >= 0)[i - below]; return k ?? ''; };
  const r = await ask('IFC übernehmen', `<p class="note" style="margin:0">${esc(name)} · ${D.walls.length} Wände, ${D.spaces.length} Räume, ${D.ops.length} Öffnungen in ${sts.length} Geschossen.</p>
    ${others > 0 ? `<p class="note" style="margin:0">Übernommen wird das Hauptgebäude${sts[0]?.bname ? ` „${esc(sts[0].bname)}“` : ''}; ${others} weitere Gebäude bleiben außen vor.</p>` : ''}
    ${sts.map((s, i) => `<label class="f">${esc(s.name)} (${fmt(s.elev)} m) übernehmen als<select name="s${i}"><option value="">nicht übernehmen</option>${fl.map(f => `<option value="${f}" ${f === defF(i) ? 'selected' : ''}>${fname(f)}</option>`).join('')}</select></label>`).join('')}
    <p class="note" style="margin:0">Bestehende Wände und Räume der gewählten Geschosse werden ersetzt.</p>`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return; let first = true; const all = sts.filter((s, i) => r['s' + i]).flatMap(s => D.walls.filter(w => w.st === s.id)), origin = [Math.min(...all.flatMap(w => [w.a[0], w.b[0]])), Math.min(...all.flatMap(w => [w.a[1], w.b[1]]))];
  sts.forEach((s, i) => { if (r['s' + i] === '' || r['s' + i] == null) return; const f = +r['s' + i], ws = D.walls.filter(w => w.st === s.id), idx = new Map(ws.map((w, k) => [w.id, k]));
    const texts = D.spaces.filter(q => q.st === s.id).map(q => ({ s: q.long && q.long !== q.name ? q.long : q.name, p: polyCentroid(q.pts) }));
    const ops = D.ops.filter(o => idx.has(o.wall)).map(o => ({ ...o, wi: idx.get(o.wall) }));
    applyImport(joinWallEnds(ws.map(w => ({ a: w.a, b: w.b, t: w.t }))), texts, f, { replace: true, ops, origin }); first = false; });
  if (first) toast('Kein Geschoss gewählt.');
}
