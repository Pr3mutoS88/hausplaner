/* ---------- Flurstück und Gelände aus amtlichen Geodaten ---------- */
// UTM (ETRS89, Zone 32 oder 33) ↔ geografische Koordinaten, Genauigkeit im Millimeterbereich
const UTM_K0 = .9996, UTM_A = 6378137, UTM_F = 1 / 298.257222101, UTM_E2 = UTM_F * (2 - UTM_F), UTM_EP2 = UTM_E2 / (1 - UTM_E2);
function utmToLL(E, N, zone) {
  const x = E - 5e5, y = N, M = y / UTM_K0, mu = M / (UTM_A * (1 - UTM_E2 / 4 - 3 * UTM_E2 ** 2 / 64 - 5 * UTM_E2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - UTM_E2)) / (1 + Math.sqrt(1 - UTM_E2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const C1 = UTM_EP2 * Math.cos(p1) ** 2, T1 = Math.tan(p1) ** 2, N1 = UTM_A / Math.sqrt(1 - UTM_E2 * Math.sin(p1) ** 2), R1 = UTM_A * (1 - UTM_E2) / (1 - UTM_E2 * Math.sin(p1) ** 2) ** 1.5, D = x / (N1 * UTM_K0);
  const lat = p1 - N1 * Math.tan(p1) / R1 * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * UTM_EP2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * UTM_EP2 - 3 * C1 ** 2) * D ** 6 / 720);
  const lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * UTM_EP2 + 24 * T1 ** 2) * D ** 5 / 120) / Math.cos(p1);
  return [lat / RAD, (zone * 6 - 183) + lon / RAD];
}
function llToUtm(lat, lon, zone) {
  const la = lat * RAD, l0 = (zone * 6 - 183) * RAD, N1 = UTM_A / Math.sqrt(1 - UTM_E2 * Math.sin(la) ** 2), T = Math.tan(la) ** 2, C = UTM_EP2 * Math.cos(la) ** 2, A = Math.cos(la) * (lon * RAD - l0);
  const M = UTM_A * ((1 - UTM_E2 / 4 - 3 * UTM_E2 ** 2 / 64 - 5 * UTM_E2 ** 3 / 256) * la - (3 * UTM_E2 / 8 + 3 * UTM_E2 ** 2 / 32 + 45 * UTM_E2 ** 3 / 1024) * Math.sin(2 * la) + (15 * UTM_E2 ** 2 / 256 + 45 * UTM_E2 ** 3 / 1024) * Math.sin(4 * la) - 35 * UTM_E2 ** 3 / 3072 * Math.sin(6 * la));
  const E = UTM_K0 * N1 * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * UTM_EP2) * A ** 5 / 120) + 5e5;
  const Nn = UTM_K0 * (M + N1 * Math.tan(la) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * UTM_EP2) * A ** 6 / 720));
  return [E, Nn];
}

/* --- Leser --- */
// GeoJSON: Flächen mit Eigenschaften; Längen/Breiten werden später nach UTM umgerechnet
function geoFromGeoJson(txt) {
  const d = JSON.parse(txt), feats = d.type === 'FeatureCollection' ? d.features : d.type === 'Feature' ? [d] : [{ geometry: d, properties: {} }], out = [];
  for (const f of feats || []) { const g = f?.geometry; if (!g) continue; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of polys) if (p?.[0]?.length >= 4) out.push({ ring: p[0].map(c => [+c[0], +c[1]]), props: f.properties || {} }); }
  return { feats: out, crs: JSON.stringify(d.crs || '') };
}
// Shapefile (.shp mit .dbf): Flächen (Typ 5, 15, 25) und Sachdaten
function geoFromShp(shp, dbf, cpg) {
  const v = new DataView(shp), out = []; let o = 100;
  while (o + 8 <= v.byteLength) {
    const len = v.getInt32(o + 4, false) * 2, c = o + 8, type = v.getInt32(c, true);
    if ([5, 15, 25].includes(type)) { const np = v.getInt32(c + 36, true), n = v.getInt32(c + 40, true), parts = [], pts = [];
      for (let i = 0; i < np; i++) parts.push(v.getInt32(c + 44 + i * 4, true));
      const p0 = c + 44 + np * 4; for (let i = 0; i < n; i++) pts.push([v.getFloat64(p0 + i * 16, true), v.getFloat64(p0 + i * 16 + 8, true)]);
      out.push({ ring: pts.slice(parts[0], np > 1 ? parts[1] : n), props: {} }); } else out.push(null);
    o = c + len;
  }
  if (dbf) { const d = new DataView(dbf), nRec = d.getUint32(4, true), hl = d.getUint16(8, true), rl = d.getUint16(10, true), fields = [];
    const dec = new TextDecoder(/1252|latin/i.test(cpg || '') ? 'windows-1252' : 'utf-8'), u8 = new Uint8Array(dbf);
    for (let p = 32; p < hl - 1 && u8[p] !== 0x0d; p += 32) fields.push({ name: dec.decode(u8.subarray(p, p + 11)).replace(/\0.*$/, '').trim(), len: u8[p + 16] });
    for (let r = 0; r < Math.min(nRec, out.length); r++) { if (!out[r]) continue; let p = hl + r * rl + 1; for (const f of fields) { out[r].props[f.name] = dec.decode(u8.subarray(p, p + f.len)).trim(); p += f.len; } } }
  return { feats: out.filter(Boolean) };
}
// Höhenpunkte: XYZ-Text (Rechtswert Hochwert Höhe) oder ESRI-ASCII-Raster
function geoPoints(txt, keep) {
  const pts = [];
  if (/^\s*ncols/i.test(txt)) {
    const lines = txt.split(/\r?\n/), H = {}; let i = 0; for (; i < 7 && i < lines.length; i++) { const m = lines[i].trim().match(/^([a-z_]+)\s+(-?[\d.eE+-]+)$/i); if (!m) break; H[m[1].toLowerCase()] = +m[2]; }
    const cs = H.cellsize, x0 = (H.xllcorner ?? H.xllcenter - cs / 2) + cs / 2, y0 = (H.yllcorner ?? H.yllcenter - cs / 2) + cs / 2, nd = H.nodata_value ?? -9999;
    for (let r = 0; r < H.nrows; r++) { const row = (lines[i + r] || '').trim().split(/\s+/); for (let c = 0; c < H.ncols; c++) { const z = +row[c]; if (z === nd || !Number.isFinite(z)) continue; const E = x0 + c * cs, N = y0 + (H.nrows - 1 - r) * cs; if (keep(E, N)) pts.push([E, N, z]); } }
    return pts;
  }
  const re = /(-?\d+(?:[.,]\d+)?)[\s,;]+(-?\d+(?:[.,]\d+)?)[\s,;]+(-?\d+(?:[.,]\d+)?)/;
  for (const ln of txt.split(/\r?\n/)) { const m = ln.match(re); if (!m) continue; const E = +m[1].replace(',', '.'), N = +m[2].replace(',', '.'), z = +m[3].replace(',', '.'); if (keep(E, N)) pts.push([E, N, z]); }
  return pts;
}
// Zone aus Rechtswert mit Zonenkennung (z. B. 32 412 345,6) oder aus der Projektionsangabe
const zoneOf = (E, hint) => E > 1e7 ? Math.floor(E / 1e6) : /25833|zone[ _]?33|UTM33/i.test(hint || '') ? 33 : 32;
const stripZone = E => E > 1e7 ? E % 1e6 : E;

/* --- Flurstück übernehmen --- */
const FLST_KEYS = ['flurstueckskennzeichen', 'flstkennz', 'fsk', 'kennzeichen', 'flurstnr', 'flstnr', 'flurstueck', 'zaehler', 'label', 'name', 'id'];
const flstLabel = p => { const k = Object.keys(p).find(k => FLST_KEYS.includes(k.toLowerCase())); const z = p.zaehler ?? p.ZAEHLER, n = p.nenner ?? p.NENNER; return z ? `${z}${n ? '/' + n : ''}` : k ? String(p[k]) : ''; };
async function importParcel(feats, hint, name) {
  if (!feats.length) return toast(`${name}: keine Flächen gefunden.`);
  const ll = feats[0].ring.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90);
  const zone0 = ll ? (feats[0].ring[0][0] >= 12 ? 33 : 32) : zoneOf(feats[0].ring[0][0], hint);
  const toUtm = ring => ring.map(([x, y]) => ll ? llToUtm(y, x, zone0) : [stripZone(x), y]);
  const list = feats.map((f, i) => { const r = toUtm(f.ring); return { i, r, A: Math.abs(polyArea(r)), lab: flstLabel(f.props), props: f.props }; }).filter(q => q.A > 20 && q.A < 2e5);
  if (!list.length) return toast(`${name}: keine passenden Flurstücke (20 m² bis 20 ha).`);
  const show = q => `<label class="opt"><input type="radio" name="p" value="${q.i}"><span><b>${esc(q.lab || 'Fläche ' + (q.i + 1))}</b> – ${fmt(q.A, 0)} m²${Object.entries(q.props).filter(([k]) => /gemarkung|flur$|lage|strasse|adresse/i.test(k)).map(([k, v]) => ` · ${esc(String(v)).slice(0, 40)}`).join('')}</span></label>`;
  const many = list.length > 30;
  let r = await ask('Flurstück wählen', `<p class="note" style="margin-top:0">${list.length} Flächen in „${esc(name)}“${ll ? '' : ` · UTM-Zone ${zone0}`}.${many ? ' Flurstücksnummer eingeben, um die Liste einzugrenzen.' : ''}</p>
    ${many ? '<label class="f">Flurstück (Nummer oder Teil davon)<input type="text" name="q" autofocus></label>' : list.map(show).join('')}`, [['Abbrechen', ''], [many ? 'Suchen' : 'Weiter', 'ok', 1]], true);
  if (!r) return;
  let pick = list.find(q => String(q.i) === r.p);
  if (many) { const q = String(r.q || '').trim().toLowerCase(), hit = list.filter(x => !q || x.lab.toLowerCase().includes(q) || Object.values(x.props).some(v => String(v).toLowerCase() === q)).slice(0, 30);
    if (!hit.length) return toast('Kein Flurstück gefunden.'); if (hit.length === 1) pick = hit[0];
    else { r = await ask('Flurstück wählen', hit.map(show).join(''), [['Abbrechen', ''], ['Weiter', 'ok', 1]], true); if (!r) return; pick = hit.find(x => String(x.i) === r.p); } }
  if (!pick) return toast('Kein Flurstück gewählt.');
  // Ring ohne doppelten Schlusspunkt, gegen den Uhrzeigersinn; Kanten zur Auswahl der Straßenseite
  let R = pick.r.slice(); if (V2.dist(R[0], R.at(-1)) < .01) R.pop(); if (polyArea(R) < 0) R.reverse();
  const edges = R.map((a, i) => { const b = R[(i + 1) % R.length], L = V2.dist(a, b), out = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], az = (Math.atan2(out[0], out[1]) / RAD + 360) % 360; return { i, L, az }; }).filter(e => e.L > 1);
  const longest = edges.reduce((m, e) => e.L > m.L ? e : m, edges[0]);
  r = await ask('Straßenseite', `<p class="note" style="margin-top:0">Welche Grenze liegt an der Straße? Im Programm liegt sie vorn, alles andere richtet sich danach aus.</p>
    ${edges.map(e => `<label class="opt"><input type="radio" name="e" value="${e.i}" ${e === longest ? 'checked' : ''}><span><b>Kante ${e.i + 1}</b> – ${fmt(e.L, 1)} m, zeigt nach ${compass(e.az)}</span></label>`).join('')}`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return;
  const k = +r.e, A = R[k], B = R[(k + 1) % R.length], u = V2.mul(V2.sub(B, A), 1 / V2.dist(A, B)), v = [-u[1], u[0]]; // innen liegt links der Kante (gegen den Uhrzeigersinn)
  let loc = R.map(p => { const q = V2.sub(p, A); return [q[0] * u[0] + q[1] * u[1], q[0] * v[0] + q[1] * v[1]]; });
  const dx = -Math.min(...loc.map(p => p[0])); loc = loc.map(([x, z]) => [Math.round((x + dx) * 100) / 100, Math.max(0, Math.round(z * 100) / 100)]);
  const c = polyCentroid(R), [lat, lon] = utmToLL(c[0], c[1], zone0);
  push(); S.plot.poly = loc.slice(k).concat(loc.slice(0, k)); plotNorm();
  S.geo = { zone: zone0, E0: A[0], N0: A[1], ux: u[0], uy: u[1], vx: v[0], vy: v[1], dx, flst: pick.lab || '' };
  S.loc.lat = Math.round(lat * 1e4) / 1e4; S.loc.lon = Math.round(lon * 1e4) / 1e4; S.loc.north = Math.round(((Math.atan2(v[0], v[1]) / RAD) + 360) % 360 * 10) / 10;
  if (pick.lab) { S.pk ||= {}; S.pk.flst ||= pick.lab; }
  const h = H(); h.x = clamp(h.x, 0, Math.max(0, S.plot.w - h.w)); h.z = clamp(h.z, 0, Math.max(0, S.plot.d - h.d));
  commit(); toast(`Flurstück ${pick.lab || ''} übernommen: ${fmt(plotArea(), 0)} m², Rückseite nach ${compass(S.loc.north)}. Haus bitte auf dem Grundstück ausrichten.`);
}
// Gelände: Ebenen-Ansatz mit vier Eckhöhen (bilinear) nach kleinsten Quadraten; 0 = Gelände in Hausmitte
function importTerrain(txt, name) {
  const G = S.geo; if (!G) return toast('Bitte zuerst das Flurstück importieren – erst dann passt das Geländemodell an die richtige Stelle.');
  const P = S.plot, toL = (E, N) => { const q = [stripZone(E) - G.E0, N - G.N0]; return [q[0] * G.ux + q[1] * G.uy + G.dx, q[0] * G.vx + q[1] * G.vy]; };
  const m = 2, pts = geoPoints(txt, (E, N) => { const [x, z] = toL(E, N); return x > -m && x < P.w + m && z > -m && z < P.d + m; }).map(([E, N, h]) => [...toL(E, N), h]);
  if (pts.length < 8) return toast(`${name}: keine Höhenpunkte auf dem Grundstück – passt die Kachel zum Flurstück?`);
  // Normalgleichungen für h = a·(1-s)(1-t) + b·s(1-t) + c·(1-s)t + d·st
  const M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);
  for (const [x, z, h] of pts) { const s = clamp(x / P.w, 0, 1), t = clamp(z / P.d, 0, 1), f = [(1 - s) * (1 - t), s * (1 - t), (1 - s) * t, s * t]; for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) M[i][j] += f[i] * f[j]; M[i][4] += f[i] * h; } }
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 4; r++) if (r !== i) { const q = M[r][i] / M[i][i]; for (let c = i; c < 5; c++) M[r][c] -= q * M[i][c]; } }
  const cf = M.map((r, i) => r[4] / r[i]), at = (x, z) => { const s = x / P.w, t = z / P.d; return cf[0] * (1 - s) * (1 - t) + cf[1] * s * (1 - t) + cf[2] * (1 - s) * t + cf[3] * s * t; };
  const rms = Math.sqrt(pts.reduce((a, [x, z, h]) => a + (h - at(x, z)) ** 2, 0) / pts.length), h = H(), h0 = at(h.x + h.w / 2, h.z + h.d / 2), r2 = v => Math.round((v - h0) * 100) / 100;
  push(); S.terrain = { on: true, vl: r2(cf[0]), vr: r2(cf[1]), hl: r2(cf[2]), hr: r2(cf[3]) }; S.geo.h0 = Math.round(h0 * 100) / 100; commit();
  toast(`Gelände aus ${pts.length} Höhenpunkten: 0,00 = ${fmt(h0, 2)} m ü. NHN, Ecken ${[cf[0], cf[1], cf[2], cf[3]].map(r2).map(v => fmt(v, 2)).join(' / ')} m${rms > .3 ? ` · Abweichung ${fmt(rms, 2)} m – das Gelände ist unregelmäßiger als vier Ecken abbilden` : ''}.`);
}
const isGeo = f => /\.(geojson|shp|dbf|prj|cpg|shx|xyz|asc)$/i.test(f.name);
async function handleGeoFiles(files) {
  const by = ext => files.find(f => new RegExp('\\.' + ext + '$', 'i').test(f.name));
  const shp = by('shp'), gj = files.find(f => /\.geojson$/i.test(f.name)), dgm = files.filter(f => /\.(xyz|asc)$/i.test(f.name));
  if (shp) { const prj = by('prj'), cpg = by('cpg'), g = geoFromShp(await shp.arrayBuffer(), by('dbf') ? await by('dbf').arrayBuffer() : null, cpg ? await cpg.text() : ''); await importParcel(g.feats, prj ? await prj.text() : '', shp.name); }
  else if (gj) { const g = geoFromGeoJson(await gj.text()); await importParcel(g.feats, g.crs, gj.name); }
  else if (files.some(f => /\.(dbf|prj|cpg|shx)$/i.test(f.name)) && !dgm.length) toast('Zum Shapefile gehören .shp und .dbf – bitte beide zusammen ins Fenster ziehen.');
  for (const f of dgm) importTerrain(await f.text(), f.name);
}
function geoHelp() {
  ask('Flurstück und Gelände aus amtlichen Daten', `<p>Die Vermessungsverwaltungen der Länder bieten Liegenschaftskataster und Geländemodelle an, in vielen Ländern kostenlos als Open Data.</p>
    <ol><li><b>Flurstücke</b> (ALKIS) als <b>Shapefile</b> (.shp mit .dbf) oder <b>GeoJSON</b> herunterladen und hier ins Fenster ziehen. Dann Flurstück und Straßenseite wählen.</li>
    <li><b>Digitales Geländemodell</b> (DGM1) der passenden Kachel als <b>XYZ</b> oder <b>ASCII-Raster</b> (.asc) ins Fenster ziehen. Die Geländehöhen an den Grundstücksecken werden daraus berechnet.</li></ol>
    <p class="note">Koordinaten in ETRS89/UTM Zone 32 oder 33 (auch mit vorangestellter Zone) oder in Längen- und Breitengraden. Ältere Gauß-Krüger-Daten bitte vorher umrechnen. Die Daten ersetzen keinen amtlichen Lageplan.</p>
    ${S.geo ? `<p class="note">Übernommen: Flurstück ${esc(S.geo.flst || '–')}, UTM-Zone ${S.geo.zone}${S.geo.h0 !== undefined ? `, 0,00 = ${fmt(S.geo.h0, 2)} m ü. NHN` : ''}.</p>` : ''}`, [['Schließen', ''], ['Dateien wählen …', 'ok', 1]]).then(r => { if (r) $('#fileIn').click(); });
}
