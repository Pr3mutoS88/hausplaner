// Hausplaner 3D – Innengestaltung: Farben, Oberflächen, Stilvorlagen, Möbel, Deko und Leuchten (2.0)
// © 2026 Maximilian Baumbach · Alle Rechte vorbehalten.

// Farbtöne nach RAL (Auswahl RAL Classic) und NCS (Auswahl gängiger Wandfarben); Werte sind Bildschirm-Näherungen
export const RAL = [
  ['RAL 9010', 'Reinweiß', '#f1ece1'], ['RAL 9016', 'Verkehrsweiß', '#f1f0ea'], ['RAL 9001', 'Cremeweiß', '#e9e0d2'], ['RAL 9002', 'Grauweiß', '#d7d5cb'],
  ['RAL 1013', 'Perlweiß', '#e3d9c6'], ['RAL 1015', 'Hellelfenbein', '#e6d2b5'], ['RAL 1014', 'Elfenbein', '#ddc49a'], ['RAL 1001', 'Beige', '#d0b084'],
  ['RAL 1019', 'Graubeige', '#a48f7a'], ['RAL 1002', 'Sandgelb', '#d2aa6d'], ['RAL 1034', 'Pastellgelb', '#eba557'], ['RAL 1032', 'Ginstergelb', '#e2a300'],
  ['RAL 2012', 'Lachsorange', '#d56d56'], ['RAL 3012', 'Beigerot', '#c6846d'], ['RAL 3015', 'Hellrosa', '#d8a0a6'], ['RAL 3014', 'Altrosa', '#cb7375'],
  ['RAL 3004', 'Purpurrot', '#6b1c23'], ['RAL 4009', 'Pastellviolett', '#a18594'], ['RAL 4002', 'Rotviolett', '#843d5b'], ['RAL 5024', 'Pastellblau', '#6093ac'],
  ['RAL 5014', 'Taubenblau', '#637d96'], ['RAL 5023', 'Fernblau', '#49678d'], ['RAL 5011', 'Stahlblau', '#1a2b3c'], ['RAL 5003', 'Saphirblau', '#1d334a'],
  ['RAL 6019', 'Weißgrün', '#b9ceac'], ['RAL 6021', 'Blassgrün', '#8a9977'], ['RAL 6011', 'Resedagrün', '#587f40'], ['RAL 6003', 'Olivgrün', '#424632'],
  ['RAL 6013', 'Schilfgrün', '#7a7a54'], ['RAL 6034', 'Pastelltürkis', '#7faeb7'], ['RAL 6004', 'Blaugrün', '#1f3a3d'], ['RAL 6009', 'Tannengrün', '#27352a'],
  ['RAL 7035', 'Lichtgrau', '#cbd0cc'], ['RAL 7044', 'Seidengrau', '#bdbdb2'], ['RAL 7032', 'Kieselgrau', '#b9b9a8'], ['RAL 7030', 'Steingrau', '#939388'],
  ['RAL 7036', 'Platingrau', '#9a9697'], ['RAL 7037', 'Staubgrau', '#7a7b7a'], ['RAL 7039', 'Quarzgrau', '#6c6960'], ['RAL 7016', 'Anthrazitgrau', '#383e42'],
  ['RAL 7021', 'Schwarzgrau', '#2f3234'], ['RAL 8025', 'Blassbraun', '#76574a'], ['RAL 8001', 'Ockerbraun', '#9c6b30'], ['RAL 8014', 'Sepiabraun', '#4a3526'],
  ['RAL 8017', 'Schokoladenbraun', '#44322d'], ['RAL 9005', 'Tiefschwarz', '#0e0e10']
];
export const NCS = [
  ['NCS S 0500-N', 'Weiß', '#f2f0eb'], ['NCS S 0502-Y', 'Gebrochenes Weiß', '#efebdf'], ['NCS S 1002-Y50R', 'Leinen', '#e2d8ca'], ['NCS S 1505-Y20R', 'Sand hell', '#ddd0b5'],
  ['NCS S 2005-Y20R', 'Sand', '#cdbea3'], ['NCS S 3005-Y20R', 'Greige', '#b5a993'], ['NCS S 2002-Y', 'Kieselgrau hell', '#c9c6bb'], ['NCS S 4502-Y', 'Taupe', '#958f83'],
  ['NCS S 1010-Y90R', 'Puder', '#e1c9c2'], ['NCS S 2010-Y80R', 'Terrakotta hell', '#cfaf9f'], ['NCS S 3020-Y70R', 'Terrakotta', '#b28772'], ['NCS S 1510-G20Y', 'Salbei hell', '#cfd7c0'],
  ['NCS S 3010-G30Y', 'Salbei', '#a7b296'], ['NCS S 4010-G30Y', 'Olive gedeckt', '#8b937a'], ['NCS S 2010-B30G', 'Eisblau', '#adc6c8'], ['NCS S 3010-R90B', 'Rauchblau', '#91a4b3'],
  ['NCS S 5010-R90B', 'Taubenblau dunkel', '#687c8d'], ['NCS S 7010-R90B', 'Nachtblau', '#3c4955'], ['NCS S 7502-B', 'Graphit', '#4a4e51'], ['NCS S 6020-Y30R', 'Erdbraun', '#6f5d45']
];
export const SHADES = [...RAL, ...NCS];

// Wandoberflächen; price: Material je m² (Richtwert, ohne Verlegen), unit: Gebinde für die Mengenliste
export const WALLMAT = {
  farbe: { n: 'Dispersionsfarbe', price: 3, pat: 'glatt' },
  latex: { n: 'Latexfarbe (abwaschbar)', price: 5, pat: 'glatt', gloss: 1 },
  kalk: { n: 'Kalkfarbe', price: 4, pat: 'kalk' },
  tapete: { n: 'Vliestapete gestrichen', price: 6, pat: 'vlies' },
  muster: { n: 'Mustertapete', price: 14, pat: 'muster' },
  putz: { n: 'Strukturputz', price: 9, pat: 'putz' },
  fliesen: { n: 'Wandfliesen', price: 35, pat: 'fliese', tile: .3 },
  holz: { n: 'Holzpaneele', price: 45, pat: 'paneel' },
  beton: { n: 'Betonoptik (Spachtel)', price: 28, pat: 'beton' },
  stein: { n: 'Steinriemchen', price: 55, pat: 'ziegel' }
};
export const FLOORMAT = {
  eiche: { n: 'Parkett Eiche', price: 55, pat: 'dielen', col: '#c09668' },
  eiche_hell: { n: 'Parkett Eiche hell geölt', price: 60, pat: 'dielen', col: '#d8bd94' },
  nuss: { n: 'Parkett Nussbaum', price: 85, pat: 'dielen', col: '#7a5236' },
  fisch: { n: 'Fischgrätparkett Eiche', price: 95, pat: 'fisch', col: '#bd9064' },
  laminat: { n: 'Laminat Holzoptik', price: 18, pat: 'dielen', col: '#b99a74' },
  vinyl: { n: 'Vinyl (Klick)', price: 28, pat: 'dielen', col: '#a8957e' },
  fliesen_hell: { n: 'Feinsteinzeug hell 60×60', price: 40, pat: 'fliese', col: '#d9d6cf', tile: .6 },
  fliesen_grau: { n: 'Feinsteinzeug grau 60×60', price: 40, pat: 'fliese', col: '#8f8e8a', tile: .6 },
  fliesen_gross: { n: 'Großformat 120×60 Betonoptik', price: 60, pat: 'fliese', col: '#a5a39e', tile: 1.2 },
  terrazzo: { n: 'Terrazzo', price: 120, pat: 'terrazzo', col: '#e3ddd3' },
  stein: { n: 'Naturstein (Schiefer)', price: 90, pat: 'fliese', col: '#4e5154', tile: .4 },
  teppich: { n: 'Teppichboden', price: 25, pat: 'teppich', col: '#9a8f86' },
  estrich: { n: 'Geschliffener Estrich', price: 70, pat: 'beton', col: '#9d9b96' },
  kork: { n: 'Kork', price: 45, pat: 'kork', col: '#b88f62' }
};

// Stilvorlagen: Wand- und Bodenwahl je Raumtyp, Holz- und Stoffton der Möbel, typische Deko
export const STYLES = {
  skandi: { n: 'Skandinavisch', wall: '#f1f0ea', accent: '#cfd7c0', floor: 'eiche_hell', wet: 'fliesen_hell', ceil: '#f6f5f1', wood: '#dcc4a0', cloth: '#c9c6bb', metal: '#2f3234', deco: ['pflanze_gross', 'teppich_wolle', 'kissen', 'kerzen', 'bild_gross'] },
  landhaus: { n: 'Landhaus', wall: '#e9e0d2', accent: '#b9ceac', floor: 'eiche', wet: 'fliesen_hell', ceil: '#f1ece1', wood: '#a7774b', cloth: '#d8c8b0', metal: '#7b6a55', deco: ['vase_blumen', 'teppich_wolle', 'kerzen', 'korb', 'bild_rahmen'] },
  modern: { n: 'Modern', wall: '#f2f0eb', accent: '#383e42', floor: 'fliesen_gross', wet: 'fliesen_grau', ceil: '#f2f0eb', wood: '#5a4636', cloth: '#7a7b7a', metal: '#0e0e10', deco: ['pflanze_gross', 'skulptur', 'bild_gross', 'teppich_kurz', 'vase'] },
  industrial: { n: 'Industrial', wall: '#cbd0cc', accent: '#9a9697', floor: 'estrich', wet: 'fliesen_grau', ceil: '#bdbdb2', wood: '#6b4a32', cloth: '#5b5048', metal: '#2a2a2a', wallMat: { wohnen: 'stein' }, deco: ['pflanze_haenge', 'bild_gross', 'teppich_kurz', 'buecher', 'uhr'] }
};

// Weitere Möbel, Deko und Leuchten; shape bestimmt die 3D-Form, wall: an der Wand (Höhe y), hang: von der Decke
// price: Richtpreis je Stück in Euro, cat: Kategorie in der Auswahl
const M = (n, cat, w, d, h, col, shape, price, x = {}) => ({ n, g: x.g || 'moebel', cat, w, d, h, col, shape, price, ...x });
const D = (n, w, d, h, col, shape, price, x = {}) => M(n, 'Deko', w, d, h, col, shape, price, { g: 'deko', free: 1, ...x });
const LI = (n, w, d, h, col, shape, price, x = {}) => M(n, 'Leuchten', w, d, h, col, shape, price, { g: 'licht', free: 1, lm: 800, ...x });
export const FURN = {
  // Wohnen
  ecksofa: M('Ecksofa', 'Wohnen', 2.8, 2.0, .85, '#8d97a3', 'ecksofa', 1900, { front: .6 }),
  sofa3: M('Sofa 3-Sitzer', 'Wohnen', 2.3, .95, .82, '#9a8f86', 'sofa', 1300, { front: .6 }),
  sofa2: M('Sofa 2-Sitzer', 'Wohnen', 1.7, .9, .82, '#9a8f86', 'sofa', 950, { front: .6 }),
  schlafsofa: M('Schlafsofa', 'Wohnen', 2.0, .95, .85, '#7a7b7a', 'sofa', 1100, { front: .6 }),
  ohrensessel: M('Ohrensessel', 'Wohnen', .85, .9, 1.1, '#7f8a6f', 'sessel', 690, { front: .5 }),
  loungesessel: M('Loungesessel', 'Wohnen', .8, .85, .75, '#c9c6bb', 'sessel', 550, { front: .5 }),
  hocker: M('Hocker / Pouf', 'Wohnen', .5, .5, .42, '#b5a993', 'pouf', 120, { free: 1 }),
  beistelltisch: M('Beistelltisch', 'Wohnen', .45, .45, .5, '#a07a52', 'rundtisch', 120, { free: 1 }),
  couchtisch_rund: M('Couchtisch rund', 'Wohnen', .9, .9, .4, '#a07a52', 'rundtisch', 290, { free: 1 }),
  sideboard: M('Sideboard', 'Wohnen', 1.8, .45, .75, '#c3a47c', 'sideboard', 750, { front: .7 }),
  lowboard: M('Lowboard', 'Wohnen', 2.0, .42, .45, '#6c6358', 'sideboard', 480, { front: .7 }),
  vitrine: M('Vitrine', 'Wohnen', .9, .42, 1.9, '#d6cfc3', 'vitrine', 690, { front: .7 }),
  buecherregal: M('Bücherregal', 'Wohnen', 1.6, .35, 2.1, '#c3a47c', 'regal', 420, { front: .7 }),
  wandregal: M('Wandregal', 'Wohnen', 1.2, .25, .04, '#c3a47c', 'brett', 60, { wall: 1, y: 1.5 }),
  tv_wand: M('Fernseher an der Wand', 'Wohnen', 1.45, .06, .84, '#16181a', 'tv', 900, { wall: 1, y: 1.3 }),
  tv_stand: M('Fernseher mit Fuß', 'Wohnen', 1.45, .3, .9, '#16181a', 'tvstand', 900),
  kaminkonsole: M('Elektrokamin / Kaminkonsole', 'Wohnen', 1.2, .35, 1.0, '#e6e1d8', 'konsole', 650, { front: .8 }),
  klavier: M('Klavier', 'Wohnen', 1.5, .6, 1.25, '#1b1b1c', 'klavier', 4500, { front: 1.0 }),
  fluegel: M('Flügel', 'Wohnen', 1.5, 1.9, 1.0, '#1b1b1c', 'fluegel', 18000, { front: 1.0 }),
  // Essen
  esstisch4: M('Esstisch 4 Personen', 'Essen', 1.4, .9, .75, '#b08a5e', 'tisch', 600, { front: .8 }),
  esstisch6: M('Esstisch 6 Personen', 'Essen', 1.9, .95, .75, '#b08a5e', 'tisch', 900, { front: .8 }),
  esstisch8: M('Esstisch 8 Personen', 'Essen', 2.4, 1.0, .75, '#b08a5e', 'tisch', 1300, { front: .8 }),
  esstisch_rund: M('Esstisch rund', 'Essen', 1.2, 1.2, .75, '#b08a5e', 'rundtisch', 750, { front: .8 }),
  stuhl: M('Stuhl', 'Essen', .45, .5, .85, '#8a6d4f', 'stuhl', 130, { free: 1 }),
  armlehnstuhl: M('Armlehnstuhl', 'Essen', .55, .55, .8, '#8a6d4f', 'stuhl', 220, { free: 1 }),
  sitzbank: M('Sitzbank', 'Essen', 1.6, .4, .46, '#8a6d4f', 'bank', 280, { free: 1 }),
  barhocker: M('Barhocker', 'Essen', .4, .4, .75, '#2f3234', 'barhocker', 140, { free: 1 }),
  anrichte: M('Anrichte', 'Essen', 1.6, .45, .9, '#b39878', 'sideboard', 820, { front: .7 }),
  // Küche
  kueche_l: M('Küche L-Form', 'Küche', 3.0, 2.4, .92, '#efece6', 'kueche_l', 9500, { front: 1.2 }),
  kueche_u: M('Küche U-Form', 'Küche', 3.0, 2.6, .92, '#efece6', 'kueche_u', 12500, { front: 1.2 }),
  hochschrank: M('Hochschrank mit Backofen', 'Küche', .6, .6, 2.2, '#efece6', 'schrank', 1400, { front: 1.2 }),
  theke: M('Theke / Bartresen', 'Küche', 2.0, .55, 1.05, '#6c6358', 'sideboard', 1200, { front: 1.0 }),
  kuehlkombi: M('Side-by-Side-Kühlschrank', 'Küche', .91, .72, 1.78, '#c8c8c3', 'box', 1900, { front: 1.2 }),
  speiseschrank: M('Vorratsschrank', 'Küche', .8, .6, 2.1, '#efece6', 'schrank', 650, { front: 1.0 }),
  // Schlafen
  boxspring: M('Boxspringbett 1,80 m', 'Schlafen', 1.9, 2.15, .65, '#c9c6bb', 'bett', 1600, { front: .7 }),
  bett140: M('Bett 1,40 m', 'Schlafen', 1.45, 2.05, .5, '#d9d2c5', 'bett', 650, { front: .7 }),
  hochbett: M('Hochbett', 'Kinder', 1.0, 2.05, 1.8, '#e3cfd8', 'hochbett', 520, { front: .7 }),
  etagenbett: M('Etagenbett', 'Kinder', 1.0, 2.05, 1.6, '#dcc4a0', 'hochbett', 560, { front: .7 }),
  babybett: M('Babybett', 'Kinder', .65, 1.25, .9, '#f1ece1', 'gitterbett', 260, { front: .6 }),
  wickelkommode: M('Wickelkommode', 'Kinder', 1.0, .55, .95, '#f1ece1', 'sideboard', 380, { front: .8 }),
  spielteppich: M('Spielteppich', 'Kinder', 1.6, 1.2, .01, '#9fc5a8', 'teppich', 80, { free: 1 }),
  spielzeugregal: M('Spielzeugregal', 'Kinder', 1.0, .35, 1.0, '#f0d2b2', 'regal', 150, { front: .6 }),
  nachttisch: M('Nachttisch', 'Schlafen', .45, .4, .5, '#b39878', 'sideboard', 140, { front: .4 }),
  schrank_gross: M('Kleiderschrank 3 m', 'Schlafen', 3.0, .62, 2.3, '#e6e1d8', 'schrank', 1500, { front: .9 }),
  schiebetuerschrank: M('Schwebetürenschrank', 'Schlafen', 2.5, .65, 2.2, '#cbd0cc', 'schrank', 1200, { front: .5 }),
  begehbar: M('Ankleide-Regalsystem', 'Schlafen', 2.0, .5, 2.2, '#efebdf', 'regal', 900, { front: .9 }),
  einbauschrank: M('Einbauschrank nach Maß', 'Schlafen', 2.4, .62, 2.4, '#efebdf', 'einbau', 0, { front: .9, adj: 1, ppm: 620 }),
  dachschrank: M('Schrank unter der Dachschräge', 'Schlafen', 2.0, .6, 1.8, '#efebdf', 'einbau', 0, { front: .9, adj: 1, slope: 1, ppm: 720 }),
  nischenregal: M('Nischenregal nach Maß', 'Wohnen', 1.2, .35, 2.4, '#c3a47c', 'einbau', 0, { front: .7, adj: 1, open: 1, ppm: 380 }),
  eigen: M('Eigenes 3D-Modell', 'Wohnen', 1, 1, 1, '#c8c4bc', 'eigen', 0, { free: 1, adj: 1, hide: 1 }),
  schminktisch: M('Schminktisch', 'Schlafen', 1.0, .45, .76, '#f1ece1', 'tisch', 260, { front: .7 }),
  // Arbeiten
  hoehenschreibtisch: M('Höhenverstellbarer Schreibtisch', 'Arbeiten', 1.6, .8, .75, '#efece6', 'tisch', 600, { front: 1.0 }),
  buerostuhl: M('Bürostuhl', 'Arbeiten', .65, .65, 1.1, '#2f3234', 'buerostuhl', 350, { free: 1 }),
  aktenschrank: M('Aktenschrank', 'Arbeiten', .8, .42, 1.1, '#cbd0cc', 'sideboard', 300, { front: .8 }),
  rollcontainer: M('Rollcontainer', 'Arbeiten', .42, .55, .6, '#cbd0cc', 'box', 160, { free: 1 }),
  // Bad und Hauswirtschaft
  doppelwaschtisch: M('Doppelwaschtisch', 'Bad', 1.4, .5, .85, '#fbfbfb', 'waschtisch', 1400, { front: .8, wet: 1 }),
  freistehende_wanne: M('Freistehende Badewanne', 'Bad', 1.7, .8, .6, '#fbfbfb', 'wanne_frei', 2200, { front: .9, wet: 1 }),
  walkin: M('Walk-in-Dusche', 'Bad', 1.4, .9, 2.0, '#cfe6f0', 'walkin', 1800, { front: .8, wet: 1 }),
  bidet: M('Bidet', 'Bad', .38, .55, .4, '#fbfbfb', 'wc', 450, { front: .7, wet: 1 }),
  urinal: M('Urinal', 'Bad', .35, .35, .6, '#fbfbfb', 'box', 380, { front: .6, wet: 1 }),
  badschrank: M('Hochschrank Bad', 'Bad', .4, .35, 1.7, '#fbfbfb', 'schrank', 300, { front: .6 }),
  spiegelschrank: M('Spiegelschrank', 'Bad', .8, .15, .7, '#dfe7ea', 'spiegel', 350, { wall: 1, y: 1.55 }),
  handtuchheizkoerper: M('Handtuchheizkörper', 'Bad', .6, .08, 1.2, '#f2f2f2', 'leiter', 380, { wall: 1, y: 1.0 }),
  waeschekorb: M('Wäschekorb', 'Bad', .4, .35, .55, '#c8b48f', 'korb', 40, { free: 1 }),
  hwr_regal: M('Hauswirtschaftsregal', 'Hauswirtschaft', 1.2, .45, 1.9, '#cbd0cc', 'regal', 180, { front: .7 }),
  waschbecken_hwr: M('Ausgussbecken', 'Hauswirtschaft', .6, .5, .85, '#d9d9d9', 'waschtisch', 260, { front: .8, wet: 1 }),
  waeschestaender: M('Wäscheständer', 'Hauswirtschaft', 1.8, .6, 1.0, '#c8c8c3', 'gestell', 50, { free: 1 }),
  // Flur
  schuhschrank: M('Schuhschrank', 'Flur', 1.0, .3, 1.1, '#efece6', 'sideboard', 260, { front: .6 }),
  sitzbank_flur: M('Garderobenbank', 'Flur', 1.0, .38, .46, '#b8aa96', 'bank', 160, { free: 1 }),
  garderobenpaneel: M('Garderobenpaneel', 'Flur', .9, .05, 1.2, '#b8aa96', 'paneel', 180, { wall: 1, y: 1.4 }),
  standspiegel: M('Standspiegel', 'Flur', .6, .05, 1.7, '#dfe7ea', 'spiegel', 150, { free: 1 }),
  // Deko
  pflanze_gross: D('Zimmerpflanze groß (Monstera)', .7, .7, 1.4, '#3f6e3f', 'pflanze', 120),
  pflanze_klein: D('Zimmerpflanze klein', .3, .3, .45, '#4f7f45', 'pflanze', 25),
  pflanze_palme: D('Kentiapalme', .8, .8, 1.9, '#3d6b3a', 'palme', 180),
  pflanze_haenge: D('Hängepflanze', .35, .35, .6, '#4f7f45', 'haengepflanze', 35, { hang: 1 }),
  olivenbaum: D('Olivenbaum im Kübel', .6, .6, 1.6, '#7a8a5a', 'pflanze', 160),
  vase: D('Bodenvase', .3, .3, .7, '#c9c6bb', 'vase', 60),
  vase_blumen: D('Vase mit Blumen', .2, .2, .45, '#e3a0a6', 'blumen', 35),
  skulptur: D('Skulptur', .3, .3, .6, '#8d8d88', 'skulptur', 180),
  kerzen: D('Kerzen und Windlichter', .3, .2, .25, '#f1ece1', 'kerzen', 30),
  korb: D('Korb', .45, .45, .4, '#c8b48f', 'korb', 45),
  buecher: D('Bücherstapel', .3, .22, .15, '#8a5a4a', 'box', 0),
  uhr: D('Wanduhr', .5, .05, .5, '#2f3234', 'uhr', 80, { wall: 1, y: 1.9 }),
  bild_klein: D('Bild 40 × 50', .4, .03, .5, '#c7a27a', 'bild', 60, { wall: 1, y: 1.5 }),
  bild_rahmen: D('Bilderrahmen-Gruppe', 1.2, .03, .8, '#c7a27a', 'galerie', 160, { wall: 1, y: 1.5 }),
  bild_gross: D('Wandbild 120 × 80', 1.2, .04, .8, '#6e8aa0', 'bild', 220, { wall: 1, y: 1.5 }),
  spiegel_wand: D('Wandspiegel rund', .8, .03, .8, '#dfe7ea', 'spiegelrund', 140, { wall: 1, y: 1.5 }),
  vorhang: D('Vorhang (Paar)', 1.6, .08, 2.4, '#e9e0d2', 'vorhang', 120, { wall: 1, y: 1.2 }),
  teppich_wolle: D('Teppich Wolle 2 × 3 m', 2.0, 3.0, .015, '#d7cbb8', 'teppich', 450),
  teppich_kurz: D('Teppich Kurzflor 1,6 × 2,3 m', 1.6, 2.3, .012, '#7a7b7a', 'teppich', 220),
  teppich_rund: D('Teppich rund Ø 2 m', 2.0, 2.0, .015, '#b5a993', 'teppich_rund', 300),
  laeufer: D('Läufer 0,8 × 2,5 m', .8, 2.5, .012, '#a27a6a', 'teppich', 110),
  kissen: D('Kissen und Decke', .5, .4, .15, '#cfd7c0', 'kissen', 50),
  obstschale: D('Obstschale', .32, .32, .12, '#d0b084', 'schale', 30),
  // Leuchten innen
  pendel: LI('Pendelleuchte', .45, .45, .35, '#2f3234', 'pendel', 180, { hang: 1, lm: 1200 }),
  pendel_reihe: LI('Pendelleuchten über Tisch (3)', 1.5, .25, .3, '#2f3234', 'pendelreihe', 420, { hang: 1, lm: 2400 }),
  kronleuchter: LI('Kronleuchter', .8, .8, .7, '#d9c27a', 'krone', 650, { hang: 1, lm: 2500 }),
  deckenleuchte_rund: LI('Deckenleuchte rund LED', .5, .5, .08, '#f2f0eb', 'deckenl', 120, { hang: 1, flush: 1, lm: 2500 }),
  deckenleuchte_quadrat: LI('Deckenleuchte quadratisch LED', .6, .6, .06, '#f2f0eb', 'deckenq', 140, { hang: 1, flush: 1, lm: 3000 }),
  spots: LI('Einbaustrahler (Gruppe von 4)', 1.6, .1, .02, '#f2f0eb', 'spots', 160, { hang: 1, flush: 1, lm: 1600 }),
  schienensystem: LI('Schienensystem mit Strahlern', 2.0, .1, .12, '#2f3234', 'schiene', 380, { hang: 1, flush: 1, lm: 2000 }),
  ledband: LI('LED-Band indirekt (5 m)', 5.0, .03, .02, '#fff2c8', 'ledband', 150, { hang: 1, flush: 1, lm: 2000 }),
  stehleuchte: LI('Stehleuchte', .35, .35, 1.6, '#2f3234', 'stehl', 160, { lm: 1500 }),
  bogenleuchte: LI('Bogenleuchte', 1.3, .35, 2.0, '#b8b8b8', 'bogenl', 280, { lm: 1500 }),
  leselampe: LI('Leseleuchte', .3, .3, 1.35, '#2f3234', 'stehl', 110, { lm: 600 }),
  tischleuchte: LI('Tischleuchte', .25, .25, .45, '#e9e0d2', 'tischl', 70, { lm: 400 }),
  wandleuchte: LI('Wandleuchte', .2, .12, .25, '#f2f0eb', 'wandl', 90, { wall: 1, y: 1.8, lm: 600 }),
  spiegelleuchte: LI('Spiegelleuchte Bad', .6, .08, .06, '#f2f0eb', 'wandl', 110, { wall: 1, y: 2.0, lm: 900 }),
  nachttischleuchte: LI('Nachttischleuchte', .2, .2, .35, '#f1ece1', 'tischl', 50, { lm: 300 }),
  kinderleuchte: LI('Kinder-Nachtlicht', .15, .15, .2, '#ffd84d', 'tischl', 30, { lm: 50 }),
  stufenlicht: LI('Stufen-/Orientierungslicht', .12, .03, .08, '#fff2c8', 'wandl', 45, { wall: 1, y: .3, lm: 40 })
};
export const FURN_CATS = ['Wohnen', 'Essen', 'Küche', 'Schlafen', 'Kinder', 'Arbeiten', 'Bad', 'Hauswirtschaft', 'Flur', 'Deko', 'Leuchten'];
// Richtpreise der bisherigen Möbel (für die Einrichtungskosten)
export const BASE_PRICES = { sofa: 1200, sessel: 450, couchtisch: 250, tvmoebel: 400, essplatz: 1500, bett: 400, doppelbett: 900, kinderbett: 350, schrank: 900, kommode: 350, schreibtisch: 350, regal: 200, garderobe: 300, kueche: 8000, insel: 3500, kuehlschrank: 900, wanne: 900, dusche: 1200, wc: 450, waschtisch: 600, waschmaschine: 600, trockner: 650 };

// Material- und Mengenermittlung für die Oberflächen eines Raums
// geo: { floor: m², ceil: m², perim: m, wallNet: m², tile: m² (Fliesenspiegel/Fliesenwand), doors: m (Türbreiten) }
export function finishQty(fin, geo) {
  const W = WALLMAT[fin.wall?.m || 'farbe'] || WALLMAT.farbe, F = FLOORMAT[fin.floor?.m] || null, rows = [];
  const paintArea = Math.max(0, geo.wallNet - geo.tile);
  if (W.pat === 'fliese') rows.push({ g: 'Wand', n: W.n, q: geo.wallNet * 1.1, u: 'm²', p: W.price, hint: '10 % Verschnitt' });
  else {
    if (['vlies', 'muster'].includes(W.pat)) rows.push({ g: 'Wand', n: W.n, q: Math.ceil(paintArea * 1.1 / 5.33), u: 'Rollen', p: W.price * 5.33, hint: 'Rolle 10,05 × 0,53 m, 10 % Verschnitt' });
    else if (['putz', 'beton', 'paneel', 'ziegel'].includes(W.pat)) rows.push({ g: 'Wand', n: W.n, q: paintArea * 1.05, u: 'm²', p: W.price, hint: '5 % Zugabe' });
    if (!['paneel', 'ziegel'].includes(W.pat)) rows.push({ g: 'Wand', n: 'Wandfarbe ' + (fin.wall?.code || ''), q: Math.ceil(paintArea * 2 * .15 * 10) / 10, u: 'l', p: 8, hint: '2 Anstriche, 0,15 l/m²' });
    if (geo.tile > 0) rows.push({ g: 'Wand', n: 'Fliesenspiegel', q: geo.tile * 1.1, u: 'm²', p: WALLMAT.fliesen.price, hint: '10 % Verschnitt' });
  }
  rows.push({ g: 'Decke', n: 'Deckenfarbe', q: Math.ceil(geo.ceil * 2 * .15 * 10) / 10, u: 'l', p: 7, hint: '2 Anstriche' });
  if (F) {
    const cut = F.pat === 'fisch' ? 1.12 : F.pat === 'fliese' || F.pat === 'terrazzo' ? 1.1 : 1.07;
    rows.push({ g: 'Boden', n: F.n, q: geo.floor * cut, u: 'm²', p: F.price, hint: `${Math.round((cut - 1) * 100)} % Verschnitt` });
    if (F.pat !== 'fliese' && F.pat !== 'terrazzo' && F.pat !== 'beton') rows.push({ g: 'Boden', n: 'Sockelleiste', q: Math.max(0, geo.perim - geo.doors) * 1.05, u: 'm', p: 6, hint: 'abzüglich Türen' });
  }
  return rows;
}

// Fassade und Dacheindeckung (2.2); price: Richtpreis je m² eingebaut
export const FACADE = {
  putz: { n: 'Putz (WDVS)', pat: 'putz', col: '#efe9df', price: 140 },
  putz_glatt: { n: 'Putz glatt (Edelputz)', pat: 'kalk', col: '#f2f0eb', price: 150 },
  klinker: { n: 'Klinker', pat: 'ziegel', col: '#9a4a32', price: 190, tile: .3 },
  klinker_hell: { n: 'Klinker hell', pat: 'ziegel', col: '#c9b28f', price: 190 },
  holz_v: { n: 'Holzschalung senkrecht', pat: 'paneel', col: '#a07a52', price: 165 },
  holz_grau: { n: 'Holzschalung vergraut', pat: 'paneel', col: '#8f8a80', price: 165 },
  faserzement: { n: 'Faserzementplatten', pat: 'fliese', col: '#7d8186', price: 175, tile: 1.2 },
  naturstein: { n: 'Naturstein-Verblender', pat: 'ziegel', col: '#a8a191', price: 230 },
  sichtbeton: { n: 'Sichtbeton', pat: 'beton', col: '#a5a39e', price: 210 }
};
export const SOCKEL = {
  putz_dunkel: { n: 'Sockelputz dunkel', pat: 'putz', col: '#6d6a66', price: 90 },
  klinker: { n: 'Klinkersockel', pat: 'ziegel', col: '#6b3a2a', price: 190 },
  naturstein: { n: 'Natursteinsockel', pat: 'ziegel', col: '#8b8578', price: 230 },
  beton: { n: 'Sichtbetonsockel', pat: 'beton', col: '#9d9b96', price: 150 }
};
export const ROOFMAT = {
  ziegel: { n: 'Tondachziegel', pat: 'dachziegel', col: '#a54a32', price: 65 },
  ziegel_anthrazit: { n: 'Tondachziegel anthrazit', pat: 'dachziegel', col: '#3b3e42', price: 70 },
  betonstein: { n: 'Betondachstein', pat: 'dachziegel', col: '#5d5f61', price: 45 },
  schiefer: { n: 'Schiefer', pat: 'schiefer', col: '#3e4247', price: 130 },
  blech: { n: 'Stehfalz (Zink/Alu)', pat: 'stehfalz', col: '#8d9399', price: 95 },
  blech_dunkel: { n: 'Stehfalz anthrazit', pat: 'stehfalz', col: '#3b3f44', price: 95 },
  gruen: { n: 'Gründach (extensiv)', pat: 'gruen', col: '#7d9a52', price: 80 },
  bitumen: { n: 'Bitumen/Folie (Flachdach)', pat: 'beton', col: '#4a4d50', price: 55 }
};
export const WINCOL = [['#f4f4f2', 'Weiß'], ['#383e42', 'Anthrazit (RAL 7016)'], ['#0e0e10', 'Schwarz'], ['#8d9399', 'Alu/Silber'], ['#7a5236', 'Holz Nussbaum'], ['#c09668', 'Holz Eiche'], ['#4e5a4c', 'Tannengrün']];
