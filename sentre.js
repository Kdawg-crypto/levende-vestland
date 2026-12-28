// Kjøpesentre i Vestland. Plassering: © OpenStreetMap-bidragsytere (hentet 28.12.2026).
// ÅPNINGSTIDER — her kan dere endre selv! uke = mandag–fredag, lør = lørdag. null = stengt, utelatt = vet ikke.
// bekreftet: true = tidene er hentet fra senterets egen nettside 28.12.2026. Ellers er de fra OpenStreetMap eller mangler.
const t = s => s && s.split('-').map(k => k.includes(':') ? k.padStart(5, '0') : k.padStart(2, '0') + ':00');
const nyttår = (nyttårsaften, romjul) => ({ '2026-12-31': t(nyttårsaften), '2027-01-01': null,
  ...(romjul ? Object.fromEntries(['28', '29', '30'].map(d => [`2026-12-${d}`, t(romjul)])) : {}) });

const LISTE = [
  // Bergen
  ['Thon Senter Åsane (Åsane Storsenter)', 'Bergen', 60.46565, 5.32250, '10-21', '10-18', 'thonsenter.no/asane', nyttår('10-16')],
  ['Horisont', 'Bergen', 60.46995, 5.32201, '10-21', '10-18', 'horisont.no', nyttår('10-16')],
  ['Gullgruven Senter', 'Bergen', 60.47263, 5.33277, '10-21', '10-18', 'gullgruvensenter.no', nyttår('10-15')],
  ['Galleriet', 'Bergen', 60.39304, 5.32511, '9-21', '9-18', 'galleriet.com', nyttår('9-15')],
  ['Sundt', 'Bergen', 60.39208, 5.32383, '10-20', '10-18', 'sundtbergen.no', nyttår('10-15')],
  ['Telegrafen', 'Bergen', 60.39220, 5.32573, '9-20', '9-18'],
  ['Oasen (Fyllingsdalen)', 'Bergen', 60.34886, 5.29110, '10-21', '10-18', 'oasen-senter.no', nyttår('10-16')],
  ['Thon Senter Vestkanten', 'Bergen', 60.36213, 5.23446, '10-21', '10-18', 'thonsenter.no/vestkanten', nyttår('10-16')],
  ['Laksevåg Senter', 'Bergen', 60.38953, 5.28730, '10-20', '10-18', 'laksevagsenter.no', nyttår('10-15')],
  ['Kilden Senter', 'Bergen', 60.30617, 5.32303, '10-20', '10-18', 'kilden-senter.no', nyttår('10-15')],
  ['Alti Nesttun', 'Bergen', 60.31716, 5.35469, '10-20', '10-18', 'alti.no/nesttun', nyttår('10-15')],
  ['Øyrane Torg (Arna)', 'Bergen', 60.42127, 5.46568, '10-20', '10-18', 'alti.no/oyranetorg', nyttår('10-15')],
  ['Blomsterdalen Senter', 'Bergen', 60.28450, 5.25178, '10-20', '10-18', 'blomsterdalensenter.no', nyttår('10-15')],
  ['Drotningsvik Senter', 'Bergen', 60.37195, 5.18044, '10-20', '10-18', 'drotningsviksenter.no', { '2027-01-01': null }],
  ['Sørås Senter', 'Bergen', 60.29756, 5.31692],
  ['Bjørge Senter', 'Bergen', 60.35080, 5.24462],
  // Rundt Bergen
  ['Thon Senter Sartor (Straume)', 'Rundt Bergen', 60.35886, 5.12497, '10-21', '10-18', 'thonsenter.no/sartor', nyttår('10-16')],
  ['Alti Askøy', 'Rundt Bergen', 60.42227, 5.20313, '10-20', '10-18', 'alti.no/askoy', nyttår('10-16')],
  ['Kleppestø Senter (Askøy)', 'Rundt Bergen', 60.41056, 5.22673, '10-21', '10-18', 'kleppesto-senter.no', nyttår('10-16')],
  ['Florvåg Senter (Askøy)', 'Rundt Bergen', 60.42012, 5.23936],
  ['Strusshamn Nærsenter (Askøy)', 'Rundt Bergen', 60.40614, 5.19400, '10-20', '10-18', 'strusshamnnærsenter.no', { '2027-01-01': null }, {}, [
    ['Rema 1000', '07–23, lør 07–23'], ['Europris', '09–20, lør 09–18'], ['Fagmøbler', '10–20, lør 10–16'], ['Ditt Apotek', '09–18, lør 10–16']]],
  ['Ågotnes Senter', 'Rundt Bergen', 60.40484, 5.00144],
  ['Rong Senter', 'Rundt Bergen', 60.51328, 4.90922, undefined, undefined, 'rongsenter.no/butikker', { '2027-01-01': null }, {}, [
    ['Spar', '07–22, lør 07–21'], ['Nille', '10–19, lør 10–16'], ['Bricks', '10–19, lør 10–16'], ['Godfoten', '10–19, lør 10–16'], ['Vitus Apotek', '09–17, lør 10–15'],
    ['Blomsterbua', '10–18, lør 10–18'], ['Neiabeauty & Frisør', '10–18, lør 10–16'], ['Peak Fitness', 'alle dager 05–22'], ['Nostalgia bruktbutikk', 'man 18–20 (lageret), tir 12–16, ons 12–18, tor–fre 12–16, lør 11–15'],
    ['🍽️ Huset Spiseri', 'man–lør 11–16 (tor til 16:30), søn 13–17'], ['Innbyggertorg og bibliotek', 'tir 10–16, tor 12–19']]],
  ['Sund Senter', 'Rundt Bergen', 60.27007, 5.07242],
  ['Thon Senter Os', 'Rundt Bergen', 60.20218, 5.45693, '10-21', '10-18', 'thonsenter.no/os', nyttår('10-16')],
  ["Fjord'n Senter (Eikelandsosen)", 'Rundt Bergen', 60.24007, 5.74752],
  ['Vaksdal Senter', 'Rundt Bergen', 60.47760, 5.74340],
  // Nordhordland
  ['Amfi Knarvik', 'Nordhordland', 60.54748, 5.28702, '10-20', '10-18', 'amfi.no/amfi-knarvik', nyttår('10-16')],
  ['Lindås Senter', 'Nordhordland', 60.73940, 5.16161],
  ['Mastrevik Torg', 'Nordhordland', 60.78347, 4.93025],
  ['Fonnes Senter', 'Nordhordland', 60.80308, 4.99390],
  // Sunnhordland
  ['Thon Senter Stord', 'Sunnhordland', 59.77811, 5.49814, '10-20', '10-18', 'thonsenter.no/stord', nyttår('10-15')],
  ['Heiane Storsenter (Stord)', 'Sunnhordland', 59.76472, 5.46024, undefined, undefined, 'heianestorsenter.no', nyttår('10-15')],
  ['Bytunet (Stord)', 'Sunnhordland', 59.77933, 5.50030],
  ['Husnes Storsenter', 'Sunnhordland', 59.86185, 5.75563, undefined, undefined, 'husnesstorsenter.no', nyttår('10-15')],
  ['Bømlo Storsenter', 'Sunnhordland', 59.79347, 5.17210, '9-19', '10-16', 'bomlostorsenter.no', { '2027-01-01': null }],
  ['HSD – Handlesenteret ditt (Bømlo)', 'Sunnhordland', 59.79639, 5.18662, '10-19', '10-17', 'hsd-senteret.no', { '2027-01-01': null }],
  ['Våge Senter (Tysnes)', 'Sunnhordland', 60.04377, 5.52209],
  ['Etne Senter', 'Sunnhordland', 59.66404, 5.94003, '10-18', '10-15', 'etnesenter.no', nyttår('10-13'), { 5: t('10-19') }],
  // Hardanger og Voss
  ['Thon Senter Voss', 'Hardanger og Voss', 60.62861, 6.43514, '10-20', '10-18', 'thonsenter.no/voss', nyttår('10-15', '10-19')],
  ['Voss Handelshus', 'Hardanger og Voss', 60.63562, 6.45810, undefined, undefined, 'vosshandelshus.no', { '2027-01-01': null }, {}, [
    ['Clas Ohlson', '08–20, lør 09–18 · 31.12: 09–15'], ['Europris', '09–20, lør 09–18 · 31.12: 09–15'], ['Biltema', '08–20, lør 09–18 · 31.12: 09–15'], ['Power', '10–19, lør 10–16 · 31.12: 10–15'],
    ['Jysk', '10–19 (romjul 10–18), lør 10–16 · 31.12: 10–15'], ['Hageland', '09–20, lør 09–18, søn 12–18 · 31.12: 09–16']]],
  ['Hardangersenteret (Norheimsund)', 'Hardanger og Voss', 60.38679, 6.19945],
  ['Tunet (Norheimsund)', 'Hardanger og Voss', 60.38716, 6.20056],
  ['Straumen Senter (Norheimsund)', 'Hardanger og Voss', 60.37279, 6.14548, undefined, undefined, 'straumensenter.no/butikkane', { '2027-01-01': null }, {}, [
    ['Cubus', '10–19, lør 10–16'], ['Nille', '09–19, lør 09–16'], ['Ringo', 'man–ons 10–17, tor–fre 10–19, lør 10–16'], ['Skoringen', 'man–ons 10–17, tor–fre 10–19, lør 10–16'], ['🍽️ Kaffimat', '10–16:30 (tor til 17), lør 10–15']]],
  ['Sørfjordsenteret (Odda)', 'Hardanger og Voss', 60.07021, 6.54200],
  // Sogn og Fjordane
  ['Thon Senter Sogningen (Sogndal)', 'Sogn og Fjordane', 61.23206, 7.10259, '10-20', undefined, 'thonsenter.no/sogningen',
    { '2026-12-28': t('10-20'), '2026-12-29': t('10-20'), '2026-12-30': t('10-18'), '2026-12-31': t('10-12'), '2027-01-01': null, '2027-01-02': null }],
  ['Pyramiden (Gaupne)', 'Sogn og Fjordane', 61.40351, 7.29540, '10-17', '10-16', 'pyramidensenter.no', { '2027-01-01': null }, { 4: t('10-19') }],
  ['Vikjatunet (Vik)', 'Sogn og Fjordane', 61.08546, 6.58189],
  ['Alti Førde', 'Sogn og Fjordane', 61.45235, 5.85077, '10-20', '10-18', 'alti.no/forde', nyttår('10-15', '10-18')],
  ['Elvetorget (Førde)', 'Sogn og Fjordane', 61.45265, 5.84895, '10-20', '10-17', 'elvetorget.no', nyttår('10-14', '10-17')],
  ['Dale Senter', 'Sogn og Fjordane', 61.36379, 5.39984, '9-18', '9-16'],
  ['Thon Senter Florø', 'Sogn og Fjordane', 61.60101, 5.03702, undefined, undefined, 'thonsenter.no/floro', { ...nyttår('10-14', '10-17'), '2027-01-02': null }],
  ['Måløy Stormarked', 'Sogn og Fjordane', 61.92163, 5.15467],
  ['Alti Nordfjord (Nordfjordeid)', 'Sogn og Fjordane', 61.90880, 5.98415, '10-19', '10-17', 'alti.no/nordfjord', nyttår('10-15', '10-19')],
  ['Stryn Torg', 'Sogn og Fjordane', 61.90285, 6.71493, '10-18', '10-17', 'stryntorg.no', nyttår('10-16', '10-16')],
];

export const SENTRE = LISTE.map(([navn, omraade, lat, lon, uke, lør, side, spesial = {}, ekstraDager = {}, butikker]) => ({
  navn, omraade, ikon: '🛍️', ll: [lat, lon], liten: true, butikker, bekreftet: !!side, spesial,
  kilde: side ? `${side} (28.12.2026)` : uke ? 'OpenStreetMap (ikke bekreftet av senteret)' : 'OpenStreetMap (bare plassering)',
  ekstra: butikker && !uke ? 'Senteret har ingen felles åpningstid på nettsiden. Se tidene for hver butikk.' : side && !uke ? 'Vi fant bare tidene rundt nyttår. Sjekk ellers med senteret.' : uke || side ? 'Butikker og matbutikker kan ha egne tider.' : 'Vi fant ingen åpningstider vi stoler på. Sjekk med senteret.',
  tider: { 1: t(uke), 2: t(uke), 3: t(uke), 4: t(uke), 5: t(uke), 6: t(lør), 0: uke ? null : undefined, ...ekstraDager },
}));

// Røde dager: da er kjøpesentre stengt. Påsken regnes ut for hvert år.
export function rødDag(d) {
  const å = d.getFullYear(), a = å % 19, b = Math.floor(å / 100), c = å % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  const påske = Date.UTC(å, Math.floor(n / 31) - 1, n % 31 + 1), fra = Math.round((Date.UTC(å, d.getMonth(), d.getDate()) - påske) / 864e5);
  return [-3, -2, 0, 1, 39, 49, 50].includes(fra) || ['1.1', '1.5', '17.5', '25.12', '26.12'].includes(`${d.getDate()}.${d.getMonth() + 1}`);
}
// Dager med korte tider: da viser vi «sjekk tidene» hvis vi ikke har dem
export const kortDag = d => ['24.12', '31.12'].includes(`${d.getDate()}.${d.getMonth() + 1}`);
