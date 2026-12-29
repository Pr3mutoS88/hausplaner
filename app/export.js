// Hausplaner 3D – Export für Planer: DXF (AutoCAD R12, Einheit Meter) und maßstäbliche SVG-Pläne für die PDF-Mappe.
// Zeichnungen werden als einfache Grundelemente beschrieben:
//   { L: Layer, t: 'pl', p: [[x, y], ...], c: geschlossen }  Polylinie
//   { L, t: 'ci', x, y, r }                                    Kreis
//   { L, t: 'tx', x, y, s: Text, h: Höhe in m, a: 'l' | 'c' }  Text
// x nach rechts, y nach oben (im Lageplan: weg von der Straße), alles in Metern.

export const LAYERS = {
  GRENZE: [6, '#b0127a', .5, '8 3 2 3'], BAUGRENZE: [1, '#d1361f', .25, '6 3'], STRASSE: [8, '#8a8f96', .25], HAUS: [7, '#13202c', .5], WAENDE: [7, '#13202c', .5], FENSTER: [4, '#2a8fc1', .25], TUER: [30, '#c2610f', .25],
  RAEUME: [9, '#6b7684', .18], RAUMTEXT: [7, '#13202c', .2], NEBENGEBAEUDE: [7, '#13202c', .4], FLAECHEN: [9, '#8a8f96', .18], WASSER: [5, '#1f6fd1', .3], BAEUME: [3, '#3f7f2e', .18],
  ZAUN: [94, '#2f5a3a', .35], TOR: [32, '#c2610f', .35], TECHNIK: [40, '#c2610f', .25], TEXT: [7, '#13202c', .2], BEMASSUNG: [8, '#5a6774', .18], SCHNITT: [7, '#13202c', .35], ERDREICH: [33, '#8b6a48', .25],
  LEITUNG_STROM: [2, '#c99a00', .35], LEITUNG_WARMWASSER: [1, '#e0302a', .3], LEITUNG_TELEKOM: [3, '#2e9e4f', .35], LEITUNG_WASSER: [5, '#1f6fd1', .35], LEITUNG_GAS: [200, '#8e5bd0', .35], LEITUNG_OEL: [32, '#6b5a3a', .3], LEITUNG_ABWASSER: [34, '#8a5a2b', .5],
  LEITUNG_REGEN: [151, '#5f8fa8', .4], LEITUNG_HEIZUNG: [30, '#ee7d22', .25], RAHMEN: [7, '#13202c', .35],
  MOEBEL: [8, '#8a7a66', .18], SCHORNSTEIN: [8, '#6d655d', .35], ELEKTRO: [2, '#b08700', .2], TREPPE: [7, '#13202c', .25], BESTAND: [1, '#d62828', .4, '4 2'], UMBAU_NEU: [1, '#d62828', .35], UMBAU_ABBRUCH: [2, '#c99a00', .35, '3 2'], UMBAU_NEU_K: [1, '#d62828', .6], UMBAU_ABBRUCH_K: [2, '#c99a00', .6, '3 2'], NORDPFEIL: [1, '#c0392b', .3], GELAENDE: [3, '#4f8a3a', .25, '6 3']
};
export const medLayer = m => 'LEITUNG_' + m.toUpperCase();

/* ---------- DXF ---------- */
// Nicht-ASCII-Zeichen als \U+XXXX, das verstehen AutoCAD, BricsCAD, LibreCAD und die meisten Programme
const dxfText = s => String(s).replace(/[^\x20-\x7e]/g, ch => '\\U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
const f = v => (Math.round(v * 10000) / 10000).toString();
export function toDxf(prims, title = 'Hausplaner 3D') {
  const used = new Set(prims.map(p => p.L)), out = [];
  const g = (code, val) => out.push(String(code), String(val));
  g(999, dxfText(title + ' – Einheit: Meter'));
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
  const xs = prims.flatMap(p => p.p ? p.p.map(q => q[0]) : [p.x]), ys = prims.flatMap(p => p.p ? p.p.map(q => q[1]) : [p.y]);
  g(9, '$EXTMIN'); g(10, f(Math.min(...xs, 0))); g(20, f(Math.min(...ys, 0))); g(30, 0); g(9, '$EXTMAX'); g(10, f(Math.max(...xs, 1))); g(20, f(Math.max(...ys, 1))); g(30, 0);
  g(9, '$LUNITS'); g(70, 2); g(9, '$LUPREC'); g(70, 3); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1); g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0); g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, used.size + 1);
  g(0, 'LAYER'); g(2, '0'); g(70, 0); g(62, 7); g(6, 'CONTINUOUS');
  for (const L of used) { g(0, 'LAYER'); g(2, L); g(70, 0); g(62, (LAYERS[L] || [7])[0]); g(6, 'CONTINUOUS'); }
  g(0, 'ENDTAB'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const p of prims) {
    if (p.t === 'pl' && p.p.length >= 2) {
      if (p.p.length === 2 && !p.c) { g(0, 'LINE'); g(8, p.L); g(10, f(p.p[0][0])); g(20, f(p.p[0][1])); g(30, 0); g(11, f(p.p[1][0])); g(21, f(p.p[1][1])); g(31, 0); continue; }
      g(0, 'POLYLINE'); g(8, p.L); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, p.c ? 1 : 0);
      for (const q of p.p) { g(0, 'VERTEX'); g(8, p.L); g(10, f(q[0])); g(20, f(q[1])); g(30, 0); }
      g(0, 'SEQEND'); g(8, p.L);
    } else if (p.t === 'ci') { g(0, 'CIRCLE'); g(8, p.L); g(10, f(p.x)); g(20, f(p.y)); g(30, 0); g(40, f(p.r)); }
    else if (p.t === 'tx' && p.s) {
      g(0, 'TEXT'); g(8, p.L); g(10, f(p.x)); g(20, f(p.y)); g(30, 0); g(40, f(p.h || .25)); g(1, dxfText(p.s));
      if (p.a === 'c') { g(72, 1); g(11, f(p.x)); g(21, f(p.y)); g(31, 0); }
    }
  }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return out.join('\r\n') + '\r\n';
}

/* ---------- SVG-Plan in Millimetern ---------- */
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function bounds(prims, pad = 1) {
  const pts = prims.flatMap(p => p.t === 'pl' ? p.p : p.t === 'ci' ? [[p.x - p.r, p.y - p.r], [p.x + p.r, p.y + p.r]] : [[p.x, p.y]]);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}
// Größter üblicher Maßstab, bei dem die Zeichnung in die Fläche (mm) passt
export function chooseScale(b, wMm, hMm) {
  for (const sc of [20, 25, 50, 100, 150, 200, 250, 500, 1000, 2000]) if ((b[2] - b[0]) * 1000 / sc <= wMm && (b[3] - b[1]) * 1000 / sc <= hMm) return sc;
  return 5000;
}
// Zeichnung als SVG, Breite und Höhe in mm, damit der Ausdruck maßstäblich ist
export function toSvg(prims, b, scale, fills = {}) {
  const mmPerM = 1000 / scale, W = (b[2] - b[0]) * mmPerM, H = (b[3] - b[1]) * mmPerM;
  const X = x => ((x - b[0]) * mmPerM).toFixed(2), Y = y => ((b[3] - y) * mmPerM).toFixed(2);
  const st = L => { const l = LAYERS[L] || [7, '#13202c', .25]; return `stroke="${l[1]}" stroke-width="${l[2]}"${l[3] ? ` stroke-dasharray="${l[3]}"` : ''}`; };
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(1)}mm" height="${H.toFixed(1)}mm" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" font-family="Archivo, Arial, sans-serif">`];
  for (const p of prims) {
    if (p.t === 'pl') { const pts = p.p.map(q => X(q[0]) + ',' + Y(q[1])).join(' '); o.push(`<${p.c ? 'polygon' : 'polyline'} points="${pts}" fill="${p.c && fills[p.L] ? fills[p.L] : 'none'}" ${st(p.L)} stroke-linejoin="round" stroke-linecap="round"/>`); }
    else if (p.t === 'ci') o.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${(p.r * mmPerM).toFixed(2)}" fill="${fills[p.L] || 'none'}" ${st(p.L)}/>`);
    else if (p.t === 'tx' && p.s) { const sz = Math.max(1.8, (p.h || .25) * mmPerM); o.push(`<text x="${X(p.x)}" y="${Y(p.y)}" font-size="${sz.toFixed(2)}" text-anchor="${p.a === 'c' ? 'middle' : 'start'}" fill="${(LAYERS[p.L] || [0, '#13202c'])[1]}">${esc(p.s)}</text>`); }
  }
  // Maßstabsleiste
  const bar = [1, 2, 5, 10, 20, 50].find(m => m * mmPerM >= 25) || 50, bx = 4, by = H - 4;
  o.push(`<g font-size="2.6"><rect x="${bx}" y="${by - 1.6}" width="${(bar * mmPerM).toFixed(2)}" height="1.6" fill="#13202c"/><rect x="${bx + bar * mmPerM / 4}" y="${by - 1.6}" width="${(bar * mmPerM / 4).toFixed(2)}" height="1.6" fill="#fff" stroke="#13202c" stroke-width=".2"/><text x="${bx + bar * mmPerM + 2}" y="${by}">${bar} m · 1:${scale}</text></g>`);
  o.push('</svg>');
  return { svg: o.join(''), w: W, h: H };
}
export const offset = (prims, dx, dy) => prims.map(p => p.t === 'pl' ? { ...p, p: p.p.map(q => [q[0] + dx, q[1] + dy]) } : { ...p, x: p.x + dx, y: p.y + dy });
