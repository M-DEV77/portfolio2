// ============================================================
//  Escaravelho 3D dourado fixo na tela: botão do WhatsApp
//  (models/escaravelho.glb, metal com reflexos de ambiente)
// ============================================================
import * as THREE from 'three';
import { tilt } from './tilt.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export async function createScarabButton(link) {
  const canvasBox = link.querySelector('.scarab-3d');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  canvasBox.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // reflexos do metal: ambiente de estúdio pré-filtrado
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight('#ffd9a0', 2.5);
  key.position.set(2, 3, 4);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 9);

  // ---------- modelo ----------
  const gltf = await new GLTFLoader().loadAsync('models/escaravelho.glb');
  let geo = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry.clone(); });
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  // centraliza; o arquivo vem deitado no plano XY com o casco para +z (de frente para a câmera)
  geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
  const s = 3.2 / (b.max.y - b.min.y);
  geo.scale(s, s, s);
  const gold = new THREE.MeshPhysicalMaterial({
    color: '#e8b04a', metalness: 1, roughness: 0.22,
    clearcoat: 0.6, clearcoatRoughness: 0.15,
  });
  const scarab = new THREE.Mesh(geo, gold);
  const pivot = new THREE.Group();
  pivot.add(scarab);
  scene.add(pivot);

  const fit = () => {
    const w = canvasBox.clientWidth, h = canvasBox.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  fit();
  new ResizeObserver(fit).observe(canvasBox);

  // ---------- animação: flutua e gira devagar; ao passar o mouse, gira mais rápido e brilha ----------
  let hover = 0, hoverTarget = 0, spin = 0, tx = 0, ty = 0;
  link.addEventListener('pointerenter', () => { hoverTarget = 1; });
  link.addEventListener('pointerleave', () => { hoverTarget = 0; });
  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    hover += (hoverTarget - hover) * Math.min(dt * 6, 1);
    spin += dt * (0.5 + hover * 2.5);
    tx += (tilt.x - tx) * Math.min(dt * 4, 1); ty += (tilt.y - ty) * Math.min(dt * 4, 1);
    pivot.rotation.set(-0.55 + Math.sin(t * 1.2) * 0.08 + ty * 0.5, Math.sin(spin) * 0.6 + tx * 0.9, Math.sin(t * 0.7) * 0.06);
    pivot.position.y = Math.sin(t * 1.6) * 0.12;
    pivot.scale.setScalar(1 + hover * 0.08);
    gold.emissive.set('#5a3a08').multiplyScalar(hover * 0.6);
    renderer.render(scene, camera);
  })();
}
