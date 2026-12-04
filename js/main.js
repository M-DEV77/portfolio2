// ============================================================
//  Portfólio Motion — orquestração
//  01 ampulheta (loader) → 02 deserto/home → 03 estela (sobre)
//  → 04 parede direita (empresa) → 05 pedra esquerda (skills)
//  → 06 teto (projetos) → 07 livro (certificados) → 08 contato
// ============================================================
import * as THREE from 'three';
import { tilt } from './tilt.js';
import { Q, TIER } from './quality.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { CONTENT } from './content.js';
import { createHourglass } from './hourglass.js';
import { papyrusCanvas } from './textures.js';

const $ = (s) => document.querySelector(s);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const ease = (t) => t * t * (3 - 2 * t);
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- renderer ----------
const canvas = $('#webgl');
// qualidade por dispositivo (js/quality.js): celular e tablet renderizam com menos pixels e sem antialiasing
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = Q.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

const hg = createHourglass(renderer);
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(hg.scene, hg.camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth * Q.bloomScale, innerHeight * Q.bloomScale), 0.45, 0.6, 0.82);
// o composer redimensiona o brilho junto com a tela: aplica a escala do dispositivo (meia resolução no celular)
{ const setSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => setSize(Math.round(w * Q.bloomScale), Math.round(h * Q.bloomScale)); }
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const cssRenderer = new CSS3DRenderer({ element: $('#css3d') });
cssRenderer.setSize(innerWidth, innerHeight);
const cssScene = new THREE.Scene();

// ---------- câmera do mundo ----------
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 2000);
camera.rotation.order = 'YXZ';

// ---------- conteúdo da home ----------
const P = CONTENT.profile;
// links e imagens vindos do painel: só http(s), mailto, tel, âncora ou caminho do próprio site
const safeUrl = (u) => (/^(https?:|mailto:|tel:|#|\/|uploads\/|img\/)/i.test(String(u || '').trim()) ? String(u).trim() : '#');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#introName').textContent = P.name;
// o nome da abertura diminui até a palavra mais longa caber na largura (nomes longos / celular)
function fitIntroTitle() {
  fitText($('#introName'));
  const h = $('#homeBody h2');
  if (h) fitText(h, 18);
}
// diminui a fonte até a palavra mais longa caber na largura do elemento
function fitText(el, min = 20) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && size > min) {
    size -= 2;
    el.style.fontSize = `${size}px`;
  }
}
fitIntroTitle();
document.fonts.ready.then(fitIntroTitle);
addEventListener('resize', fitIntroTitle);
$('#introRole').textContent = P.role;
document.documentElement.style.setProperty('--papyrus', `url(${papyrusCanvas(900, 1200, true).toDataURL('image/jpeg', 0.85)})`);
const initials = P.name.split(' ').map((w) => w[0]).slice(0, 2).join('');
const photoURL = P.photo || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'><defs><radialGradient id='g' cx='50%' cy='35%' r='75%'><stop offset='0' stop-color='#3a2a1c'/><stop offset='1' stop-color='#0e0906'/></radialGradient></defs><rect width='300' height='400' fill='url(#g)'/><circle cx='150' cy='160' r='62' fill='#c99a4c' opacity='.85'/><path d='M40 400c10-90 60-130 110-130s100 40 110 130z' fill='#c99a4c' opacity='.85'/><text x='150' y='178' font-family='Cinzel,serif' font-size='52' font-weight='700' text-anchor='middle' fill='#2a1a0c'>${initials}</text></svg>`)}`;
// pergaminho 3D atrás do texto da home (se carregar, substitui os rolos em CSS)
let homeScroll = null;
// botão do WhatsApp (ícone em SVG no tema do site; leve, sem 3D)
$('#whats').href = `https://wa.me/${String(P.whatsapp || '').replace(/\D/g, '')}?text=${encodeURIComponent(P.whatsappMsg || '')}`;
import('./homeScroll3d.js').then(({ createHomeScroll }) => {
  $('#homePapyrus').classList.add('has-3d');
  return createHomeScroll($('#homePapyrus'), $('#homeBody'));
}).then((h) => { homeScroll = h; })
  .catch((e) => { $('#homePapyrus').classList.remove('has-3d'); console.warn('Pergaminho 3D da home indisponível.', e); });
$('#homeBody').innerHTML = `
  <p class="glyph-kicker"><i class="hg" aria-hidden="true">𓋹</i><span>Pergaminho de apresentação</span><i class="hg" aria-hidden="true">𓋹</i></p>
  <div class="name-row">
    <div class="cartouche-photo" role="img" aria-label="Foto de ${esc(P.name)}" style="background-image:url(&quot;${photoURL}&quot;)"></div>
    <h2>${P.name}</h2>
  </div>
  <p class="role">${P.role}</p>
  <p class="glyph-rule" aria-hidden="true">𓂀 𓆣 𓇳 𓆣 𓂀</p>
  <p>${P.tagline}</p>
  <dl class="glyph-list">
    <dt><i class="hg" aria-hidden="true">𓊖</i>Local</dt><dd>${P.location}</dd>
    <dt><i class="hg" aria-hidden="true">𓏞</i>E-mail</dt><dd>${P.email}</dd>
    <dt><i class="hg" aria-hidden="true">𓅓</i>Fone</dt><dd>${P.phone}</dd>
  </dl>
  <div class="socials">${P.socials.map((s) => `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('')}</div>
  ${(CONTENT.documents || []).filter((d) => d.file).length ? `<div class="docs">${CONTENT.documents.filter((d) => d.file).map((d) => `<a class="doc" href="${safeUrl(d.file)}" target="_blank" rel="noopener"><i class="hg" aria-hidden="true">𓏞</i>${esc(d.title || 'Portfólio (PDF)')}</a>`).join('')}</div>` : ''}`;
// o nome no pergaminho também se ajusta quando a caixa muda de largura (ex.: ao entrar o pergaminho 3D)
new ResizeObserver(() => fitText($('#homeBody h2'), 18)).observe($('#homeBody'));
setTimeout(() => innerScroll($('#homeBody')));

// ---------- painéis (HTML que vai para dentro do 3D) ----------
const C = CONTENT;
const panelHTML = {
  about: `<div class="panel p-about carved"><div class="stagger">
      <p class="kicker">03 · ${C.about.title}</p>
      <h3>${P.name}</h3>
      <p class="lead">${C.about.text}</p>
      <ul class="timeline">${C.about.timeline.map((t) => `<li><span class="yr">${t.year}</span><div><b>${t.title}</b><span>${t.desc}</span></div></li>`).join('')}</ul>
    </div></div>`,
  company: `<div class="panel p-company ink"><div class="stagger">
      <p class="kicker">04 · ${C.company.subtitle}</p>
      <h3>${C.company.title}</h3>
      ${C.company.paragraphs.map((p) => `<p>${p}</p>`).join('')}
      <div class="stats">${C.company.stats.map((s) => `<div><strong>${s.value}</strong><span>${s.label}</span></div>`).join('')}</div>
    </div></div>`,
  skills: `<div class="panel p-skills carved"><div class="stagger">
      <p class="kicker">05 · Talhado na pedra</p>
      <h3>${C.skills.title}</h3>
      ${C.skills.list.map((s) => `<div class="skill"><div class="skill-head"><span>${s.name}</span><span>${s.level}%</span></div><div class="bar"><i style="--v:${s.level}%"></i></div></div>`).join('')}
      <div class="tools">${C.skills.tools.map((t) => `<span>${t}</span>`).join('')}</div>
    </div></div>`,
  projects: `<div class="panel p-projects carved"><div class="stagger">
      <p class="kicker">06 · Escrito nas estrelas</p>
      <h3>${C.projects.title}</h3>
      <div class="cards">${C.projects.list.map((p) => `<a class="card" href="${safeUrl(p.url)}" target="_blank" rel="noopener"><div class="thumb${p.image ? ' has-img' : ''}" style="--c:${esc(p.color || '#8a5a2b')}${p.image ? `;background-image:url('${safeUrl(p.image)}')` : ''}"></div><b>${esc(p.title)}</b><span>${esc(p.category)} · ${esc(p.year)}</span></a>`).join('')}</div>
    </div></div>`,
  contact: `<div class="panel p-contact"><div class="stagger">
      <h3>${C.contact.title}</h3>
      <p class="sub">${C.contact.subtitle}</p>
      <form id="contactForm">
        <label>Nome<input name="nome" required autocomplete="name"></label>
        <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
        <label class="full">Mensagem<textarea name="msg" rows="3" required></textarea></label>
        <button type="submit">Enviar ✦</button>
        <p class="sent" id="sent"></p>
      </form>
    </div></div>`,
};

// ---------- linha do tempo do scroll ----------
// Cada pose: p = posição da câmera, t = para onde olha. "hold" = parada com conteúdo.
const POSES = {
  high:     { p: [0, 42, 135],      t: [0, 0, 40] },
  home:     { p: [0, 6, 88],        t: [0, 26, -120] },
  approach: { p: [0.5, 3.2, -25],   t: [1.5, 4, -80] },
  about:    { p: [0.99, 2.35, -57.57], t: [3.85, 1.95, -67.2] },
  door:     { p: [0, 1.75, -70.5],  t: [0, 1.85, -100] },
  inside:   { p: [0, 1.7, -84],     t: [0, 1.7, -100] },
  company:  { p: [-0.4, 1.8, -87],  t: [2.2, 2.0, -87] },
  walk1:    { p: [0, 1.7, -88.6],   t: [0, 1.7, -110] },
  skills:   { p: [0.4, 1.8, -90],   t: [-2.2, 2.0, -90] },
  walk2:    { p: [0, 1.7, -93],     t: [0, 1.9, -110] },
  projects: { p: [0.6, 2.4, -121], t: [6, 2.3, -121] },
  walk3:    { p: [0, 1.7, -101],    t: [0, 1.75, -120] },
  hallIn:   { p: [0, 1.85, -114.5], t: [0, 3.2, -135] },
  certs:    { p: [0, 2.2, -130.6], t: [0, 1.12, -132.2] }, // fechado nas páginas
  turn:     { p: [-0.8, 2.1, -124.5], t: [-4.5, 1.9, -120.5] },
  contact:  { p: [-2.55, 2.35, -120], t: [-5.3, 1.8, -120] },
};
// trajeto: travel (com waypoints) → hold (seção)
const ROUTE = [
  { dive: 130 },
  { travel: ['high', 'home'], len: 110 },
  { hold: 'home', len: 110, label: 'Início' },
  { travel: ['home', 'approach', 'about'], len: 170 },
  { hold: 'about', len: 120, label: 'Sobre' },
  { travel: ['about', 'door', 'inside', 'company'], len: 170 },
  { hold: 'company', len: 110, label: 'Empresa' },
  { travel: ['company', 'walk1', 'skills'], len: 85 },
  { hold: 'skills', len: 110, label: 'Skills' },
  { travel: ['skills', 'walk2', 'walk3', 'hallIn', 'projects'], len: 190 },
  { hold: 'projects', len: 110, label: 'Projetos' },
  { travel: ['projects', 'certs'], len: 90 },
  { hold: 'certs', len: 130, label: 'Certificados' },
  { travel: ['certs', 'turn', 'contact'], len: 80 },
  { hold: 'contact', len: 120, label: 'Contato' },
];

// converte pose em yaw/pitch
function angles(pose) {
  const dx = pose.t[0] - pose.p[0], dy = pose.t[1] - pose.p[1], dz = pose.t[2] - pose.p[2];
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
for (const k in POSES) Object.assign(POSES[k], angles(POSES[k]));

let acc = 0;
for (const seg of ROUTE) {
  seg.len = seg.len ?? seg.dive;
  seg.start = acc; acc += seg.len; seg.end = acc;
  if (seg.travel) {
    seg.curve = new THREE.CatmullRomCurve3(seg.travel.map((k) => new THREE.Vector3(...POSES[k].p)), false, 'centripetal');
    // desenrola o yaw para girar pelo caminho mais curto
    seg.yaws = []; let prev = null;
    for (const k of seg.travel) {
      let y = POSES[k].yaw;
      if (prev !== null) { while (y - prev > Math.PI) y -= Math.PI * 2; while (y - prev < -Math.PI) y += Math.PI * 2; }
      seg.yaws.push(y); prev = y;
    }
    seg.pitches = seg.travel.map((k) => POSES[k].pitch);
    seg.walk = seg.travel.some((k) => POSES[k].p[2] < -80);
  }
}
const TOTAL = acc; // em "vh"
$('#scroller').style.height = `${TOTAL + 100}vh`;

// ---------- navegação ----------
const holds = ROUTE.filter((s) => s.hold);
const nav = $('#nav');
holds.forEach((h) => {
  const b = document.createElement('button');
  b.innerHTML = `<span>${h.label}</span><i></i>`;
  b.addEventListener('click', () => scrollToU(h.start + h.len / 2));
  h.btn = b;
  nav.appendChild(b);
});
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
const uToY = (u) => (u / TOTAL) * maxScroll();
function scrollToU(u) { scrollTo({ top: uToY(u), behavior: 'smooth' }); }

// ---------- estado ----------
let uTarget = 0, u = 0;
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('scroll', () => {
  if (window.__lock) return; // só para testes
  uTarget = (scrollY / Math.max(maxScroll(), 1)) * TOTAL;
  lastScroll = performance.now();
  wake();
  snapped = false;
}, { passive: true });

// encaixe suave na parada mais próxima quando o usuário para de rolar
let lastScroll = 0, snapped = true;
function maybeSnap(now) {
  if (snapped || now - lastScroll < 850 || !loaded) return;
  snapped = true;
  let best = null, bd = Infinity;
  for (const h of holds) {
    const lo = h.start + h.len * 0.15, hi = h.end - h.len * 0.15;
    if (uTarget >= lo && uTarget <= hi) return; // já está numa parada
    const c = uTarget < lo ? lo : hi;
    const d = Math.abs(c - uTarget);
    if (d < bd) { bd = d; best = c; }
  }
  if (best !== null && bd < 70) scrollToU(best);
}

// ---------- montagem assíncrona do mundo (loader real) ----------
let world = null, book = null, loaded = false, buildP = 0.05;
const t0 = performance.now();
const MIN_LOAD = 3800; // ms — tempo mínimo para a areia escorrer

const panels = {};
const candle = new THREE.Group();
let candleLight, candleFlame;

async function build() {
  await document.fonts.ready;
  await Promise.all(['700 40px Cinzel', 'italic 26px "Cormorant Garamond"', '700 40px "Cormorant Garamond"'].map((f) => document.fonts.load(f)));
  buildP = 0.25;
  await frame();
  const { createWorld, makeFlameTexture } = await import('./world.js');
  const { createBook } = await import('./book.js');
  buildP = 0.4; await frame();
  world = createWorld();
  // reflexos de estúdio para o metal das criaturas do salão (só nelas, o resto da cena não muda)
  {
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const pmrem = new THREE.PMREMGenerator(renderer);
    world.guardianMat.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    world.guardianMat.needsUpdate = true;
  }
  buildP = 0.7; await frame();

  // livro no púlpito
  book = createBook(CONTENT.certificates, P.name);
  const a = world.anchors.book;
  const outer = new THREE.Group(); outer.position.copy(a.pos); outer.rotation.z = a.tilt;
  const inner = new THREE.Group(); inner.rotation.y = -Math.PI / 2;
  inner.add(book.group); outer.add(inner); a.parent.add(outer);
  book.group.scale.setScalar(1.05);

  // vela presa à câmera
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.15, 16), new THREE.MeshStandardMaterial({ color: '#efe2c4', roughness: 0.6, emissive: '#3a2008', emissiveIntensity: 0.4 }));
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.015, 24), new THREE.MeshStandardMaterial({ color: '#c99a4c', metalness: 1, roughness: 0.35 }));
  dish.position.y = -0.08;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16), dish.material);
  handle.position.set(0.075, -0.08, 0); handle.rotation.x = Math.PI / 2;
  candleFlame = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeFlameTexture(), color: '#c88a40', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  candleFlame.scale.set(0.035, 0.07, 1); candleFlame.position.y = 0.105;
  candleLight = new THREE.PointLight('#ff9a40', 0, 14, 1.4);
  candleLight.position.set(0, 0.14, 0.02);
  candle.add(wax, dish, handle, candleFlame, candleLight);
  candle.position.set(0.3, -0.3, -0.6);
  camera.add(candle);
  world.scene.add(camera);

  // painéis CSS3D presos às âncoras do mundo
  world.scene.updateMatrixWorld(true);
  const holder = $('#panels');
  for (const key of ['about', 'company', 'skills', 'projects', 'contact']) {
    holder.innerHTML = panelHTML[key];
    const el = holder.firstElementChild;
    // altura máxima do painel dentro da sua superfície (px do painel); o excesso rola por dentro
    if (PANEL_MAX_H[key]) {
      el.classList.add('scrollable');
      el.style.setProperty('--maxh', `${PANEL_MAX_H[key]}px`);
      el.insertAdjacentHTML('beforeend', `<button class="fs-btn" type="button" data-read="${key}" aria-label="Abrir em tela cheia" title="Tela cheia">⛶</button>`);
      innerScroll(el.querySelector('.stagger'));
    }
    const obj = new CSS3DObject(el);
    const anc = world.anchors[key];
    const m = anc.obj.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(anc.local));
    m.decompose(obj.position, obj.quaternion, new THREE.Vector3());
    const px = parseFloat(getComputedStyle(el).width) || 760;
    obj.scale.setScalar(anc.width / px);
    cssScene.add(obj);
    panels[key] = { el, obj };
  }
  holder.remove();
  setupContactForm();
  buildP = 0.9; await frame();

  // pré-compila shaders para não travar na transição
  renderer.compile(world.scene, camera);
  buildP = 1;
}
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

function setupContactForm() {
  const f = panels.contact.el.querySelector('#contactForm');
  const sent = panels.contact.el.querySelector('#sent');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const body = `${d.get('msg')}\n\n— ${d.get('nome')} (${d.get('email')})`;
    sent.textContent = 'Seu papiro foi selado! Abrindo seu aplicativo de e-mail…';
    location.href = `mailto:${P.email}?subject=${encodeURIComponent('Contato pelo portfólio — ' + d.get('nome'))}&body=${encodeURIComponent(body)}`;
  });
}

// ---------- celular em pé: enquadrar o painel inteiro ----------
// No computador cada parada tem um enquadramento "de cinema" (ex.: o Sobre de lado, com as estátuas atrás).
// Em tela estreita esse ângulo corta o painel, então a câmera gira até o centro dele e ajusta a distância.
const AIM_KEYS = ['about', 'company', 'skills', 'projects', 'contact'];
const aimM = new THREE.Matrix4(), aimQ = new THREE.Quaternion(), aimDir = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function aimAtPanelPortrait() {
  for (const key of AIM_KEYS) {
    const p = panels[key];
    if (!p) continue;
    const w = sectionWeight(key, u);
    if (w < 0.001) continue;
    const e = w * w * (3 - 2 * w);
    const center = p.obj.position;
    // largura do painel no mundo e distância mínima para caber na largura da tela (com folga)
    const halfW = (world.anchors[key].width || 2) / 2;
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect);
    const need = (halfW / Math.tan(hfov / 2)) * 1.28; // folga para a navegação lateral
    aimDir.subVectors(camera.position, center);
    const dist = aimDir.length();
    // aproxima ou recua até o painel ocupar ~78% da largura da tela
    camera.position.addScaledVector(aimDir.normalize(), (need - dist) * e);
    aimM.lookAt(camera.position, center, UP);
    aimQ.setFromRotationMatrix(aimM);
    camera.quaternion.slerp(aimQ, e);
  }
}

// iPhone ignora o bloqueio de zoom da meta viewport: bloqueia o gesto de pinça
addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- modo imersão ----------
// Sem tocar/clicar/rolar/teclar por alguns segundos (configurável no painel → Imersão), os textos saem de cena
// e a câmera vira um olhar 360°: no computador pelo mouse (atravessar a tela = uma volta inteira),
// no celular pela orientação do aparelho (girar o corpo e inclinar). Qualquer toque, clique, rolagem ou tecla volta.
const IMM = { enabled: true, idleSeconds: 25, ...(CONTENT.immersion || {}) };
const IMM_DELAY = Math.max(5, Number(IMM.idleSeconds) || 25) * 1000;
const imm = { on: false, w: 0, yaw: 0, pitch: 0, base: null, headAcc: 0, prevHead: null };
const immEuler = new THREE.Euler(0, 0, 0, 'YXZ'), immQ = new THREE.Quaternion();
let lastActivity = performance.now();
const wrap180 = (d) => ((d + 540) % 360) - 180;
function wake() {
  lastActivity = performance.now();
  if (imm.on) {
    imm.on = false;
    document.body.classList.remove('immersive');
    $('#immHint').classList.remove('on');
  }
}
for (const ev of ['wheel', 'pointerdown', 'touchstart', 'keydown']) addEventListener(ev, wake, { passive: true });
function enterImmersion(pose) {
  imm.on = true;
  imm.base = { yaw: pose.yaw, pitch: pose.pitch, mx: tilt.x, head: tilt.heading, tiltPitch: tilt.pitch };
  imm.yaw = pose.yaw; imm.pitch = pose.pitch; imm.headAcc = 0; imm.prevHead = tilt.heading;
  document.body.classList.add('immersive');
  const hint = $('#immHint');
  hint.classList.add('on');
  clearTimeout(enterImmersion.t);
  enterImmersion.t = setTimeout(() => hint.classList.remove('on'), 5000);
}
function updateImmersion(pose, dt, now) {
  if (IMM.enabled !== false && !imm.on && now - lastActivity > IMM_DELAY && !readerOpen && Math.abs(uTarget - u) < 1) enterImmersion(pose);
  imm.w += ((imm.on ? 1 : 0) - imm.w) * (1 - Math.exp(-dt * (imm.on ? 1.2 : 3)));
  if (imm.w < 0.001 || !imm.base) return;
  let yaw, pitch;
  if (tilt.gyro && tilt.heading != null && imm.base.head != null) {
    // celular: bússola acumulada (sem saltos ao passar de 359° para 0°) + inclinação para cima/baixo
    if (imm.prevHead != null) imm.headAcc += wrap180(tilt.heading - imm.prevHead);
    imm.prevHead = tilt.heading;
    yaw = imm.base.yaw + THREE.MathUtils.degToRad(imm.headAcc);
    pitch = imm.base.pitch + THREE.MathUtils.degToRad((tilt.pitch - imm.base.tiltPitch) * 0.9);
  } else {
    // computador: do centro até a borda da tela = meia volta (a tela inteira = 360°)
    yaw = imm.base.yaw - (tilt.x - imm.base.mx) * Math.PI * 2;
    pitch = imm.base.pitch - tilt.y * 1.2;
  }
  pitch = THREE.MathUtils.clamp(pitch, -1.1, 1.1);
  imm.yaw += (yaw - imm.yaw) * (1 - Math.exp(-dt * 5));
  imm.pitch += (pitch - imm.pitch) * (1 - Math.exp(-dt * 5));
  immEuler.set(imm.pitch, imm.yaw, 0);
  immQ.setFromEuler(immEuler);
  camera.quaternion.slerp(immQ, imm.w);
}

// ---------- leitor em tela cheia ----------
// altura máxima de cada painel (px do painel), medida pela superfície onde ele fica
const PANEL_MAX_H = { about: 740, company: 590, skills: 720, projects: 860 };
const reader = $('#reader'), readerBody = $('#readerBody');
let readerOpen = false;
function openReader(key) {
  wake();
  let html, cls;
  if (key === 'home') {
    html = $('#homeBody').innerHTML;
    cls = 'papyrus-body';
  } else {
    const el = panels[key]?.el;
    if (!el) return;
    html = el.querySelector('.stagger').innerHTML;
    cls = [...el.classList].filter((c) => !['panel', 'on', 'live', 'scrollable'].includes(c)).join(' ');
  }
  readerBody.className = `reader-card ${cls}`;
  readerBody.innerHTML = html;
  readerBody.querySelectorAll('[style*="font-size"]').forEach((n) => { n.style.fontSize = ''; });
  readerBody.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  reader.hidden = false;
  readerOpen = true;
  document.body.classList.add('reading');
  reader.querySelector('.reader-scroll').scrollTop = 0;
  // tela cheia de verdade quando o navegador deixa (no iPhone fica só o leitor ocupando a tela)
  reader.requestFullscreen?.().catch(() => {});
  $('#readerBack').focus();
}
function closeReader() {
  if (!readerOpen) return;
  readerOpen = false;
  reader.hidden = true;
  document.body.classList.remove('reading');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$('#readerBack').addEventListener('click', closeReader);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeReader(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) closeReader(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('.fs-btn');
  if (b) { e.preventDefault(); openReader(b.dataset.read); }
});

// rolagem manual dentro dos painéis 3D: o navegador não acerta a rolagem em elementos com transformação 3D.
// Enquanto o texto tem para onde rolar, a roda/toque rola o texto; no fim, volta a mover a câmera.
function innerScroll(box) {
  const canMove = (dy) => (dy > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0);
  box.addEventListener('wheel', (e) => {
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    if (!canMove(dy)) return;
    e.preventDefault();
    box.scrollTop += dy;
  }, { passive: false });
  let lastY = null;
  box.addEventListener('touchstart', (e) => { lastY = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (lastY == null) return;
    const y = e.touches[0].clientY, dy = lastY - y;
    lastY = y;
    if (!canMove(dy)) return;
    e.preventDefault();
    box.scrollTop += dy;
  }, { passive: false });
  box.addEventListener('touchend', () => { lastY = null; });
}

// ---------- livro: controles ----------
const bookUI = $('#bookUI');
function updatePageInfo() {
  if (!book) return;
  const n = CONTENT.certificates.length;
  const s = book.spread;
  $('#pageInfo').textContent = s === 0 ? `1 / ${n}` : `${Math.min(s * 2, n)}–${Math.min(s * 2 + 1, n)} / ${n}`;
  // páginas visíveis: esquerda = verso da folha anterior (2s-1), direita = frente da folha atual (2s)
  const visible = (s === 0 ? [0] : [2 * s - 1, 2 * s]).filter((i) => i >= 0 && i < n);
  $('#pageDocs').innerHTML = visible
    .filter((i) => CONTENT.certificates[i]?.file)
    .map((i) => `<a href="${safeUrl(CONTENT.certificates[i].file)}" target="_blank" rel="noopener" title="${esc(CONTENT.certificates[i].title)}">Abrir ${i + 1} ↗</a>`)
    .join('');
}
$('#nextPage').addEventListener('click', () => { book?.next(); updatePageInfo(); });
$('#prevPage').addEventListener('click', () => { book?.prev(); updatePageInfo(); });
addEventListener('keydown', (e) => {
  if (!bookUI.classList.contains('on')) return;
  if (e.key === 'ArrowRight') { book.next(); updatePageInfo(); }
  if (e.key === 'ArrowLeft') { book.prev(); updatePageInfo(); }
});

// ---------- cálculo da pose da câmera para um "u" ----------
const tmpV = new THREE.Vector3();
// recuo da câmera ao virar a página do livro (metros para trás e para cima)
const BOOK_PULL = { back: 1.2, up: 0.35 };
let bookPull = 0;
function poseAt(uu) {
  const seg = ROUTE.find((s) => uu < s.end) || ROUTE[ROUTE.length - 1];
  const k = clamp01((uu - seg.start) / seg.len);
  const out = { seg, k, pos: new THREE.Vector3(), yaw: 0, pitch: 0, bob: 0 };
  if (seg.dive) { Object.assign(out, { pos: new THREE.Vector3(...POSES.high.p), yaw: POSES.high.yaw, pitch: POSES.high.pitch }); return out; }
  if (seg.hold) {
    const p = POSES[seg.hold];
    // leve "respiração" dentro da parada
    out.pos.set(...p.p);
    const fwd = tmpV.set(...p.t).sub(out.pos).normalize();
    out.pos.addScaledVector(fwd, (k - 0.5) * 0.12);
    out.yaw = p.yaw; out.pitch = p.pitch;
    return out;
  }
  const e = easeIO(k);
  seg.curve.getPoint(e, out.pos);
  const n = seg.travel.length - 1;
  const f = e * n, i = Math.min(Math.floor(f), n - 1), l = ease(f - i);
  out.yaw = THREE.MathUtils.lerp(seg.yaws[i], seg.yaws[i + 1], l);
  out.pitch = THREE.MathUtils.lerp(seg.pitches[i], seg.pitches[i + 1], l);
  if (seg.walk) out.bob = Math.sin(e * seg.curve.getLength() * 2.2) * 0.035 * Math.sin(Math.PI * k);
  return out;
}

// peso de visibilidade de cada seção (1 = na parada)
function sectionWeight(name, uu) {
  const h = holds.find((x) => x.hold === name);
  if (!h) return 0;
  const fadeIn = 30, fadeOut = 30;
  if (uu < h.start - fadeIn || uu > h.end + fadeOut) return 0;
  if (uu < h.start) return ease(1 - (h.start - uu) / fadeIn);
  if (uu > h.end) return ease(1 - (uu - h.end) / fadeOut);
  return 1;
}

// ---------- resize ----------
function resize() {
  const w = innerWidth, h = innerHeight, aspect = w / h;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  cssRenderer.setSize(w, h);
  // FOV vertical adaptado para que os painéis caibam na largura em telas estreitas
  const minH = THREE.MathUtils.degToRad(64);
  camera.fov = Math.min(Math.max(50, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minH / 2) / aspect))), 100);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  hg.resize(aspect);
  hg.camera.aspect = aspect;
}
addEventListener('resize', resize);
resize();

// ---------- loop ----------
const clock = new THREE.Clock();
let shownPct = -1, inWorld = false;
const fadeEl = $('#fade'), homeEl = $('#home'), progEl = $('#progress i'), cueEl = $('#scrollCue');

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const now = performance.now();

  // progresso do carregamento
  const timeP = clamp01((now - t0) / MIN_LOAD);
  const p = Math.min(timeP, buildP);
  hg.setProgress(p);
  const pct = Math.round(p * 100);
  if (pct !== shownPct) { $('#pct').textContent = pct; shownPct = pct; }
  if (!loaded && p >= 1) {
    loaded = true;
    setTimeout(() => { document.body.classList.remove('is-loading'); document.body.classList.add('loaded'); }, 500);
  }

  // scroll suavizado
  u += (uTarget - u) * (1 - Math.exp(-dt * 4.5));
  if (Math.abs(uTarget - u) < 0.01) u = uTarget;
  maybeSnap(now);
  progEl.style.width = `${(u / TOTAL) * 100}%`;

  // 01 — mergulho na ampulheta
  const dive = clamp01(u / ROUTE[0].len);
  const fadeA = u <= ROUTE[0].len ? clamp01((dive - 0.6) / 0.4) : 1 - clamp01((u - ROUTE[0].len) / (ROUTE[1].len * 0.45));
  fadeEl.style.opacity = fadeA.toFixed(3);
  $('#loader').style.opacity = (1 - clamp01(dive * 3)).toFixed(3);

  const useWorld = world && candleLight && u >= ROUTE[0].len; // só entra no mundo depois de montado
  if (useWorld !== inWorld) {
    inWorld = useWorld;
    renderPass.scene = useWorld ? world.scene : hg.scene;
    renderPass.camera = useWorld ? camera : hg.camera;
    $('#css3d').style.visibility = useWorld ? 'visible' : 'hidden';
  }

  if (!inWorld) {
    hg.update(dt, t, dive);
  } else {
    // pose da câmera
    const pose = poseAt(u);
    mouse.sx += (tilt.x - mouse.sx) * dt * 3;
    mouse.sy += (tilt.y - mouse.sy) * dt * 3;
    camera.position.copy(pose.pos);
    camera.position.y += pose.bob;
    camera.rotation.set(pose.pitch - mouse.sy * 0.05, pose.yaw - mouse.sx * 0.07, 0);

    // tela em pé (celular): mira no centro do painel da parada e recua se ele não couber na largura
    if (camera.aspect < 0.9) aimAtPanelPortrait();

    // livro: ao virar a página a câmera se afasta e sobe um pouco, e volta a fechar nas páginas no fim
    const pullTarget = book ? Math.min(1, book.turning * 2.5) * sectionWeight('certs', u) : 0;
    bookPull += (pullTarget - bookPull) * (1 - Math.exp(-dt * 3.5));
    if (bookPull > 0.001) {
      camera.getWorldDirection(tmpV);
      camera.position.addScaledVector(tmpV, -BOOK_PULL.back * bookPull);
      camera.position.y += BOOK_PULL.up * bookPull;
    }

    // modo imersão: olhar 360° quando a pessoa fica sem interagir
    updateImmersion(pose, dt, now);

    // escuridão: dentro do corredor / salão iluminado
    const z = camera.position.z;
    const inside = clamp01((-z - 73) / 9);
    const hall = clamp01((-z - 108) / 8);
    world.setAtmosphere(inside, hall, t);
    world.update(t, dt);
    renderer.toneMappingExposure = 1.0 + inside * 0.1 - hall * 0.08;

    // vela: acende ao entrar
    const flick = 1 + Math.sin(t * 17) * 0.06 + Math.sin(t * 31 + 1) * 0.05 + (Math.random() - 0.5) * 0.08;
    candle.visible = inside > 0.02;
    candleLight.intensity = inside * 3.6 * flick;
    candleFlame.scale.set(0.022 * (2 - flick), 0.045 * flick, 1);
    candle.position.x = 0.3 + Math.sin(t * 1.3) * 0.006;
    candle.position.y = -0.3 + pose.bob * 0.6 + Math.sin(t * 1.1) * 0.004;

    book?.update(dt);

    // seções
    const wHome = sectionWeight('home', u);
    homeEl.style.opacity = wHome.toFixed(3);
    homeEl.classList.toggle('on', wHome > 0.6);
    homeScroll?.setActive(wHome > 0.01);
    for (const key in panels) {
      const w = sectionWeight(key, u);
      const { el } = panels[key];
      el.style.opacity = w.toFixed(3);
      el.style.visibility = w > 0.001 ? 'visible' : 'hidden';
      el.classList.toggle('on', w > 0.85);
      el.classList.toggle('live', w > 0.5);
    }
    const wBook = sectionWeight('certs', u);
    bookUI.classList.toggle('on', wBook > 0.7);
    // indicador "role para continuar": parado há um tempo, com conteúdo à frente e sem nada ocupando a base da tela
    const idle = now - lastScroll > 1400 && Math.abs(uTarget - u) < 2;
    cueEl.classList.toggle('on', idle && u < TOTAL - 120 && !readerOpen && wBook < 0.3);
    holds.forEach((h) => h.btn.classList.toggle('active', u >= h.start - 40 && u <= h.end + 40));
  }
  if (!inWorld) { homeEl.style.opacity = 0; cueEl.classList.remove('on'); }

  composer.render();
  if (inWorld) cssRenderer.render(cssScene, camera);
  requestAnimationFrame(tick);
}

scrollTo(0, 0);
history.scrollRestoration = 'manual';
build().then(updatePageInfo).catch((e) => { console.error(e); buildP = 1; });
requestAnimationFrame(tick);

// depuração no console: __app.u, __app.world ...
window.__app = { jump(v) { window.__lock = true; uTarget = u = v; }, get u() { return u; }, get uTarget() { return uTarget; }, get world() { return world; }, get loaded() { return loaded; }, get buildP() { return buildP; }, camera };
