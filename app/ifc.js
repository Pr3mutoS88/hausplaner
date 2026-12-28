// Hausplaner 3D – IFC4-Ausgabe (STEP, ISO 10303-21). Geometrie als extrudierte Profile und Rohrachsen.
// Koordinaten: Modell x (rechts), z (von der Straße weg), y (oben) → IFC X, Y, Z in Metern.

const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function ifcGuid(rand = n => crypto.getRandomValues(new Uint8Array(n))) {
  const b = rand(16); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  let n = 0n; for (const x of b) n = (n << 8n) | BigInt(x);
  let s = ''; for (let i = 0; i < 22; i++) { s = B64[Number(n & 63n)] + s; n >>= 6n; }
  return s;
}
// Zeichenketten nach ISO 10303-21: Sonderzeichen als \X2\…\X0\
export function str(t) {
  if (t == null) return '$';
  let o = '';
  for (const ch of String(t)) {
    const c = ch.codePointAt(0);
    if (ch === "'") o += "''"; else if (ch === '\\') o += '\\\\';
    else if (c >= 32 && c < 127) o += ch;
    else if (c < 0x10000) o += '\\X2\\' + c.toString(16).toUpperCase().padStart(4, '0') + '\\X0\\';
  }
  return `'${o}'`;
}
export const real = v => { const x = Math.round(Number(v) * 1e6) / 1e6; if (!Number.isFinite(x)) return '0.'; const s = String(x); return /[.e]/.test(s) ? s.replace(/e/, 'E') : s + '.'; };

export class IfcFile {
  constructor(name, app) {
    this.lines = []; this.n = 0; this.name = name; this.app = app; this.contain = new Map(); this.psets = [];
    this.origin = this.e(`IFCCARTESIANPOINT((0.,0.,0.))`);
    this.zDir = this.e('IFCDIRECTION((0.,0.,1.))'); this.xDir = this.e('IFCDIRECTION((1.,0.,0.))');
    this.wcs = this.e(`IFCAXIS2PLACEMENT3D(${this.origin},$,$)`);
    this.ctx = this.e(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${this.wcs},$)`);
    this.body = this.e(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${this.ctx},$,.MODEL_VIEW.,$)`);
    const u = ['.LENGTHUNIT.,$,.METRE.', '.AREAUNIT.,$,.SQUARE_METRE.', '.VOLUMEUNIT.,$,.CUBIC_METRE.', '.PLANEANGLEUNIT.,$,.RADIAN.'].map(x => this.e(`IFCSIUNIT(*,${x})`));
    this.units = this.e(`IFCUNITASSIGNMENT((${u.join(',')}))`);
    this.project = this.e(`IFCPROJECT('${ifcGuid()}',$,${str(name)},$,$,$,$,(${this.ctx}),${this.units})`);
  }
  e(t) { const id = '#' + (++this.n); this.lines.push(`${id}=${t};`); return id; }
  pt(x, y, z) { return z === undefined ? this.e(`IFCCARTESIANPOINT((${real(x)},${real(y)}))`) : this.e(`IFCCARTESIANPOINT((${real(x)},${real(y)},${real(z)}))`); }
  dir(x, y, z) { return z === undefined ? this.e(`IFCDIRECTION((${real(x)},${real(y)}))`) : this.e(`IFCDIRECTION((${real(x)},${real(y)},${real(z)}))`); }
  // Platzierung relativ zu rel: Ursprung (x,y,z), Drehung um Z (rad)
  place(rel, x = 0, y = 0, z = 0, rot = 0) {
    const ax = rot ? this.e(`IFCAXIS2PLACEMENT3D(${this.pt(x, y, z)},${this.zDir},${this.dir(Math.cos(rot), Math.sin(rot), 0)})`) : this.e(`IFCAXIS2PLACEMENT3D(${this.pt(x, y, z)},$,$)`);
    return this.e(`IFCLOCALPLACEMENT(${rel || '$'},${ax})`);
  }
  shape(items, type = 'SweptSolid') { const r = this.e(`IFCSHAPEREPRESENTATION(${this.body},'Body','${type}',(${items.join(',')}))`); return this.e(`IFCPRODUCTDEFINITIONSHAPE($,$,(${r}))`); }
  // Quader: Grundfläche w×d (Mitte bei cx,cy), Höhe h ab z0
  boxSolid(w, d, h, cx = 0, cy = 0, z0 = 0) {
    const p2 = this.e(`IFCAXIS2PLACEMENT2D(${this.pt(cx, cy)},$)`);
    const prof = this.e(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${p2},${real(Math.max(.005, w))},${real(Math.max(.005, d))})`);
    const pos = this.e(`IFCAXIS2PLACEMENT3D(${this.pt(0, 0, z0)},$,$)`);
    return this.e(`IFCEXTRUDEDAREASOLID(${prof},${pos},${this.zDir},${real(Math.max(.005, h))})`);
  }
  // Beliebiges Profil (2D-Punkte), extrudiert entlang axis; pos: Ursprung, axis: Extrusionsrichtung, ref: x-Achse des Profils
  polySolid(pts, depth, pos = [0, 0, 0], axis = [0, 0, 1], ref = [1, 0, 0]) {
    const ps = pts.map(([a, b]) => this.pt(a, b)); ps.push(ps[0]);
    const pl = this.e(`IFCPOLYLINE((${ps.join(',')}))`);
    const prof = this.e(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${pl})`);
    const p3 = this.e(`IFCAXIS2PLACEMENT3D(${this.pt(...pos)},${this.dir(...axis)},${this.dir(...ref)})`);
    return this.e(`IFCEXTRUDEDAREASOLID(${prof},${p3},${this.zDir},${real(Math.max(.005, depth))})`);
  }
  // Dreiecksnetz (IFC4 IfcTriangulatedFaceSet); pts: [[x,y,z]…], tris: Indexdreiergruppen ab 0
  triSet(pts, tris) {
    const pl = this.e(`IFCCARTESIANPOINTLIST3D((${pts.map(p => `(${p.map(real).join(',')})`).join(',')}),$)`);
    return this.e(`IFCTRIANGULATEDFACESET(${pl},$,$,(${tris.map(t => `(${t.map(i => i + 1).join(',')})`).join(',')}),$)`);
  }
  // Rohr oder Kabel entlang einer 3D-Polylinie
  diskSolid(pts, r) {
    pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) > 1e-3);
    // Kollineare Zwischenpunkte entfernen (manche Programme brechen sonst die Rohrachse ab)
    pts = pts.filter((p, i) => { if (!i || i === pts.length - 1) return true; const a = pts[i - 1], b = pts[i + 1], u = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]]; const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return Math.hypot(...c) > 1e-6; });
    if (pts.length < 2) pts = [pts[0], [pts[0][0] + .01, pts[0][1], pts[0][2]]];
    const ps = pts.map(p => this.pt(...p));
    const pl = this.e(`IFCPOLYLINE((${ps.join(',')}))`);
    return this.e(`IFCSWEPTDISKSOLID(${pl},${real(r)},$,$,$)`);
  }
  // Element anlegen; attrs: zusätzliche Attribute nach ObjectPlacement/Representation (z. B. Tag, PredefinedType)
  el(cls, name, placement, rep, tail = '$,.NOTDEFINED.', container, desc = null, objType = null) {
    const id = this.e(`${cls}('${ifcGuid()}',$,${str(name)},${str(desc)},${str(objType)},${placement || '$'},${rep || '$'},${tail})`);
    if (container) { if (!this.contain.has(container)) this.contain.set(container, []); this.contain.get(container).push(id); }
    return id;
  }
  agg(parent, kids) { if (kids.length) this.e(`IFCRELAGGREGATES('${ifcGuid()}',$,$,$,${parent},(${kids.join(',')}))`); }
  voids(wall, opening) { this.e(`IFCRELVOIDSELEMENT('${ifcGuid()}',$,$,$,${wall},${opening})`); }
  fills(opening, el) { this.e(`IFCRELFILLSELEMENT('${ifcGuid()}',$,$,$,${opening},${el})`); }
  // Eigenschaften: props = { Name: Wert } (Zahl → IfcReal, sonst IfcLabel)
  pset(objs, name, props) {
    const ps = Object.entries(props).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => this.e(`IFCPROPERTYSINGLEVALUE(${str(k)},$,${typeof v === 'number' ? `IFCREAL(${real(v)})` : `IFCLABEL(${str(v)})`},$)`));
    if (!ps.length || !objs.length) return;
    const s = this.e(`IFCPROPERTYSET('${ifcGuid()}',$,${str(name)},$,(${ps.join(',')}))`);
    this.e(`IFCRELDEFINESBYPROPERTIES('${ifcGuid()}',$,$,$,(${objs.join(',')}),${s})`);
  }
  text(fileName, stamp) {
    for (const [c, els] of this.contain) this.e(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${ifcGuid()}',$,$,$,(${els.join(',')}),${c})`);
    return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
      `FILE_NAME(${str(fileName)},'${stamp}',(''),(''),${str(this.app)},${str(this.app)},'');`, "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...this.lines, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
  }
}
