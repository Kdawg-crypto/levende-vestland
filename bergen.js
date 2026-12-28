// Felles for alle tre versjonene: ekte fjell og fjorder, alle stoppene i Vestland, skinner, togstasjonen og stoppsøk.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
const D = window.KRONSTAD, T = window.TERRENG, V = window.VESTLAND, B = window.BERGEN;
const [LAT0, LON0] = D.origo;
const xz = (lat, lon) => [(lon - LON0) * D.kx, -(lat - LAT0) * D.kz];

// ── Terreng ──────────────────────────────────────────────────
// Kartet rundt Kronstad er flatt. Utenfor går det gradvis over i ekte høyder.
const uteAvstand = (x, z) => { const [a, b, c, d] = D.ramme; return Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d)); };
function pakkUt(t) {
  const bytes = Uint8Array.from(atob(t.b64), c => c.charCodeAt(0)), dm = new Int16Array(bytes.buffer);
  const h = new Float32Array(dm.length);
  for (let j = 0, k = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++, k++) {
    const ute = uteAvstand(t.x0 + i * t.steg, t.z0 + j * t.steg), m = dm[k] / 10;
    h[k] = ute < 110 ? -0.3 : m <= 0.5 ? -8 : Math.max(0.3, m * THREE.MathUtils.smoothstep(ute, 60, 900));
  }
  return { ...t, b64: null, h };
}
const fin = pakkUt(T.fin), grov = pakkUt(T.grov), voss = pakkUt(T.voss), hard = pakkUt(T.hardanger);
// Voss og Hardanger har eget, finere terreng som går over i det grovere i kantene
function mykKant(t, under) {
  for (let j = 0, k = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++, k++) {
    const kant = Math.min(i, j, t.nx - 1 - i, t.nz - 1 - j) * t.steg;
    if (kant < 900) t.h[k] = THREE.MathUtils.lerp(under(t.x0 + i * t.steg, t.z0 + j * t.steg), t.h[k], THREE.MathUtils.smoothstep(kant, 0, 900));
  }
}
mykKant(hard, (x, z) => slåOpp(grov, x, z)); mykKant(voss, (x, z) => slåOpp(hard, x, z) ?? slåOpp(grov, x, z));
export const VERDEN = { x0: grov.x0 + 2000, z0: grov.z0 + 2000, x1: grov.x0 + grov.nx * grov.steg - 2000, z1: grov.z0 + grov.nz * grov.steg - 2000 };
function slåOpp(t, x, z) {
  const fx = (x - t.x0) / t.steg, fz = (z - t.z0) / t.steg, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= t.nx - 1 || j >= t.nz - 1) return null;
  const u = fx - i, v = fz - j, k = j * t.nx + i, a = t.h[k], d = t.h[k + 1], b = t.h[k + t.nx], c = t.h[k + t.nx + 1];
  return u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c); // samme trekanter som bakken tegnes med
}
export function terrengHøyde(x, z) {
  const [a, b, c, d] = D.ramme;
  if (x >= a && x <= c && z >= b && z <= d) return 0;
  return slåOpp(fin, x, z) ?? slåOpp(voss, x, z) ?? slåOpp(hard, x, z) ?? slåOpp(grov, x, z) ?? 0;
}
/** Høyden ting skal stå på: aldri under havflata, og litt over bakken utenfor det flate kartet. */
export const bakkeY = (x, z) => uteAvstand(x, z) === 0 ? 0 : Math.max(0, terrengHøyde(x, z)) + 0.4;

const geoer = [];
function lagMesh(t, hopp) {
  const n = t.nx * t.nz, pos = new Float32Array(n * 3), idx = [];
  for (let j = 0, k = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++, k++) {
    pos[k * 3] = t.x0 + i * t.steg; pos[k * 3 + 1] = t.h[k]; pos[k * 3 + 2] = t.z0 + j * t.steg;
    if (i < t.nx - 1 && j < t.nz - 1 && !hopp?.(pos[k * 3], pos[k * 3 + 2])) idx.push(k, k + t.nx, k + 1, k + t.nx, k + t.nx + 1, k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(idx); g.computeVertexNormals(); geoer.push(g);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.receiveShadow = t !== grov;
  return m;
}
export function lagTerreng(scene) {
  const dekket = (st, ...finere) => (x, z) => finere.some(t => x > t.x0 && x + st < t.x0 + (t.nx - 1) * t.steg && z > t.z0 && z + st < t.z0 + (t.nz - 1) * t.steg);
  scene.add(lagMesh(fin), lagMesh(voss), lagMesh(hard, dekket(hard.steg, voss)), lagMesh(grov, dekket(grov.steg, fin, voss, hard)));
  // Vangsvatnet og elvene på Voss
  const vannMat = new THREE.MeshStandardMaterial({ color: 0x2f6184, roughness: 0.3 });
  for (const [ytre, ...øyer] of B.vann) {
    const til2 = r => r.map(([x, z]) => new THREE.Vector2(x, -z)), form = new THREE.Shape(til2(ytre));
    form.holes = øyer.map(r => new THREE.Path(til2(r)));
    const g = new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), p = g.attributes.position;
    const h = ytre.map(([x, z]) => terrengHøyde(x, z)).sort((a, b) => a - b), lav = h[Math.floor(h.length * 0.1)], elv = h[Math.floor(h.length * 0.9)] - lav > 12;
    for (let i = 0; i < p.count; i++) p.setY(i, (elv ? terrengHøyde(p.getX(i), p.getZ(i)) : lav) + 0.6); // elver følger bakken, vann er flate
    g.computeVertexNormals(); scene.add(new THREE.Mesh(g, vannMat));
  }
  const hav = new THREE.Mesh(new THREE.PlaneGeometry(900000, 900000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f6184, roughness: 0.35 }));
  hav.position.y = -3; scene.add(hav);
}
let sistGrense = null;
/** Farger bakken. Over snøgrensa (meter over havet) er det hvitt. */
export function fargTerreng(grense) {
  if (sistGrense !== null && Math.abs(grense - sistGrense) < 25) return;
  sistGrense = grense;
  const lav = new THREE.Color(0x7d8c6c), skog = new THREE.Color(0x3f5a35), vidde = new THREE.Color(0x7c7a5c), stein = new THREE.Color(0x77756c), hvit = new THREE.Color(0xf2f5fa), c = new THREE.Color();
  const sm = THREE.MathUtils.smoothstep;
  for (const g of geoer) {
    const p = g.attributes.position, n = g.attributes.normal, f = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      c.copy(lav).lerp(skog, sm(y, 5, 80)).lerp(vidde, sm(y, 450, 800)).lerp(stein, Math.min(1, Math.max(0, (1 - n.getY(i)) * 2.2 + sm(y, 800, 1300))) * 0.8);
      c.lerp(hvit, sm(y, grense - 60, grense + 60) * 0.9);
      f.setXYZ(i, c.r, c.g, c.b);
    }
    f.needsUpdate = true;
  }
}

// ── Skinner: rask «hva er nærmeste skinne?» ─────────────────
export function lagSporIndeks(spor, rute = 60) {
  const celler = new Map(), nøkkel = (i, j) => i * 100003 + j;
  for (const s of spor) for (let i = 0; i < s.p.length - 1; i++) {
    const a = s.p[i], b = s.p[i + 1], seg = { a, b, tunnel: s.tunnel }, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30) || 1;
    for (let k = 0; k <= n; k++) {
      const c = nøkkel(Math.floor((a[0] + (b[0] - a[0]) * k / n) / rute), Math.floor((a[1] + (b[1] - a[1]) * k / n) / rute));
      let l = celler.get(c); if (!l) celler.set(c, l = []);
      if (l[l.length - 1] !== seg) l.push(seg);
    }
  }
  return (x, z) => {
    let best = null, bestD = Infinity;
    const ci = Math.floor(x / rute), cj = Math.floor(z / rute);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const s of celler.get(nøkkel(i, j)) || []) {
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1;
      const t = Math.min(1, Math.max(0, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2));
      const px = s.a[0] + dx * t, pz = s.a[1] + dz * t, d = (x - px) ** 2 + (z - pz) ** 2;
      if (d < bestD) { bestD = d; const L = Math.sqrt(L2); best = { x: px, z: pz, tunnel: s.tunnel, retning: [dx / L, dz / L], avstand: Math.sqrt(d) }; }
    }
    return best;
  };
}

// ── Bergen stasjon ───────────────────────────────────────────
export function lagTogstasjon(scene) {
  const stein = new THREE.MeshStandardMaterial({ color: 0x9c968a, roughness: 0.9 });
  const hus = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(B.stasjon.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 9, bevelEnabled: false }).rotateX(-Math.PI / 2), stein);
  // den store buen over sporene
  const bue = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 68, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x5f7f8c, roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }));
  bue.rotation.y = Math.atan2(-52, -42); bue.scale.y = 0.55;
  bue.position.set(-724, 9, -1827);
  for (const m of [hus, bue]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
}

// ── Streker som viser banene når man er høyt oppe ────────────
function strek(linjer, farge) {
  const pos = [];
  for (const l of linjer) for (let i = 0; i < l.length - 1; i++) for (const [x, z] of [l[i], l[i + 1]]) pos.push(x, Math.max(0, terrengHøyde(x, z)) + 20, z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: farge, fog: false, depthTest: false, transparent: true, opacity: 0.9 }));
  o.renderOrder = 5; o.frustumCulled = false; return o;
}

// ── Alle stoppene i Vestland ─────────────────────────────────
// [id, navn, lat, lon, typer]  b=buss t=bybane r=tog w=båt/ferge a=fly f=bane/heis
export const STOPP = V.stopp.map(([id, navn, lat, lon, m]) => {
  const [x, z] = xz(lat, lon);
  const type = m.includes('t') ? 't' : m.includes('r') ? 'r' : m.includes('w') ? 'w' : 'b';
  return { id: 'NSR:StopPlace:' + id, navn, x, z, y: bakkeY(x, z), m, type, lat, lon };
});
// Bergen busstasjon og Bergen lufthavn har også bybane; de skal stå i begge listene
export const BYBANESTOPP = STOPP.filter(s => s.m.includes('t'));
export const TOGSTASJONER = STOPP.filter(s => s.m.includes('r') && /stasjon/.test(s.navn) && s.type === 'r');
const IKON = { t: '🚋', r: '🚆', w: '⛴️', b: '🚏' }, KLASSE = { t: 'stopp', r: 'tog', w: 'kai', b: 'busstopp' };
const FARGE = { t: 0xff4a44, r: 0x35d07f, w: 0x7fe3ff, b: 0x5fa0ff };
export function lagStopp(scene, vedKlikk) {
  const m = new THREE.Matrix4();
  const stolper = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 3, 5), new THREE.MeshStandardMaterial({ color: 0x8a9099 }), STOPP.length);
  const skilt = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.7, 0.1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x666666, emissiveIntensity: 0.5 }), STOPP.length);
  const pos = [], farger = [], f = new THREE.Color();
  STOPP.forEach((s, i) => {
    stolper.setMatrixAt(i, m.makeTranslation(s.x, s.y + 1.5, s.z)); skilt.setMatrixAt(i, m.makeTranslation(s.x, s.y + 3.1, s.z));
    skilt.setColorAt(i, f.set(FARGE[s.type])); pos.push(s.x, s.y + 25, s.z); farger.push(f.r, f.g, f.b);
  });
  stolper.frustumCulled = skilt.frustumCulled = false;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farger, 3));
  const prikker = new THREE.Points(g, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.9 }));
  prikker.frustumCulled = false;
  const streker = [strek(B.jernbane.map(s => s.p), 0x35d07f), strek(B.bybane.map(s => s.p), 0xff4a44), strek(V.grense.map(r => [...r, r[0]].map(([la, lo]) => xz(la, lo))), 0xffd84a)];
  scene.add(stolper, skilt, prikker, ...streker);

  // Navneskilt: bare de viktigste som får plass, så de ikke ligger oppå hverandre
  const synlige = new Map(), v = new THREE.Vector3();
  let teller = 0;
  return (camera, avst, høyde) => {
    prikker.visible = høyde > 700; stolper.visible = skilt.visible = høyde < 2500;
    for (const s of streker) s.visible = høyde > 900;
    if (teller++ % 10) return;
    const rekke = { r: Math.max(2500, avst * 3), t: Math.max(1300, avst * 2), w: Math.max(700, avst * 1.2), b: Math.max(280, avst * 0.9) };
    const maksBuss = avst > 6000 ? 0 : 1, kand = [];
    for (const s of STOPP) {
      if (s.type === 'b' && !maksBuss) continue;
      if (s.type === 'w' && avst > 40000) continue;
      const d = Math.hypot(s.x - camera.position.x, s.y - camera.position.y, s.z - camera.position.z);
      if (d > rekke[s.type]) continue;
      v.set(s.x, s.y + 6, s.z).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      kand.push({ s, d, sx: v.x * innerWidth / 2, sy: v.y * innerHeight / 2, p: (synlige.has(s.id) ? 0 : 0.5) + { t: 0, r: 0, w: 1, b: 2 }[s.type] });
    }
    kand.sort((a, b) => a.p - b.p || a.d - b.d);
    const tatt = [], nå = new Set();
    for (const k of kand) {
      if (tatt.length >= 60) break;
      const b = k.s.navn.length * 3.6 + 18;
      if (tatt.some(o => Math.abs(o.sx - k.sx) < b + o.b && Math.abs(o.sy - k.sy) < 24)) continue;
      tatt.push({ ...k, b }); nå.add(k.s.id);
      if (!synlige.has(k.s.id)) {
        const el = document.createElement('div');
        el.className = 'merke ' + KLASSE[k.s.type]; el.textContent = `${IKON[k.s.type]} ${k.s.navn}`;
        el.addEventListener('click', () => vedKlikk(k.s));
        const o = new CSS2DObject(el); o.position.set(k.s.x, k.s.y + (k.s.type === 'b' ? 6 : 14), k.s.z);
        scene.add(o); synlige.set(k.s.id, o);
      }
    }
    for (const [id, o] of synlige) if (!nå.has(id)) { scene.remove(o); o.element.remove(); synlige.delete(id); }
  };
}

// ── Søk etter stopp ──────────────────────────────────────────
export function nærmesteStopp(x, z) {
  let best = null, d = Infinity;
  for (const s of STOPP) { const e = (s.x - x) ** 2 + (s.z - z) ** 2; if (e < d) { d = e; best = s; } }
  return best;
}
export function settOppSøk(flyTil) {
  const felt = document.getElementById('sok'), liste = document.getElementById('sokListe');
  const velg = s => { liste.innerHTML = ''; felt.value = ''; felt.blur(); flyTil(s); };
  for (const t of ['keydown', 'keyup']) felt.addEventListener(t, e => { // ikke styr kamera/drone mens man skriver
    e.stopPropagation();
    if (t === 'keydown' && e.key === 'Enter') liste.querySelector('button')?.click();
  });
  felt.addEventListener('input', () => {
    const q = felt.value.trim().toLowerCase(); liste.innerHTML = '';
    if (q.length < 2) return;
    const poeng = s => { const n = s.navn.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : n.includes(q) ? 3 : 9; };
    STOPP.map(s => ({ s, p: poeng(s) + { r: 0, t: 0.1, w: 0.3, b: 0.5 }[s.type] })).filter(o => o.p < 9)
      .sort((a, b) => a.p - b.p || a.s.navn.length - b.s.navn.length).slice(0, 8).forEach(({ s }) => {
        const b = document.createElement('button'); b.textContent = `${IKON[s.type]} ${s.navn}`; b.onclick = () => velg(s); liste.append(b);
      });
    if (!liste.children.length) liste.textContent = 'Fant ingen stopp med det navnet.';
  });
  document.querySelectorAll('[data-sted]').forEach(b => b.onclick = () => velg(STOPP.find(s => s.id.endsWith(':' + b.dataset.sted))));
}
