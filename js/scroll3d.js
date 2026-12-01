// ============================================================
//  Pergaminho 3D (models/pergaminho.glb)
//  - carrega uma vez e remove a figura 2D que veio junto no arquivo
//  - estica só a parte aberta do papiro (entre os rolos) para caber o texto
//  - devolve o pergaminho "em pé": papiro no plano XY olhando para +z,
//    rolos em cima e embaixo, centro do papiro na origem
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hieroPapyrusCanvas, toTexture } from './textures.js';

const URL = 'models/pergaminho.glb';
const KEEP = { wood: '3DGeom-12', paper: '3DGeom-13' }; // malhas do pergaminho; o resto é descartado

let templatePromise = null;

export function loadScrollTemplate() {
  if (!templatePromise) {
    templatePromise = new GLTFLoader().loadAsync(URL).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const parts = {};
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        if (o.name === KEEP.wood) parts.wood = o.geometry.clone().applyMatrix4(o.matrixWorld);
        if (o.name === KEEP.paper) parts.paper = o.geometry.clone().applyMatrix4(o.matrixWorld);
      });
      if (!parts.wood || !parts.paper) throw new Error('pergaminho.glb: malhas não encontradas');
      // medidas originais (rolos ao longo de X, papiro ao longo de Z, deitado em Y)
      parts.paper.computeBoundingBox();
      const pb = parts.paper.boundingBox;
      const rollR = (pb.max.y - pb.min.y) / 2;
      parts.info = {
        width: pb.max.x - pb.min.x,
        xMid: (pb.min.x + pb.max.x) / 2,
        yBase: pb.min.y,
        rollR,
        a: pb.min.z + rollR * 2,   // fim do rolo de cima
        b: pb.max.z - rollR * 2,   // início do rolo de baixo
      };
      // materiais: madeira escura e papiro com textura gerada
      const woodMat = new THREE.MeshStandardMaterial({ color: '#6b3d1c', roughness: 0.55, metalness: 0 });
      const paperTex = toTexture(hieroPapyrusCanvas(1024, 1024)); // papiro com fileiras de hieróglifos claros
      paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping;
      const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, color: '#ffffff', emissive: '#3a2208', emissiveIntensity: 0.3, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
      parts.materials = { wood: woodMat, paper: paperMat };
      return parts;
    });
  }
  return templatePromise;
}

// estica no eixo Z só o trecho aberto do papiro
function stretch(geo, info, delta) {
  const p = geo.attributes.position;
  const { a, b } = info;
  const k = (b - a + delta) / (b - a);
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (z >= b) p.setZ(i, z + delta);
    else if (z > a) p.setZ(i, a + (z - a) * k);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

// projeta UV plano no papiro (a textura cobre o trecho aberto)
function planarUV(geo, x0, x1, z0, z1) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - x0) / (x1 - x0);
    uv[i * 2 + 1] = 1 - (p.getZ(i) - z0) / (z1 - z0);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/**
 * Monta um pergaminho com o trecho aberto medindo sheetW x sheetH (unidades da cena).
 * Retorna um Group: papiro no plano XY (frente +z), centro na origem.
 */
export function buildScroll(tpl, sheetW, sheetH) {
  const { info } = tpl;
  const s = sheetW / info.width;
  const openLen0 = info.b - info.a;                        // trecho aberto original (entre os rolos)
  const delta = (sheetH / s) - openLen0;

  const wood = tpl.wood.clone();
  const paper = tpl.paper.clone();
  stretch(wood, info, delta);
  stretch(paper, info, delta);

  // centraliza: x no meio, z no meio do trecho aberto, papiro em y = 0
  const zMid = (info.a + info.b + delta) / 2;
  const m = new THREE.Matrix4().makeTranslation(-info.xMid, -info.yBase, -zMid);
  wood.applyMatrix4(m);
  paper.applyMatrix4(m);
  planarUV(paper, -info.width / 2, info.width / 2, -(openLen0 + delta) / 2, (openLen0 + delta) / 2);

  const inner = new THREE.Group();
  const wm = new THREE.Mesh(wood, tpl.materials.wood);
  const pm = new THREE.Mesh(paper, tpl.materials.paper);
  wm.castShadow = pm.castShadow = true;
  wm.receiveShadow = pm.receiveShadow = true;
  inner.add(wm, pm);
  inner.scale.setScalar(s);
  // deitado → em pé: normal +y vira +z, rolo do início (z negativo) fica em cima
  inner.rotation.x = Math.PI / 2;

  const group = new THREE.Group();
  group.add(inner);
  group.userData.rollDepth = info.rollR * 2 * s; // quanto os rolos saltam para frente
  return group;
}
