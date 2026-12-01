// ============================================================
//  Otimiza refs/esfinge.glb para a web (sem dependências):
//  - remove o "Cube" padrão do Blender
//  - funde vértices duplicados e simplifica por agrupamento em grade
//  - recalcula normais suaves (compactadas em int8, KHR_mesh_quantization)
//  Uso:  node tools/optimize-sphinx.mjs [entrada] [saida] [celula]
//  celula = tamanho da grade em % do maior lado (padrão 0.18)
// ============================================================
import fs from 'node:fs';

const [, , inPath = 'refs/esfinge.glb', outPath = 'models/esfinge.glb', cellPct = '0.18'] = process.argv;
const buf = fs.readFileSync(inPath);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString());
const binStart = 20 + jsonLen + 8;

// pega a malha com mais vértices (a esfinge)
const mesh = gltf.meshes.reduce((a, m) => (gltf.accessors[m.primitives[0].attributes.POSITION].count > gltf.accessors[a.primitives[0].attributes.POSITION].count ? m : a));
const prim = mesh.primitives[0];
const read = (accIdx, Ctor, comps) => {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const off = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const copy = buf.subarray(off, off + acc.count * comps * Ctor.BYTES_PER_ELEMENT);
  return new Ctor(copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength));
};
const pos = read(prim.attributes.POSITION, Float32Array, 3);
const idxAcc = gltf.accessors[prim.indices];
const idx = read(prim.indices, idxAcc.componentType === 5125 ? Uint32Array : Uint16Array, 1);
const nV = pos.length / 3;

// limites e tamanho da célula
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < nV; i++) for (let k = 0; k < 3; k++) { const v = pos[i * 3 + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
const cell = extent * parseFloat(cellPct) / 100;

// agrupa vértices por célula (média das posições)
const map = new Map();
const remap = new Uint32Array(nV);
const sum = [];
for (let i = 0; i < nV; i++) {
  const key = `${Math.floor((pos[i * 3] - min[0]) / cell)},${Math.floor((pos[i * 3 + 1] - min[1]) / cell)},${Math.floor((pos[i * 3 + 2] - min[2]) / cell)}`;
  let id = map.get(key);
  if (id === undefined) { id = sum.length / 4; map.set(key, id); sum.push(0, 0, 0, 0); }
  remap[i] = id;
  sum[id * 4] += pos[i * 3]; sum[id * 4 + 1] += pos[i * 3 + 1]; sum[id * 4 + 2] += pos[i * 3 + 2]; sum[id * 4 + 3]++;
}
const nOut = sum.length / 4;
const P = new Float32Array(nOut * 3);
for (let i = 0; i < nOut; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = sum[i * 4 + k] / sum[i * 4 + 3];

// triângulos sem degenerados e sem duplicados
const tris = [];
const seen = new Set();
for (let t = 0; t < idx.length; t += 3) {
  const a = remap[idx[t]], b = remap[idx[t + 1]], c = remap[idx[t + 2]];
  if (a === b || b === c || a === c) continue;
  const s = [a, b, c].sort((x, y) => x - y).join(',');
  if (seen.has(s)) continue;
  seen.add(s);
  tris.push(a, b, c);
}
const I = new Uint32Array(tris);

// normais suaves ponderadas por área
const N = new Float32Array(nOut * 3);
for (let t = 0; t < I.length; t += 3) {
  const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
  const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
  const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  for (const v of [a, b, c]) { N[v * 3] += nx; N[v * 3 + 1] += ny; N[v * 3 + 2] += nz; }
}
const N8 = new Int8Array(nOut * 4); // VEC3 int8 com preenchimento de 4 bytes
for (let i = 0; i < nOut; i++) {
  const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
  for (let k = 0; k < 3; k++) N8[i * 4 + k] = Math.round((N[i * 3 + k] / l) * 127);
}

// novos min/max
const pmin = [Infinity, Infinity, Infinity], pmax = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < nOut; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < pmin[k]) pmin[k] = v; if (v > pmax[k]) pmax[k] = v; }

// monta o GLB
const pad4 = (n) => (n + 3) & ~3;
const bP = Buffer.from(P.buffer), bN = Buffer.from(N8.buffer), bI = Buffer.from(I.buffer);
const oN = pad4(bP.length), oI = oN + pad4(bN.length), binLen = oI + pad4(bI.length);
const bin = Buffer.alloc(binLen);
bP.copy(bin, 0); bN.copy(bin, oN); bI.copy(bin, oI);
const out = {
  asset: { version: '2.0', generator: 'optimize-sphinx.mjs' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: mesh.name || 'sphinx', mesh: 0 }],
  meshes: [{ name: mesh.name || 'sphinx', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
  materials: [{ name: 'calcario', pbrMetallicRoughness: { baseColorFactor: [0.66, 0.52, 0.35, 1], metallicFactor: 0, roughnessFactor: 0.9 } }],
  buffers: [{ byteLength: binLen }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: bP.length, target: 34962 },
    { buffer: 0, byteOffset: oN, byteLength: bN.length, byteStride: 4, target: 34962 },
    { buffer: 0, byteOffset: oI, byteLength: bI.length, target: 34963 },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: nOut, type: 'VEC3', min: pmin, max: pmax },
    { bufferView: 1, componentType: 5120, normalized: true, count: nOut, type: 'VEC3' },
    { bufferView: 2, componentType: 5125, count: I.length, type: 'SCALAR' },
  ],
};
let js = Buffer.from(JSON.stringify(out));
js = Buffer.concat([js, Buffer.alloc(pad4(js.length) - js.length, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
const total = 12 + 8 + js.length + 8 + bin.length;
header.writeUInt32LE(total, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
fs.mkdirSync(outPath.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
fs.writeFileSync(outPath, Buffer.concat([header, ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin]));

console.log(`vértices: ${nV} → ${nOut}`);
console.log(`triângulos: ${idx.length / 3} → ${I.length / 3}`);
console.log(`tamanho: ${(buf.length / 1e6).toFixed(1)} MB → ${(total / 1e6).toFixed(1)} MB`);
console.log(`limites: ${pmin.map((v) => v.toFixed(1))} / ${pmax.map((v) => v.toFixed(1))}`);
