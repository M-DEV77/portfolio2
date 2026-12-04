// ============================================================
//  Ampulheta 3D — tela de carregamento
//  Latão escovado, vidro com transmissão e areia dourada.
// ============================================================
import * as THREE from 'three';
import { tilt } from './tilt.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Modelo 3D da ampulheta. Se não carregar, fica a ampulheta feita em código.
const MODEL_URL = 'models/ampulheta.glb';
const MODEL_HEIGHT = 3.3; // altura final em unidades da cena
// nomes das malhas no arquivo
const PARTS = { glass: '3DGeom-1', stream: '3DGeom-2', pile: '3DGeom-3', top: '3DGeom-4' };

const H = 1.35;      // meia altura de cada bulbo
const R = 0.78;      // raio máximo do bulbo
const NECK = 0.06;   // raio do gargalo

// raio do vidro em função de y (y em -H..H)
function bulbR(y) {
  const t = Math.min(Math.abs(y) / H, 1);
  return NECK + (R - NECK) * Math.pow(Math.sin(Math.PI * t * 0.93), 0.62);
}

export function createHourglass(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120c07');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.01, 100);
  camera.position.set(0, 0.3, 9);

  // ---------- luzes ----------
  const key = new THREE.SpotLight('#ffd9a0', 60, 30, 0.5, 0.6, 1.4);
  key.position.set(3, 6, 5);
  scene.add(key);
  const rim = new THREE.PointLight('#ff9a3c', 25, 20, 1.6);
  rim.position.set(-4, 1, -3);
  scene.add(rim);
  scene.add(new THREE.AmbientLight('#3a2614', 0.6));

  const root = new THREE.Group();
  root.visible = false;   // versão em código: só aparece se o modelo 3D falhar (antes ela "piscava" no começo)
  scene.add(root);

  // ---------- materiais ----------
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a14e', metalness: 1, roughness: 0.28 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.08,
    ior: 1.45, transparent: true, envMapIntensity: 1.4, specularIntensity: 1, clearcoat: 1,
  });
  const sandMat = new THREE.MeshStandardMaterial({ color: '#e3b46a', roughness: 0.95 });

  // ---------- vidro (perfil torneado) ----------
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const y = -H + (i / 80) * 2 * H;
    pts.push(new THREE.Vector2(bulbR(y), y));
  }
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), glass);
  root.add(glassMesh);

  // ---------- tampas de latão (perfil com molduras) ----------
  const capProfile = [
    [0, 0], [1.18, 0], [1.22, 0.03], [1.22, 0.1], [1.15, 0.13], [1.1, 0.16], [1.1, 0.22], [1.0, 0.25], [0.6, 0.26], [0.55, 0.3], [0, 0.3],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const capGeo = new THREE.LatheGeometry(capProfile, 64);
  const bottomCap = new THREE.Mesh(capGeo, brass);
  bottomCap.position.y = -H - 0.3;
  root.add(bottomCap);
  const topCap = new THREE.Mesh(capGeo, brass);
  topCap.rotation.x = Math.PI;
  topCap.position.y = H + 0.3;
  root.add(topCap);
  // rebites no topo (como na referência)
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5;
    const rv = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 8), brass);
    rv.position.set(Math.cos(a) * 0.85, H + 0.3, Math.sin(a) * 0.85);
    root.add(rv);
  }

  // ---------- colunas ----------
  const colProfile = [
    [0, -H], [0.07, -H], [0.085, -H + 0.04], [0.06, -H + 0.1], [0.045, -H + 0.14],
    [0.045, H - 0.14], [0.06, H - 0.1], [0.085, H - 0.04], [0.07, H], [0, H],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const colGeo = new THREE.LatheGeometry(colProfile, 24);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 6;
    const col = new THREE.Mesh(colGeo, brass);
    col.position.set(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0);
    root.add(col);
  }

  // ---------- areia ----------
  // areia de cima: preenche do gargalo até "level" com funil na superfície
  function sandTop(fill) {
    const top = 0.04 + (H * 0.82) * fill;
    const p = [new THREE.Vector2(0, 0.02)];
    const n = 30;
    for (let i = 1; i <= n; i++) {
      const y = 0.02 + (top - 0.02) * (i / n);
      p.push(new THREE.Vector2(bulbR(y) * 0.94, y));
    }
    // funil (depressão no centro)
    const rTop = bulbR(top) * 0.94;
    p.push(new THREE.Vector2(rTop * 0.5, top - 0.08 * fill));
    p.push(new THREE.Vector2(0, top - 0.18 * Math.min(fill * 3, 1)));
    return new THREE.LatheGeometry(p, 48);
  }
  // areia de baixo: monte cônico
  function sandBottom(fill) {
    const base = -H + 0.06;
    const level = base + (H * 0.45) * fill;
    const p = [new THREE.Vector2(0, base)];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const y = base + (level - base) * (i / n);
      p.push(new THREE.Vector2(bulbR(y) * 0.94, y));
    }
    p.push(new THREE.Vector2(0, level + 0.22 * Math.min(fill * 2.2, 1)));
    return new THREE.LatheGeometry(p, 48);
  }
  const topSand = new THREE.Mesh(sandTop(1), sandMat);
  const botSand = new THREE.Mesh(sandBottom(0.001), sandMat);
  root.add(topSand, botSand);

  // fio de areia caindo
  const streamGeo = new THREE.CylinderGeometry(0.012, 0.016, 1, 8, 1, true);
  streamGeo.translate(0, -0.5, 0);
  const stream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ color: '#f0c27a', emissive: '#6b4310', roughness: 1 }));
  root.add(stream);
  // grãos (partículas)
  const N = 160;
  const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 6, 4), sandMat, N);
  const gData = Array.from({ length: N }, () => ({ y: Math.random(), x: (Math.random() - 0.5) * 0.04, z: (Math.random() - 0.5) * 0.04, v: 0.5 + Math.random() }));
  root.add(grains);
  const dummy = new THREE.Object3D();

  let fill = 0, shown = 0;
  const mouse = { x: 0, y: 0 };            // suavizado a partir do tilt (mouse ou giroscópio)

  // pose de abertura e pose de mergulho (dentro do bulbo inferior)
  const camStart = new THREE.Vector3(0, 0.3, 9);
  let liftY = 0; // deslocamento vertical da imagem em telas em pé (fração da altura)
  const camDive = new THREE.Vector3(0, -0.3, 0.3);
  const lookStart = new THREE.Vector3(0, 0, 0);
  const lookDive = new THREE.Vector3(0, -0.62, -0.15);
  const tmpLook = new THREE.Vector3();

  // ---------- modelo 3D (substitui a versão em código quando carrega) ----------
  let glb = null;
  loadModel().then((m) => {
    if (!m) { root.visible = true; return; }
    glb = m;
    scene.add(m.group);
    camDive.copy(m.camDive);
    lookDive.copy(m.lookDive);
  });

  // plano de corte horizontal: mostra só a areia abaixo de "constant" (y em mundo)
  renderer.localClippingEnabled = true;
  function clip(mesh) {
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    mesh.material.clippingPlanes = [plane];
    mesh.material.clipShadows = true;
    mesh.material.side = THREE.DoubleSide; // o corte mostra o interior, sem buraco visível
    return plane;
  }

  async function loadModel() {
    try {
      const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
      const group = new THREE.Group();
      const model = gltf.scene;
      group.add(model);
      // normaliza: altura MODEL_HEIGHT, centrada na origem
      model.updateMatrixWorld(true);
      let box = new THREE.Box3().setFromObject(model);
      model.scale.multiplyScalar(MODEL_HEIGHT / box.getSize(new THREE.Vector3()).y);
      model.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(model);
      model.position.sub(box.getCenter(new THREE.Vector3()));
      group.updateMatrixWorld(true);

      // materiais: vidro com transmissão, latão polido, areia fosca
      const sandM = new THREE.MeshStandardMaterial({ color: '#e3b46a', roughness: 0.95 });
      model.traverse((o) => {
        if (!o.isMesh) return;
        const n = o.material.name || '';
        if (o.name === PARTS.glass) { o.material = glass; o.renderOrder = 2; }
        else if (/gold/i.test(n)) o.material = brass;
        else if (/sand/i.test(n)) { if (o.material.map) { sandM.map = o.material.map; sandM.color.set('#f0c27a'); } o.material = sandM.clone(); }
      });

      // cada areia ganha um pivô na base, para "encher" e "esvaziar" pela escala Y
      const pivotAtBottom = (mesh) => {
        if (!mesh) return null;
        const b = new THREE.Box3().setFromObject(mesh);
        const c = b.getCenter(new THREE.Vector3());
        const pv = new THREE.Group();
        group.add(pv);
        pv.position.set(c.x, b.min.y, c.z);
        pv.updateMatrixWorld(true);
        pv.attach(mesh);
        return { pivot: pv, box: b };
      };
      const topMesh = model.getObjectByName(PARTS.top), pileMesh = model.getObjectByName(PARTS.pile);
      const top = pivotAtBottom(topMesh);
      const pile = pivotAtBottom(pileMesh);
      const stream = model.getObjectByName(PARTS.stream);
      if (!top || !pile) throw new Error('malhas de areia não encontradas');

      // câmera do mergulho: logo acima do monte de areia de baixo
      const pc = pile.box.getCenter(new THREE.Vector3());
      const pileTopY = pile.box.max.y;
      // ângulo do vão entre duas colunas (para o mergulho não bater numa coluna)
      const rodAngles = [];
      model.traverse((o) => {
        if (o.isMesh && o.material === brass) {
          const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
          if (sz.y > MODEL_HEIGHT * 0.6 && Math.hypot(c.x, c.z) > 0.05) rodAngles.push(Math.atan2(c.x, c.z));
        }
      });
      rodAngles.sort((a, b) => a - b);
      let gap = 0;
      if (rodAngles.length > 1) gap = (rodAngles[0] + rodAngles[1]) / 2;
      return {
        group, stream, diveYaw: -gap,
        top: { mesh: topMesh, box: top.box, plane: clip(topMesh) },
        pile: { mesh: pileMesh, box: pile.box, plane: clip(pileMesh) },
        camDive: new THREE.Vector3(pc.x, pileTopY + 0.28, pc.z + 0.32),
        lookDive: new THREE.Vector3(pc.x, pileTopY - 0.2, pc.z - 0.2),
      };
    } catch (e) {
      console.warn('Ampulheta: modelo indisponível, usando a versão em código.', e);
      return null;
    }
  }

  return {
    scene, camera,
    setProgress(p) { fill = p; },
    update(dt, t, dive) {
      // suaviza a areia
      shown += (fill - shown) * Math.min(dt * 4, 1);
      topSand.geometry.dispose(); topSand.geometry = sandTop(Math.max(1 - shown, 0.0001));
      botSand.geometry.dispose(); botSand.geometry = sandBottom(Math.max(shown, 0.001));
      const flowing = shown < 0.995;
      const pileTop = -H + 0.06 + H * 0.45 * shown + 0.22 * Math.min(shown * 2.2, 1);
      stream.visible = flowing;
      stream.scale.y = Math.max(0.01, -pileTop);
      grains.visible = flowing;
      for (let i = 0; i < N; i++) {
        const g = gData[i];
        g.y = (g.y + dt * g.v * 0.9) % 1;
        dummy.position.set(g.x * g.y * 3, -g.y * (-pileTop), g.z * g.y * 3);
        dummy.updateMatrix();
        grains.setMatrixAt(i, dummy.matrix);
      }
      grains.instanceMatrix.needsUpdate = true;

      // modelo 3D: esvazia a areia de cima e enche o monte de baixo
      if (glb) {
        // a superfície de cima desce; o monte de baixo sobe (sempre dentro do vidro)
        const tb = glb.top.box, pb = glb.pile.box;
        glb.top.plane.constant = tb.min.y + (tb.max.y - tb.min.y) * Math.sqrt(1 - shown); // bulbo largo em cima: desce devagar no início
        glb.top.mesh.visible = shown < 0.995;
        glb.pile.plane.constant = pb.min.y + (pb.max.y - pb.min.y) * Math.pow(shown, 0.75);
        glb.pile.mesh.visible = shown > 0.005;
        if (glb.stream) glb.stream.visible = flowing;
      }

      // rotação lenta + parallax do mouse
      const spin = glb ? glb.group : root;
      const ed = dive * dive * (3 - 2 * dive);
      if (glb) {
        // gira livre e, no mergulho, alinha um vão entre colunas com a câmera
        const free = t * 0.25;
        const target = glb.diveYaw + Math.PI * 2 * Math.round((free - glb.diveYaw) / (Math.PI * 2));
        spin.rotation.y = free + (target - free) * Math.min(ed * 1.6, 1);
      } else {
        spin.rotation.y = t * 0.25 * (1 - dive);
      }
      spin.rotation.z = Math.sin(t * 0.6) * 0.02 * (1 - dive);

      // mergulho controlado pelo scroll
      const e = dive * dive * (3 - 2 * dive);
      camera.position.lerpVectors(camStart, camDive, e);
      mouse.x += (tilt.x - mouse.x) * 0.08;
      mouse.y += (tilt.y - mouse.y) * 0.08;
      camera.position.x += mouse.x * 0.6 * (1 - e);
      camera.position.y += -mouse.y * 0.4 * (1 - e);
      tmpLook.lerpVectors(lookStart, lookDive, e);
      camera.lookAt(tmpLook);
      camera.fov = 32 + e * 28;
      // celular em pé: a ampulheta sobe na tela para o texto da abertura caber embaixo; volta ao centro no mergulho
      if (liftY > 0) { const W = 1000 * camera.aspect; camera.setViewOffset(W, 1000, 0, liftY * 1000 * (1 - e), W, 1000); }
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    resize(aspect) {
      camera.aspect = aspect;
      // em telas estreitas, recua a câmera para caber a ampulheta
      camStart.z = aspect < 1 ? 9 / Math.max(aspect, 0.45) * (aspect < 0.8 ? 0.95 : 0.8) : 9;
      liftY = aspect < 0.8 ? 0.21 : 0;
      camera.updateProjectionMatrix();
    },
  };
}
