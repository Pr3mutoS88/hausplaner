// Hausplaner 3D – Heizkonzept und Energie: Heizlast als Überschlag (angelehnt an DIN EN 12831),
// Wärmeerzeuger, Heizkörpergröße, Jahresbedarf, Photovoltaik-Eigenverbrauch. Reine Funktionen.

// U-Werte in W/(m²K): Außenwand, Fenster/Türen, Dach bzw. oberste Decke, Boden bzw. Kellerdecke; n: Luftwechsel 1/h, eta: Wärmerückgewinnung
export const STANDARDS = {
  kfw40: { n: 'Effizienzhaus 40', aw: .15, fe: .8, da: .11, bo: .18, ach: .5, eta: .8 },
  geg: { n: 'Neubau nach GEG', aw: .24, fe: 1.1, da: .16, bo: .30, ach: .5, eta: 0 },
  san: { n: 'Altbau saniert', aw: .35, fe: 1.3, da: .24, bo: .45, ach: .6, eta: 0 },
  alt: { n: 'Altbau unsaniert (vor 1978)', aw: 1.2, fe: 2.8, da: .9, bo: 1.0, ach: .7, eta: 0 }
};
// Norm-Innentemperaturen nach Raumtyp
export const TI = { bad: 24, wc: 20, flur: 18, abstell: 15, technik: 15, hwr: 18 };
export const tIn = type => TI[type] ?? 20;
export const GENS = {
  wp: { n: 'Luft-Wasser-Wärmepumpe', src: 'strom', jaz: { fbh: 3.6, hk: 2.9 } },
  sole: { n: 'Sole-Wasser-Wärmepumpe (Erdsonden)', src: 'strom', jaz: { fbh: 4.4, hk: 3.6 } },
  gas: { n: 'Gas-Brennwertkessel', src: 'gas', eff: .95, flue: 1 },
  oel: { n: 'Öl-Brennwertkessel mit Tank', src: 'oel', eff: .95, flue: 1 },
  pellet: { n: 'Pelletkessel mit Pufferspeicher', src: 'pellet', eff: .9, flue: 1 },
  fern: { n: 'Fernwärme-Übergabestation', src: 'fern', eff: .98 }
};
export const EMIT = { fbh: ['Fußbodenheizung', 35], hk: ['Heizkörper', 55], none: ['keine Heizfläche', 0] };
export const PRICE_E = { strom: .32, wpstrom: .27, gas: .11, oel: .10, pellet: .07, fern: .14, feed: .08 };

// Heizlast eines Raums. ext: [{ len, h, win }] Außenwandstücke mit Fensterfläche, top/bottom: oberste Decke bzw. Boden gegen außen/unbeheizt
export function roomLoad({ type, area, height, ext, top, bottom, std, te, roofFactor = 1 }) {
  const U = STANDARDS[std] || STANDARDS.geg, dT = tIn(type) - te;
  let HT = 0;
  for (const e of ext) { const aw = Math.max(0, e.len * e.h - e.win); HT += aw * U.aw + e.win * U.fe; }
  if (top) HT += area * U.da * roofFactor;
  if (bottom) HT += area * U.bo * .6; // gegen Erdreich bzw. unbeheizten Keller (Temperaturfaktor)
  const HV = .34 * U.ach * area * height * (1 - U.eta);
  return { HT, HV, W: (HT + HV) * dT, dT };
}
// Heizkörperlänge (Typ 22, 600 mm hoch) für Leistung W bei Vorlauf vt: Normleistung ~1700 W/m bei 75/65/20, Exponent 1,3
export function radiatorLen(W, vt = 55) {
  const dtm = Math.max(5, (vt + (vt - 10)) / 2 - 20), per = 1700 * Math.pow(dtm / 50, 1.3);
  return { len: Math.min(3, Math.max(.4, Math.ceil(W / per * 10) / 10)), per };
}
const SIZES = [4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20, 25, 30];
// Jahresbilanz: H in W/K, Heizgradstunden aus Gradtagzahl Gt (Kd), Personen, Erzeuger, Übergabe, PV-Ertrag, Batterie kWh
export function energyBalance({ H, load, persons, gen, emit, pvKwh = 0, bat = 0, gt = 3500, area }) {
  const G = GENS[gen] || GENS.wp, heat = H * gt * 24 / 1000 * .75, dhw = persons * 700, need = heat + dhw;
  const ww = persons * .25, size = SIZES.find(s => s >= (load / 1000 + ww) * 1.05) || Math.ceil(load / 1000 + ww);
  const jaz = G.jaz ? G.jaz[emit === 'hk' ? 'hk' : 'fbh'] : null;
  const heatEl = jaz ? need / jaz : 0, fuel = jaz ? 0 : need / G.eff, house = 1500 + 500 * persons + (jaz ? 0 : 150);
  const elec = heatEl + house;
  const evShare = pvKwh ? Math.min(.8, .3 + .1 * bat / Math.max(1, elec / 1000)) : 0;
  const ev = Math.min(elec, pvKwh * evShare), feed = pvKwh - ev, aut = elec ? ev / elec : 0;
  const cost = (jaz ? heatEl * PRICE_E.wpstrom + house * PRICE_E.strom - ev * PRICE_E.strom : house * PRICE_E.strom - ev * PRICE_E.strom + fuel * PRICE_E[G.src]) - feed * PRICE_E.feed;
  const sonde = gen === 'sole' ? Math.ceil(size * 1000 * (1 - 1 / 4.4) / 50) : 0; // Entzug 50 W/m
  const pellets = gen === 'pellet' ? fuel / 4.8 / 1000 : 0; // t/Jahr (4,8 kWh/kg)
  const oelL = gen === 'oel' ? fuel / 10 : 0; // ca. 10 kWh je Liter
  return { oelL, tank: oelL ? Math.ceil(oelL * 1.2 / 500) * 500 : 0, heat, dhw, need, size, jaz, heatEl, fuel, house, elec, ev, feed, aut, evShare, cost, sonde, sondes: sonde ? Math.ceil(sonde / 100) : 0, pellets, lager: pellets ? Math.ceil(pellets / .65 * 1.3 * 10) / 10 : 0, spec: area ? need / area : 0 };
}
// Schornstein-Mündung: Richtwert nach 1. BImSchV (firstnah, mind. 0,40 m über First)
export function chimneyTop(ridgeY, roofAt, distRidge) { return Math.max(ridgeY + .4, roofAt + 1.0) + (distRidge > 1.5 ? 0 : 0); }
