// Veiarbeid, stengte veier og andre problemer akkurat nå. Kilder: Statens vegvesen (trafikkmeldinger, NLOD) og Skyss/Entur.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { bakkeY } from './bergen.js';

const D = window.KRONSTAD, [LAT0, LON0] = D.origo, tilXZ = (lon, lat) => [(lon - LON0) * D.kx, -(lat - LAT0) * D.kz];
const VEI = 'https://ogckart-sn1.atlas.vegvesen.no/datex_3_1/ows?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeNames=datex_3_1:SituationSimple_v2&bbox=59.4,4.3,62.4,8.4,urn:ogc:def:crs:EPSG::4326';
const TYPER = { // ikon, overskrift, farge på streken
  stengt: ['🚫', 'Stengt nå', 0xff2d2d], uvær: ['🌨️', 'Uvær og kolonnekjøring', 0x7fd4ff], delvis: ['⛔', 'Delvis stengt', 0xff7a2d], stopp: ['⚠️', 'Andre problemer', 0xffd23d],
  arbeid: ['🚧', 'Veiarbeid nå', 0xff9d1f], ferje: ['⛴️', 'Ferjer', 0x7fe3ff], snart: ['📅', 'Stenger snart', 0xc9a0ff], vinter: ['❄️', 'Vinterstengt', 0xb9d6f5] };
const trygg = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const når = d => new Date(d).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', weekday: 'short', day: 'numeric', month: 'numeric', ...(new Date(d).getFullYear() !== new Date().getFullYear() && Math.abs(d - Date.now()) > 60 * 864e5 ? { year: 'numeric' } : {}), hour: '2-digit', minute: '2-digit' });

/** Gjør svaret fra Vegvesenet om til enkle meldinger. nå = tidspunktet vi ser på. */
export function tolk(features, nå = Date.now()) {
  const grupper = new Map();
  for (const f of features) { const p = f.properties; if (!/Vestland/.test(p.LOCATION_DESCRIPTION) || p.CONFIDENTIALITY !== 'noRestriction') continue;
    const id = p.SITUATION_ID + '|' + p.LOCATION_DESCRIPTION + '|' + p.DESCRIPTION; (grupper.get(id) || grupper.set(id, []).get(id)).push(f); }
  const ut = [];
  for (const fs of grupper.values()) {
    const p = fs[0].properties, start = Math.min(...fs.map(f => +new Date(f.properties.START_TIME))), slutt = Math.max(...fs.map(f => f.properties.END_TIME ? +new Date(f.properties.END_TIME) : Infinity));
    if (slutt < nå) continue;
    // noe gjelder bare på faste tider. Da sier Vegvesenet selv fra om det gjelder nå (ACTIVE).
    const gjelderNå = start <= nå && fs.some(f => !f.properties.NUM_PERIODS || f.properties.ACTIVE), typer = new Set(fs.map(f => f.properties.SECONDARY_TYPES)), tekst = p.DESCRIPTION || '';
    const helt = typer.has('roadClosed') || /ve[ig]+en er stengt(?! i (korte|perioder|periode))/i.test(tekst), unntak = /stengt, gjelder for|mellombels opna|midlertidig åpn/i.test(tekst);
    const personbil = /stengt, gjelder for totalvekt mindre/i.test(tekst); // vanlige biler kommer ikke fram
    let type = personbil ? 'stengt' : typer.has('closedPermanentlyForTheWinter') ? 'vinter' : typer.has('ferry') ? 'ferje' : helt && !unntak ? 'stengt' : /kolonne|uvær/i.test(tekst) || typer.has('badWeather') ? 'uvær' : unntak ? 'delvis' : /vegarbeid|sprengning/i.test(tekst) || typer.has('roadworks') ? 'arbeid' : 'stopp';
    if (!gjelderNå) { if (type !== 'stengt' || start > nå + 14 * 864e5) continue; type = 'snart'; }
    const linjer = [], g = fs.map(f => f.geometry).filter(Boolean).sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0]; if (!g) continue;
    for (const l of g.type === 'Point' ? [[g.coordinates]] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []) linjer.push(l.map(q => tilXZ(q[0], q[1])));
    if (!linjer.length) continue;
    const lang = linjer.slice().sort((a, b) => b.length - a.length)[0], [x, z] = lang[lang.length >> 1];
    ut.push({ type, personbil, faste: !gjelderNå && start <= nå, sted: p.LOCATION_DESCRIPTION.replace(/, Vestland/g, ''), vei: p.ROAD_NUMBER, tekst: tekst.split('|').map(s => s.trim()).filter(Boolean), start, slutt, perioder: p.NUM_PERIODS > 0, linjer, x, z });
  }
  const rekke = Object.keys(TYPER); return ut.sort((a, b) => rekke.indexOf(a.type) - rekke.indexOf(b.type) || (a.type === 'snart' ? a.start - b.start : a.sted.localeCompare(b.sted, 'nb')));
}

export function lagMeldinger(scene, { knapp, flyTil, dekke = () => null, klient, førListe, mobil }) {
  let liste = [], skyss = [], hentet = 0, laget = 0, feil = false, skyssFeil = false, teller = 0, åpen = false;
  const gruppe = new THREE.Group(); scene.add(gruppe); const skilt = [], info = () => document.getElementById('info');
  const y = (x, z) => dekke(x, z) ?? bakkeY(x, z);
  const tid = m => m.faste ? 'Stenger på faste tider. Se teksten.' : m.type === 'snart' ? `Fra ${når(m.start)}${m.slutt < Infinity ? ` til ${når(m.slutt)}` : ''}` : m.slutt < Infinity ? `Til ${når(m.slutt)}` : 'Til det kommer ny beskjed';
  function lukkbar(html) { const i = info(); i.innerHTML = `<button class="lukk">✕</button>${html}`; i.style.display = 'block'; i.scrollTop = 0; i.querySelector('.lukk').onclick = () => { i.style.display = 'none'; åpen = false; }; return i; }
  function vis(m) {
    åpen = false; const [ikon, navn] = TYPER[m.type];
    const i = lukkbar(`<h3>${ikon} ${navn}</h3><div style="margin-bottom:8px"><b>${trygg(m.sted)}</b></div>${m.tekst.map(t => `<div style="margin-bottom:5px;white-space:pre-line">${trygg(t)}</div>`).join('')}
      <div style="margin:8px 0">🕙 ${tid(m)}</div><button class="tilListe" style="width:100%">📋 Alle meldinger</button>
      <div class="merknad">Kilde: Statens vegvesen${laget ? `, oppdatert ${når(laget)}` : ''}. Sjekk vegvesen.no/trafikk eller ring 175 før dere kjører.</div>`);
    i.querySelector('.tilListe').onclick = visListe;
  }
  function visListe() {
    førListe?.(); const gammel = laget && Date.now() - laget > 30 * 6e4;
    const i = lukkbar(`<h3>🚧 Veiarbeid og stengt</h3><div class="merknad">${feil && !hentet ? 'Får ikke hentet meldingene fra Vegvesenet nå. Prøver igjen.' : !hentet ? 'Henter meldinger …' : `Oppdatert ${når(laget)}.${gammel || feil ? ' ⚠️ Dette kan være gammelt.' : ''} Trykk på en melding for å fly dit.`}</div>`); åpen = true;
    for (const [type, [ikon, navn]] of Object.entries(TYPER)) {
      const m = liste.filter(m => m.type === type); if (!m.length) continue;
      const d = document.createElement('details'); d.className = 'nett'; d.open = type === 'stengt' || type === 'uvær'; d.innerHTML = `<summary>${ikon} ${navn} (${m.length})</summary>`; i.append(d);
      for (const q of m) { const k = document.createElement('button'); k.className = 'senterRad'; k.innerHTML = `<span>${ikon}</span><span>${trygg(q.sted)}<small>${q.personbil ? '<b>Stengt for vanlige biler.</b> ' : ''}${trygg(q.tekst.join(' ').slice(0, 190))}</small><small>${tid(q)}</small></span>`; k.onclick = () => { åpen = false; flyTil({ x: q.x, y: y(q.x, q.z), z: q.z, vis: () => vis(q) }); }; d.append(k); }
    }
    if (hentet && !liste.some(m => m.type === 'stengt')) i.append(Object.assign(document.createElement('div'), { className: 'merknad', textContent: '✅ Ingen veier er meldt helt stengt akkurat nå (utenom vinterstengte).' }));
    const s = document.createElement('details'); s.className = 'nett'; s.innerHTML = `<summary>🚌 Buss, bane og båt (${skyss.length})</summary>${skyssFeil ? '<div class="merknad">Får ikke hentet meldingene fra Skyss nå.</div>' : ''}` + skyss.map(m => `<p style="margin:8px 4px;font-size:13px"><b>${trygg(m.tittel)}</b><br>${trygg(m.tekst)}<br><small style="opacity:.75">${m.snart ? 'Fra ' + når(m.start) : m.slutt ? 'Til ' + når(m.slutt) : ''}</small></p>`).join(''); i.append(s);
    i.append(Object.assign(document.createElement('div'), { className: 'merknad', textContent: 'Kilder: Statens vegvesen og Skyss/Entur. Sjekk vegvesen.no/trafikk eller ring 175 før dere kjører.' }));
  }
  function tegn() {
    for (const o of [...gruppe.children]) { gruppe.remove(o); o.element?.remove(); o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); } skilt.length = 0;
    const strek = {}, kjegler = [], bommer = [];
    for (const m of liste) {
      const [ikon, navn, farge] = TYPER[m.type];
      if (m.type !== 'ferje') for (const l of m.linjer) { let igjen = 0; for (let i = 1; i < l.length; i++) {
        const [ax, az] = l[i - 1], [bx, bz] = l[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 30)); if (L < 0.1) continue;
        for (let k = 0; k < n; k++) for (const t of [k / n, (k + 1) / n]) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; (strek[farge] ||= []).push(x, y(x, z) + 2, z); }
        if (m.type === 'arbeid' || m.type === 'delvis') for (igjen += L; igjen > 25; igjen -= 25) if (kjegler.length < 3000) { const x = bx + (az - bz) / L * 3.2, z = bz + (bx - ax) / L * 3.2; kjegler.push([x, z]); }
      }
        if (m.type === 'stengt' || m.type === 'vinter') { const e = l.length > 1 ? [[l[0], l[1]], [l.at(-1), l.at(-2)]] : [[l[0], [l[0][0] + 1, l[0][1]]]]; for (const [a, b] of e) bommer.push([...a, Math.atan2(b[0] - a[0], b[1] - a[1])]); } }
      const el = document.createElement('div'); el.className = 'merke landemerke'; el.style.cursor = 'pointer'; el.textContent = `${ikon} ${navn}`; el.title = m.sted; el.addEventListener('click', () => vis(m));
      const o = new CSS2DObject(el); o.position.set(m.x, y(m.x, m.z) + 16, m.z); o.visible = false; gruppe.add(o); skilt.push({ o, x: m.x, z: m.z });
    }
    for (const [farge, pos] of Object.entries(strek)) { const o = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), new LineMaterial({ color: +farge, linewidth: mobil ? 4 : 5, transparent: true, opacity: 0.85 })); o.frustumCulled = false; gruppe.add(o); }
    const M = new THREE.Matrix4(), ett = (geo, mat, n, sett) => { if (!n) return; const o = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { sett(i); o.setMatrixAt(i, M); } o.frustumCulled = false; gruppe.add(o); };
    ett(new THREE.ConeGeometry(0.6, 1.8, 8).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color: 0xff6a13, emissive: 0xff4a00, emissiveIntensity: 0.35 }), kjegler.length, i => { const [x, z] = kjegler[i]; M.makeTranslation(x, y(x, z), z); });
    const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#e0202a'; g.fillRect(i * 16, 0, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    ett(new THREE.BoxGeometry(9, 1.1, 0.4).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }), bommer.length, i => { const [x, z, v] = bommer[i]; M.makeRotationY(v).setPosition(x, y(x, z), z); });
  }
  async function hent() {
    if (document.hidden && hentet) return;
    const [a, b] = await Promise.allSettled([
      fetch(VEI, { signal: AbortSignal.timeout(20000) }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }),
      fetch('https://api.entur.io/journey-planner/v3/graphql', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json', 'ET-Client-Name': klient }, body: JSON.stringify({ query: '{ situations(codespaces: ["SKY"]) { summary { value } description { value } validityPeriod { startTime endTime } } }' }) }).then(r => r.json()).then(j => { if (!j.data) throw Error('Entur'); return j.data.situations; })]);
    const nå = Date.now(); feil = a.status !== 'fulfilled'; skyssFeil = b.status !== 'fulfilled';
    if (!feil) { hentet = nå; const f = a.value.features; laget = Math.max(0, ...f.map(q => (q.properties.PUB_ID || 0) * 1000)) || nå; liste = tolk(f, nå); tegn(); } else { console.warn('Trafikkmeldinger', a.reason); if (hentet) { liste = liste.filter(m => m.slutt > nå); tegn(); } }
    if (!skyssFeil) { const sett = new Set(); skyss = b.value.map(s => ({ tittel: s.summary[0]?.value || 'Melding', tekst: s.description[0]?.value || '', start: +new Date(s.validityPeriod.startTime), slutt: s.validityPeriod.endTime ? +new Date(s.validityPeriod.endTime) : 0 }))
      .filter(s => (!s.slutt || s.slutt > nå) && s.start < nå + 2 * 864e5 && !sett.has(s.tittel + s.tekst) && sett.add(s.tittel + s.tekst)).map(s => ({ ...s, snart: s.start > nå })).sort((p, q) => p.snart - q.snart || q.start - p.start); }
    const n = liste.filter(m => m.type === 'stengt').length; knapp.textContent = feil && !hentet ? '🚧 Veiarbeid og stengt (får ikke hentet)' : `🚧 Veiarbeid og stengt${n ? ` · ${n} stengt nå` : ''}`;
    if (åpen && info().style.display !== 'none' && !hent.vist) { hent.vist = true; visListe(); }
  }
  knapp.onclick = () => { knapp.blur(); visListe(); };
  hent(); setInterval(hent, 5 * 6e4); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - hentet > 5 * 6e4) hent(); });
  return {
    vis, visListe, liste: () => liste, skyss: () => skyss,
    oppdater(mål, høyde) {
      if (teller++ % 20) return;
      const vid = Math.min(60000, 1500 + høyde * 2), valgt = [];
      for (const s of skilt.filter(s => Math.hypot(s.x - mål.x, s.z - mål.z) < vid)) if (valgt.length < (mobil ? 7 : 14) && !valgt.some(q => Math.hypot(q.x - s.x, q.z - s.z) < vid * 0.12)) valgt.push(s); // de viktigste ligger først
      for (const s of skilt) s.o.visible = valgt.includes(s);
    },
    /** Stengte og vanskelige veier som ligger på ruta (punkter [x, z]). */
    påRuta(p) {
      const nær = (x, z) => { for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az; if (Math.min(ax, p[i][0]) - 25 > x || Math.max(ax, p[i][0]) + 25 < x || Math.min(az, p[i][1]) - 25 > z || Math.max(az, p[i][1]) + 25 < z) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - t * dx, z - az - t * dz) < 25) return true; } return false; };
      return liste.filter(m => m.type !== 'snart' && m.type !== 'ferje' && m.linjer.some(l => { const q = l.length < 7 ? l : [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => l[Math.round(t * (l.length - 1))]); return q.filter(a => nær(...a)).length >= Math.min(3, q.length); }))
        .map(m => ({ m, stengt: m.type === 'stengt' || m.type === 'vinter', tekst: `${TYPER[m.type][0]} ${TYPER[m.type][1]}: ${m.sted}. ${m.personbil ? 'Stengt for vanlige biler. ' : ''}${m.tekst.join(' ').slice(0, 170)}` }));
    },
  };
}
