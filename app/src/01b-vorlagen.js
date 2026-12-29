/* ---------- Hausvorlagen (2.2) ---------- */
// Räume je Geschoss als [Name, Typ, x, z, Breite, Tiefe] in Hauskoordinaten (ab linker vorderer Außenecke)
const tplRooms = (fl) => Object.entries(fl).flatMap(([f, list]) => list.map(([n, t, x, z, w, d], i) => R(`t${f}${i}`, +f, n, t, x, z, w, d)));
const tplSite = (p, garage) => { const h = p.house; p.objects = [newObject('weg', h.x + Math.min(2.5, h.w / 3), h.z / 2, { name: 'Hauszugang', w: 1.4, d: h.z }), ...(garage ? [newObject(garage, h.x + h.w + 2.6, h.z + 3, { name: garage === 'carport' ? 'Carport' : 'Garage' }), newObject('weg', h.x + h.w + 2.6, h.z / 2, { name: 'Zufahrt', w: 3.2, d: h.z, mat: 'pflaster' })] : []), newObject('terrasse', h.x + h.w / 2, h.z + h.d + 2, { name: 'Terrasse', w: Math.min(6, h.w - 1), d: 3.5 })]; return p; };
const TEMPLATES = {
  stadtvilla: { n: 'Stadtvilla', d: '10 × 10 m, zwei Vollgeschosse, Walmdach, ca. 150 m² Wohnfläche', make: () => tplSite({ ...baseProject(), name: 'Stadtvilla', plot: { w: 20, d: 30 },
    house: { ...baseProject().house, x: 4, z: 6, w: 10, d: 10, cellar: false, floors: 2, roof: 'walm', pitch: 22, color: '#f2f0eb', roofColor: '#3b3e42' }, facade: { ...FAC0, col: '#f2f0eb', win: '#383e42', roofMat: 'ziegel_anthrazit' },
    rooms: tplRooms({ 0: [['Diele', 'flur', 0, 0, 3.5, 4.5], ['WC', 'wc', 3.5, 0, 1.8, 2.2], ['HWR', 'hwr', 3.5, 2.2, 1.8, 2.3], ['Arbeiten', 'arbeiten', 5.3, 0, 4.7, 4.5], ['Wohnen', 'wohnen', 0, 4.5, 6, 5.5], ['Küche / Essen', 'kueche', 6, 4.5, 4, 5.5]],
      1: [['Kind 2', 'kind', 0, 0, 4, 5.5], ['Bad', 'bad', 4, 0, 3, 3], ['Ankleide', 'abstell', 4, 3, 3, 2.5], ['Flur', 'flur', 7, 0, 3, 5.5], ['Eltern', 'schlafen', 0, 5.5, 5, 4.5], ['Kind 1', 'kind', 5, 5.5, 5, 4.5]] }) }, 'garage') },
  bungalow: { n: 'Bungalow', d: '14 × 11 m, ebenerdig und barrierearm, Walmdach, ca. 135 m²', make: () => tplSite({ ...baseProject(), name: 'Bungalow', plot: { w: 24, d: 30 },
    house: { ...baseProject().house, x: 4, z: 6, w: 14, d: 11, cellar: false, floors: 1, roof: 'walm', pitch: 25, color: '#efe9df', roofColor: '#a54a32' }, facade: { ...FAC0, roofMat: 'ziegel' },
    rooms: tplRooms({ 0: [['Küche', 'kueche', 0, 0, 4, 5], ['Diele', 'flur', 4, 0, 2.5, 5], ['WC', 'wc', 6.5, 0, 2, 2.5], ['HWR', 'hwr', 6.5, 2.5, 2, 2.5], ['Bad', 'bad', 8.5, 0, 2.5, 5], ['Gast / Büro', 'arbeiten', 11, 0, 3, 5], ['Wohnen / Essen', 'wohnen', 0, 5, 8, 6], ['Schlafen', 'schlafen', 8, 5, 6, 6]] }) }, 'carport') },
  dhh: { n: 'Doppelhaushälfte', d: '6,5 × 11 m, zwei Geschosse, Satteldach, schmales Grundstück', make: () => tplSite({ ...baseProject(), name: 'Doppelhaushälfte', plot: { w: 9, d: 32 },
    house: { ...baseProject().house, x: 0, z: 6, w: 6.5, d: 11, cellar: true, floors: 2, roof: 'sattel', pitch: 40, ridge: 'z', color: '#efe9df', roofColor: '#8a3b2b' },
    rooms: tplRooms({ '-1': [['Technik', 'technik', 0, 0, 3.2, 4.5], ['Keller', 'abstell', 3.2, 0, 3.3, 4.5], ['Hobby', 'hobby', 0, 4.5, 6.5, 6.5]],
      0: [['Diele', 'flur', 0, 0, 2.5, 4.5], ['WC', 'wc', 2.5, 0, 1.6, 2], ['HWR', 'hwr', 2.5, 2, 1.6, 2.5], ['Küche', 'kueche', 4.1, 0, 2.4, 4.5], ['Wohnen / Essen', 'wohnen', 0, 4.5, 6.5, 6.5]],
      1: [['Kind 1', 'kind', 0, 0, 3.25, 4.5], ['Kind 2', 'kind', 3.25, 0, 3.25, 4.5], ['Bad', 'bad', 0, 4.5, 3, 3], ['Flur', 'flur', 3, 4.5, 3.5, 3], ['Eltern', 'schlafen', 0, 7.5, 6.5, 3.5]] }) }, null) },
  hanghaus: { n: 'Haus am Hang', d: 'Gelände hinten 3 m höher, Untergeschoss zur Talseite offen, Satteldach', make: () => { const p = sample(); p.name = 'Haus am Hang'; p.terrain = { on: true, vl: 0, vr: 0, hl: 3, hr: 3 }; return p; } },
  lhaus: { n: 'Winkelhaus (L-Form)', d: '11 × 9 m mit Flügel 5 × 5 m, Satteldächer', make: () => { const p = tplSite({ ...baseProject(), name: 'Winkelhaus', plot: { w: 24, d: 32 },
    house: { ...baseProject().house, x: 4, z: 6, w: 11, d: 9, cellar: false, floors: 2, roof: 'sattel', pitch: 38, color: '#efe9df', roofColor: '#8a3b2b' },
    rooms: tplRooms({ 0: [['Diele', 'flur', 0, 0, 3, 4], ['WC', 'wc', 3, 0, 1.8, 2], ['Küche', 'kueche', 4.8, 0, 6.2, 4], ['Wohnen / Essen', 'wohnen', 0, 4, 11, 5], ['Arbeiten', 'arbeiten', 6, 9, 5, 5]], 1: [['Bad', 'bad', 0, 0, 3, 4], ['Flur', 'flur', 3, 0, 2, 9], ['Kind 1', 'kind', 5, 0, 6, 4], ['Eltern', 'schlafen', 0, 4, 5, 5], ['Kind 2', 'kind', 5, 4, 6, 5]] }) }, 'garage');
    p.wings = [{ id: 'wl', name: 'Flügel', side: 'back', off: 6, w: 5, d: 5, floors: 1, roof: 'sattel', pitch: 38, ridge: 'z' }]; return p; } }
};
