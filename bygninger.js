// Hus og bygninger i hele Vestland (© OpenStreetMap-bidragsytere). Bare husene i nærheten lastes inn, så det ikke blir tregt.
import * as THREE from 'three';
import { bakkeY, terrengHøyde } from './bergen.js';

const VEGG = [0xf3efe6, 0xf6f4ee, 0xeadfb8, 0xb4483a, 0xdfe6ea, 0xe9cf86, 0xb9c8b2, 0xf0ece2, 0x9fb0bd, 0xd9c9a3], BOD = [0x9c4334, 0x8a6b50, 0xa9a59b, 0x9c4334, 0x6f6a62], BLOKK = [0xd6d0c4, 0xbcb6aa, 0xe2ddd2, 0xc79a7c, 0xa65a45];
const TAK = [0x3a3634, 0x4a4240, 0x6b3a2e, 0x2f3338, 0x55504c];
const lagGeo = tri => { // tri: liste av [punkter, uv-funksjon]
  const pos = [], uv = [];
  for (const [p, u] of tri) for (const q of p) { pos.push(...q); uv.push(...u(q)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
};
const fire = (a, b, c, d) => [a, b, c, a, c, d], langs = q => [q[0], q[1]], tvers = q => [q[2], q[1]], E = 0.66, H = 0.5;
const vegger = (topp) => [
  [fire([-H, 0, H], [H, 0, H], [H, topp, H], [-H, topp, H]), langs], [fire([H, 0, -H], [-H, 0, -H], [-H, topp, -H], [H, topp, -H]), langs],
  [fire([H, 0, H], [H, 0, -H], [H, topp, -H], [H, topp, H]), tvers], [fire([-H, 0, -H], [-H, 0, H], [-H, topp, H], [-H, topp, -H]), tvers]];
const GEO = { // hus med saltak, og blokker med flatt tak
  hus: [lagGeo([...vegger(E), [[[H, E, H], [H, E, -H], [H, 1, 0]], tvers], [[[-H, E, -H], [-H, E, H], [-H, 1, 0]], tvers]]),
    lagGeo([[fire([-0.53, E - 0.03, 0.56], [0.53, E - 0.03, 0.56], [0.53, 1.01, 0], [-0.53, 1.01, 0]), langs], [fire([0.53, E - 0.03, -0.56], [-0.53, E - 0.03, -0.56], [-0.53, 1.01, 0], [0.53, 1.01, 0]), langs]])],
  blokk: [lagGeo(vegger(1)), lagGeo([[fire([-H, 1, H], [H, 1, H], [H, 1, -H], [-H, 1, -H]), langs]])],
};
const tomtGeo = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2);

/** Kall oppdater(mål, kameraHøyde) hvert bilde. avstand = hvor langt unna husene vises (meter). */
export function lagBygninger(scene, { veggMat, avstand = 9000 }) {
  const vegg = new THREE.MeshStandardMaterial({ roughness: 0.85, map: veggMat.map, emissive: 0xffffff, emissiveMap: veggMat.emissiveMap, emissiveIntensity: 0 });
  vegg.onBeforeCompile = s => { // ett vindu per 3 meter, uansett hvor stort huset er. Boder har ingen vinduer.
    s.vertexShader = 'attribute float vindu;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec2 stor = vec2(abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
      vec2 rute = (uv * stor + vec2(0.0, -2.0) + 3.0 * floor(mod(instanceMatrix[3].xz, 8.0))) * vindu;
      vMapUv = (mapTransform * vec3(rute, 1.0)).xy; vEmissiveMapUv = (emissiveMapTransform * vec3(rute, 1.0)).xy;`);
  };
  const tak = new THREE.MeshStandardMaterial({ roughness: 0.8 }), tomt = new THREE.MeshStandardMaterial({ color: 0x5d7a48, roughness: 1 });
  const lastet = new Map(), kø = []; let liste = null, teller = 0;
  fetch('bygg/liste.json').then(r => r.json()).then(j => { liste = j; }).catch(e => console.warn('Fikk ikke hentet bygningene', e));

  function lagCelle(rute, data, valg) {
    const deler = { hus: valg.filter(k => data[k + 8] !== 1), blokk: valg.filter(k => data[k + 8] === 1) }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), opp = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), f = new THREE.Color(), iVann = [];
    for (const [navn, ks] of Object.entries(deler)) {
      if (!ks.length) continue;
      const vindu = new Float32Array(ks.length), geo = GEO[navn][0].clone(); geo.setAttribute('vindu', new THREE.InstancedBufferAttribute(vindu, 1));
      const v = new THREE.InstancedMesh(geo, vegg, ks.length), t = new THREE.InstancedMesh(GEO[navn][1], tak, ks.length);
      ks.forEach((k, i) => {
        const x = rute.x + (data[k] + data[k + 1] * 256) / 8, z = rute.z + (data[k + 2] + data[k + 3] * 256) / 8, l = (data[k + 4] / 255) ** 2 * 400, b = (data[k + 5] / 255) ** 2 * 400, type = data[k + 8], frø = data[k + 9];
        p.set(x, bakkeY(x, z) - 2, z); q.setFromAxisAngle(opp, -data[k + 6] / 256 * Math.PI); s.set(l, data[k + 7] / 2 + 2, b); m.compose(p, q, s);
        v.setMatrixAt(i, m); t.setMatrixAt(i, m); vindu[i] = type === 2 ? 0 : 1;
        const farger = type === 2 ? BOD : type === 1 ? BLOKK : VEGG; v.setColorAt(i, f.setHex(farger[frø % farger.length])); t.setColorAt(i, f.setHex(TAK[(frø >> 3) % TAK.length]));
        if (terrengHøyde(x, z) < 0.3) iVann.push(x, z, Math.max(l, b) * 0.8 + 18);
      });
      for (const o of [v, t]) { o.computeBoundingSphere(); o.matrixAutoUpdate = false; scene.add(o); rute.deler.push(o); }
    }
    if (iVann.length) { // små øyer og strandkanter som høydekartet er for grovt til å få med
      const o = new THREE.InstancedMesh(tomtGeo, tomt, iVann.length / 3);
      for (let i = 0; i < o.count; i++) o.setMatrixAt(i, m.compose(p.set(iVann[i * 3], 0.25 + (i % 7) * 0.01, iVann[i * 3 + 1]), q.identity(), s.set(iVann[i * 3 + 2], 1, iVann[i * 3 + 2])));
      o.computeBoundingSphere(); scene.add(o); rute.deler.push(o);
    }
  }
  async function last(navn, i, j) {
    const rute = { x: i * liste.rute, z: j * liste.rute, deler: [], borte: false }; lastet.set(navn, rute);
    try {
      const r = await fetch(`bygg/${navn}.bin`); if (!r.ok) throw Error(r.status);
      const data = new Uint8Array(await r.arrayBuffer()), celler = Array.from({ length: 16 }, () => []), side = liste.rute * 8 / 4;
      for (let k = 0; k < data.length; k += 10) celler[Math.min(3, Math.floor((data[k] + data[k + 1] * 256) / side)) * 4 + Math.min(3, Math.floor((data[k + 2] + data[k + 3] * 256) / side))].push(k);
      for (const c of celler) if (c.length) kø.push(() => !rute.borte && lagCelle(rute, data, c));
    } catch (e) { setTimeout(() => lastet.delete(navn), 10000); }
  }
  function fjern(navn, rute) {
    rute.borte = true; lastet.delete(navn);
    for (const o of rute.deler) { scene.remove(o); if (o.geometry.attributes.vindu) o.geometry.dispose(); o.dispose(); }
  }
  return {
    oppdater(mål, høyde) {
      vegg.emissiveIntensity = veggMat.emissiveIntensity;
      kø.shift()?.(); // én bit per bilde, så det ikke hakker
      if (!liste || teller++ % 15) return;
      const nær = høyde < avstand * 1.6, R = liste.rute;
      if (nær) for (let i = Math.floor((mål.x - avstand) / R); i <= Math.floor((mål.x + avstand) / R); i++) for (let j = Math.floor((mål.z - avstand) / R); j <= Math.floor((mål.z + avstand) / R); j++) {
        const navn = `${i}_${j}`, d = Math.hypot(Math.max(i * R - mål.x, 0, mål.x - (i + 1) * R), Math.max(j * R - mål.z, 0, mål.z - (j + 1) * R));
        if (d < avstand && navn in liste.filer && !lastet.has(navn)) last(navn, i, j);
      }
      for (const [navn, rute] of lastet) {
        if (Math.hypot(rute.x + R / 2 - mål.x, rute.z + R / 2 - mål.z) > avstand * 2 + R) { fjern(navn, rute); continue; }
        for (const o of rute.deler) { const c = o.boundingSphere.center; o.visible = nær && Math.hypot(c.x - mål.x, c.z - mål.z) < avstand + 1000; }
      }
    },
    antall: () => [...lastet.values()].reduce((a, r) => a + r.deler.reduce((b, o) => b + (o.geometry.attributes.vindu ? o.count : 0), 0), 0),
  };
}
