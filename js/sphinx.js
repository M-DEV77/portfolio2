// ============================================================
//  Esfinge — modelada a partir das referências:
//  pedestal em dois níveis com friso de hieróglifos e painéis,
//  corpo de leão deitado, patas longas com dedos, cauda enrolada
//  na anca, colar largo (wesekh), nemes listrado com abas largas,
//  barba postiça, uraeus. Olha para +z. ~1 unidade = 1 m.
// ============================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stoneCanvas, friezeCanvas, panelCanvas, stripeCanvas, toTexture } from './textures.js';

const TONE = [214, 198, 164]; // calcário claro (referência 1)

export function createSphinx() {
  const root = new THREE.Group();

  // ---------- materiais ----------
  const limeTex = toTexture(stoneCanvas({ glyphs: false, tone: TONE, blocks: 1 }), [0.5, 0.5]);
  const lime = new THREE.MeshStandardMaterial({ map: limeTex, bumpMap: limeTex, bumpScale: 1.2, roughness: 0.88 });
  const stripeH = (rep = 1) => {
    const t = toTexture(stripeCanvas(TONE, 16), [1, rep]);
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 0.85 });
  };
  const stripeV = (rep = 1) => {
    const t = toTexture(stripeCanvas(TONE, 20, true), [rep, 1]);
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 0.85, side: THREE.DoubleSide });
  };
  const nemesMat = stripeH(0.9);
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#5a4630', roughness: 0.6 });

  const add = (parent, geo, mat, [x, y, z], [rx, ry, rz] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // caixa com textura diferente nas laterais longas e nas pontas
  function texturedBox(w, h, d, canvas, tileW) {
    const mk = (faceW) => {
      const t = toTexture(canvas, [faceW / tileW, 1]);
      return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.5, roughness: 0.88 });
    };
    const side = mk(d), end = mk(w);
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, lime, lime, end, end]);
  }

  // ---------- pedestal (dois níveis, como na referência 1) ----------
  const plinth = new THREE.Group();
  const foot = add(plinth, new THREE.BoxGeometry(6.6, 0.35, 14.6), lime, [0, 0.175, 0]);
  const panels = texturedBox(5.8, 1.6, 13.8, panelCanvas([206, 188, 152]), 3.6);
  panels.position.y = 0.35 + 0.8; plinth.add(panels);
  const ledge = add(plinth, new THREE.BoxGeometry(6.0, 0.12, 14.0), lime, [0, 2.01, 0]);
  const frieze = texturedBox(6.2, 0.6, 14.2, friezeCanvas(TONE), 3.2);
  frieze.position.y = 2.07 + 0.3; plinth.add(frieze);
  add(plinth, new THREE.BoxGeometry(6.0, 0.22, 14.0), lime, [0, 2.78, 0]);
  plinth.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  root.add(plinth);
  void foot; void ledge;

  const B = 2.89; // topo do pedestal
  const body = new THREE.Group();
  body.position.y = B;
  root.add(body);

  // ---------- corpo de leão ----------
  const torso = add(body, new RoundedBoxGeometry(2.8, 2.5, 6.6, 5, 1.0), stripeV(3), [0, 1.3, -1.7]);
  // afina levemente a cintura
  {
    const p = torso.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), k = 1 - 0.12 * Math.exp(-Math.pow((z + 0.6) / 1.6, 2));
      p.setX(i, p.getX(i) * k);
      p.setY(i, p.getY(i) * (1 - 0.06 * Math.exp(-Math.pow((z + 0.6) / 1.8, 2))));
    }
    torso.geometry.computeVertexNormals();
  }
  add(body, new THREE.SphereGeometry(1.45, 28, 18), lime, [0, 1.45, -4.6], [0, 0, 0], [1.0, 1.0, 0.85]); // garupa
  add(body, new RoundedBoxGeometry(2.7, 3.5, 1.9, 5, 0.8), lime, [0, 1.95, 1.75]);                        // peito
  for (const s of [-1, 1]) {
    add(body, new THREE.SphereGeometry(0.95, 24, 16), lime, [s * 0.95, 1.9, 1.3], [0, 0, 0], [0.85, 1.1, 1.25]); // ombro
    add(body, new THREE.SphereGeometry(1.0, 24, 16), lime, [s * 1.2, 1.15, -3.9], [0, 0, 0], [0.72, 1.2, 1.75]); // anca
    // pata traseira (dobrada, ao lado do corpo)
    add(body, new RoundedBoxGeometry(0.85, 0.62, 1.6, 4, 0.25), lime, [s * 1.6, 0.31, -2.55]);
    toes(body, s * 1.6, 0.18, -1.75, 0.8, 0.12);
    // pata dianteira longa
    add(body, new RoundedBoxGeometry(0.95, 0.85, 4.8, 4, 0.35), lime, [s * 0.82, 0.43, 4.1]);
    add(body, new RoundedBoxGeometry(1.05, 0.62, 1.0, 4, 0.28), lime, [s * 0.82, 0.31, 6.75]);
    toes(body, s * 0.82, 0.2, 7.25, 0.98, 0.14);
  }
  // dedos: 4 cápsulas lado a lado (como as patas da referência)
  function toes(parent, x, y, z, width, r) {
    for (let i = 0; i < 4; i++) {
      const tx = x - width / 2 + r + i * ((width - 2 * r) / 3);
      add(parent, new THREE.CapsuleGeometry(r, 0.3, 4, 10), lime, [tx, y, z], [Math.PI / 2, 0, 0], [1, 1, 0.85]);
    }
  }
  // cauda enrolada sobre a anca
  {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 0.9, -5.6), new THREE.Vector3(1.6, 0.35, -5.5), new THREE.Vector3(2.0, 0.35, -4.4),
      new THREE.Vector3(2.0, 0.6, -3.3), new THREE.Vector3(1.95, 0.95, -2.6), new THREE.Vector3(1.85, 1.15, -2.2),
    ]);
    add(body, new THREE.TubeGeometry(curve, 40, 0.13, 10), lime, [0, 0, 0]);
    add(body, new THREE.SphereGeometry(0.2, 12, 8), lime, [1.85, 1.15, -2.2]);
  }
  // pescoço e colar largo (wesekh)
  add(body, new THREE.CylinderGeometry(0.72, 0.85, 1.4, 24), lime, [0, 3.75, 1.55]);
  add(body, new THREE.CylinderGeometry(1.05, 1.42, 0.85, 40, 1, true, -1.45, 2.9), stripeV(6), [0, 3.35, 1.55]);
  add(body, new THREE.TorusGeometry(1.42, 0.05, 6, 40, 2.9), lime, [0, 2.93, 1.55], [Math.PI / 2, 0, Math.PI / 2 - 1.45 + Math.PI]);

  // ---------- cabeça com nemes ----------
  const head = new THREE.Group();
  head.position.set(0, 5.5, 2.0);
  head.scale.setScalar(1.4);
  body.add(head);

  // nemes: silhueta frontal (abas largas) extrudada para trás
  {
    const s = new THREE.Shape();
    const pts = [[-0.6, 0.78], [0.6, 0.78], [0.7, 0.25], [1.42, -0.72], [1.42, -1.12], [0.6, -1.12], [0.5, -0.3],
      [-0.5, -0.3], [-0.6, -1.12], [-1.42, -1.12], [-1.42, -0.72], [-0.7, 0.25]];
    s.moveTo(...pts[0]); pts.slice(1).forEach((p) => s.lineTo(...p)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.35, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
    g.translate(0, 0, -1.2);
    // afunila para trás (a "cauda" do nemes)
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = THREE.MathUtils.smoothstep(-p.getZ(i), 0.2, 1.3);
      p.setX(i, p.getX(i) * (1 - 0.35 * k));
    }
    g.computeVertexNormals();
    add(head, g, nemesMat, [0, 0, 0]);
    // topo arredondado sobre a cabeça
    add(head, new THREE.SphereGeometry(0.66, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), nemesMat, [0, 0.66, -0.35], [0, 0, 0], [0.95, 0.45, 1.2]);
    // abas frontais (lappets) caindo à frente dos ombros
    for (const sd of [-1, 1]) {
      add(head, new THREE.BoxGeometry(0.4, 1.3, 0.18), stripeH(1.3), [sd * 0.64, -1.5, 0.42], [0.06, 0, 0]);
    }
    // faixa da testa
    add(head, new THREE.CylinderGeometry(0.63, 0.63, 0.14, 32, 1, true, -1.25, 2.5), lime, [0, 0.6, -0.08]);
  }
  // rosto
  {
    add(head, new THREE.SphereGeometry(0.6, 32, 24), lime, [0, 0.05, 0.02], [0, 0, 0], [0.8, 1.02, 0.86]);
    add(head, new THREE.CylinderGeometry(0.42, 0.36, 0.7, 24), lime, [0, -0.45, -0.08]); // queixo / maxilar
    add(head, new THREE.SphereGeometry(0.2, 16, 12), lime, [0, -0.45, 0.24], [0, 0, 0], [0.95, 0.6, 0.75]); // queixo
    // nariz em cunha
    const nose = add(head, new THREE.ConeGeometry(0.09, 0.32, 4), lime, [0, 0.02, 0.54], [-0.25, Math.PI / 4, 0]);
    nose.scale.set(0.9, 1, 0.6);
    add(head, new THREE.SphereGeometry(0.075, 12, 8), lime, [0, -0.11, 0.56], [0, 0, 0], [1.3, 0.7, 0.9]); // ponta do nariz
    for (const sd of [-1, 1]) {
      add(head, new THREE.BoxGeometry(0.22, 0.04, 0.07), lime, [sd * 0.17, 0.27, 0.465], [0, sd * 0.25, sd * 0.04]); // sobrancelha
      add(head, new THREE.SphereGeometry(0.07, 14, 8), eyeMat, [sd * 0.17, 0.16, 0.465], [0, sd * 0.2, 0], [1.45, 0.5, 0.45]); // olho
      add(head, new THREE.SphereGeometry(0.15, 14, 10), lime, [sd * 0.53, 0.06, -0.02], [0, 0, 0], [0.35, 1, 0.7]); // orelha
    }
    add(head, new THREE.BoxGeometry(0.24, 0.045, 0.06), lime, [0, -0.25, 0.47]);  // lábio superior
    add(head, new THREE.BoxGeometry(0.2, 0.05, 0.06), lime, [0, -0.31, 0.455]);   // lábio inferior
    // uraeus (cobra na testa)
    add(head, new THREE.CylinderGeometry(0.05, 0.07, 0.2, 10), lime, [0, 0.72, 0.56], [0.25, 0, 0]);
    add(head, new THREE.SphereGeometry(0.075, 12, 8), lime, [0, 0.84, 0.6], [0, 0, 0], [1.1, 0.8, 0.7]);
    // barba postiça longa e listrada
    const bg = new THREE.BoxGeometry(0.24, 0.95, 0.16, 1, 6, 1);
    const bp = bg.attributes.position;
    for (let k = 0; k < bp.count; k++) { const f = 1 - (bp.getY(k) + 0.475) * 0.2; bp.setX(k, bp.getX(k) * f); }
    bg.computeVertexNormals();
    add(head, bg, stripeH(1.6), [0, -1.12, 0.42], [-0.22, 0, 0]);
  }

  return root;
}

// ============================================================
//  Carrega um modelo 3D pronto (.glb / .gltf) para a esfinge.
//  - redimensiona para "length" metros no maior lado horizontal
//  - centraliza e apoia a base no chão (y = 0)
//  - liga sombras
//  Se o arquivo não existir, devolve null e a esfinge em código fica.
// ============================================================
export async function loadSphinxModel({ url, length = 23, rotationY = 0 }) {
  try {
    const head = await fetch(url, { method: 'HEAD' });
    if (!head.ok) return null; // sem arquivo: segue com a esfinge procedural
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
    loader.setDRACOLoader(draco);
    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;
    model.rotation.y = rotationY;

    // normaliza tamanho e posição
    const wrap = new THREE.Group();
    wrap.add(model);
    wrap.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = length / Math.max(size.x, size.z, 1e-6);
    model.scale.multiplyScalar(s);
    wrap.updateMatrixWorld(true);
    box.setFromObject(model);
    const c = box.getCenter(new THREE.Vector3());
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= box.min.y;

    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m.map) m.map.anisotropy = 8; });
      }
    });
    console.info(`Esfinge: modelo ${url} carregado`);
    return wrap;
  } catch (e) {
    console.warn('Esfinge: não foi possível carregar o modelo, usando a versão em código.', e);
    return null;
  }
}
