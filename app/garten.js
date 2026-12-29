// Hausplaner 3D – Garten, Teich und Außenbeleuchtung (2.0)
// © 2026 Maximilian Baumbach · Alle Rechte vorbehalten.

// Pflanzen: deutscher und botanischer Name, Typ, Endhöhe und -breite in m, Zuwachs in m je Jahr,
// Lichtbedarf, Blütezeit, Laub-/Blütenfarbe für die Darstellung, Richtpreis je Pflanze (Containerware) in €
const P = (de, bot, t, h, b, gr, licht, bluete, col, price, x = {}) => ({ de, bot, t, h, b, gr, licht, bluete, col, price, ...x });
export const PLANTS = {
  // Bäume
  feldahorn: P('Feld-Ahorn', 'Acer campestre', 'baum', 10, 7, .4, 'Sonne bis Halbschatten', 'Mai', '#5d8a45', 150),
  kugelahorn: P('Kugel-Ahorn', "Acer platanoides 'Globosum'", 'baum', 5, 5, .2, 'Sonne', 'April', '#4f7f3f', 280, { form: 'kugel' }),
  faecherahorn: P('Fächer-Ahorn', 'Acer palmatum', 'kleinbaum', 3, 3, .15, 'Halbschatten', 'Mai', '#b0402f', 120),
  zierkirsche: P('Japanische Zierkirsche', 'Prunus serrulata', 'kleinbaum', 6, 5, .3, 'Sonne', 'April', '#e9a8bd', 180, { bl: '#f2bfd0' }),
  felsenbirne: P('Felsenbirne', 'Amelanchier lamarckii', 'kleinbaum', 5, 4, .3, 'Sonne bis Halbschatten', 'April', '#6c8f4c', 90, { bl: '#f6f3ea' }),
  hainbuche_baum: P('Hainbuche', 'Carpinus betulus', 'baum', 15, 10, .4, 'Sonne bis Schatten', 'Mai', '#5a8a44', 160),
  birke: P('Sand-Birke', 'Betula pendula', 'baum', 20, 8, .6, 'Sonne', 'April', '#8fb35a', 120, { form: 'schmal' }),
  linde: P('Winter-Linde', 'Tilia cordata', 'baum', 20, 12, .4, 'Sonne bis Halbschatten', 'Juli', '#5b8b42', 200),
  eberesche: P('Eberesche', 'Sorbus aucuparia', 'baum', 10, 5, .4, 'Sonne bis Halbschatten', 'Mai', '#668f45', 90, { bl: '#e0573b' }),
  magnolie: P('Tulpen-Magnolie', 'Magnolia × soulangeana', 'kleinbaum', 5, 5, .25, 'Sonne', 'April', '#6a8e4b', 160, { bl: '#f0c6d6' }),
  trompetenbaum: P('Kugel-Trompetenbaum', "Catalpa bignonioides 'Nana'", 'baum', 5, 5, .2, 'Sonne', 'Juni', '#7aa04f', 260, { form: 'kugel' }),
  saeulenhainbuche: P('Säulen-Hainbuche', "Carpinus betulus 'Fastigiata'", 'baum', 12, 4, .35, 'Sonne bis Halbschatten', 'Mai', '#5a8a44', 220, { form: 'schmal' }),
  zierapfel: P('Zierapfel', "Malus 'Evereste'", 'kleinbaum', 6, 4, .3, 'Sonne', 'Mai', '#6d904a', 110, { bl: '#f6e7ea' }),
  // Obst
  apfel: P('Apfelbaum (Halbstamm)', 'Malus domestica', 'obst', 5, 4, .35, 'Sonne', 'Mai', '#678f45', 60, { bl: '#d64a3a' }),
  birne: P('Birnbaum (Halbstamm)', 'Pyrus communis', 'obst', 6, 4, .35, 'Sonne', 'April', '#628c44', 60),
  kirsche: P('Süßkirsche (Halbstamm)', 'Prunus avium', 'obst', 7, 5, .4, 'Sonne', 'April', '#5f8a43', 70, { bl: '#a3172b' }),
  zwetschge: P('Zwetschge', 'Prunus domestica', 'obst', 5, 4, .35, 'Sonne', 'April', '#5f8a43', 55, { bl: '#4a2d5e' }),
  saeulenobst: P('Säulenobst', 'Malus domestica (Säule)', 'obst', 2.5, .6, .2, 'Sonne', 'Mai', '#6d904a', 35, { form: 'schmal' }),
  johannisbeere: P('Johannisbeere', 'Ribes rubrum', 'strauch', 1.5, 1.2, .3, 'Sonne bis Halbschatten', 'April', '#5d8a45', 12, { bl: '#c51f2d' }),
  himbeere: P('Himbeere', 'Rubus idaeus', 'strauch', 1.8, .8, .8, 'Sonne bis Halbschatten', 'Juni', '#5d8a45', 8),
  heidelbeere: P('Kulturheidelbeere', 'Vaccinium corymbosum', 'strauch', 1.8, 1.5, .25, 'Sonne (saurer Boden)', 'Mai', '#4f7f3f', 18, { bl: '#3e4c8a' }),
  // Sträucher und Blühsträucher
  hortensie: P('Ballhortensie', 'Hydrangea macrophylla', 'bluehstrauch', 1.5, 1.5, .3, 'Halbschatten', 'Juni–September', '#4f7f3f', 25, { bl: '#9fb4e3' }),
  rispenhortensie: P('Rispenhortensie', 'Hydrangea paniculata', 'bluehstrauch', 2, 2, .4, 'Sonne bis Halbschatten', 'Juli–September', '#5d8a45', 30, { bl: '#f3efe2' }),
  flieder: P('Flieder', 'Syringa vulgaris', 'bluehstrauch', 4, 3, .4, 'Sonne', 'Mai', '#5f8a43', 25, { bl: '#b48ac4' }),
  forsythie: P('Forsythie', 'Forsythia × intermedia', 'bluehstrauch', 2.5, 2, .5, 'Sonne bis Halbschatten', 'März–April', '#6b8f46', 15, { bl: '#f0c419' }),
  schmetterlingsflieder: P('Schmetterlingsflieder', 'Buddleja davidii', 'bluehstrauch', 3, 2.5, 1.0, 'Sonne', 'Juli–Oktober', '#7a9a5c', 15, { bl: '#8a5ab0' }),
  rhododendron: P('Rhododendron', 'Rhododendron Hybride', 'bluehstrauch', 2, 2, .15, 'Halbschatten (saurer Boden)', 'Mai', '#2f5d2f', 35, { bl: '#c43b7c' }),
  buchsbaum: P('Buchsbaum (Kugel)', 'Buxus sempervirens', 'strauch', .6, .6, .1, 'Sonne bis Schatten', '–', '#2f5d2f', 25, { form: 'kugel' }),
  ilex_kugel: P('Japanische Stechpalme (Kugel)', 'Ilex crenata', 'strauch', .8, .8, .1, 'Sonne bis Halbschatten', '–', '#2d5a2d', 30, { form: 'kugel' }),
  lavendel: P('Lavendel', 'Lavandula angustifolia', 'staude', .5, .5, .3, 'Sonne', 'Juni–August', '#8d9c84', 5, { bl: '#8a75c8' }),
  rosmarin: P('Rosmarin', 'Salvia rosmarinus', 'kraut', .8, .6, .2, 'Sonne', 'April', '#6b7f65', 5),
  schneeball: P('Gemeiner Schneeball', 'Viburnum opulus', 'bluehstrauch', 3, 3, .4, 'Sonne bis Halbschatten', 'Mai–Juni', '#5d8a45', 18, { bl: '#f6f3ea' }),
  weigelie: P('Weigelie', 'Weigela florida', 'bluehstrauch', 2, 2, .4, 'Sonne', 'Mai–Juni', '#6a8e4b', 15, { bl: '#e07a9a' }),
  zwergkiefer: P('Berg-Kiefer (Zwergform)', "Pinus mugo 'Mops'", 'strauch', 1, 1.2, .05, 'Sonne', '–', '#355e35', 35, { form: 'kugel' }),
  // Rosen
  edelrose: P('Edelrose', 'Rosa Hybride', 'rose', 1, .6, .5, 'Sonne', 'Juni–September', '#4f7f3f', 18, { bl: '#c51f3d' }),
  strauchrose: P('Strauchrose', 'Rosa (Strauchrose)', 'rose', 1.8, 1.5, .6, 'Sonne', 'Juni–September', '#4f7f3f', 22, { bl: '#f0a1b8' }),
  kletterrose: P('Kletterrose', 'Rosa (Kletterrose)', 'kletter', 3, 1.5, .8, 'Sonne', 'Juni–September', '#4f7f3f', 25, { bl: '#f6e7ea' }),
  bodendeckerrose: P('Bodendeckerrose', 'Rosa (Bodendecker)', 'bodendecker', .5, 1, .4, 'Sonne', 'Juni–Oktober', '#4f7f3f', 10, { bl: '#e85b7a' }),
  // Heckenpflanzen (je Pflanze, 3 bis 4 je Meter)
  hainbuche_hecke: P('Hainbuchenhecke', 'Carpinus betulus', 'hecke', 2, .6, .4, 'Sonne bis Schatten', '–', '#5a8a44', 6),
  liguster: P('Liguster', "Ligustrum vulgare 'Atrovirens'", 'hecke', 2, .6, .4, 'Sonne bis Halbschatten', 'Juni', '#3f6e3f', 4),
  kirschlorbeer: P('Kirschlorbeer', "Prunus laurocerasus 'Novita'", 'hecke', 2.5, 1, .4, 'Sonne bis Schatten', 'Mai', '#2d5a2d', 15),
  thuja: P('Lebensbaum', "Thuja occidentalis 'Smaragd'", 'hecke', 3, .8, .2, 'Sonne bis Halbschatten', '–', '#2f5d2f', 12, { form: 'schmal' }),
  eibe: P('Eibe', 'Taxus baccata', 'hecke', 2.5, 1, .15, 'Sonne bis Schatten', '–', '#253f25', 20),
  rotbuche_hecke: P('Rotbuchenhecke', 'Fagus sylvatica', 'hecke', 2, .6, .4, 'Sonne bis Halbschatten', '–', '#7a8a3a', 6),
  // Stauden
  storchschnabel: P('Storchschnabel', "Geranium 'Rozanne'", 'staude', .5, .6, .5, 'Sonne bis Halbschatten', 'Juni–Oktober', '#5d8a45', 6, { bl: '#6f7fd0' }),
  katzenminze: P('Katzenminze', 'Nepeta × faassenii', 'staude', .4, .5, .4, 'Sonne', 'Mai–September', '#8d9c84', 5, { bl: '#9b9ad6' }),
  sonnenhut: P('Sonnenhut', 'Rudbeckia fulgida', 'staude', .7, .5, .7, 'Sonne', 'Juli–Oktober', '#5d8a45', 5, { bl: '#f2b51e' }),
  purpursonnenhut: P('Purpur-Sonnenhut', 'Echinacea purpurea', 'staude', .9, .5, .9, 'Sonne', 'Juli–September', '#5d8a45', 6, { bl: '#c45f8e' }),
  pfingstrose: P('Pfingstrose', 'Paeonia lactiflora', 'staude', .9, .9, .3, 'Sonne', 'Mai–Juni', '#4f7f3f', 18, { bl: '#e9a8bd' }),
  funkie: P('Funkie', 'Hosta sieboldiana', 'staude', .6, .8, .4, 'Halbschatten bis Schatten', 'Juli', '#6a8f8a', 8),
  salbei: P('Steppen-Salbei', 'Salvia nemorosa', 'staude', .5, .4, .5, 'Sonne', 'Juni–September', '#6b8f46', 5, { bl: '#5b3fa5' }),
  frauenmantel: P('Frauenmantel', 'Alchemilla mollis', 'staude', .4, .5, .4, 'Sonne bis Halbschatten', 'Juni–Juli', '#9ab55e', 5, { bl: '#d9e06a' }),
  rittersporn: P('Rittersporn', 'Delphinium elatum', 'staude', 1.6, .6, 1.6, 'Sonne', 'Juni–Juli', '#5d8a45', 9, { bl: '#3e57c4' }),
  taglilie: P('Taglilie', 'Hemerocallis Hybride', 'staude', .7, .6, .7, 'Sonne', 'Juni–August', '#6b8f46', 7, { bl: '#f08a24' }),
  fetthenne: P('Fetthenne', "Hylotelephium 'Herbstfreude'", 'staude', .5, .4, .5, 'Sonne', 'August–Oktober', '#8aa37c', 5, { bl: '#c45f6e' }),
  astilbe: P('Prachtspiere', 'Astilbe × arendsii', 'staude', .6, .4, .6, 'Halbschatten', 'Juli–August', '#4f7f3f', 6, { bl: '#e07a9a' }),
  farn: P('Wurmfarn', 'Dryopteris filix-mas', 'farn', .9, .8, .5, 'Schatten', '–', '#4f8a3f', 7),
  // Gräser
  chinaschilf: P('Chinaschilf', 'Miscanthus sinensis', 'gras', 1.8, 1, 1.8, 'Sonne', 'September', '#8aa35a', 12),
  lampenputzergras: P('Lampenputzergras', 'Pennisetum alopecuroides', 'gras', .8, .8, .8, 'Sonne', 'August–Oktober', '#97a85e', 8),
  reitgras: P('Reitgras', "Calamagrostis × acutiflora 'Karl Foerster'", 'gras', 1.5, .5, 1.5, 'Sonne', 'Juli', '#a1a865', 8),
  blauschwingel: P('Blau-Schwingel', 'Festuca glauca', 'gras', .3, .3, .3, 'Sonne', 'Juni', '#8fa6a8', 4),
  japansegge: P('Japan-Segge', "Carex morrowii 'Ice Dance'", 'gras', .3, .4, .3, 'Halbschatten bis Schatten', 'April', '#9fb58a', 5),
  pampasgras: P('Pampasgras', 'Cortaderia selloana', 'gras', 2.2, 1.5, 2.2, 'Sonne', 'September', '#9aa35f', 18),
  // Bodendecker
  efeu: P('Efeu', 'Hedera helix', 'bodendecker', .2, 1, .5, 'Halbschatten bis Schatten', '–', '#2f5d2f', 4),
  immergruen: P('Kleines Immergrün', 'Vinca minor', 'bodendecker', .15, .5, .3, 'Halbschatten bis Schatten', 'April–Mai', '#3a6a3a', 3, { bl: '#6f7fd0' }),
  thymian: P('Sand-Thymian', 'Thymus serpyllum', 'bodendecker', .1, .4, .2, 'Sonne', 'Juni–August', '#7d8f65', 3, { bl: '#c27bb0' }),
  storchschnabel_bd: P('Balkan-Storchschnabel', 'Geranium macrorrhizum', 'bodendecker', .3, .5, .3, 'Halbschatten', 'Mai–Juli', '#5d8a45', 4, { bl: '#d9739a' }),
  // Kletterpflanzen
  clematis: P('Waldrebe', 'Clematis Hybride', 'kletter', 3, 1, 1.0, 'Sonne (Fuß beschattet)', 'Juni–September', '#4f7f3f', 15, { bl: '#7b4bb8' }),
  blauregen: P('Blauregen', 'Wisteria sinensis', 'kletter', 8, 3, 1.5, 'Sonne', 'Mai', '#6a8f4a', 35, { bl: '#a28ad6' }),
  wilder_wein: P('Wilder Wein', 'Parthenocissus tricuspidata', 'kletter', 10, 3, 1.5, 'Sonne bis Schatten', '–', '#6b8f46', 15),
  hopfen: P('Hopfen', 'Humulus lupulus', 'kletter', 6, 1, 3, 'Sonne bis Halbschatten', 'Juli', '#7aa04f', 10),
  // Teich- und Sumpfpflanzen (Wassertiefe in cm im Hinweis)
  seerose: P('Seerose (Tiefe 40–80 cm)', 'Nymphaea Hybride', 'wasser', .05, 1, .5, 'Sonne', 'Juni–September', '#3f6e3f', 25, { bl: '#f2bfd0', zone: 'tief' }),
  teichrose: P('Gelbe Teichrose (60–120 cm)', 'Nuphar lutea', 'wasser', .05, 1.2, .5, 'Sonne bis Halbschatten', 'Juni–August', '#3f6e3f', 15, { bl: '#f0c419', zone: 'tief' }),
  schwertlilie: P('Sumpf-Schwertlilie (0–20 cm)', 'Iris pseudacorus', 'wasser', .9, .5, .9, 'Sonne', 'Mai–Juni', '#6b8f46', 6, { bl: '#f0c419', zone: 'sumpf' }),
  hechtkraut: P('Hechtkraut (10–30 cm)', 'Pontederia cordata', 'wasser', .7, .5, .7, 'Sonne', 'Juli–September', '#5d8a45', 7, { bl: '#6f7fd0', zone: 'flach' }),
  zwergrohrkolben: P('Zwerg-Rohrkolben (0–20 cm)', 'Typha minima', 'wasser', .6, .4, .6, 'Sonne', 'Juni', '#7a9a5c', 6, { zone: 'sumpf' }),
  sumpfdotterblume: P('Sumpfdotterblume (0–10 cm)', 'Caltha palustris', 'wasser', .3, .3, .3, 'Sonne bis Halbschatten', 'April–Mai', '#4f7f3f', 5, { bl: '#f0c419', zone: 'sumpf' }),
  wasserminze: P('Wasserminze (0–15 cm)', 'Mentha aquatica', 'wasser', .5, .5, .5, 'Sonne bis Halbschatten', 'Juli–September', '#5d8a45', 4, { bl: '#c27bb0', zone: 'sumpf' }),
  hornkraut: P('Hornkraut (Unterwasser)', 'Ceratophyllum demersum', 'wasser', .02, .4, .4, 'Sonne bis Halbschatten', '–', '#3a6a3a', 4, { zone: 'tief' }),
  // Kräuter und Gemüse
  kraeuterbeet: P('Kräutermischung', 'Petroselinum, Allium, Origanum …', 'kraut', .4, .3, .4, 'Sonne', 'Juni–August', '#6b8f46', 3),
  tomate: P('Tomate', 'Solanum lycopersicum', 'kraut', 1.6, .5, 1.6, 'Sonne (Regenschutz)', 'Juni–August', '#5d8a45', 3, { bl: '#d64a3a' }),
  zucchini: P('Zucchini', 'Cucurbita pepo', 'kraut', .6, 1.2, .6, 'Sonne', 'Juni–September', '#4f7f3f', 3, { bl: '#f0c419' })
};
export const PLANT_TYPES = { baum: 'Bäume', kleinbaum: 'Kleinbäume', obst: 'Obst', strauch: 'Sträucher', bluehstrauch: 'Blühsträucher', rose: 'Rosen', hecke: 'Heckenpflanzen', staude: 'Stauden', farn: 'Farne', gras: 'Gräser', bodendecker: 'Bodendecker', kletter: 'Kletterpflanzen', wasser: 'Teich- und Sumpfpflanzen', kraut: 'Kräuter und Gemüse' };
// Größe nach Jahren: Pflanzgröße plus Zuwachs bis zur Endgröße
export function plantSize(p, years) {
  const h0 = Math.min(p.h, p.t === 'baum' ? 2.5 : p.t === 'kleinbaum' || p.t === 'obst' ? 1.8 : p.h * .35), h = Math.min(p.h, h0 + p.gr * years), k = p.h ? h / p.h : 1;
  return { h, b: Math.max(.15, p.b * Math.min(1, .3 + .7 * k)) };
}

// weitere Flächen (Name, Farbe, versiegelt)
export const SURF2 = {
  rasen: ['Rasen', '#7fa35a', 0], wiese: ['Blumenwiese', '#93b05f', 0], mulch: ['Rindenmulch', '#5a3f2c', 0], splitt: ['Splitt', '#a9a59c', 0],
  naturstein: ['Natursteinplatten', '#b5ab99', 1], wpc: ['WPC-Deck', '#7d6a5a', 1], sand: ['Sand (Spielfläche)', '#e3cf9a', 0]
};
// Gartenelemente, Möbel, Bewässerung und Außenleuchten (Objekte im Lageplan)
const G = (n, w, d, h, col, price, x = {}) => ({ n, g: 'garten', w, d, h, col, price, ...x });
const LI = (n, w, d, h, lm, price, x = {}) => ({ n, g: 'licht', w, d, h, lm, price, col: '#3b3f44', conn: ['strom'], can: ['strom'], ...x });
const W = (n, w, d, h, price, x = {}) => ({ n, g: 'bewaesserung', w, d, h, price, col: '#3b6e8f', conn: ['wasser'], can: ['wasser', 'strom'], ...x });
export const GKINDS = {
  pflanze: { n: 'Pflanze', g: 'pflanze', w: 1, d: 1, h: 1, plant: 1 },
  gartentreppe: G('Gartentreppe', 1.2, 1.8, .6, '#b5ab99', 900, { steps: 4 }),
  stuetzmauer: G('Stützmauer', 4, .3, .8, '#b9b4ab', 1100),
  hochbeet: G('Hochbeet', 2, 1, .7, '#8a6845', 380),
  pergola: G('Pergola', 3, 3, 2.4, '#8a6845', 1800),
  sichtschutz: G('Sichtschutzelement', 1.8, .1, 1.8, '#8a6845', 220),
  sonnenschirm: G('Sonnenschirm', 3, 3, 2.5, '#efe9df', 350),
  loungeset: G('Lounge-Set', 2.4, 2.0, .7, '#5b5048', 1500),
  gartentisch: G('Gartentisch mit 6 Stühlen', 2.4, 1.9, .75, '#8a6845', 900),
  liege: G('Sonnenliege', .7, 2.0, .4, '#efe9df', 250),
  grill: G('Grill / Outdoorküche', 1.2, .6, 1.1, '#2f3234', 800),
  feuerschale: G('Feuerschale', .8, .8, .35, '#5a3f2c', 150),
  spielturm: G('Spielturm mit Rutsche', 3.5, 2.5, 2.8, '#a7825b', 1200),
  trampolin: G('Trampolin', 3.0, 3.0, .9, '#2f3234', 450),
  sandkasten: G('Sandkasten', 1.6, 1.6, .25, '#a7825b', 180),
  kompost: G('Komposter', 1.0, 1.0, .9, '#4d5b3a', 90),
  regentonne: G('Regentonne', .7, .7, 1.0, '#3a5f3a', 80),
  gartenbank: G('Gartenbank', 1.5, .6, .85, '#8a6845', 300),
  vogeltraenke: G('Vogeltränke / Brunnen', .6, .6, .8, '#b5ab99', 250, { conn: ['strom'], can: ['strom', 'wasser'] }),
  regner: W('Versenkregner', .2, .2, .1, 120, { r: 4 }),
  zapfsaeule: W('Wasserzapfsäule', .2, .2, .9, 280),
  tropfschlauch: W('Tropfschlauch', 5, .05, .02, 60, { conn: [] }),
  bewcomputer: W('Bewässerungscomputer', .2, .15, .25, 150, { conn: ['wasser', 'strom'] }),
  poller: LI('Pollerleuchte', .18, .18, .65, 350, 180),
  mastleuchte: LI('Mastleuchte', .3, .3, 3.0, 1500, 450),
  spiessstrahler: LI('Spießstrahler', .12, .12, .3, 400, 60),
  bodenstrahler: LI('Bodeneinbaustrahler', .15, .15, .02, 300, 120),
  wandleuchte_a: LI('Außenwandleuchte', .2, .15, 2.0, 600, 120),
  lichterkette: LI('Lichterkette', 6, .05, 2.5, 400, 60),
  teichleuchte: LI('Teich-/Unterwasserleuchte', .12, .12, .05, 250, 90),
  stufenleuchte: LI('Stufenleuchte', .12, .05, .25, 80, 70)
};
// Anbauten am Haus (2.2): frei im Lageplan platzieren und an die Hauswand schieben
const A = (n, w, d, h, col, price, x = {}) => ({ n, g: 'anbau', w, d, h, col, price, ...x });
Object.assign(GKINDS, {
  balkon: A('Balkon', 4, 1.6, 2.95, '#9aa0a6', 6500, { hint: 'Höhe = Oberkante Balkonplatte über Gelände' }),
  terrassendach: A('Terrassenüberdachung (Glas)', 5, 3.5, 2.6, '#3b3f44', 7500),
  wintergarten: A('Wintergarten', 4, 3, 2.6, '#f4f4f2', 28000),
  vordach: A('Vordach über der Haustür', 1.8, 1.0, 2.4, '#3b3f44', 1200),
  markise: A('Markise', 4.5, 3, 2.5, '#c6584a', 2800)
});
export const SWITCHING = { schalter: 'Schalter im Haus', bewegung: 'Bewegungsmelder', daemmerung: 'Dämmerungsschalter', zeit: 'Zeitschaltuhr', smart: 'Smart Home (nur Hinweis)' };

// Teich: Zonen, Folie, Vlies, Volumen und Technik
export function pondCalc(o) {
  const L = o.w, B = o.d, T = o.depth, oval = o.shape !== 'rect', A = oval ? Math.PI * L * B / 4 : L * B;
  const zones = o.zones !== false, sumpf = zones ? .3 : 0, flach = zones ? .5 : 0;
  const folieL = L + 2 * T + 1.0, folieB = B + 2 * T + 1.0, vol = A * T * (zones ? .5 : .65);
  const pump = Math.ceil(vol * 1000 / 2 / 500) * 500, filter = Math.ceil(vol * 1.2 * 1000 / 1000) * 1000; // Umwälzung alle 2 h
  const hints = [];
  if (T > .6) hints.push('Tiefer als 60 cm: für Kleinkinder sichern (Zaun, Gitter knapp unter der Wasserfläche oder Abdeckung).');
  if (T < .8) hints.push('Für Fische mindestens 80 cm, besser 100–150 cm tief (frostfreie Zone).');
  if (zones) hints.push('Zonen: Sumpfzone 0–20 cm, Flachwasserzone 20–50 cm, Tiefwasserzone ab 80 cm; Böschung höchstens 1 : 2.');
  hints.push('Abstand zu Bäumen halten (Laub), mindestens 6 Stunden Sonne, aber Mittagsschatten günstig.');
  return { A, vol, folie: folieL * folieB, folieL, folieB, vlies: folieL * folieB, aushub: A * T * .7, rand: oval ? Math.PI * (3 * (L + B) / 2 - Math.sqrt((3 * L / 2 + B / 2) * (L / 2 + 3 * B / 2))) : 2 * (L + B), pump, filter, uv: Math.max(9, Math.ceil(vol * 2)), zones: { sumpf, flach }, hints };
}
