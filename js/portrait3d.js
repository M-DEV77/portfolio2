// ============================================================
//  Foto de perfil dentro do portal egípcio 3D (models/portalfoto2.glb)
//  A foto é aplicada no painel recuado do portal (malha "3DGeom-4").
//  O portal balança seguindo o mouse (computador) ou o giroscópio (celular).
// ============================================================
import * as THREE from 'three';
import { tilt } from './tilt.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_URL = 'models/portalfoto2.glb';
const DOOR_MESH = '3DGeom-4'; // painel recuado no centro do portal, onde entra a foto

// carrega a foto e recorta no formato da porta (como background-size: cover)
function photoTexture(url, aspect) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const H = 1024, W = Math.round(H * aspect);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const s = Math.max(W / img.width, H / img.height);
      const w = img.width * s, h = img.height * s;
      g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      // vinheta suave para "assentar" a foto na pedra
      const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,15,0,0.45)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      resolve(t);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function createPortrait3D(container, photoURL) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff1d6', '#7a5228', 1.6));
  const key = new THREE.DirectionalLight('#ffd9a0', 2.2);
  key.position.set(2.5, 3, 4);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);

  // ---------- modelo ----------
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  const model = gltf.scene;
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  // normaliza: centraliza e deixa com 2 unidades de largura
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = 2 / size.x;
  model.scale.multiplyScalar(s);
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  model.position.sub(box.getCenter(new THREE.Vector3()));
  model.updateMatrixWorld(true);

  // ---------- foto na porta ----------
  const door = model.getObjectByName(DOOR_MESH);
  if (door) {
    const db = new THREE.Box3().setFromObject(door);
    const ds = db.getSize(new THREE.Vector3());
    const dc = db.getCenter(new THREE.Vector3());
    const tex = await photoTexture(photoURL, ds.x / ds.y);
    if (tex) {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(ds.x, ds.y),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0 }),
      );
      plane.position.set(dc.x, dc.y, db.max.z + 0.004);
      pivot.add(plane);
    }
  }

  // enquadra o portal inteiro
  const fit = () => {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const full = new THREE.Box3().setFromObject(pivot).getSize(new THREE.Vector3());
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distH = (full.y / 2) / Math.tan(vFov / 2);
    const distW = (full.x / 2) / (Math.tan(vFov / 2) * camera.aspect);
    camera.position.set(0, 0, Math.max(distH, distW) * 1.12);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  renderer.domElement.className = 'portrait-canvas';
  container.appendChild(renderer.domElement);
  fit();
  new ResizeObserver(fit).observe(container);

  // ---------- animação ----------
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let active = false, intro = 0;
  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (!active) return;
    intro = Math.min(intro + dt * 0.8, 1);
    const e = 1 - Math.pow(1 - intro, 3);
    mouse.sx += (tilt.x - mouse.sx) * dt * 3;
    mouse.sy += (tilt.y - mouse.sy) * dt * 3;
    pivot.rotation.y = mouse.sx * 0.5 + Math.sin(t * 0.6) * 0.04 + (1 - e) * -0.6;
    pivot.rotation.x = mouse.sy * 0.25;
    // profundidade: o portal também desliza um pouco, e a foto recuada dentro dele parece mais funda
    pivot.position.set(mouse.sx * 0.12, Math.sin(t * 0.9) * 0.02 - mouse.sy * 0.06, 0);
    renderer.render(scene, camera);
  }
  loop();

  return {
    setActive(v) {
      if (v && !active) intro = 0; // replay da entrada a cada visita à home
      active = v;
    },
  };
}
