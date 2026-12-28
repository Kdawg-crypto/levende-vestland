// GPS og reiseplanlegger: finn vei, se ruta i 3D og følg den med ekte posisjon.
// Ruter og stedssøk kommer fra Entur. Posisjonen brukes bare når man selv trykker på en GPS-knapp.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { KAIER, FERJER, KJØRETID } from './ferjer.js';
import { bakkeY, terrengHøyde, VERDEN } from './bergen.js';

const D = window.KRONSTAD, [LAT0, LON0] = D.origo;
const tilXZ = (lat, lon) => [(lon - LON0) * D.kx, -(lat - LAT0) * D.kz];
const tilLL = (x, z) => [LAT0 - z / D.kz, LON0 + x / D.kx];
const HODER = { 'Content-Type': 'application/json', 'ET-Client-Name': 'kronstad-3d-demo' };
const MODUS = { kollektivt: ['🚌', 'Kollektivt'], foot: ['🚶', 'Gå'], bicycle: ['🚲', 'Sykle'], car: ['🚗', 'Bil'] };
const REISE = { foot: ['🚶', 'Gå', 0x7fc4ff], bicycle: ['🚲', 'Sykle', 0x4da3ff], car: ['🚗', 'Kjør', 0x2d7ff9], bus: ['🚌', 'buss', 0xff5a50], coach: ['🚌', 'buss', 0xff5a50],
  tram: ['🚋', 'Bybanen linje', 0xffb52e], rail: ['🚆', 'tog', 0x35d07f], water: ['⛴️', 'båt', 0x7fe3ff], air: ['✈️', 'fly', 0xffffff], funicular: ['🚞', 'Fløibanen', 0xffb52e], cableway: ['🚡', 'gondol', 0xffb52e] };
const SVING = { depart: ['⬆️', 'Start'], continue: ['⬆️', 'Fortsett rett fram'], left: ['⬅️', 'Sving til venstre'], right: ['➡️', 'Sving til høyre'],
  slightlyLeft: ['↖️', 'Hold til venstre'], slightlyRight: ['↗️', 'Hold til høyre'], hardLeft: ['⬅️', 'Sving skarpt til venstre'], hardRight: ['➡️', 'Sving skarpt til høyre'],
  circleClockwise: ['🔄', 'Kjør gjennom rundkjøringen'], circleCounterclockwise: ['🔄', 'Kjør gjennom rundkjøringen'], uturnLeft: ['↩️', 'Snu'], uturnRight: ['↩️', 'Snu'], elevator: ['🛗', 'Ta heisen'] };
const kl = t => new Date(t).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
const meter = m => m < 1000 ? `${Math.max(0, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;
const tid = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} t ${m % 60} min`; };
const lag = (tag, klasse, tekst) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (tekst != null) e.textContent = tekst; return e; };

function dekod(str) {
  let i = 0, lat = 0, lon = 0; const ut = [];
  while (i < str.length) {
    for (const del of [0, 1]) {
      let b, skift = 0, res = 0;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 31) << skift; skift += 5; } while (b >= 32);
      const v = res & 1 ? ~(res >> 1) : res >> 1;
      if (del) lon += v; else lat += v;
    }
    ut.push(tilXZ(lat / 1e5, lon / 1e5));
  }
  return ut;
}

const STIL = `
  #vei { right: 16px; bottom: 16px; width: 350px; max-height: calc(100vh - 210px); overflow: auto; display: none; z-index: 2; }
  #vei.vis { display: block; }
  #vei h2 { margin: 0 0 10px; font-size: 17px; }
  #vei .lukkVei { position: absolute; top: 10px; right: 12px; }
  #vei .felt { position: relative; display: flex; gap: 6px; margin-bottom: 6px; }
  #vei input { flex: 1; min-width: 0; background: rgba(255,255,255,0.1); color: #fff; border: 1px solid rgba(255,255,255,0.25); border-radius: 8px; padding: 9px 10px; font: inherit; font-size: 16px; }
  #vei input::placeholder { color: rgba(255,255,255,0.6); }
  #vei .forslag { display: flex; flex-direction: column; gap: 4px; margin-bottom: 6px; } #vei .forslag button { text-align: left; }
  #vei #nyttStopp, #vei #veiLyd { width: 100%; padding: 8px; }
  #vei #veiLyd { margin-bottom: 8px; }
  #vei .modus { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin: 8px 0; } #vei .modus button { padding: 7px 2px; font-size: 12px; }
  #vei .modus span { display: block; font-size: 20px; }
  #vei .valg { display: block; width: 100%; text-align: left; margin-bottom: 6px; padding: 9px 10px; } #vei .valg b { font-size: 16px; } #vei .valg small { display: block; opacity: 0.85; margin-top: 2px; }
  #vei .handling { display: flex; gap: 6px; margin: 8px 0; } #vei .handling button { flex: 1; padding: 10px 6px; font-size: 15px; } #vei .start { background: #1b9e4b; border-color: #1b9e4b; }
  #vei .steg { display: flex; gap: 8px; padding: 6px 0; border-top: 1px solid rgba(255,255,255,0.1); font-size: 13px; } #vei .steg span:first-child { flex: none; width: 22px; }
  #vei .steg div { flex: 1; } #vei .steg small { display: block; opacity: 0.7; }
  #vei .beskjed { font-size: 13px; padding: 6px 0; } #vei .lite { font-size: 11px; opacity: 0.65; margin-top: 8px; }
  #nav { top: calc(12px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); width: min(480px, calc(100vw - 20px)); display: none; z-index: 3; background: rgba(12, 74, 40, 0.94); }
  #nav.vis { display: block; }
  #nav .topp { display: flex; align-items: center; gap: 12px; } #nav .ikon { font-size: 34px; } #nav .om { font-size: 14px; opacity: 0.9; } #nav .hva { font-size: 19px; font-weight: 700; line-height: 1.2; }
  #nav .bunn { display: flex; align-items: center; gap: 6px; margin-top: 10px; } #nav .rest { flex: 1; font-size: 14px; }
  .merke.meg { border-color: #4da3ff; background: #1660c8; }
  .merke.maal { border-color: #ff5a50; font-size: 14px; }`;

/** kroker: { scene, dom, senter(), oversikt(boks), følg(punkt, dt), åpnet?() } */
export function lagReise(kroker) {
  const { scene, dom } = kroker;
  document.head.append(Object.assign(lag('style'), { textContent: STIL }));

  // ── Panelet ───────────────────────────────────────────────
  const panel = lag('div', 'panel'); panel.id = 'vei';
  panel.innerHTML = `<h2>🧭 Finn vei</h2><button class="lukkVei" aria-label="Lukk">✕</button>
    <div class="felt"><input id="veiFra" type="search" placeholder="Fra: adresse eller sted" autocomplete="off" aria-label="Fra"><button id="veiGps" title="Bruk min posisjon" aria-label="Bruk min posisjon">📍</button></div>
    <div class="forslag" id="forslagFra"></div>
    <div id="veiStopp"></div>
    <div class="felt"><input id="veiTil" type="search" placeholder="Til: adresse eller sted" autocomplete="off" aria-label="Til"><button id="veiBytt" title="Bytt retning" aria-label="Bytt fra og til">⇅</button></div>
    <div class="forslag" id="forslagTil"></div>
    <button id="nyttStopp">➕ Legg til stopp</button>
    <div class="modus"></div><button id="veiLyd"></button><div id="veiSvar" aria-live="polite"></div>
    <div class="lite">Ruter: Entur. Biltid er uten kø. Ferjer har ekte avganger, men det kan være kø på kaia. Omkjøring er et forslag. Følg alltid skilt og trafikkregler. Posisjonen din sendes bare til Entur, for å finne ruta.</div>`;
  const nav = lag('div', 'panel'); nav.id = 'nav';
  nav.innerHTML = `<div class="topp"><span class="ikon"></span><div><div class="om"></div><div class="hva" aria-live="polite"></div></div></div>
    <div class="bunn"><div class="rest"></div><button class="sentrer" title="Følg meg" aria-label="Følg meg">📍</button><button class="lyd" title="Stemme av og på" aria-label="Stemme">🔊</button><button class="stopp">Avslutt</button></div>`;
  document.body.append(panel, nav);
  for (const t of ['keydown', 'keyup']) panel.addEventListener(t, e => e.stopPropagation()); // ikke styr kamera/drone mens man skriver
  const $ = s => panel.querySelector(s), N = s => nav.querySelector(s), svar = $('#veiSvar');
  const valgt = { fra: null, til: null, stopp: [] }; // stopp: [{ sted }] i rekkefølge
  const MAKS_STOPP = 8;
  let modus = 'kollektivt', ruter = [], rute = null, søkNr = 0;

  const beskjed = t => { svar.replaceChildren(lag('div', 'beskjed', t)); };
  for (const [m, [ikon, navn]] of Object.entries(MODUS)) {
    const b = lag('button', m === modus ? 'valgt' : ''); b.append(lag('span', '', ikon), navn);
    b.onclick = () => { modus = m; for (const x of $('.modus').children) x.classList.toggle('valgt', x === b); finn(); };
    $('.modus').append(b);
  }
  function settSted(hvilken, sted) {
    valgt[hvilken] = sted;
    $(hvilken === 'fra' ? '#veiFra' : '#veiTil').value = sted ? sted.navn : '';
  }
  function søkefelt(felt, liste, velgSted) {
    let vent, nr = 0;
    felt.addEventListener('input', () => {
      velgSted(null); clearTimeout(vent); const min = ++nr, q = felt.value.trim();
      if (q.length < 2) return liste.replaceChildren();
      vent = setTimeout(async () => {
        try {
          const [la, lo] = tilLL(...kroker.senter());
          const r = await fetch(`https://api.entur.io/geocoder/v1/autocomplete?text=${encodeURIComponent(q)}&size=6&lang=no&boundary.county_ids=46&focus.point.lat=${la.toFixed(2)}&focus.point.lon=${lo.toFixed(2)}`, { headers: { 'ET-Client-Name': HODER['ET-Client-Name'] } });
          const treff = (await r.json()).features; if (min !== nr) return;
          liste.replaceChildren(...treff.map(f => {
            const [lon, lat] = f.geometry.coordinates, navn = f.properties.label, b = lag('button', '', `${f.properties.layer === 'venue' ? '🚏' : '📍'} ${navn}`);
            b.onclick = () => { liste.replaceChildren(); felt.blur(); velgSted({ navn, lat, lon }); };
            return b;
          }));
          if (!treff.length) liste.replaceChildren(lag('div', 'beskjed', 'Fant ikke stedet i Vestland.'));
        } catch (e) { if (min === nr) liste.replaceChildren(lag('div', 'beskjed', 'Fikk ikke søkt. Er du på nett?')); }
      }, 250);
    });
    felt.addEventListener('keydown', e => { if (e.key === 'Enter') liste.querySelector('button')?.click(); });
  }
  for (const hvilken of ['fra', 'til']) søkefelt($(hvilken === 'fra' ? '#veiFra' : '#veiTil'), $(hvilken === 'fra' ? '#forslagFra' : '#forslagTil'), sted => {
    if (!sted) { valgt[hvilken] = null; return; } settSted(hvilken, sted); if (hvilken === 'til' && !valgt.fra) brukGps(); else finn();
  });
  // Stopp underveis: legg til, flytt opp og ta bort
  function visStopp(fokus) {
    $('#veiStopp').replaceChildren(...valgt.stopp.flatMap((st, i) => {
      const rad = lag('div', 'felt'), felt = lag('input'), opp = lag('button', '', '↑'), bort = lag('button', '', '✕'), liste = lag('div', 'forslag');
      Object.assign(felt, { type: 'search', placeholder: `Stopp ${i + 1}: adresse eller sted`, autocomplete: 'off', value: st.sted?.navn ?? '' }); felt.setAttribute('aria-label', `Stopp ${i + 1}`);
      opp.title = 'Flytt opp'; opp.setAttribute('aria-label', `Flytt stopp ${i + 1} opp`); opp.disabled = i === 0; opp.style.opacity = i ? 1 : 0.35; bort.title = 'Ta bort'; bort.setAttribute('aria-label', `Ta bort stopp ${i + 1}`);
      opp.onclick = () => { valgt.stopp.splice(i - 1, 2, st, valgt.stopp[i - 1]); visStopp(); finn(); };
      bort.onclick = () => { valgt.stopp.splice(i, 1); visStopp(); if (st.sted) finn(); };
      søkefelt(felt, liste, sted => { st.sted = sted; if (sted) { felt.value = sted.navn; finn(); } });
      rad.append(felt, opp, bort); if (fokus === i) setTimeout(() => felt.focus()); return [rad, liste];
    }));
    $('#nyttStopp').style.display = valgt.stopp.length < MAKS_STOPP ? '' : 'none';
  }
  $('#nyttStopp').onclick = () => { valgt.stopp.push({ sted: null }); visStopp(valgt.stopp.length - 1); };
  $('#veiBytt').onclick = () => { const { fra, til } = valgt; valgt.stopp.reverse(); visStopp(); settSted('fra', til); settSted('til', fra); finn(); };
  $('.lukkVei').onclick = () => { panel.classList.remove('vis'); kroker.lukket?.(); };

  // ── GPS ───────────────────────────────────────────────────
  const prikk = new THREE.Group(), blå = new THREE.MeshBasicMaterial({ color: 0x2d8cff, depthTest: false, transparent: true, fog: false });
  const kule = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14), blå), ring = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), blå.clone());
  ring.material.opacity = 0.18; kule.renderOrder = 9; ring.renderOrder = 7;
  const pil = new THREE.Mesh(new THREE.ConeGeometry(3.5, 9, 12).rotateX(-Math.PI / 2).translate(0, 0, -9), blå); pil.renderOrder = 9; pil.visible = false;
  const megEl = lag('div', 'merke meg', 'Du er her'), megMerke = new CSS2DObject(megEl); megMerke.position.y = 14;
  prikk.add(kule, ring, pil, megMerke); prikk.visible = false; scene.add(prikk);
  let gps = null, vakt = null;
  const utenfor = (x, z) => x < VERDEN.x0 || x > VERDEN.x1 || z < VERDEN.z0 || z > VERDEN.z1;
  function gpsFeil(e) {
    return !window.isSecureContext ? 'GPS virker bare på den sikre adressen (https) eller på selve Mac-en. Skriv inn hvor du er i stedet.'
      : e?.code === 1 ? 'Du har ikke gitt lov til å bruke posisjonen. Skru det på i nettleseren, eller skriv inn hvor du er.' : 'Fant ikke posisjonen din. Prøv igjen, eller skriv inn hvor du er.';
  }
  function nyPosisjon(p) {
    const { latitude: lat, longitude: lon, accuracy, heading, speed } = p.coords, [x, z] = tilXZ(lat, lon);
    let retning = gps?.retning ?? null;
    if (heading != null && !Number.isNaN(heading) && speed > 0.7) retning = heading * Math.PI / 180;
    else if (gps && Math.hypot(x - gps.x, z - gps.z) > 8) retning = Math.atan2(x - gps.x, -(z - gps.z));
    const flyttet = !gps || Math.hypot(x - gps.x, z - gps.z) > 8 || heading != null;
    gps = { lat, lon, x: flyttet || accuracy < gps.nøyaktig ? x : gps.x, z: flyttet || accuracy < gps.nøyaktig ? z : gps.z, nøyaktig: accuracy, retning };
    if (!prikk.visible) { prikk.position.set(gps.x, 0, gps.z); prikk.visible = !utenfor(x, z); }
    ring.scale.setScalar(Math.max(8, Math.min(accuracy, 500)));
    if (navPå) oppdaterNav();
  }
  const hentGps = () => new Promise((ja, nei) => {
    if (!navigator.geolocation || !window.isSecureContext) return nei();
    navigator.geolocation.getCurrentPosition(p => { nyPosisjon(p); ja(gps); }, nei, { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
  });
  async function brukGps() {
    beskjed('📍 Finner posisjonen din …');
    try {
      const g = await hentGps();
      if (utenfor(g.x, g.z)) return beskjed('Du er utenfor Vestland akkurat nå, og modellen dekker bare Vestland.');
      settSted('fra', { navn: '📍 Min posisjon', lat: g.lat, lon: g.lon, gps: true });
      $('#forslagFra').replaceChildren(); svar.replaceChildren();
      if (valgt.til) finn(); else kroker.oversikt({ x0: g.x - 150, x1: g.x + 150, z0: g.z - 150, z1: g.z + 150 });
    } catch (e) { beskjed(gpsFeil(e)); }
  }
  $('#veiGps').onclick = brukGps;

  // ── Finn rute ─────────────────────────────────────────────
  async function hentTurer(fra, til, m, når = null) {
    const sted = s => `{ name: ${JSON.stringify(s.navn)}, coordinates: { latitude: ${s.lat}, longitude: ${s.lon} } }`;
    const q = `{ trip(from: ${sted(fra)}, to: ${sted(til)}, ${når ? `dateTime: "${new Date(når).toISOString()}", ` : ''}${m === 'kollektivt' ? `${når ? 'searchWindow: 480, ' : ''}numTripPatterns: 5` : `modes: { directMode: ${m}, transportModes: [] }`}) { tripPatterns { duration distance expectedStartTime expectedEndTime
      legs { mode distance duration expectedStartTime expectedEndTime realtime line { publicCode } fromPlace { name quay { publicCode } } toPlace { name } fromEstimatedCall { destinationDisplay { frontText } }
        steps { relativeDirection streetName bogusName exit distance latitude longitude } pointsOnLink { points } } } } }`;
    const r = await fetch('https://api.entur.io/journey-planner/v3/graphql', { method: 'POST', headers: HODER, body: JSON.stringify({ query: q }) });
    const j = await r.json(); if (!j.data?.trip) throw Error(j.errors?.[0]?.message || r.status);
    return j.data.trip.tripPatterns;
  }
  // ── Bilferjer og omkjøring ────────────────────────────────
  // Entur sin bilrute tar aldri ferje. Derfor setter vi selv sammen kjøring + ferje (med ekte avganger) + kjøring, og velger det raskeste.
  // Er noe stengt på ruta, prøver vi også å kjøre via steder på andre hovedveier.
  const VIA = [[59.82065, 7.20287], [61.12403, 8.01537], [60.90027, 8.29508], [60.89984, 7.19908], [61.09987, 7.50023], [60.63451, 6.41199], [60.06989, 6.55134], [60.39397, 5.9492], [61.23343, 7.10079], [61.45001, 5.85001], [61.57135, 6.47922], [61.90251, 6.71777],
    [61.9092, 5.98951], [60.87292, 5.58292], [60.54594, 5.28468], [60.58321, 5.79917], [60.18657, 5.44889], [59.78044, 5.48243], [59.65982, 5.95959], [60.46648, 7.06949], [60.68557, 7.94878], [60.87831, 6.84174]].map(([lat, lon]) => ({ lat, lon }));
  const stengt = r => (kroker.varsler?.(r.p) ?? []).filter(v => v.stengt);
  async function hentFerje(a, b, når) {
    const q = `{ trip(from: { place: "${a.id}" }, to: { place: "${b.id}" }, dateTime: "${new Date(når).toISOString()}", numTripPatterns: 1, modes: { transportModes: [{ transportMode: water, transportSubModes: [localCarFerry] }] }) { tripPatterns {
      legs { mode distance duration expectedStartTime expectedEndTime realtime line { publicCode } fromPlace { name quay { publicCode } } toPlace { name } fromEstimatedCall { destinationDisplay { frontText } } steps { relativeDirection } pointsOnLink { points } } } } }`;
    const j = await (await fetch('https://api.entur.io/journey-planner/v3/graphql', { method: 'POST', headers: HODER, body: JSON.stringify({ query: q }) })).json();
    const l = j.data?.trip?.tripPatterns[0]?.legs.filter(l => l.mode !== 'foot'); if (!l?.length || l.some(x => x.mode !== 'water')) return null;
    return l;
  }
  const sisteSøk = []; let veitid = null;
  const VEITID = () => { // korteste kjøretid mellom alle kaiene, uten ferje
    if (veitid) return veitid; const n = KAIER.length, d = KAIER.map((_, i) => KAIER.map((_, j) => { const t = i === j ? 0 : i < j ? KJØRETID[i][j - i - 1] : KJØRETID[j][i - j - 1]; return i !== j && (t === 0 || t === 9999) ? Infinity : t; }));
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (d[i][k] < Infinity) for (let j = 0; j < n; j++) if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
    return veitid = d;
  };
  async function smartRute(fra, til, m, r0, når = null, hittil = null, medVia = false) {
    const fart = m === 'car' ? 75 / 3.6 : 22 / 3.6, sted = s => { const [x, z] = tilXZ(s.lat, s.lon); return { ...s, x, z }; }, avst = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const A = sted(fra), B = sted(til), kai = KAIER.map(([id, navn, lat, lon], nr) => sted({ id, navn, lat, lon, nr })), hinder = r0 ? stengt(r0) : [], ledd = [];
    if (!medVia) for (const [a, b, km] of FERJER) { const min = km * 1000 / 7 + 600; ledd.push({ a: kai[a], b: kai[b], min, ferje: true }, { a: kai[b], b: kai[a], min, ferje: true }); }
    if (medVia) { const v = VIA.map(q => sted({ ...q, navn: 'Via' })); for (const h of hinder.slice(0, 2)) for (const d of [1500, 5000]) for (const [ux, uz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const [lat, lon] = tilLL(h.x + ux, h.z + uz); v.push(sted({ navn: 'Via', lat, lon })); } for (const q of v) ledd.push({ a: q, b: q, min: 0 }); }
    let best = hittil ?? (r0 && !hinder.length ? { varighet: r0.varighet } : { varighet: Infinity }), funnet = hittil, spurt = 0; const mittSøk = søkNr; const start = Date.now(), avgang = når ?? start;
    const henter = new Map(), biter = new Map(), nøkkel = (a, b) => `${a.lat},${a.lon},${b.lat},${b.lon}`, bit = (a, b) => biter.get(nøkkel(a, b)), tempo = m === 'car' ? 60 : 160, faste = new Map([[A, []], [B, []]]); // faste: kaier vi vet kjøretiden til
    const mellom = (i, j) => { const t = VEITID()[i][j]; return t * tempo; };
    const kost = (a, b) => { // kjent tid, ellers anslag via den nærmeste kaia vi kjenner tiden til
      const k = bit(a, b); if (k) return k.tid; if (a.nr != null && b.nr != null) return mellom(a.nr, b.nr);
      const ende = faste.has(a) ? a : b, kai = ende === a ? b : a, f = faste.get(ende); if (kai.nr == null || !f?.length) return avst(a, b) / fart;
      let t = Infinity; for (const [nr, s] of f) t = Math.min(t, s + mellom(nr, kai.nr)); return t; };
    const tid = k => { let t = 0, f = A; for (const l of k.ledd) { t += kost(f, l.a) + l.min; f = l.b; } return t + kost(f, B); };
    const maks = Math.min(best.varighet, hinder.length ? r0.varighet * 5 + 7200 : Infinity, avst(A, B) / fart * 5 + 7200);
    let liste = ledd.map(l => ({ ledd: [l] })); for (const p of ledd) for (const q of ledd) if ((p.ferje || q.ferje) && p.b !== q.a && p.a !== q.b && p.a !== q.a && avst(A, p.a) / fart + avst(q.b, B) / fart + mellom(p.b.nr, q.a.nr) + p.min + q.min < maks) liste.push({ ledd: [p, q] });
    async function hentBit(a, b) {
      const k = { tid: Infinity }; if (avst(a, b) < 30) { k.tid = 0; k.legs = []; biter.set(nøkkel(a, b), k); return; }
      const t = (await hentTurer(a, b, m, når))[0]; biter.set(nøkkel(a, b), k); if (!t) return;
      const r = byggRute(t); k.hinder = stengt(r).map(v => v.tekst.slice(0, 90))[0]; if (r.p.length > 1 && !k.hinder) { k.tid = t.duration; k.legs = t.legs; } if (r.p.length > 1) { if (faste.has(a) && b.nr != null) faste.get(a).push([b.nr, t.duration]); if (faste.has(b) && a.nr != null) faste.get(b).push([a.nr, t.duration]); }
    }
    // de nærmeste kaiene først: da vet vi hvilke andre som ligger på samme side av fjorden
    const nære = P => [...kai].sort((p, q) => avst(P, p) - avst(P, q)).slice(0, 4);
    async function ferdig(k) {
      let t = avgang, f = A; const legs = [], skjøt = [];
      for (const l of [...k.ledd, null]) {
        const c = bit(f, l ? l.a : B); if (!c.legs) return; c.legs.forEach((x, i) => legs.push({ ...x, videre: i === 0 && legs.length > 0 && legs.at(-1).mode !== 'water' })); t += c.tid * 1000; if (!l) break;
        if (l.ferje) { spurt++; const v = await hentFerje(l.a, l.b, t + 120000); if (!v) return; v.forEach(x => { const s = t; t = +new Date(x.expectedEndTime); legs.push({ ...x, ferje: true, duration: (t - s) / 1000 }); }); } else skjøt.push(legs.length);
        f = l.b;
      }
      if ((t - avgang) / 1000 > best.varighet - 180) return;
      const r = byggRute({ legs, duration: (t - avgang) / 1000, expectedStartTime: new Date(avgang).toISOString(), expectedEndTime: new Date(t).toISOString() });
      for (const n of skjøt) { const s = r.deler[n]?.fra; if (s) for (const d of [150, 400, 1000]) { const p = punktPå(r, s - d), q = punktPå(r, s + d); if (s > d && r.lengde > s + d && Math.hypot(p[0] - q[0], p[1] - q[1]) < 40) return; } } // snudde og kjørte tilbake: blindvei
      if ((t - avgang) / 1000 > best.varighet - 180) return; // en annen kan ha blitt ferdig imens
      r.ferje = legs.some(x => x.ferje); r.utenom = hinder.length > 0; best = funnet = r;
    }
    if (!medVia && liste.some(k => tid(k) < Math.min(best.varighet, maks) - 180)) { spurt += 8; const hent = (a, b) => { const p = hentBit(a, b); henter.set(nøkkel(a, b), p); return p; }; await Promise.allSettled([...nære(A).map(k => hent(A, k)), ...nære(B).map(k => hent(k, B))]); }
    while (spurt < 70 && Date.now() - start < 3500 && mittSøk === søkNr) {
      liste = liste.filter(k => !k.prøvd && (k.t = tid(k)) < Math.min(best.varighet, maks)).sort((p, q) => p.t - q.t); if (!liste.length) break;
      const jobber = []; for (const k of liste.slice(0, medVia ? 5 : 3)) {
        k.prøvd = true; const mangler = []; let f = A; for (const l of k.ledd) { mangler.push([f, l.a]); f = l.b; } mangler.push([f, B]);
        jobber.push(Promise.all(mangler.map(([a, b]) => { const n = nøkkel(a, b); if (!henter.has(n)) { spurt++; henter.set(n, hentBit(a, b)); } return henter.get(n); })).then(() => tid(k) < best.varighet ? ferdig(k) : null));
      }
      await Promise.allSettled(jobber);
    }
    sisteSøk.push({ spurt, ms: Date.now() - start, igjen: liste.length, stengt: [...biter].filter(([, b]) => b.hinder).map(([n, b]) => [n, b.hinder]) });
    return funnet;
  }
  async function hentRuter(fra, til, m, når = null) {
    const r = (await hentTurer(fra, til, m, når)).map(byggRute).filter(x => x.p.length > 1);
    if (m !== 'car' && m !== 'bicycle') return r;
    if (r[0]) r[0].stengt = stengt(r[0]).length > 0;
    let ny; try { ny = await smartRute(fra, til, m, r[0], når); if (r[0]?.stengt && !(ny?.varighet < r[0].varighet * 1.3)) ny = await smartRute(fra, til, m, r[0], når, ny, true); } catch (e) { console.warn('Ferje og omkjøring', e); }
    return ny ? [ny, ...r] : r;
  }
  /** Hele turen innom alle stoppene, ett strekk om gangen. Neste strekk starter når det forrige er framme. */
  async function hentTur(fra, stopp, til, m) {
    if (!stopp.length) return hentRuter(fra, til, m);
    const steder = [fra, ...stopp, til], nr = søkNr, hel = { p: [], s: [], steg: [], deler: [], lengde: 0, stopp: [] }; let når = Date.now();
    for (let i = 1; i < steder.length; i++) {
      if (!navPå) beskjed(`Finner ruta … Strekk ${i} av ${steder.length - 1}.`);
      const alle = await hentRuter(steder[i - 1], steder[i], m, når); if (nr !== søkNr) return [];
      const r = m === 'kollektivt' ? alle.sort((a, b) => new Date(a.slutt) - new Date(b.slutt))[0] : alle[0]; if (!r) { const e = Error('strekk'); e.beskjed = `Fant ingen rute fra ${steder[i - 1].navn} til ${steder[i].navn}.`; throw e; }
      const n = hel.p.length, base = n ? hel.lengde + Math.hypot(r.p[0][0] - hel.p.at(-1)[0], r.p[0][1] - hel.p.at(-1)[1]) : 0;
      hel.p.push(...r.p); hel.s.push(...r.s.map(x => x + base)); hel.deler.push(...r.deler.map(d => ({ ...d, fra: d.fra + base, til: d.til + base, i0: d.i0 + n, i1: d.i1 + n })));
      hel.steg.push(...r.steg.slice(0, i < steder.length - 1 ? -1 : undefined).map(x => ({ ...x, s: x.s + base }))); hel.lengde = base + r.lengde; når = +new Date(r.slutt);
      if (i < steder.length - 1) { hel.steg.push({ s: hel.lengde, ikon: '📍', tekst: `Stopp ${i}: ${steder[i].navn}`, info: `Framme ca. ${kl(r.slutt)}` }); hel.stopp.push({ sted: steder[i], s: hel.lengde }); }
      hel.start ??= r.start; hel.slutt = r.slutt; for (const k of ['stengt', 'utenom', 'ferje']) hel[k] ||= r[k];
    }
    hel.varighet = (new Date(hel.slutt) - new Date(hel.start)) / 1000; return [hel];
  }
  function byggRute(t) {
    const p = [], s = [], steg = [], deler = []; let sum = 0;
    const legg = q => { if (p.length) { const d = Math.hypot(q[0] - p.at(-1)[0], q[1] - p.at(-1)[1]); if (d < 0.1) return; sum += d; } p.push(q); s.push(sum); };
    for (const l of t.legs) {
      const linje = l.pointsOnLink ? dekod(l.pointsOnLink.points) : [], start = Math.max(0, p.length - 1), s0 = sum; linje.forEach(legg);
      const egen = ['foot', 'bicycle', 'car'].includes(l.mode), [ikon, navn] = REISE[l.mode] || ['🚌', l.mode];
      if (egen) {
        let fra = start;
        for (const [nr, st] of l.steps.entries()) {
          const [x, z] = tilXZ(st.latitude, st.longitude); let best = fra, bd = Infinity;
          for (let i = fra; i < p.length; i++) { const d = Math.hypot(p[i][0] - x, p[i][1] - z); if (d < bd - 0.5) { bd = d; best = i; } if (bd < 15 && d > bd + 150) break; }
          fra = best;
          if (l.videre && nr === 0) continue;
          const [si, sv] = SVING[st.relativeDirection] || ['⬆️', 'Fortsett'], gate = st.bogusName || !st.streetName || /^(vei|gangvei|sti|path|road)$/i.test(st.streetName) ? '' : st.streetName;
          const rund = st.relativeDirection.startsWith('circle') && st.exit ? `Ta avkjøring ${st.exit} i rundkjøringen` : sv;
          steg.push({ s: s[best] ?? s0, ikon: st.relativeDirection === 'depart' ? ikon : si, tekst: st.relativeDirection === 'depart' ? `${navn}${gate ? ` langs ${gate}` : ' til ruta'}` : rund + (gate ? ` ${st.relativeDirection === 'continue' ? 'på' : 'inn på'} ${gate}` : ''), info: meter(st.distance) });
        }
      } else {
        const mot = l.fromEstimatedCall?.destinationDisplay?.frontText, spor = l.fromPlace.quay?.publicCode;
        steg.push({ s: s0, ikon, tekst: l.ferje ? `Kjør om bord på ferja ${l.fromPlace.name.replace(/ (ferje)?kai$/, '')}–${l.toPlace.name.replace(/ (ferje)?kai$/, '')}` : `Ta ${navn} ${l.line?.publicCode ?? ''}${mot ? ` mot ${mot}` : ''}`.replace('  ', ' '), info: `${kl(l.expectedStartTime)} fra ${l.fromPlace.name}${spor ? ` (plattform ${spor})` : ''}${l.realtime ? ' · sanntid' : ''}`, om: true });
        steg.push({ s: sum, ikon: '🛑', tekst: l.ferje ? `Kjør av ferja` : `Gå av på ${l.toPlace.name}`, info: kl(l.expectedEndTime) });
      }
      deler.push({ mode: l.mode, fra: s0, til: sum, i0: start, i1: p.length, varighet: l.duration, egen, kode: l.line?.publicCode });
    }
    steg.push({ s: sum, ikon: '🏁', tekst: 'Du er framme', info: '' });
    return { p, s, steg, deler, lengde: sum, varighet: t.duration, start: t.expectedStartTime, slutt: t.expectedEndTime };
  }
  async function finn() {
    const nr = ++søkNr; if (!valgt.fra || !valgt.til) return;
    tegnRute(null); beskjed(modus === 'car' ? 'Finner ruta … Sjekker ferjer og stengte veier.' : 'Finner ruta …');
    try {
      const r = await hentTur(valgt.fra, valgt.stopp.map(x => x.sted).filter(Boolean), valgt.til, modus); if (nr !== søkNr) return;
      ruter = r;
      if (!r.length) return beskjed(modus === 'foot' ? 'Fant ingen gangrute. Det er kanskje for langt å gå.' : 'Fant ingen rute. Prøv en annen måte å reise på.');
      velg(r[0]);
    } catch (e) { console.warn('Rutesøk', e); if (nr === søkNr) beskjed(e.beskjed ?? 'Fikk ikke hentet ruta. Prøv igjen.'); }
  }
  function velg(r, utenKamera) {
    rute = r; tegnRute(r); visSvar();
    if (!utenKamera) { const xs = r.p.map(q => q[0]), zs = r.p.map(q => q[1]); kroker.oversikt({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }); }
  }
  function visSvar() {
    const ut = ruter.map(r => {
      const b = lag('button', 'valg' + (r === rute ? ' valgt' : ''));
      b.append(lag('b', '', tid(r.varighet)), ` · ${meter(r.lengde)}`, lag('small', '', modus === 'kollektivt'
        ? `${kl(r.start)} → ${kl(r.slutt)} · ${r.deler.filter(d => !d.egen || d.varighet > 60).map(d => (REISE[d.mode]?.[0] || '🚌') + (d.kode ?? '')).join(' › ')}` : `${r.ferje ? '⛴️ Med ferje · ' : ''}${r.utenom ? '✅ Utenom stengt vei · ' : r.stengt ? '🚫 Stengt vei på ruta · ' : ''}Framme ca. ${kl(r.slutt)}`));
      b.onclick = () => velg(r); return b;
    });
    const h = lag('div', 'handling'), start = lag('button', 'start', '▶ Start GPS'), se = lag('button', '', '🎬 Se turen');
    start.onclick = startNav; se.onclick = seTuren; h.append(start, se);
    const varsel = (modus === 'car' || modus === 'bicycle' ? kroker.varsler?.(rute.p) ?? [] : []).map(v => { const b = lag('button', 'varsel', v.tekst); b.style.cssText = 'display:block;width:100%;text-align:left;margin:6px 0;padding:8px 10px;font-size:13px;background:rgba(255,140,30,0.28);border:1px solid rgba(255,170,60,0.7)'; b.onclick = v.vis; return b; });
    svar.replaceChildren(...ut, h, ...varsel, ...rute.steg.map(st => {
      const d = lag('div', 'steg'), t = lag('div', '', st.tekst); if (st.info) t.append(lag('small', '', st.info)); d.append(lag('span', '', st.ikon), t); return d;
    }));
  }

  // ── Tegn ruta ─────────────────────────────────────────────
  const strek = new THREE.Group(); scene.add(strek);
  const målEl = lag('div', 'merke maal'), mål = new CSS2DObject(målEl); mål.visible = false; scene.add(mål); const stoppMerker = [];
  function tegnRute(r) {
    for (const o of [...strek.children]) { strek.remove(o); o.geometry.dispose(); o.material.dispose(); }
    for (const o of stoppMerker.splice(0)) { scene.remove(o); o.element.remove(); }
    mål.visible = !!r; if (!r) { rute = null; return; }
    for (const [bredde, kant] of [[10, true], [6, false]]) for (const d of r.deler) {
      const pos = [];
      for (let i = d.i0; i < d.i1; i++) {
        const [x, z] = r.p[i], [x0, z0] = i > d.i0 ? r.p[i - 1] : [x, z], n = Math.min(400, Math.ceil(Math.hypot(x - x0, z - z0) / 25)) || 1;
        for (let k = i > d.i0 ? 1 : n; k <= n; k++) { const a = x0 + (x - x0) * k / n, b = z0 + (z - z0) * k / n; pos.push(a, bakkeY(a, b) + 1.5, b); }
      }
      if (pos.length < 6) continue;
      const linje = new Line2(new LineGeometry().setPositions(pos), new LineMaterial({ color: kant ? 0xffffff : REISE[d.mode]?.[2] ?? 0xff5a50, linewidth: bredde, depthTest: false, transparent: true, opacity: kant ? 0.75 : 1, fog: false }));
      linje.renderOrder = kant ? 6 : 7; linje.frustumCulled = false; strek.add(linje);
    }
    for (const [i, st] of (r.stopp ?? []).entries()) { const [x, z] = punktPå(r, st.s), o = new CSS2DObject(lag('div', 'merke maal', `📍 Stopp ${i + 1}: ${st.sted.navn}`)); o.position.set(x, bakkeY(x, z) + 18, z); scene.add(o); stoppMerker.push(o); }
    const [x, z] = r.p.at(-1); mål.position.set(x, bakkeY(x, z) + 18, z); målEl.textContent = `🏁 ${valgt.til?.navn ?? 'Mål'}`;
  }
  function punktPå(r, s) {
    s = Math.min(r.lengde, Math.max(0, s)); let lo = 0, hi = r.s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.s[m] <= s) lo = m; else hi = m; }
    const f = (s - r.s[lo]) / ((r.s[hi] - r.s[lo]) || 1), a = r.p[lo], b = r.p[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  function nærmestPå(r, x, z, s0 = 0, s1 = Infinity) {
    let best = { d: Infinity, s: 0 };
    for (let i = 0; i < r.p.length - 1; i++) {
      if (r.s[i + 1] < s0 || r.s[i] > s1) continue;
      const [ax, az] = r.p[i], dx = r.p[i + 1][0] - ax, dz = r.p[i + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best.d) best = { d, s: r.s[i] + t * (r.s[i + 1] - r.s[i]) };
    }
    return best;
  }

  // ── Følg ruta med GPS ─────────────────────────────────────
  let navPå = false, følger = false, framdrift = 0, avveie = 0, sistNyRute = 0, sagt = new Set(), lyd = localStorage.getItem('stemme') !== 'av', våken = null, film = null, framme = false;
// ── Stemmen ── bruker den norske stemmen som finnes på telefonen eller maskinen
  const tale = window.speechSynthesis; let ytring = null;
  const stemme = () => { const v = tale?.getVoices() ?? [], norsk = v.filter(x => /^(nb|no|nn)([-_]|$)/i.test(x.lang)); return norsk.find(x => /premium|enhanced|forbedret|natural|google/i.test(x.name)) ?? norsk[0] ?? null; };
  tale?.getVoices(); // noen nettlesere laster stemmene først når man spør
  const uttale = t => t.replace(/[^\p{L}\p{N}\p{P}\s]/gu, '').replace(/(\d) t (\d+) min/g, (_, a, b) => `${a} ${a === '1' ? 'time' : 'timer'} og ${b} minutter`).replace(/(\d) km\b/g, '$1 kilometer').replace(/(\d) min\b/g, '$1 minutter').replace(/(\d) m\b/g, '$1 meter').replace(/–/g, ' til ').trim();
  /** nøkkel: det samme sies bare én gang. høflig: vent med å snakke hvis stemmen alt sier noe. */
  function si(t, nøkkel = t, høflig = false) {
    if (!lyd || !tale || sagt.has(nøkkel) || (høflig && (tale.speaking || tale.pending))) return;
    sagt.add(nøkkel); if (tale.speaking || tale.pending) tale.cancel();
    ytring = new SpeechSynthesisUtterance(uttale(t)); ytring.lang = 'nb-NO'; const v = stemme(); if (v) ytring.voice = v; tale.speak(ytring);
  }
  function settLyd(på) {
    lyd = på; try { localStorage.setItem('stemme', på ? 'på' : 'av'); } catch (e) {} N('.lyd').textContent = på ? '🔊' : '🔇'; $('#veiLyd').textContent = på ? '🔊 Stemmen er på' : '🔇 Stemmen er av';
    if (!på) tale?.cancel(); else { sagt.delete('på'); si('Stemmen er på', 'på'); }
  }
  N('.lyd').textContent = lyd ? '🔊' : '🔇'; $('#veiLyd').textContent = lyd ? '🔊 Stemmen er på' : '🔇 Stemmen er av'; $('#veiLyd').onclick = () => settLyd(!lyd);
  const rettFram = st => /^(Fortsett rett fram|Kjør til ruta|Gå til ruta|Sykle til ruta)/.test(st.tekst);
  const hvorLangt = m => m >= 950 ? `${String(Math.round(m / 100) / 10).replace('.', ',')} kilometer` : `${Math.max(10, Math.round(m / (m > 150 ? 50 : 10)) * (m > 150 ? 50 : 10))} meter`;
  function veiled() { // sier fra i god tid, og én gang til rett før
    const n = rute.steg.find(st => st.s > framdrift + 8 && !rettFram(st)); if (!n) return; const om = n.s - framdrift, i = rute.steg.indexOf(n);
    const [langt, nær] = modus === 'car' ? [1000, 250] : modus === 'bicycle' ? [300, 80] : [150, 35], tekst = n.tekst + (n.om ? `. ${n.info}` : ''), si2 = (m, k, h) => si(n.tekst === 'Du er framme' ? `Om ${hvorLangt(m)} er du framme` : `Om ${hvorLangt(m)}: ${tekst}`, k, h);
    if (om <= nær) { sagt.add(`${i} langt`); si2(om, `${i} nær`); } else if (om <= langt && om > nær * 1.8) si2(om, `${i} langt`, true);
  }
  const visNav = (ikon, om, hva, rest) => { for (const [k, v] of [['.ikon', ikon], ['.om', om], ['.hva', hva], ['.rest', rest]]) if (N(k).textContent !== v) N(k).textContent = v; };
  const hindre = async () => { try { våken = await navigator.wakeLock?.request('screen'); } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (navPå && !document.hidden) hindre(); });
  async function startNav() {
    if (!rute) return;
    sagt.clear(); si('Finner posisjonen din'); // må sies rett i trykket, ellers er iPhone stum resten av turen
    const st = lag('div', 'beskjed', '📍 Finner posisjonen din …'); svar.prepend(st);
    try { await hentGps(); } catch (e) { st.textContent = gpsFeil(e); return; }
    st.remove();
    if (utenfor(gps.x, gps.z)) return beskjed('Du er utenfor Vestland akkurat nå, så GPS-en kan ikke følge ruta.');
    stopp(); navPå = følger = true; framdrift = 0; avveie = 0; sagt.clear(); framme = false; sistNyRute = Date.now();
    panel.classList.remove('vis'); kroker.lukket?.(); nav.classList.add('vis'); N('.sentrer').style.display = N('.lyd').style.display = '';
    vakt = navigator.geolocation.watchPosition(nyPosisjon, e => { if (navPå) visNav('📡', '', gpsFeil(e), ''); }, { enableHighAccuracy: true, maximumAge: 1000 });
    si(`Da starter vi. ${meter(rute.lengde)} til ${valgt.til.navn}. Det tar ${tid(rute.varighet)}.`, 'start'); hindre(); oppdaterNav();
  }
  function stopp() {
    if (vakt != null) navigator.geolocation.clearWatch(vakt); vakt = null; navPå = følger = false; film = null;
    våken?.release?.().catch(() => {}); våken = null; tale?.cancel(); nav.classList.remove('vis');
  }
  N('.stopp').onclick = () => { stopp(); panel.classList.add('vis'); kroker.åpnet?.(); };
  N('.sentrer').onclick = () => { følger = true; };
  N('.lyd').onclick = () => settLyd(!lyd);
  for (const t of ['pointerdown', 'wheel']) dom.addEventListener(t, () => { følger = false; }, { passive: true }); // ser man seg rundt, slipper kameraet taket
  const restTid = (r, s) => r.deler.reduce((a, d) => a + d.varighet * (d.til > d.fra ? Math.min(1, Math.max(0, (d.til - s) / (d.til - d.fra))) : 0), 0);
  async function oppdaterNav() {
    if (framme) return;
    let n = nærmestPå(rute, gps.x, gps.z, framdrift - 60, framdrift + 500);
    if (n.d > 60) n = nærmestPå(rute, gps.x, gps.z);
    const del = rute.deler.find(d => n.s >= d.fra && n.s < d.til) || rute.deler.at(-1);
    if (n.d > Math.max(60, gps.nøyaktig * 1.5)) avveie++; else { avveie = 0; framdrift = n.s; }
    if (avveie >= 3 && del.egen && Date.now() - sistNyRute > 15000) {
      sistNyRute = Date.now(); visNav('🔄', '', 'Finner ny rute …', ''); sagt.delete('ny'); si('Finner ny rute', 'ny');
      try {
        const r = await hentTur({ navn: 'Min posisjon', lat: gps.lat, lon: gps.lon }, (rute.stopp ?? []).filter(x => x.s > framdrift + 150).map(x => x.sted), valgt.til, modus); // stopp vi har vært innom, tas ikke med
        if (!navPå) return;
        if (r.length) { ruter = r; velg(r[0], true); framdrift = 0; avveie = 0; sagt.clear(); return oppdaterNav(); }
      } catch (e) {}
    }
    if (avveie && n.d > 60) return visNav('🧭', `${meter(n.d)} fra ruta`, 'Gå tilbake til streken på kartet', '');
    const igjen = rute.lengde - framdrift;
    if (igjen < 25) { framme = true; visNav('🎉', '', 'Du er framme!', valgt.til.navn); return si(`Du er framme ved ${valgt.til.navn}!`); }
    const neste = rute.steg.find(s => s.s > framdrift + 8) || rute.steg.at(-1), om = neste.s - framdrift;
    visNav(neste.ikon, `Om ${meter(om)}`, neste.tekst + (neste.om ? ` ${neste.info}` : ''), restTekst(framdrift, modus === 'kollektivt' ? rute.slutt : null));
    veiled();
  }
  function restTekst(s, slutt) { const t = restTid(rute, s); return `${tid(t)} igjen · ${meter(rute.lengde - s)} · framme ${kl(slutt ?? Date.now() + t * 1000)}`; }

  // ── «Se turen»: fly langs ruta uten GPS ───────────────────
  function seTuren() {
    stopp(); film = { s: 0, fart: rute.lengde / Math.min(90, Math.max(15, rute.lengde / 60)) }; følger = true; sagt.clear(); si(`Vi reiser til ${valgt.til?.navn ?? 'målet'}. ${meter(rute.lengde)}, og det tar ${tid(rute.varighet)}.`);
    panel.classList.remove('vis'); kroker.lukket?.(); nav.classList.add('vis'); N('.sentrer').style.display = N('.lyd').style.display = '';
  }
  const mykt = { x: 0, z: 0, r: 0, på: false };
  function oppdater(dt, kamera) {
    if (prikk.visible && gps) {
      const k = 1 - Math.exp(-3 * dt), P = prikk.position; P.x += (gps.x - P.x) * k; P.z += (gps.z - P.z) * k; P.y = bakkeY(P.x, P.z) + 3;
      const st = Math.max(1, kamera.position.distanceTo(P) / 350); kule.scale.setScalar(st); pil.scale.setScalar(st); pil.visible = gps.retning != null; if (pil.visible) pil.rotation.y = -gps.retning;
    }
    let x, z, r, høyde;
    if (film) {
      film.s += film.fart * Math.min(dt, 0.05);
      const foran = punktPå(rute, film.s + Math.max(30, film.fart * 0.6)); [x, z] = punktPå(rute, film.s);
      r = Math.atan2(foran[0] - x, -(foran[1] - z)); høyde = Math.min(500, 70 + film.fart * 0.35);
      const nå = rute.steg.findLast(s => s.s <= film.s + 1) || rute.steg[0]; visNav(nå.ikon, nå.info, nå.tekst, restTekst(film.s, modus === 'kollektivt' ? rute.slutt : null));
      if (/^(Stopp \d|Kjør om bord|Kjør av ferja|Ta |Gå av)/.test(nå.tekst)) si(nå.tekst, `film ${nå.s} ${nå.tekst}`); else if (!rettFram(nå) && nå.tekst !== 'Du er framme') si(nå.tekst, `film ${nå.s}`, true);
      if (film.s >= rute.lengde) { film = null; si(`Du er framme ved ${valgt.til?.navn ?? 'målet'}!`, 'slutt'); visNav('🏁', '', `Framme: ${valgt.til?.navn ?? ''}`, 'Det var hele turen'); }
    } else if (navPå && følger && gps) { ({ x, z } = gps); r = gps.retning ?? mykt.r; høyde = modus === 'car' ? 130 : 80; }
    else { mykt.på = false; return; }
    if (!mykt.på) Object.assign(mykt, { x, z, r, på: true });
    const k = 1 - Math.exp(-(film ? 8 : 2.5) * dt), kr = 1 - Math.exp(-2 * dt);
    mykt.x += (x - mykt.x) * k; mykt.z += (z - mykt.z) * k; mykt.r += Math.atan2(Math.sin(r - mykt.r), Math.cos(r - mykt.r)) * kr;
    if (følger) kroker.følg({ x: mykt.x, z: mykt.z, y: Math.max(0, terrengHøyde(mykt.x, mykt.z)), r: mykt.r, høyde });
  }
  const til = (navn, x, z) => { const [lat, lon] = tilLL(x, z); $('#forslagTil').replaceChildren(); settSted('til', { navn, lat, lon }); if (valgt.fra) finn(); else { tegnRute(null); beskjed('Hvor reiser du fra? Skriv et sted, eller trykk 📍 for å bruke posisjonen din.'); } };
  return { oppdater, til, åpne: () => { stopp(); panel.classList.add('vis'); }, lukk: () => panel.classList.remove('vis'), erÅpen: () => panel.classList.contains('vis'), tilstand: () => ({ sagt: [...sagt], stemme: stemme()?.name, sisteSøk, rute, ruter, framdrift, navPå, følger, film, gps }) };
}
