// ============================================================
//  Mundo: deserto, pirâmide (com entrada), esfinge, estátuas,
//  estela, corredor escuro e salão iluminado com pilares.
//  Unidades em metros. A pirâmide fica em z = -160.
// ============================================================
import * as THREE from 'three';
import { createSphinx, loadSphinxModel } from './sphinx.js';
import { loadScrollTemplate, buildScroll } from './scroll3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Q, modelUrl } from './quality.js';

// ---------- Modelo 3D externo da esfinge (opcional) ----------
// url:       arquivo .glb/.gltf dentro da pasta do site
// length:    comprimento final em metros (o modelo é redimensionado sozinho)
// rotationY: giro extra em radianos, caso o modelo venha olhando para outro lado
//            (Math.PI / 2 = 90°, Math.PI = 180°)
export const SPHINX_MODEL = { url: 'models/esfinge.glb', length: 74.8, rotationY: 0 };
// estátuas da porta: altura em metros e giro para ficarem de frente para o deserto
// portal do "Sobre": posição (x, z), ponto para onde ele olha (x, z) e largura do nicho onde fica o texto
export const ENTRANCE_MODEL = { url: 'models/entrada.glb', niche: '3DGeom-6', nicheWidth: 2.8, textLift: 0, position: [5.1, -62.4], faces: [0.5, -57], glow: '#8a6a4a' };
// estátuas ao lado do livro: comprimento em metros, posição (x, z) e giro em radianos (aqui, levemente virados para o centro)
export const GUARDIANS = [
  { url: 'models/criatura1.glb', length: 6.4, position: [-3.7, -134.2], rotationY: 0.25 },
  { url: 'models/criatura2.glb', length: 6.4, position: [3.7, -134.2], rotationY: -0.25 },
];
// painel dos projetos no salão: posição (x, z)
export const PROJECTS_BOARD = { position: [6.0, -121] };
// colunas do salão: torchOffset = distância da tocha ao centro da coluna (o fuste do modelo tem ~0,65 m de raio)
export const COLUMN_MODEL = { url: 'models/column.glb', torchOffset: 0.9 };
// obelisco do lado de fora, à direita (lado oposto ao da esfinge): altura em metros e posição (x, z)
export const OBELISK_MODEL = { url: 'models/obelisk.glb', height: 44, position: [50, -8], rotationY: -0.4 };
export const STATUE_MODEL = { url: 'models/estatua.glb', mesh: '3DGeom-19', height: 6.8, rotationY: 0 };
import { sandCanvas, pyramidCanvas, stoneCanvas, papyrusCanvas, nemesCanvas, wingedSunCanvas, inscriptionCanvas, toTexture } from './textures.js';

// ---------- dimensões principais ----------
// tamanho (m) de um ladrilho da textura de blocos das pirâmides — maior = blocos maiores
const PYR_TILE_W = 32, PYR_TILE_H = 16; // era 16 x 8 (blocos 200%)
// número de degraus da pirâmide principal (altura 100 m → 2,5 m por degrau com 40)
const PYR_STEPS = 40;

export const DIM = {
  pyrCenterZ: -160, pyrHalf: 80, pyrH: 100,
  doorW: 2.2, doorH: 5,                 // meia largura / altura da porta e corredor
  corrStart: -84, corrEnd: -112,        // corredor
  hallX: 13, hallStart: -112, hallEnd: -146, hallH: 11,
};

const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function createWorld() {
  const scene = new THREE.Scene();
  const anchors = {};

  // ---------- materiais base ----------
  const sandTex = toTexture(sandCanvas(), [140, 140]);
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, bumpMap: sandTex, bumpScale: 0.6 });

  const pyrCanvas = pyramidCanvas();
  const pyrTex = toTexture(pyrCanvas);
  const pyrMat = new THREE.MeshStandardMaterial({ map: pyrTex, bumpMap: pyrTex, bumpScale: 3, roughness: 0.95 });

  const stonePlain = toTexture(stoneCanvas({ glyphs: false, tone: [182, 146, 102] }));
  const statueMat = new THREE.MeshStandardMaterial({ map: stonePlain, bumpMap: stonePlain, bumpScale: 1.5, roughness: 0.9 });
  const nemesTex = toTexture(nemesCanvas(), [3, 3]);
  const nemesMat = new THREE.MeshStandardMaterial({ map: nemesTex, bumpMap: nemesTex, bumpScale: 2, roughness: 0.9 });

  const wallCanvas = stoneCanvas({ glyphs: true, tone: [150, 118, 82] });
  const wallTex = toTexture(wallCanvas);
  const wallMat = (rx, ry) => {
    const t = wallTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.5, roughness: 0.92 });
  };
  const floorTexBase = toTexture(stoneCanvas({ glyphs: false, tone: [120, 96, 70], blocks: 3 }));
  const floorMat = (rx, ry, rough = 0.85) => {
    const t = floorTexBase.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1, roughness: rough, metalness: 0.05 });
  };
  const papyrusTex = toTexture(papyrusCanvas(1024, 700, true));
  const papyrusMat = new THREE.MeshStandardMaterial({ map: papyrusTex, roughness: 0.85, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4422', roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4a645', metalness: 1, roughness: 0.3 });

  // ---------- céu (gradiente + halo do sol) ----------
  const sunVisual = new THREE.Vector3(0.62, 0.1, -1).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color('#5d8fc4') },
      mid: { value: new THREE.Color('#e9b97c') },
      bottom: { value: new THREE.Color('#f6d29b') },
      sun: { value: sunVisual },
      dark: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top, mid, bottom, sun; uniform float dark; varying vec3 vDir;
      void main(){
        float h = vDir.y;
        vec3 c = mix(mid, top, smoothstep(0.02, 0.55, h));
        c = mix(bottom, c, smoothstep(-0.05, 0.06, h));
        float s = max(dot(normalize(vDir), sun), 0.0);
        c += vec3(1.0, 0.72, 0.4) * pow(s, 8.0) * 0.55 + vec3(1.0, 0.9, 0.7) * pow(s, 900.0) * 6.0;
        gl_FragColor = vec4(c * (1.0 - dark), 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);

  // ---------- luzes ----------
  const hemi = new THREE.HemisphereLight('#ffe2b8', '#8a5a2b', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd7a1', 3.4);
  const sunDir = new THREE.Vector3(0.75, 0.62, 0.42).normalize();
  sun.target.position.set(0, 0, -60);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 200);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);   // 2048 no computador, 1024 no celular/tablet
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 450 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  scene.fog = new THREE.Fog('#e7bd86', 160, 800);

  // ---------- dunas ----------
  const ground = new THREE.PlaneGeometry(1600, 1600, 240, 240);
  ground.rotateX(-Math.PI / 2);
  const gp = ground.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const d = Math.hypot(x * 0.8, (z + 90) * 0.6);
    const mask = smooth(70, 220, d);
    let h = Math.sin(x * 0.011 + Math.sin(z * 0.009) * 2.2) * 9 + Math.sin(z * 0.017 + x * 0.004) * 5 + Math.sin((x + z) * 0.045) * 1.2;
    h = (h + 6) * mask + Math.sin(x * 0.08) * Math.sin(z * 0.07) * 0.25 * (1 - mask);
    gp.setY(i, h);
  }
  ground.computeVertexNormals();
  const groundMesh = new THREE.Mesh(ground, sandMat);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // ---------- pirâmide principal (face frontal com abertura da porta) ----------
  const { pyrCenterZ: cz, pyrHalf: hb, pyrH: ph, doorW, doorH } = DIM;
  const pyramid = new THREE.Group();
  {
    // pirâmide em degraus (como uma escada nas 4 faces). É uma casca: paredes verticais + pisos de cada degrau,
    // oca por dentro (lá ficam o corredor e o salão). Nos degraus abaixo da altura da porta, há o recorte da entrada.
    const N = PYR_STEPS, stepH = ph / N;
    const pos = [], uvs = [];
    const quad = (a, b, c, d, uva, uvb, uvc, uvd) => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      uvs.push(...uva, ...uvb, ...uvc, ...uva, ...uvc, ...uvd);
    };
    // parede vertical do degrau numa face, de x0 a x1 (coordenada ao longo da face), alturas y0..y1
    // face: 0 frente (+z), 1 direita (+x), 2 fundo (-z), 3 esquerda (-x)
    const P = (face, t, y, h) => {
      if (face === 0) return [t, y, cz + h];
      if (face === 1) return [h, y, cz - t];
      if (face === 2) return [-t, y, cz - h];
      return [-h, y, cz + t];
    };
    const wall = (face, h, t0, t1, y0, y1) => quad(
      P(face, t0, y0, h), P(face, t1, y0, h), P(face, t1, y1, h), P(face, t0, y1, h),
      [t0 / PYR_TILE_W, y0 / PYR_TILE_H], [t1 / PYR_TILE_W, y0 / PYR_TILE_H], [t1 / PYR_TILE_W, y1 / PYR_TILE_H], [t0 / PYR_TILE_W, y1 / PYR_TILE_H]);
    // piso do degrau numa face: trapézio entre a borda externa (h) e a interna (hn), de t0 a t1 na borda externa
    const tread = (face, h, hn, y, tOut0, tOut1, tIn0, tIn1) => {
      const a = P(face, tOut0, y, h), b = P(face, tOut1, y, h), c = P(face, tIn1, y, hn), d = P(face, tIn0, y, hn);
      const uvOf = (v) => [v[0] / PYR_TILE_W, v[2] / PYR_TILE_W];
      quad(a, b, c, d, uvOf(a), uvOf(b), uvOf(c), uvOf(d));
    };
    for (let i = 0; i < N; i++) {
      const h = hb * (1 - i / N), hn = hb * (1 - (i + 1) / N);
      const y0 = i * stepH, y1 = y0 + stepH;
      for (let face = 0; face < 4; face++) {
        const cut = face === 0 && y0 < doorH;    // recorte da porta na frente
        if (cut) {
          wall(face, h, -h, -doorW, y0, y1);
          wall(face, h, doorW, h, y0, y1);
          if (y1 > doorH) wall(face, h, -doorW, doorW, doorH, y1);
          if (y1 <= doorH) {                      // piso sem o trecho da passagem
            tread(face, h, hn, y1, -h, -doorW, -hn, -doorW);
            tread(face, h, hn, y1, doorW, h, doorW, hn);
            continue;
          }
        } else {
          wall(face, h, -h, h, y0, y1);
        }
        tread(face, h, hn, y1, -h, h, -hn, hn);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, pyrMat);
    m.castShadow = m.receiveShadow = true;
    pyramid.add(m);
  }
  scene.add(pyramid);

  // pirâmides distantes (como na foto de Gizé)
  for (const [x, z, s] of [[-210, -360, 0.75], [230, -420, 0.6], [420, -520, 0.4]]) {
    const g = new THREE.ConeGeometry(hb * s * 1.414, ph * s, 4, 1);
    g.rotateY(Math.PI / 4);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / PYR_TILE_W, (p.getY(i) + ph * s / 2) / PYR_TILE_H);
    const m = new THREE.Mesh(g, pyrMat);
    m.position.set(x, ph * s / 2, z);
    scene.add(m);
  }

  // ---------- portal (pilones + lintel com disco solar alado) ----------
  const portal = new THREE.Group();
  const pylonMat = wallMat(1, 2);
  const frontZ = -74;
  for (const side of [-1, 1]) {
    const g = new THREE.BoxGeometry(3.8, 8.5, 10);
    const m = new THREE.Mesh(g, pylonMat);
    m.position.set(side * (doorW + 1.9), 4.25, frontZ - 5);
    m.castShadow = m.receiveShadow = true;
    portal.add(m);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW * 2 + 0.01, 3.5, 10), wallMat(1, 1));
  lintel.position.set(0, doorH + 1.75, frontZ - 5);
  lintel.castShadow = lintel.receiveShadow = true;
  portal.add(lintel);
  // cornija
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(doorW * 2 + 8.6, 0.8, 1.2), statueMat);
  cornice.position.set(0, 8.9, frontZ - 0.2);
  cornice.castShadow = true;
  portal.add(cornice);
  const wsTex = toTexture(wingedSunCanvas());
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(doorW * 2 + 7.4, (doorW * 2 + 7.4) / 4), new THREE.MeshStandardMaterial({ map: wsTex, bumpMap: wsTex, bumpScale: 3, roughness: 0.9 }));
  ws.position.set(0, 7.0, frontZ + 0.02);
  portal.add(ws);
  scene.add(portal);

  // ---------- cabeça de faraó (reutilizada na esfinge e estátuas) ----------
  function pharaohHead() {
    const head = new THREE.Group();
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), statueMat);
    face.scale.set(0.82, 1.05, 0.9);
    head.add(face);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.14), statueMat);
    nose.position.set(0, -0.02, 0.44);
    head.add(nose);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.1), statueMat);
    brow.position.set(0, 0.16, 0.38);
    head.add(brow);
    // nemes: cúpula + abas laterais + faixa
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), nemesMat);
    dome.scale.set(1.05, 1.0, 1.05);
    dome.position.y = 0.06;
    head.add(dome);
    for (const s of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.5), nemesMat);
      flap.position.set(s * 0.56, -0.38, 0.06);
      flap.rotation.z = s * -0.18;
      head.add(flap);
    }
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.1, 16, 1, false, Math.PI * 0.6, Math.PI * 0.8), nemesMat);
    back.position.set(0, -0.35, -0.08);
    back.rotation.y = Math.PI;
    head.add(back);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 32, Math.PI), statueMat);
    band.position.set(0, 0.2, 0.05);
    band.rotation.set(-0.2, 0, 0);
    head.add(band);
    const uraeus = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.22, 8), statueMat);
    uraeus.position.set(0, 0.42, 0.5);
    head.add(uraeus);
    const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.42, 10), nemesMat);
    beard.position.set(0, -0.68, 0.3);
    beard.rotation.x = 0.2;
    head.add(beard);
    head.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return head;
  }

  // ---------- esfinge (sphinx.js) ----------
  {
    const slot = new THREE.Group();          // lugar da esfinge no deserto
    slot.position.set(-60, -18, -35); // afundada até sumir o 1º degrau do pedestal (≈17,6 m)
    slot.rotation.y = 0.9;
    scene.add(slot);
    const sph = createSphinx();
    sph.scale.setScalar(1.6);
    slot.add(sph);
    // Se existir um modelo 3D (models/esfinge.glb), ele substitui a esfinge feita em código
    // celular/tablet: versão leve do modelo (2,9 MB em vez de 11,7 MB)
    loadSphinxModel({ ...SPHINX_MODEL, url: modelUrl(SPHINX_MODEL.url, true) }).then((model) => {
      if (!model) return;
      slot.remove(sph);
      slot.add(model);
    });
  }

  // ---------- obelisco (models/obelisk.glb) à direita, do lado oposto ao da esfinge ----------
  {
    const O = OBELISK_MODEL;
    const slot = new THREE.Group();
    slot.position.set(O.position[0], 0, O.position[1]);
    slot.rotation.y = O.rotationY;
    scene.add(slot);
    new GLTFLoader().loadAsync(O.url).then((gltf) => {
      const model = gltf.scene;          // o arquivo já vem em pé
      // o arquivo traz a ponta duplicada (uma cópia sem material): descarta para não tremeluzir
      const dup = model.getObjectByName('3DGeom-1');
      if (dup) dup.parent.remove(dup);
      model.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(model);
      const k = O.height / (b.max.y - b.min.y);
      model.scale.multiplyScalar(k);
      const w = (b.max.x - b.min.x) * k;
      // pedestal de pedra
      const plinthH = 1.6;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 2.1, plinthH, w * 2.1), statueMat);
      plinth.position.y = plinthH / 2 - 0.3;   // um pouco enterrado na areia
      model.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k + plinthH - 0.3, -(b.min.z + b.max.z) / 2 * k);
      model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
      plinth.castShadow = plinth.receiveShadow = true;
      slot.add(plinth, model);
    }).catch((e) => console.warn('obelisk.glb indisponível', e));
  }

  // ---------- estátuas na porta ----------
  function statue() {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
      m.castShadow = m.receiveShadow = true; g.add(m); return m;
    };
    add(new THREE.BoxGeometry(1.7, 1.0, 2.0), statueMat, 0, 0.5, 0);           // pedestal
    add(new THREE.BoxGeometry(1.2, 5.6, 0.35), statueMat, 0, 3.8, -0.55);       // pilar dorsal
    add(new THREE.BoxGeometry(0.34, 2.1, 0.42), statueMat, -0.22, 2.05, 0.05);  // pernas
    add(new THREE.BoxGeometry(0.34, 2.1, 0.42), statueMat, 0.22, 2.05, 0.35);
    add(new THREE.CylinderGeometry(0.5, 0.68, 1.0, 14), nemesMat, 0, 3.4, 0.1, 0, 0, 0, 1, 1, 0.7); // saiote
    add(new THREE.CylinderGeometry(0.66, 0.42, 1.55, 14), statueMat, 0, 4.65, 0.05, 0, 0, 0, 1, 1, 0.6); // tronco
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.24, 12, 8), statueMat, s * 0.66, 5.3, 0.05);                      // ombro
      add(new THREE.CylinderGeometry(0.13, 0.12, 0.9, 10), statueMat, s * 0.66, 4.85, 0.12, 0.15, 0, s * 0.05); // braço
      add(new THREE.CylinderGeometry(0.11, 0.1, 0.85, 10), statueMat, s * 0.25, 4.75, 0.42, 0, 0, s * 1.15);   // antebraço cruzado
    }
    const crook = add(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), goldMat, 0.15, 5.05, 0.55, 0, 0, 0.5);
    crook.castShadow = false;
    const head = pharaohHead();
    head.scale.setScalar(0.95);
    head.position.set(0, 5.95, 0.12);
    g.add(head);
    return g;
  }
  const statueSlots = [];
  for (const s of [-1, 1]) {
    const slot = new THREE.Group();
    slot.position.set(s * 4.0, 0, frontZ + 1.6);
    slot.rotation.y = -s * 0.12;
    const st = statue();               // reserva procedural até o modelo carregar
    slot.add(st);
    scene.add(slot);
    statueSlots.push({ slot, st, side: s });
  }
  // modelo 3D (models/estatua.glb): usa só a malha da estátua e descarta o desenho 2D do arquivo
  new GLTFLoader().loadAsync(STATUE_MODEL.url).then((gltf) => {
    let geo = null;
    gltf.scene.traverse((o) => { if (o.isMesh && o.name === STATUE_MODEL.mesh) geo = o.geometry.clone(); });
    if (!geo) return;
    geo.rotateX(-Math.PI / 2);         // arquivo vem com Z para cima → Y para cima
    geo.rotateY(STATUE_MODEL.rotationY);
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    const k = STATUE_MODEL.height / (b.max.y - b.min.y);
    geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    geo.scale(k, k, k);
    geo.computeVertexNormals();
    for (const { slot, st } of statueSlots) {
      const m = new THREE.Mesh(geo, statueMat);
      m.castShadow = m.receiveShadow = true;
      slot.remove(st);
      slot.add(m);
    }
  }).catch(() => {});

  // ---------- estela (pedra do "Sobre") ----------
  {
    const w = 3.8, h = 4.9;
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 24 });
    g.translate(0, 0, -0.225);
    const st = stoneCanvas({ glyphs: false, tone: [168, 132, 92], blocks: 1 });
    const t = toTexture(st, [0.35, 0.3]);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 0.9 }));
    m.castShadow = m.receiveShadow = true;
    const stele = new THREE.Group();
    stele.add(m);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.4, 1.2), statueMat);
    base.position.y = -0.2; base.receiveShadow = base.castShadow = true;
    stele.add(base);
    // fica de lado, em ângulo, para a porta e as estátuas aparecerem atrás
    const E = ENTRANCE_MODEL;
    stele.position.set(E.position[0], 0, E.position[1]);
    stele.lookAt(E.faces[0], 0, E.faces[1]);
    m.position.y = 0.4; base.position.y = 0.2;
    scene.add(stele);
    // o texto fica no fundo do nicho do portal (medidas do modelo: nicho 1,59 x 2,02, recuado 0,40)
    const k = E.nicheWidth / 1.59;
    anchors.about = { obj: stele, local: new THREE.Vector3(0, 2.02 * k * 0.5 + E.textLift, -0.40 * k + 0.03), width: E.nicheWidth * 0.92 };

    // modelo 3D (models/entrada.glb) no lugar da estela simples
    new GLTFLoader().loadAsync(E.url).then((gltf) => {
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const niche = model.getObjectByName(E.niche);
      if (!niche) return;
      const nb = new THREE.Box3().setFromObject(niche);
      const all = new THREE.Box3().setFromObject(model);
      const s = E.nicheWidth / (nb.max.x - nb.min.x);
      model.scale.multiplyScalar(s);
      // origem: centro do nicho em x, chão em y, frente do portal (z = 0) — a cornija salta 0,10
      model.position.set(-(nb.min.x + nb.max.x) / 2 * s, -all.min.y * s, 0);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        if (o.material.map) o.material.map.anisotropy = 8;
        // o portal fica contra o sol: um brilho próprio leve, puxado da própria textura, para a pedra não sumir na sombra
        if (o.material.emissive && o.material.map) {
          o.material.emissive.set(E.glow);
          o.material.emissiveMap = o.material.map;
          o.material.emissiveIntensity = 1;
        }
      });
      stele.clear();
      stele.add(model);
    }).catch((e) => console.warn('entrada.glb indisponível, mantendo a estela simples.', e));
  }

  // ---------- corredor ----------
  const { corrStart, corrEnd } = DIM;
  const L = corrStart - corrEnd, zc = (corrStart + corrEnd) / 2;
  const interior = new THREE.Group();
  function plane(w, h, mat, pos, rot) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.copy(pos); m.rotation.set(rot[0], rot[1], rot[2]);
    m.receiveShadow = true; m.castShadow = true; interior.add(m); return m;
  }
  plane(L, doorH, wallMat(L / 5, 1.25), new THREE.Vector3(-doorW, doorH / 2, zc), [0, Math.PI / 2, 0]);
  plane(L, doorH, wallMat(L / 5, 1.25), new THREE.Vector3(doorW, doorH / 2, zc), [0, -Math.PI / 2, 0]);
  plane(doorW * 2, L, floorMat(1, L / 4), new THREE.Vector3(0, 0.02, zc), [-Math.PI / 2, 0, 0]);
  const ceil = plane(doorW * 2, L, wallMat(1, L / 4.4), new THREE.Vector3(0, doorH, zc), [Math.PI / 2, 0, 0]);
  ceil.castShadow = true;
  // vigas do teto e batentes, ritmo para a caminhada
  for (let z = corrStart - 3; z > corrEnd + 1; z -= 4) {
    if (Math.abs(z - -95.6) < 2) continue;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(doorW * 2, 0.35, 0.5), statueMat);
    beam.position.set(0, doorH - 0.17, z);
    interior.add(beam);
  }

  // papiro da empresa na parede direita
  {
    const g = new THREE.Group();
    const pw = 2.9, phh = 2.0;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(pw, phh, 20, 1), papyrusMat);
    const sp = sheet.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin(sp.getX(i) * 4) * 0.015);
    sheet.geometry.computeVertexNormals();
    g.add(sheet);
    for (const s of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, phh + 0.35, 12), woodMat);
      rod.position.set(s * (pw / 2 + 0.03), 0, 0.04);
      g.add(rod);
      for (const e of [-1, 1]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), goldMat);
        knob.position.set(s * (pw / 2 + 0.03), e * (phh / 2 + 0.2), 0.04);
        g.add(knob);
      }
    }
    g.position.set(doorW - 0.08, 2.05, -87);
    g.rotation.y = -Math.PI / 2;
    interior.add(g);
    anchors.company = { obj: g, local: new THREE.Vector3(0, 0, 0.02), width: 2.2 };
  }

  // pedra das skills na parede esquerda
  {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.2, 0.3), (() => {
      const t = toTexture(stoneCanvas({ glyphs: false, tone: [128, 100, 72], blocks: 1 }));
      return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 0.9 });
    })());
    const g = new THREE.Group();
    g.add(slab);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.45, 0.2), statueMat);
    frame.position.z = -0.08;
    g.add(frame);
    g.position.set(-doorW + 0.2, 2.0, -90);
    g.rotation.y = Math.PI / 2;
    interior.add(g);
    anchors.skills = { obj: g, local: new THREE.Vector3(0, 0, 0.17), width: 2.3 };
  }

  // painel dos projetos (lápide de granito com hieróglifos) — no salão
  {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.6, 0.25), statueMat);
    g.add(frame);
    // lápide de granito com fileiras de hieróglifos talhados
    const insTex = toTexture(inscriptionCanvas(1536, 1344));
    insTex.anisotropy = 8;
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.3), new THREE.MeshStandardMaterial({
      map: insTex, bumpMap: insTex, bumpScale: 2.2, roughness: 0.85,
      emissive: '#ffffff', emissiveMap: insTex, emissiveIntensity: 0.22,   // segura a leitura na luz das tochas
    }));
    inner.position.z = 0.13;
    inner.receiveShadow = true;
    g.add(inner);
    // em pé no lado direito do salão, entre dois pilares, virado para o centro
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.6, 0.9), statueMat);
    base.position.set(0, -2.1, 0); base.castShadow = base.receiveShadow = true;
    g.add(base);
    frame.castShadow = frame.receiveShadow = true;
    g.position.set(PROJECTS_BOARD.position[0], 2.4, PROJECTS_BOARD.position[1]);
    g.rotation.y = -Math.PI / 2;
    interior.add(g);
    anchors.projects = { obj: g, local: new THREE.Vector3(0, 0, 0.15), width: 3.6 };
  }

  // ---------- salão ----------
  const { hallX, hallStart, hallEnd, hallH } = DIM;
  const HL = hallStart - hallEnd, hz = (hallStart + hallEnd) / 2;
  plane(HL, hallH, wallMat(HL / 5, hallH / 4), new THREE.Vector3(-hallX, hallH / 2, hz), [0, Math.PI / 2, 0]);
  plane(HL, hallH, wallMat(HL / 5, hallH / 4), new THREE.Vector3(hallX, hallH / 2, hz), [0, -Math.PI / 2, 0]);
  plane(hallX * 2, hallH, wallMat(hallX * 2 / 5, hallH / 4), new THREE.Vector3(0, hallH / 2, hallEnd), [0, 0, 0]);
  plane(hallX * 2, HL, floorMat(hallX / 3, HL / 3, 0.35), new THREE.Vector3(0, 0.02, hz), [-Math.PI / 2, 0, 0]);
  const hallCeil = plane(hallX * 2, HL, wallMat(hallX / 3, HL / 3), new THREE.Vector3(0, hallH, hz), [Math.PI / 2, 0, 0]);
  hallCeil.castShadow = true;
  {
    // parede de entrada do salão (com vão do corredor), voltada para dentro
    const s = new THREE.Shape();
    s.moveTo(-hallX, 0); s.lineTo(-doorW, 0); s.lineTo(-doorW, doorH); s.lineTo(doorW, doorH); s.lineTo(doorW, 0);
    s.lineTo(hallX, 0); s.lineTo(hallX, hallH); s.lineTo(-hallX, hallH); s.closePath();
    const g = new THREE.ShapeGeometry(s);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, p.getY(i) / 4);
    const m = new THREE.Mesh(g, wallMat(1, 1));
    m.rotation.y = Math.PI;
    m.position.z = hallStart;
    interior.add(m);
  }

  // pilares com capitel de papiro
  const pillarTex = wallTex.clone(); pillarTex.needsUpdate = true; pillarTex.repeat.set(2, 2.5);
  const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, bumpMap: pillarTex, bumpScale: 2, roughness: 0.85 });
  const capProfile = [[0.95, 0], [1.0, 0.2], [1.5, 0.9], [1.6, 1.2], [1.55, 1.3], [0, 1.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const torches = [];
  const columnSlots = [];
  for (const x of [-8.5, 8.5]) {
    for (const z of [-117, -125, -133, -141]) {
      // pilar simples (reserva até o models/column.glb carregar)
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.66, hallH - 1.6, 28), pillarMat);
      col.position.set(x, (hallH - 1.6) / 2 + 0.3, z);
      const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 28), statueMat);
      cap.scale.setScalar(0.7);
      cap.position.set(x, hallH - 0.9, z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.3, 28), statueMat);
      base.position.set(x, 0.15, z);
      interior.add(col, cap, base);
      columnSlots.push({ x, z, parts: [col, cap, base] });
      // tocha voltada para o centro, presa no fuste da coluna
      const dir = -Math.sign(x);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.1, 0.3, 14), goldMat);
      bowl.position.set(x + dir * COLUMN_MODEL.torchOffset, 3.2, z);
      interior.add(bowl);
      torches.push(new THREE.Vector3(x + dir * COLUMN_MODEL.torchOffset, 3.55, z));
    }
  }
  // colunas do modelo 3D (models/column.glb), do piso ao teto do salão
  new GLTFLoader().loadAsync(COLUMN_MODEL.url).then((gltf) => {
    const model = gltf.scene;          // o arquivo já vem em pé
    model.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model);
    const k = hallH / (b.max.y - b.min.y);
    const proto = new THREE.Group();
    proto.add(model);
    model.scale.multiplyScalar(k);
    model.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
    model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
    for (const slot of columnSlots) {
      const c = proto.clone();
      c.position.set(slot.x, 0, slot.z);
      for (const p of slot.parts) interior.remove(p);
      interior.add(c);
    }
  }).catch((e) => console.warn('column.glb indisponível, mantendo os pilares simples.', e));

  // luzes das tochas (só algumas são luzes reais, todas têm chama)
  const hallLights = [];
  // luzes reais custam caro em todo material: 6 no computador, 3 no celular/tablet (todas as tochas continuam com chama)
  for (const i of (Q.lite ? [0, 4, 7] : [0, 3, 4, 7, 1, 6])) {
    const l = new THREE.PointLight('#ff9b45', 0, 22, 1.6);
    l.position.copy(torches[i]);
    interior.add(l);
    hallLights.push(l);
  }
  // facho de luz do topo
  const shaftMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.6, hallH, 32, 1, true), shaftMat);
  shaft.position.set(0, hallH / 2, -132);
  interior.add(shaft);
  const shaftLight = new THREE.SpotLight('#ffe0b0', 0, 30, 0.35, 0.6, 1.2);
  shaftLight.position.set(0, hallH, -132);
  shaftLight.target.position.set(0, 0, -132);
  interior.add(shaftLight, shaftLight.target);

  // sarcófago dourado ao fundo
  {
    const sarc = new THREE.Group();
    const dais = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 4), statueMat);
    dais.position.y = 0.3; sarc.add(dais);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.8, 6, 16), goldMat);
    body.rotation.x = -Math.PI / 2 + 0.25; body.position.set(0, 1.8, 0); body.scale.set(1, 1, 0.6);
    sarc.add(body);
    const h = pharaohHead(); h.scale.setScalar(1.25); h.position.set(0, 3.0, 0.15);
    h.traverse((o) => { if (o.isMesh) o.material = goldMat; });
    sarc.add(h);
    sarc.position.set(0, 0, -142.5);
    interior.add(sarc);
  }

  // púlpito do livro (certificados) — no centro do salão, sob o facho de luz
  const lectern = new THREE.Group();
  {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 1.4), statueMat);
    col.position.y = 0.52; lectern.add(col);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 1.9), statueMat);
    top.position.y = 1.1; top.rotation.z = 0.32; lectern.add(top);
    lectern.position.set(0, 0, -132);   // embaixo do facho de luz
    lectern.rotation.y = Math.PI / 2;    // página virada para quem chega pelo salão
    interior.add(lectern);
    anchors.book = { parent: lectern, pos: new THREE.Vector3(0.02, 1.24, 0), tilt: 0.32 };
  }

  // guardiões do livro: Anúbis (esquerda) e esfinge (direita), deitados ao lado do púlpito, sob o facho de luz
  // metal dourado polido; os reflexos (envMap) são ligados pelo main.js, que tem o renderer
  const guardianMat = new THREE.MeshStandardMaterial({ color: '#c8922e', metalness: 1, roughness: 0.3, envMapIntensity: 0.5 });
  for (const G of GUARDIANS) {
    new GLTFLoader().loadAsync(modelUrl(G.url, true)).then((gltf) => {
      let geo = null;
      gltf.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry.clone(); });
      if (!geo) return;
      geo.rotateX(-Math.PI / 2);                  // arquivo vem com Z para cima
      geo.computeBoundingBox();
      const b = geo.boundingBox;
      const k = G.length / (b.max.z - b.min.z);   // tamanho pelo comprimento (focinho até a cauda)
      geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
      geo.scale(k, k, k);
      const m = new THREE.Mesh(geo, guardianMat);
      m.castShadow = m.receiveShadow = true;
      m.position.set(G.position[0], 0, G.position[1]);
      m.rotation.y = G.rotationY;
      interior.add(m);
    }).catch((e) => console.warn(G.url + ' indisponível', e));
  }

  // altar do contato — lado esquerdo, com uma tábua de pedra apoiada (o formulário fica gravado nela)
  {
    const g = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 2.2), statueMat);
    block.position.y = 0.5; g.add(block);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.15, 2.4), statueMat);
    slab.position.y = 1.07; g.add(slab);
    const tab = new THREE.Group();
    const tw = 2.05, th = 1.5;
    const tt = toTexture(stoneCanvas({ glyphs: false, tone: [120, 92, 62], blocks: 1 }), [0.5, 0.4]);
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(tw, th, 0.12), new THREE.MeshStandardMaterial({ map: tt, bumpMap: tt, bumpScale: 1.5, roughness: 0.9 }));
    tablet.position.z = -0.06;
    tablet.castShadow = tablet.receiveShadow = true;
    tab.add(tablet);
    tab.position.set(0.15, 1.8, 0);
    tab.rotation.set(0, Math.PI / 2, 0);
    tab.rotateX(-0.55);
    g.add(tab);
    g.position.set(-5.3, 0, -120);
    interior.add(g);
    anchors.contact = { obj: tab, local: new THREE.Vector3(0, 0, 0.01), width: 1.75 };
  }

  scene.add(interior);

  // ---------- poeira dourada (deserto e salão) ----------
  const dustGeo = new THREE.BufferGeometry();
  const DN = Q.dust, dpos = new Float32Array(DN * 3);   // menos partículas no celular
  for (let i = 0; i < DN; i++) {
    const inHall = i > DN * 0.6;
    dpos[i * 3] = inHall ? (Math.random() - 0.5) * 24 : (Math.random() - 0.5) * 120;
    dpos[i * 3 + 1] = inHall ? Math.random() * 10 : Math.random() * 14;
    dpos[i * 3 + 2] = inHall ? -114 - Math.random() * 30 : 50 - Math.random() * 125;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffdca0', size: 0.06, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- chamas das tochas (sprites) ----------
  const flameTex = makeFlameTexture();
  const flames = torches.map((p) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: '#ffb060', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.copy(p); s.scale.set(0.7, 1.1, 1);
    interior.add(s); return s;
  });

  // ---------- atmosfera conforme a posição da câmera ----------
  const fogOut = new THREE.Color('#e7bd86'), fogIn = new THREE.Color('#050302'), fogHall = new THREE.Color('#1c0f06');
  const tmpC = new THREE.Color();
  function setAtmosphere(inside, hall, t) {
    sun.intensity = 3.4 * (1 - inside);
    hemi.intensity = 1.1 * (1 - inside) + 0.05 * inside + 0.35 * hall;
    skyMat.uniforms.dark.value = inside;
    tmpC.copy(fogOut).lerp(fogIn, inside).lerp(fogHall, hall);
    scene.fog.color.copy(tmpC);
    scene.fog.near = THREE.MathUtils.lerp(THREE.MathUtils.lerp(160, 2, inside), 10, hall);
    scene.fog.far = THREE.MathUtils.lerp(THREE.MathUtils.lerp(800, 22, inside), 70, hall);
    hallLights.forEach((l, i) => { l.intensity = hall * (26 + Math.sin(t * 9 + i * 2) * 4 + Math.sin(t * 23 + i) * 3); });
    shaftLight.intensity = hall * 40; // fraco o bastante para não estourar as páginas do livro, que fica embaixo
    shaftMat.opacity = 0.09 * hall;
    flames.forEach((f, i) => { const k = 1 + Math.sin(t * 12 + i * 1.7) * 0.08; f.scale.set(0.7 * k, 1.1 / k, 1); });
    interior.visible = inside > 0.001 || true;
  }

  function update(t, dt) {
    const p = dust.geometry.attributes.position;
    for (let i = 0; i < DN; i++) {
      p.array[i * 3] += dt * (i < DN * 0.6 ? 1.2 : 0.05);
      p.array[i * 3 + 1] += Math.sin(t + i) * dt * 0.05;
      if (i < DN * 0.6 && p.array[i * 3] > 60) p.array[i * 3] = -60;
    }
    p.needsUpdate = true;
  }

  // ---------- pergaminhos 3D (models/pergaminho.glb) no lugar dos papiros simples ----------
  // tamanhos = área aberta do papiro (largura x altura, em metros)
  loadScrollTemplate().then((tpl) => {
    const swap = (obj, w, h) => { obj.clear(); obj.add(buildScroll(tpl, w, h)); };
    swap(anchors.company.obj, 2.55, 1.75);
  }).catch((e) => console.warn('Pergaminho 3D indisponível, mantendo o papiro simples.', e));

  return { scene, anchors, setAtmosphere, update, sun, guardianMat };
}

export function makeFlameTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 84, 2, 32, 74, 50);
  gr.addColorStop(0, 'rgba(255,255,230,1)');
  gr.addColorStop(0.25, 'rgba(255,200,90,0.9)');
  gr.addColorStop(0.6, 'rgba(255,110,20,0.35)');
  gr.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(58, 60, 60, 120, 32, 124);
  g.bezierCurveTo(4, 120, 6, 60, 32, 4);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
