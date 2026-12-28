// Veier, broer, tunneler og parkeringshus i hele Vestland. Kilde: Statens vegvesen (NVDB og Parkeringsregisteret, NLOD). P-husbygg: © OpenStreetMap-bidragsytere.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { bakkeY, terrengHøyde } from './bergen.js';

const ramme = window.KRONSTAD.ramme, iKjernen = (x, z) => x > ramme[0] && z > ramme[1] && x < ramme[2] && z < ramme[3];
const lerp = THREE.MathUtils.lerp, pynt = s => s.replace(/\s*(hovedløp|løp mot .*|\(.*\)|nordgående|sørgående|[- ]?løp ?\d*| [NSØV])\s*$/i, '').trim();
const tall = n => Math.round(n).toLocaleString('nb-NO');

// ── asfalt med striper. Hver veitype har sin egen kolonne i bildet, og 12 meter vei per runde.
function veiBilde() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  const farger = ['#3b3e43', '#43464a', '#4a4c4f', '#6f6a5f', '#7b6f5c', '#8b8580', '#3b3e43', '#3b3e43'], strek = (k, u, b, farge, y0 = 0, y1 = 256) => { g.fillStyle = farge; g.fillRect(k * 128 + 8 + u * 112 - b / 2, y0, b, y1 - y0); };
  farger.forEach((f, k) => { g.fillStyle = f; g.fillRect(k * 128, 0, 128, 256); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect(k * 128 + Math.random() * 126, Math.random() * 254, 3, 3); } });
  const gul = '#f2c230', hvit = '#e9e9e4';
  for (const k of [0, 1]) { strek(k, 0.5, 4, gul, 0, k ? 90 : 150); strek(k, 0.06, 3.5, hvit); strek(k, 0.94, 3.5, hvit); }
  strek(2, 0.05, 3, 'rgba(233,233,228,.75)', 0, 100); strek(2, 0.95, 3, 'rgba(233,233,228,.75)', 0, 100);
  for (const k of [3, 4]) for (const u of [0.28, 0.72]) strek(k, u, 16, 'rgba(0,0,0,.13)'); // hjulspor
  strek(6, 0.06, 3.5, hvit); strek(6, 0.94, 3.5, hvit); // enveis, ett felt
  strek(7, 0.06, 3, hvit); strek(7, 0.94, 3, hvit); strek(7, 0.5, 3, hvit, 0, 70); // enveis, flere felt
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const kolonne = (kl, en, b) => kl === 5 || kl === 3 || kl === 4 ? kl : en ? (b > 6 ? 7 : 6) : kl;
const LAG = [0.16, 0.14, 0.12, 0.09, 0.08, 0.06]; // hva som ligger øverst i kryss
class Bygg { // samler trekanter
  constructor(uv) { this.p = []; this.i = []; this.uv = uv ? [] : null; }
  get n() { return this.p.length / 3; }
  firkant(a, b, c, d) { const n = this.n; this.p.push(...a, ...b, ...c, ...d); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  boks(x, y0, y1, z, l, b, rx, rz) { // midt, bunn, topp, lengde langs (rx,rz), bredde på tvers
    const h = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) => [x + rx * l / 2 * s - rz * b / 2 * t, z + rz * l / 2 * s + rx * b / 2 * t]), q = (k, y) => [h[k][0], y, h[k][1]];
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; this.firkant(q(k, y0), q(m, y0), q(m, y1), q(k, y1)); }
    this.firkant(q(0, y1), q(1, y1), q(2, y1), q(3, y1));
  }
  stang(a, b, t) { // tynn bjelke mellom to punkter
    const d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / d * t, nz = (b[0] - a[0]) / d * t;
    this.firkant([a[0] + nx, a[1], a[2] + nz], [a[0] - nx, a[1], a[2] - nz], [b[0] - nx, b[1], b[2] - nz], [b[0] + nx, b[1], b[2] + nz]);
    this.firkant([a[0], a[1] - t, a[2]], [a[0], a[1] + t, a[2]], [b[0], b[1] + t, b[2]], [b[0], b[1] - t, b[2]]);
  }
  mesh(mat, opp) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setIndex(this.i);
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (opp) { const n = new Int8Array(this.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 127; g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); } else g.computeVertexNormals();
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = true; return m;
  }
}
/** Bånd av vei. pkt: [x, y, z], y er midt på veien. yFn(x, z) gir egen høyde for hver kant (vei på bakken). */
function bånd(ut, pkt, b, kol, yFn) {
  const u0 = (kol + 0.0625) / 8, u1 = (kol + 0.9375) / 8; let v = 0;
  for (let i = 0; i < pkt.length; i++) {
    const p = pkt[i], f = pkt[i - 1] || p, e = pkt[i + 1] || p; let ax = p[0] - f[0], az = p[2] - f[2], bx = e[0] - p[0], bz = e[2] - p[2];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); v += la / 12;
    if (la) { ax /= la; az /= la; } if (lb) { bx /= lb; bz /= lb; }
    let tx = ax + bx, tz = az + bz; const lt = Math.hypot(tx, tz) || 1; tx /= lt; tz /= lt;
    const w = b / 2 * Math.min(1.6, 1 / Math.max(0.4, la && lb ? tx * bx + tz * bz : 1)), xa = p[0] - tz * w, za = p[2] + tx * w, xb = p[0] + tz * w, zb = p[2] - tx * w, n = ut.n;
    ut.p.push(xa, yFn ? yFn(xa, za) : p[1], za, xb, yFn ? yFn(xb, zb) : p[1], zb); ut.uv.push(u0, v, u1, v);
    if (i) ut.i.push(n - 2, n, n - 1, n - 1, n, n + 1);
  }
}
function finere(p, maks) { // korte biter, så veien følger bakken
  const ut = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az, ah] = p[i], [bx, bz, bh] = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / maks(ax, az)));
    for (let k = 0; k < n; k++) ut.push([lerp(ax, bx, k / n), lerp(az, bz, k / n), lerp(ah || 0, bh || 0, k / n)]);
  }
  ut.push(p.at(-1)); return ut;
}

export function lagVeier(scene, { avstand = 9000, finnVei, mobil = false }) {
  const veiMat = new THREE.MeshStandardMaterial({ map: veiBilde(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const betong = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.85, side: THREE.DoubleSide }), stål = new THREE.MeshStandardMaterial({ color: 0xdfe5e8, roughness: 0.6, side: THREE.DoubleSide });
  const lastet = new Map(), kø = []; let liste = null, teller = 0, oversikt = null;
  const klar = fetch('vei/byggverk.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(j => { j.filer = new Set(j.filer); liste = j; faste(j); return j; });
  klar.catch(e => console.warn('Fikk ikke hentet veiene', e));

  // ── broer: ekte høyde fra Vegvesenet, festet til bakken i begge ender
  function bro(l, vei, bet, st, rute) {
    const p = finere(l.p, () => 10), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const L = s.at(-1); if (L < 1) return;
    const d0 = bakkeY(p[0][0], p[0][1]) - p[0][2], d1 = bakkeY(...p.at(-1)) - p.at(-1)[2], lang = L > 400 && !iKjernen(p[0][0], p[0][1]);
    const q = p.map(([x, z, h], i) => [x, Math.max(h + (lang ? d0 * Math.max(0, 1 - s[i] / 200) + d1 * Math.max(0, 1 - (L - s[i]) / 200) : lerp(d0, d1, s[i] / L)), Math.max(0, terrengHøyde(x, z)) + 0.4) + LAG[l.kl] + 0.1, z]);
    if (l.kl === 5 && l.ix && liste.bruer[l.ix - 1][4] > 100) return; // gangfeltet på de store broene er en del av brua
    bånd(vei, q, l.b, kolonne(l.kl, l.en, l.b));
    const info = l.ix ? liste.bruer[l.ix - 1] : null, [, , , , spenn = 0, type = ''] = info || [], tykk = L < 25 ? 0.6 : L < 120 ? 1.2 : 2.2, w = l.b / 2 + 0.35;
    const dir = i => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / d, (b[2] - a[2]) / d]; };
    const kant = (i, side, dy, ut = w) => { const [tx, tz] = dir(i); return [q[i][0] - tz * ut * side, q[i][1] + dy, q[i][2] + tx * ut * side]; };
    for (let i = 1; i < q.length; i++) {
      for (const sd of [1, -1]) { bet.firkant(kant(i - 1, sd, -tykk), kant(i, sd, -tykk), kant(i, sd, 0.25), kant(i - 1, sd, 0.25)); bet.firkant(kant(i - 1, sd, 0.25), kant(i, sd, 0.25), kant(i, sd, 0.25, l.b / 2), kant(i - 1, sd, 0.25, l.b / 2));
        st.firkant(kant(i - 1, sd, 0.85), kant(i, sd, 0.85), kant(i, sd, 1.1), kant(i - 1, sd, 1.1)); } // rekkverk
      bet.firkant(kant(i - 1, 1, -tykk), kant(i, 1, -tykk), kant(i, -1, -tykk), kant(i - 1, -1, -tykk));
    }
    for (let i = 0; i < q.length; i++) { const [tx, tz] = dir(i); for (const sd of [1, -1]) { const k = kant(i, sd, 0); st.boks(k[0], k[1], k[1] + 1.1, k[2], 0.15, 0.15, tx, tz); } }
    let topp = 0; q.forEach((a, i) => { if (p[i][2] > p[topp][2]) topp = i; });
    // hovedspennet ligger der brua er høyest
    const heng = /heng|skråstag|flyte/i.test(type) && spenn > 60 && L > spenn * 1.02 && l.kl < 5, midt = Math.min(L - spenn / 2 - 4, Math.max(spenn / 2 + 4, s[topp])), a = midt - spenn / 2, b = midt + spenn / 2;
    const nærmest = m => { let k = 0; s.forEach((v, i) => { if (Math.abs(v - m) < Math.abs(s[k] - m)) k = i; }); return k; }, bunn = (x, z) => { const h = terrengHøyde(x, z); return h < 0.2 ? -8 : h - 2; };
    if (L > 35) for (let m = L / Math.ceil(L / 34), nest = m; nest < L - 5; nest += m) { // søyler
      const i = nærmest(nest), [x, y, z] = q[i], [tx, tz] = dir(i), g = bunn(x, z), under = y - Math.max(-3, terrengHøyde(x, z));
      if (under < 3 || (spenn > 45 && s[i] > a + 3 && s[i] < b - 3 && L > spenn)) continue;
      if (/flyte/i.test(type) && under < 17) { if (Math.round(nest / m) % 3 === 0) { bet.boks(x, -4, 1.5, z, 18, 42, tx, tz); bet.boks(x, 1, y - tykk, z, 4, l.b * 0.8, tx, tz); } continue; } // flytebru på pongtonger
      bet.boks(x, g, y - tykk, z, 1.2 + under * 0.03, Math.max(1.6, l.b * 0.5), tx, tz);
    }
    if (heng && !rute.heng.has(l.ix)) {
      rute.heng.add(l.ix); const skrå = !/^heng/i.test(type), hø = Math.max(16, spenn * (skrå ? 0.3 : 0.105)), tårn = skrå ? [b] : [a, b], c = w + 1;
      for (const t of tårn) { const i = nærmest(t), [x, y, z] = q[i], [tx, tz] = dir(i), tb = Math.min(6, 2 + spenn * 0.003);
        for (const sd of [1, -1]) bet.boks(x - tz * c * sd, bunn(x, z), y + hø, z + tx * c * sd, tb, tb * 0.75, tx, tz);
        for (const h of [hø - 2, hø * 0.5]) bet.boks(x, y + h - 2, y + h + 1, z, tb * 0.7, c * 2, tx, tz); }
      for (const sd of [1, -1]) {
        if (skrå) { const t = kant(nærmest(b), sd, hø - 1, c); for (let m = 14; m < spenn; m += 14) for (const r of [b - m, b + m]) if (r > 0 && r < L) st.stang(t, kant(nærmest(r), sd, 0.5), 0.12); continue; }
        const h = m => m < a ? hø * Math.max(0, m - Math.max(0, a - spenn * 0.4)) / Math.max(1, a - Math.max(0, a - spenn * 0.4)) : m > b ? hø * Math.max(0, Math.min(L, b + spenn * 0.4) - m) / Math.max(1, Math.min(L, b + spenn * 0.4) - b) : 3 + (hø - 3) * ((m - midt) / (spenn / 2)) ** 2;
        let f = null; for (let i = 0; i < q.length; i++) { const hh = h(s[i]), k = hh > 0.1 ? kant(i, sd, hh, c) : null; if (f && k) st.stang(f, k, 0.3 + spenn * 0.0003); f = k; if (k && i % 2 && s[i] > a && s[i] < b) st.stang(kant(i, sd, 0, c), k, 0.09); }
      }
    }
    if (l.kl < 5) rute.dekker.push({ q, b: l.b / 2 + 2, x0: Math.min(...q.map(o => o[0])) - 9, x1: Math.max(...q.map(o => o[0])) + 9, z0: Math.min(...q.map(o => o[2])) - 9, z1: Math.max(...q.map(o => o[2])) + 9 });
  }
  function lagCelle(rute, linjer) {
    const stor = new Bygg(true), små = new Bygg(true), bet = new Bygg(), st = new Bygg();
    for (const l of linjer) {
      if (l.med === 1) { bro(l, stor, bet, st, rute); continue; }
      const p = finere(l.p, (x, z) => iKjernen(x, z) ? 400 : Math.abs(x) < 16000 && Math.abs(z) < 14000 ? 20 : 30).map(([x, z]) => [x, 0, z]), y = LAG[l.kl];
      bånd(l.kl < 3 ? stor : små, p, l.b, kolonne(l.kl, l.en, l.b), (x, z) => bakkeY(x, z) + y);
    }
    for (const [m, liten] of [[stor.mesh(veiMat, true), 0], [små.mesh(veiMat, true), 1], [bet.mesh(betong), 0], [st.mesh(stål), 1]]) if (m) { m.liten = liten; scene.add(m); rute.deler.push(m); }
  }
  async function last(navn, i, j) {
    const R = liste.rute, rute = { x: i * R, z: j * R, deler: [], dekker: [], heng: new Set(), borte: false }; lastet.set(navn, rute);
    try {
      const r = await fetch(`vei/${navn}.bin`); if (!r.ok) throw Error(r.status);
      const d = new DataView(await r.arrayBuffer()), cx = (i + 0.5) * R, cz = (j + 0.5) * R, celler = Array.from({ length: 16 }, () => []);
      for (let o = 0; o < d.byteLength;) {
        const l = { kl: d.getUint8(o), med: d.getUint8(o + 1), en: d.getUint8(o + 2), b: d.getUint8(o + 3) / 4, ix: d.getUint16(o + 6, true), p: [] }, n = d.getUint16(o + 4, true); o += 8;
        for (let k = 0; k < n; k++) { l.p.push([cx + d.getInt16(o, true) / 4, cz + d.getInt16(o + 2, true) / 4, l.med === 1 ? d.getInt16(o + 4, true) / 10 : 0]); o += l.med === 1 ? 6 : 4; }
        const [x, z] = l.p[n >> 1], c = v => Math.max(0, Math.min(3, Math.floor(v / (R / 4)))); celler[c(x - rute.x) * 4 + c(z - rute.z)].push(l);
      }
      for (const c of celler) for (let k = 0; k < c.length; k += 500) { const del = c.slice(k, k + 500); kø.push(() => !rute.borte && lagCelle(rute, del)); }
    } catch (e) { console.warn('vei', navn, e); setTimeout(() => lastet.delete(navn), 10000); }
  }

  // ── tunnelportaler
  const bue = (r, h) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(-r, h); s.absarc(0, h, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return s; };
  const åpning = bue(0.56, 0.32), front = new THREE.Shape([[-1.05, -0.3], [1.05, -0.3], [1.05, 0.95], [0.8, 1.12], [-0.8, 1.12], [-1.05, 0.95]].map(q => new THREE.Vector2(...q))); front.holes = [new THREE.Path(åpning.getPoints(10))];
  const portalGeo = new THREE.ExtrudeGeometry(front, { depth: 0.25, bevelEnabled: false }), hullGeo = new THREE.ShapeGeometry(åpning, 10).rotateY(Math.PI).translate(0, 0, 0.22);
  const kantGeo = (() => { const s = bue(0.62, 0.32); s.holes = [new THREE.Path(bue(0.56, 0.32).getPoints(10))]; return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.1); })();
  const fjellGeo = new THREE.IcosahedronGeometry(1, 2); { const p = fjellGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + 0.1 * Math.sin(x * 7 + z * 5) + 0.08 * Math.cos(y * 9 + x * 4); p.setXYZ(i, x * 1.5 * f, y * 1.3 * f, z * 1.6 * f + 1.75); } fjellGeo.computeVertexNormals(); }
  const MAKS = 260, portaldeler = [[portalGeo, betong], [hullGeo, new THREE.MeshBasicMaterial({ color: 0x07080a, side: THREE.DoubleSide })], [kantGeo, new THREE.MeshStandardMaterial({ color: 0xf0c53a, emissive: 0xffc040, emissiveIntensity: 0.35 })], [fjellGeo, new THREE.MeshStandardMaterial({ color: 0x6d7068, roughness: 1, flatShading: true })]]
    .map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, MAKS); o.count = 0; o.frustumCulled = false; scene.add(o); return o; });
  const portaler = [], skilt = [];

  function skiltlapp(html, x, y, z, rekke, klikk) {
    const el = document.createElement('div'); el.className = 'merke landemerke'; el.style.cursor = 'pointer'; el.innerHTML = html; el.addEventListener('click', klikk);
    const o = new CSS2DObject(el); o.position.set(x, y, z); o.visible = false; scene.add(o); skilt.push({ o, x, z, rekke });
  }
  function info(tittel, rader, navn, x, z, kilde) {
    const i = document.getElementById('info');
    i.innerHTML = `<button class="lukk">✕</button><h3>${tittel}</h3><button class="finnHit" style="width:100%;margin-bottom:8px;background:#1b9e4b">🧭 Finn vei hit</button>
      <table>${rader.filter(r => r[1] || r[1] === 0).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table><div class="merknad">${kilde}</div>`;
    i.style.display = 'block'; i.scrollTop = 0; i.querySelector('.lukk').onclick = () => i.style.display = 'none';
    i.querySelector('.finnHit').onclick = () => { i.style.display = 'none'; finnVei?.(navn, x, z); };
  }
  const NVDB = 'Kilde: Statens vegvesen, NVDB.', lengde = m => m >= 1000 ? `${(m / 1000).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} km` : `${tall(m)} m`;
  const steder = { broer: [], tunneler: [], phus: [] };
  function faste(j) {
    const sett = new Set();
    for (const [navn0, x, z, L, spenn, type, år] of j.bruer.slice().sort((a, b) => b[3] - a[3])) {
      const navn = navn0.replace(/\s*(viad|viadukt)?\s*[VH]$/, m => /viad/i.test(m) ? ' viadukt' : ''), k = navn + Math.round(x / 400) + '_' + Math.round(z / 400); if (L < 90 || !navn || sett.has(k)) continue; sett.add(k);
      const s = { navn, x, z, L, vis: () => info(`🌉 ${navn}`, [['Lengde', lengde(L)], ['Lengste spenn', spenn ? `${tall(spenn)} m` : ''], ['Type', type], ['Bygd', år]], navn, x, z, NVDB) };
      steder.broer.push(s); skiltlapp(`🌉 ${navn}`, x, bakkeY(x, z) + 45 + spenn * 0.09, z, L * 3, s.vis);
    }
    const strek = [], tatt = new Map();
    for (const [navn0, L, år, sjø, b, port, linje, kl] of j.tunneler.slice().sort((a, b) => b[1] - a[1])) {
      for (const [x, z, v] of port) if (kl < 5 || b > 2) portaler.push({ x, z, v, b: Math.max(4, b) });
      const navn = pynt(navn0); if (L > 120) { // stiplet strek på bakken der tunnelen går
        let d = 0; for (let i = 1; i < linje.length; i++) { const [ax, az] = linje[i - 1], [bx, bz] = linje[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 28));
          for (let k = 0; k < n; k++) if (d++ % 2 === 0) for (const t of [k / n, (k + 1) / n]) { const x = lerp(ax, bx, t), z = lerp(az, bz, t); strek.push(x, bakkeY(x, z) + 2.5, z); } } }
      if (!navn || L < 100) continue;
      const m = linje[linje.length >> 1], ny = !tatt.has(navn), s = tatt.get(navn) || { navn, L, x: port[0]?.[0] ?? m[0], z: port[0]?.[1] ?? m[1], skilt: [] };
      if (ny) { s.vis = () => info(`🚇 ${navn}`, [['Lengde', lengde(L)], ['Åpnet', år], ['Går under sjøen', sjø ? 'Ja 🌊' : 'Nei']], navn, s.x, s.z, NVDB + ' Den stiplede streken viser hvor tunnelen går.'); tatt.set(navn, s); steder.tunneler.push(s); }
      for (const [x, z] of port) if (!s.skilt.some(q => Math.hypot(q[0] - x, q[1] - z) < 250)) { s.skilt.push([x, z]); skiltlapp(`🚇 ${navn}<br><small>${lengde(L)}${sjø ? ' · under sjøen 🌊' : ''}</small>`, x, bakkeY(x, z) + 24, z, L, s.vis); }
    }
    if (strek.length) { const o = new LineSegments2(new LineSegmentsGeometry().setPositions(strek), new LineMaterial({ color: 0xffd257, linewidth: mobil ? 2 : 2.5, transparent: true, opacity: 0.75 })); o.frustumCulled = false; scene.add(o); }
    // ── parkeringshus
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1259b8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#fff'; g.font = 'bold 100px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 70);
    const kart = new THREE.CanvasTexture(c); kart.colorSpace = THREE.SRGBColorSpace;
    const tavle = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 5, 0.5), new THREE.MeshStandardMaterial({ map: kart, emissive: 0xffffff, emissiveMap: kart, emissiveIntensity: 0.35 }), j.phus.length), stolpe = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 14, 6), stål, j.phus.length), m = new THREE.Matrix4();
    j.phus.forEach(([navn, x, z, adresse, sted, betalt, gratis, lading, hc, firma], i) => {
      const y = bakkeY(x, z); tavle.setMatrixAt(i, m.makeTranslation(x, y + 15, z)); stolpe.setMatrixAt(i, m.makeTranslation(x, y + 7, z));
      const s = { navn, x, z, sted, vis: () => info(`🅿️ ${navn}`, [['Adresse', `${adresse}, ${sted}`], ['Plasser med betaling', tall(betalt)], ['Gratis plasser', gratis ? tall(gratis) : ''], ['Ladeplasser', tall(lading)], ['HC-plasser', tall(hc)], ['Drives av', firma]], navn, x, z, 'Kilde: Statens vegvesen, Parkeringsregisteret. Viser hvor mange plasser som finnes, ikke hvor mange som er ledige nå. Pris og åpningstid står på skiltet.') };
      steder.phus.push(s); skiltlapp(`🅿️ ${navn}`, x, y + 24, z, 300 + betalt + gratis, s.vis);
    });
    tavle.computeBoundingSphere(); stolpe.computeBoundingSphere(); scene.add(tavle, stolpe);
    fetch('bygg/garasjer.json').then(r => r.json()).then(garasjer).catch(e => console.warn('Fikk ikke hentet p-husene', e));
  }
  function garasjer(alle) { // ekte omriss, med åpne etasjer og biler
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c4c1b8'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#15181c'; g.fillRect(0, 14, 256, 70);
    ['#b8352f', '#e8e8e8', '#2f5d9a', '#777d84'].forEach((f, i) => { if (i === 2) return; g.fillStyle = f; g.beginPath(); g.roundRect(10 + i * 62, 58, 44, 24, 6); g.fill(); g.beginPath(); g.roundRect(18 + i * 62, 45, 27, 18, 7); g.fill(); }); g.fillStyle = '#9d9a92'; g.fillRect(0, 14, 8, 70); g.fillRect(0, 84, 256, 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    const v = new Bygg(true), tak = [], strek = new Bygg();
    for (const [h0, p] of alle) {
      const h = Math.max(3, Math.round(h0 / 3) * 3), y = Math.min(...p.map(q => bakkeY(...q))), f = p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) > 0 ? 1 : -1; let u = 0;
      p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.2) return; const nx = (b[1] - a[1]) / l * f * 0.5, nz = -(b[0] - a[0]) / l * f * 0.5;
        v.firkant([a[0] + nx, y - 3, a[1] + nz], [b[0] + nx, y - 3, b[1] + nz], [b[0] + nx, y + h + 1, b[1] + nz], [a[0] + nx, y + h + 1, a[1] + nz]); v.uv.push(u, -1, u + l / 10, -1, u + l / 10, h / 3 + 0.33, u, h / 3 + 0.33); u += l / 10; });
      const s = new THREE.ShapeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(q[0], -q[1])))).rotateX(-Math.PI / 2).translate(0, y + h + 0.4, 0); tak.push(s);
    }
    const vegg = v.mesh(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); if (vegg) scene.add(vegg);
    const takMat = new THREE.MeshStandardMaterial({ color: 0x54585d, roughness: 0.95 }); for (const s of tak) { const m = new THREE.Mesh(s, takMat); m.matrixAutoUpdate = false; scene.add(m); }
  }
  async function hentOversikt() { // hovedveiene sett høyt ovenfra
    oversikt = []; try {
      const r = await fetch('vei/oversikt.bin'); if (!r.ok) throw Error(r.status); const d = new DataView(await r.arrayBuffer()), pos = [[], []];
      for (let o = 0; o < d.byteLength;) { const kl = d.getUint16(o, true), n = d.getUint16(o + 2, true); o += 4; let f = null; for (let k = 0; k < n; k++, o += 8) { const x = d.getInt32(o, true), z = d.getInt32(o + 4, true), q = [x, bakkeY(x, z) + 25, z]; if (f) pos[kl].push(...f, ...q); f = q; } }
      oversikt = pos.map((p, i) => { const o = new LineSegments2(new LineSegmentsGeometry().setPositions(p), new LineMaterial({ color: i ? 0xe8e4d8 : 0xffc53d, linewidth: i ? 1.1 : 2.2, transparent: true, opacity: i ? 0.6 : 0.95 })); o.frustumCulled = false; scene.add(o); return o; });
    } catch (e) { console.warn('oversikt', e); setTimeout(() => oversikt = null, 10000); }
  }
  const m = new THREE.Matrix4(), rot = new THREE.Matrix4(), sk = new THREE.Vector3();
  return {
    klar, steder,
    /** Høyden på brua i dette punktet, eller null når det ikke er noen bro her. */
    dekke(x, z) {
      let best = null; for (const r of lastet.values()) for (const d of r.dekker) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) for (let i = 1; i < d.q.length; i++) {
        const a = d.q[i - 1], b = d.q[i], dx = b[0] - a[0], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))), av = Math.hypot(x - a[0] - t * dx, z - a[2] - t * dz);
        if (av < d.b && (!best || av < best[0])) best = [av, lerp(a[1], b[1], t)]; }
      return best && best[1];
    },
    oppdater(mål, høyde) {
      kø.shift()?.(); if (!liste || teller++ % 15) return;
      const nær = høyde < avstand * 1.4, R = liste.rute;
      if (!nær && !oversikt) hentOversikt();
      if (oversikt) for (const o of oversikt) o.visible = høyde > avstand * 0.7;
      if (nær) for (let i = Math.floor((mål.x - avstand) / R); i <= Math.floor((mål.x + avstand) / R); i++) for (let j = Math.floor((mål.z - avstand) / R); j <= Math.floor((mål.z + avstand) / R); j++) {
        const navn = `${i}_${j}`, d = Math.hypot(Math.max(i * R - mål.x, 0, mål.x - (i + 1) * R), Math.max(j * R - mål.z, 0, mål.z - (j + 1) * R));
        if (d < avstand && liste.filer.has(navn) && !lastet.has(navn)) last(navn, i, j);
      }
      for (const [navn, r] of lastet) {
        if (Math.hypot(r.x + R / 2 - mål.x, r.z + R / 2 - mål.z) > avstand * 2 + R) { r.borte = true; lastet.delete(navn); for (const o of r.deler) { scene.remove(o); o.geometry.dispose(); } continue; }
        for (const o of r.deler) { const c = o.geometry.boundingSphere, d = Math.hypot(c.center.x - mål.x, c.center.z - mål.z) - c.radius; o.visible = nær && d < (o.liten ? avstand * 0.5 : avstand); }
      }
      let n = 0; if (nær) for (const p of portaler) if (n < MAKS && Math.abs(p.x - mål.x) < avstand * 0.7 && Math.abs(p.z - mål.z) < avstand * 0.7) {
        rot.makeRotationY(p.v).scale(sk.setScalar(p.b)); m.makeTranslation(p.x, bakkeY(p.x, p.z), p.z).multiply(rot); for (const o of portaldeler) o.setMatrixAt(n, m); n++; }
      for (const o of portaldeler) { o.count = n; o.instanceMatrix.needsUpdate = true; }
      // bare de viktigste navneskiltene i nærheten, så det ikke blir kaos
      const vid = Math.min(avstand * 0.4, 900 + høyde * 1.6), kand = nær ? skilt.filter(s => Math.hypot(s.x - mål.x, s.z - mål.z) < vid).sort((a, b) => b.rekke - a.rekke) : [], valgt = [];
      for (const s of kand) if (valgt.length < (mobil ? 5 : 10) && !valgt.some(q => Math.hypot(q.x - s.x, q.z - s.z) < vid * 0.13)) valgt.push(s);
      for (const s of skilt) s.o.visible = valgt.includes(s);
    },
    status: () => ({ ruter: lastet.size, kø: kø.length, trekanter: [...lastet.values()].reduce((a, r) => a + r.deler.reduce((b, o) => b + o.geometry.index.count / 3, 0), 0), portaler: portaldeler[0].count }),
  };
}
