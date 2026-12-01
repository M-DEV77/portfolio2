// ============================================================
//  Pergaminho 3D atrás do texto da home.
//  O papiro aberto tem exatamente o tamanho da caixa de texto
//  (.papyrus-body); os rolos ficam acima e abaixo dela.
// ============================================================
import * as THREE from 'three';
import { loadScrollTemplate, buildScroll } from './scroll3d.js';

export async function createHomeScroll(article, body) {
  const tpl = await loadScrollTemplate();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = 'scroll-canvas';
  article.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff3dc', '#8a5a2b', 2.0));
  const key = new THREE.DirectionalLight('#ffe0b0', 1.6);
  key.position.set(-300, 500, 900);
  scene.add(key);

  // câmera ortográfica: 1 unidade = 1 pixel de tela
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  camera.position.z = 1000;

  let scroll = null;
  const holder = new THREE.Group();
  scene.add(holder);

  function rebuild() {
    const bw = body.offsetWidth, bh = body.offsetHeight;
    const cw = renderer.domElement.clientWidth, ch = renderer.domElement.clientHeight;
    if (!bw || !bh || !cw || !ch) return;
    renderer.setSize(cw, ch, false);
    Object.assign(camera, { left: -cw / 2, right: cw / 2, top: ch / 2, bottom: -ch / 2 });
    camera.updateProjectionMatrix();
    if (scroll) { holder.remove(scroll); scroll.traverse((o) => o.geometry?.dispose()); }
    scroll = buildScroll(tpl, bw, bh);
    holder.add(scroll);
    // centro da caixa de texto em relação ao centro do canvas
    const cr = renderer.domElement.getBoundingClientRect(), br = body.getBoundingClientRect();
    holder.position.set((br.left + br.width / 2) - (cr.left + cr.width / 2), -((br.top + br.height / 2) - (cr.top + cr.height / 2)), 0);
  }
  new ResizeObserver(rebuild).observe(body);
  rebuild();

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });
  let active = false;
  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (!active) return;
    mouse.sx += (mouse.x - mouse.sx) * dt * 3;
    mouse.sy += (mouse.y - mouse.sy) * dt * 3;
    // inclinação pequena: o texto HTML fica plano por cima, então pouco giro
    holder.rotation.y = mouse.sx * 0.06;
    holder.rotation.x = mouse.sy * 0.04 + Math.sin(t * 0.8) * 0.005;
    renderer.render(scene, camera);
  })();

  return { setActive(v) { if (v && !active) rebuild(); active = v; } };
}
